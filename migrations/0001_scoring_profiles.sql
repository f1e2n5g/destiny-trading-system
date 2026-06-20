CREATE TABLE IF NOT EXISTS scoring_profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  active_version_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS scoring_profile_versions (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  label TEXT NOT NULL,
  notes TEXT,
  config_json TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  created_by TEXT,
  backtest_summary_json TEXT,
  UNIQUE(profile_id, version)
);

CREATE INDEX IF NOT EXISTS idx_scoring_profile_versions_profile
  ON scoring_profile_versions(profile_id, version DESC);

CREATE TABLE IF NOT EXISTS daily_scores (
  score_date TEXT NOT NULL,
  profile_version_id TEXT NOT NULL,
  composite_score REAL NOT NULL,
  level TEXT NOT NULL,
  snapshot_key TEXT,
  quote_snapshot_key TEXT,
  summary_json TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY(score_date, profile_version_id)
);

CREATE INDEX IF NOT EXISTS idx_daily_scores_date
  ON daily_scores(score_date DESC);
