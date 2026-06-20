import { DEFAULT_PROFILE_ID, DEFAULT_SCORING_CONFIG, DEFAULT_VERSION_ID } from './scoring-config.js';
import { validateScoringConfig } from './scoring.js';

const nowIso = () => new Date().toISOString();

function parseConfig(row) {
  return {
    id: row.id,
    profile_id: row.profile_id,
    version: row.version,
    label: row.label,
    notes: row.notes || '',
    created_at: row.created_at,
    created_by: row.created_by || '',
    backtest_summary: row.backtest_summary_json ? JSON.parse(row.backtest_summary_json) : null,
    config: JSON.parse(row.config_json),
  };
}

export async function ensureDefaultProfile(env) {
  if (!env.DB) return;
  const existing = await env.DB.prepare('SELECT id FROM scoring_profiles WHERE id = ?').bind(DEFAULT_PROFILE_ID).first();
  if (existing) return;

  const timestamp = nowIso();
  await env.DB.batch([
    env.DB.prepare(
      'INSERT OR IGNORE INTO scoring_profiles (id, name, active_version_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    ).bind(DEFAULT_PROFILE_ID, '天樞預設評分', DEFAULT_VERSION_ID, timestamp, timestamp),
    env.DB.prepare(
      `INSERT OR IGNORE INTO scoring_profile_versions
       (id, profile_id, version, label, notes, config_json, is_active, created_at, created_by, backtest_summary_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      DEFAULT_VERSION_ID,
      DEFAULT_PROFILE_ID,
      1,
      'Default v1',
      'Seeded from the original hard-coded scoring parameters.',
      JSON.stringify(DEFAULT_SCORING_CONFIG),
      1,
      timestamp,
      'system',
      null,
    ),
  ]);
}

export async function getActiveProfile(env) {
  if (!env.DB) {
    return {
      profile: { id: DEFAULT_PROFILE_ID, name: 'Fallback default', active_version_id: DEFAULT_VERSION_ID },
      version: {
        id: DEFAULT_VERSION_ID,
        profile_id: DEFAULT_PROFILE_ID,
        version: 1,
        label: 'Default v1',
        config: DEFAULT_SCORING_CONFIG,
      },
    };
  }

  await ensureDefaultProfile(env);
  const row = await env.DB.prepare(
    `SELECT v.*, p.name AS profile_name, p.active_version_id
     FROM scoring_profiles p
     JOIN scoring_profile_versions v ON v.id = p.active_version_id
     WHERE p.id = ?`,
  ).bind(DEFAULT_PROFILE_ID).first();

  if (!row) throw new Error('Active scoring profile is missing.');
  return {
    profile: { id: row.profile_id, name: row.profile_name, active_version_id: row.active_version_id },
    version: parseConfig(row),
  };
}

export async function listProfileVersions(env) {
  await ensureDefaultProfile(env);
  const { results } = await env.DB.prepare(
    `SELECT id, profile_id, version, label, notes, is_active, created_at, created_by, backtest_summary_json
     FROM scoring_profile_versions
     WHERE profile_id = ?
     ORDER BY version DESC`,
  ).bind(DEFAULT_PROFILE_ID).all();
  return results.map((row) => ({
    ...row,
    is_active: Boolean(row.is_active),
    backtest_summary: row.backtest_summary_json ? JSON.parse(row.backtest_summary_json) : null,
  }));
}

export async function createProfileVersion(env, { config, label, notes = '', createdBy = 'admin', activate = false }) {
  await ensureDefaultProfile(env);
  validateScoringConfig(config);

  const maxVersion = await env.DB.prepare(
    'SELECT COALESCE(MAX(version), 0) AS max_version FROM scoring_profile_versions WHERE profile_id = ?',
  ).bind(DEFAULT_PROFILE_ID).first('max_version');
  const version = Number(maxVersion || 0) + 1;
  const id = crypto.randomUUID();
  const timestamp = nowIso();

  await env.DB.prepare(
    `INSERT INTO scoring_profile_versions
     (id, profile_id, version, label, notes, config_json, is_active, created_at, created_by, backtest_summary_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    id,
    DEFAULT_PROFILE_ID,
    version,
    label || `Version ${version}`,
    notes,
    JSON.stringify(config),
    activate ? 1 : 0,
    timestamp,
    createdBy,
    null,
  ).run();

  if (activate) {
    await activateProfileVersion(env, id);
  }

  return { id, profile_id: DEFAULT_PROFILE_ID, version, label: label || `Version ${version}`, created_at: timestamp };
}

export async function activateProfileVersion(env, versionId) {
  await ensureDefaultProfile(env);
  const row = await env.DB.prepare(
    'SELECT id, profile_id FROM scoring_profile_versions WHERE id = ? AND profile_id = ?',
  ).bind(versionId, DEFAULT_PROFILE_ID).first();
  if (!row) throw new Error('Scoring profile version not found.');

  const timestamp = nowIso();
  await env.DB.batch([
    env.DB.prepare('UPDATE scoring_profile_versions SET is_active = 0 WHERE profile_id = ?').bind(DEFAULT_PROFILE_ID),
    env.DB.prepare('UPDATE scoring_profile_versions SET is_active = 1 WHERE id = ?').bind(versionId),
    env.DB.prepare('UPDATE scoring_profiles SET active_version_id = ?, updated_at = ? WHERE id = ?')
      .bind(versionId, timestamp, DEFAULT_PROFILE_ID),
  ]);
}

export async function upsertDailyScore(env, row) {
  if (!env.DB) return;
  await env.DB.prepare(
    `INSERT INTO daily_scores
     (score_date, profile_version_id, composite_score, level, snapshot_key, quote_snapshot_key, summary_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(score_date, profile_version_id)
     DO UPDATE SET
       composite_score = excluded.composite_score,
       level = excluded.level,
       snapshot_key = excluded.snapshot_key,
       quote_snapshot_key = excluded.quote_snapshot_key,
       summary_json = excluded.summary_json,
       created_at = excluded.created_at`,
  ).bind(
    row.score_date,
    row.profile_version_id,
    row.composite_score,
    row.level,
    row.snapshot_key,
    row.quote_snapshot_key || null,
    JSON.stringify(row.summary || {}),
    nowIso(),
  ).run();
}
