import { DEFAULT_SCORING_CONFIG } from './scoring-config.js';
import { buildFriendlySummary } from './friendly.js';

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

export function todayInTaipei(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type) => parts.find((part) => part.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function normalizeDate(value) {
  if (!value) return todayInTaipei();
  const match = String(value).match(/^(\d{4})-?(\d{2})-?(\d{2})$/);
  if (!match) throw new Error('Use date=YYYY-MM-DD or YYYYMMDD.');
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function dateParts(dateText) {
  const [year, month, day] = normalizeDate(dateText).split('-').map(Number);
  return { year, month, day };
}

function daysBetweenUtc(fromDateText, toDateText) {
  const [fy, fm, fd] = fromDateText.split('-').map(Number);
  const [ty, tm, td] = toDateText.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000);
}

// 依日期「自動推算」出今天的河洛流日卦、爻、奇門星門、金鎖銀匙。
// 讓不懂命理的人也能用：只要給日期，就能得到一組可重現的命理參數。
// 注意：本系統定位為展示型輔助工具，這裡採用以「當日干支序」為基礎的
// 確定性映射（同一天永遠得到同一組值），而非逐項天文排盤。
export function deriveMeta(dateText, config = DEFAULT_SCORING_CONFIG) {
  const normalizedDate = normalizeDate(dateText);
  const diff = daysBetweenUtc(config.bazi.baseDate, normalizedDate);
  const dayIndex = ((diff % 60) + 60) % 60; // 0..59，當日在六十甲子中的位置
  // 連續日序，讓卦象能在 64 卦間平均輪轉，而不是只在 60 內打轉
  const era = ((diff % 4096) + 4096) % 4096;

  const guaKeys = Object.keys(config.heluo.guaScores);
  const starKeys = Object.keys(config.qimen.starScores);
  const doorKeys = Object.keys(config.qimen.doorScores);
  const jinKeys = Object.keys(config.heluo.jinSuo);
  const pick = (arr, seed) => arr[(((seed % arr.length) + arr.length) % arr.length)];

  return {
    heluo_gua: pick(guaKeys, era * 7),   // 7 與 64 互質，64 天內走遍所有卦
    heluo_yao: (dayIndex % 6) + 1,
    qimen_star: pick(starKeys, dayIndex + 3),
    qimen_door: pick(doorKeys, dayIndex + 5),
    jin_suo: pick(jinKeys, dayIndex),
    derived: true,
  };
}

function hasManualMeta(meta = {}) {
  return ['heluo_gua', 'heluo_yao', 'qimen_star', 'qimen_door', 'jin_suo']
    .some((key) => meta[key] !== undefined && meta[key] !== null && meta[key] !== '');
}

// 合併「自動推算」與「使用者手動覆蓋」：有填的欄位優先，沒填的用日期推算值補上。
export function mergeMeta(config, meta = {}, dateText) {
  const derived = dateText
    ? deriveMeta(dateText, config)
    : { ...(config?.defaults?.meta || DEFAULT_SCORING_CONFIG.defaults.meta), derived: true };
  const merged = { ...derived };
  for (const key of ['heluo_gua', 'heluo_yao', 'qimen_star', 'qimen_door', 'jin_suo']) {
    if (meta[key] !== undefined && meta[key] !== null && meta[key] !== '') {
      merged[key] = meta[key];
      merged.derived = false;
    }
  }
  merged.heluo_yao = Number(merged.heluo_yao);
  return merged;
}

export function calcBazi(dateText, config = DEFAULT_SCORING_CONFIG) {
  const bazi = config.bazi;
  const normalizedDate = normalizeDate(dateText);
  const diff = daysBetweenUtc(bazi.baseDate, normalizedDate);
  const index = ((diff % 60) + 60) % 60;
  const tiangan = bazi.tiangan[index % 10];
  const dizhi = bazi.dizhi[index % 12];
  const shishenMap = bazi.shishenByDayMaster[bazi.dayMaster] || {};
  const shishen = shishenMap[tiangan] || '未知';
  const baseScore = bazi.shishenScore[shishen] || 0;

  let hiddenBonus = 0;
  const hidden = (bazi.cangGan[dizhi] || []).map((hiddenGan) => {
    const hiddenShishen = shishenMap[hiddenGan] || '';
    hiddenBonus += (bazi.shishenScore[hiddenShishen] || 0) * bazi.hiddenWeight;
    return hiddenShishen ? `${hiddenGan}(${hiddenShishen})` : '';
  }).filter(Boolean);

  const { year } = dateParts(normalizedDate);
  const dayun = (bazi.dayunPeriods || []).find((period) => period.start <= year && year <= period.end);
  const dayunMod = dayun?.modifier || 0;
  const total = clamp(bazi.baseScore + baseScore + hiddenBonus + dayunMod);

  return {
    date: normalizedDate,
    ganzhi: `${tiangan}${dizhi}`,
    tiangan,
    dizhi,
    shishen,
    hidden,
    dayun_mod: dayunMod,
    dayun_note: dayun?.note || '',
    score: round1(total),
    wuxing: bazi.wuxing[tiangan] || '未知',
  };
}

export function calcHeluo(meta, config = DEFAULT_SCORING_CONFIG) {
  const heluo = config.heluo;
  const base = heluo.guaScores[meta.heluo_gua] ?? 50;
  const yaoMod = heluo.yaoModifiers[String(meta.heluo_yao)] ?? 0;
  const jinData = heluo.jinSuo[String(meta.jin_suo)] || {};
  const jinMod = jinData.score_mod || 0;
  const total = clamp(base + yaoMod + jinMod);

  return {
    gua: meta.heluo_gua,
    yao: meta.heluo_yao,
    gua_score: base,
    yao_mod: yaoMod,
    jin_suo: meta.jin_suo,
    jin_mod: jinMod,
    tendency: jinData.tendency || 'NEUTRAL',
    jin_note: jinData.note || '',
    total_score: round1(total),
  };
}

export function calcQimen(meta, config = DEFAULT_SCORING_CONFIG) {
  const qimen = config.qimen;
  const starScore = qimen.starScores[meta.qimen_star] ?? 50;
  const doorScore = qimen.doorScores[meta.qimen_door] ?? 50;
  const combo = (qimen.combos || []).find((item) => item.star === meta.qimen_star && item.door === meta.qimen_door);
  const bonus = combo?.bonus || 0;
  const total = clamp(starScore * qimen.starWeight + doorScore * qimen.doorWeight + bonus);

  return {
    star: meta.qimen_star,
    door: meta.qimen_door,
    star_score: starScore,
    door_score: doorScore,
    bonus,
    combo_note: combo?.note || '',
    total_score: round1(total),
  };
}

export function calculateDailyScore({ date, meta = {}, config = DEFAULT_SCORING_CONFIG, profileVersionId = null }) {
  const normalizedDate = normalizeDate(date);
  const mergedMeta = mergeMeta(config, meta, normalizedDate);
  const bazi = calcBazi(normalizedDate, config);
  const heluo = calcHeluo(mergedMeta, config);
  const qimen = calcQimen(mergedMeta, config);
  const weights = config.weights;
  const totalWeight = Object.values(weights).reduce((sum, value) => sum + Number(value || 0), 0) || 1;

  let composite = (
    bazi.score * weights.bazi +
    heluo.total_score * weights.heluo +
    qimen.total_score * weights.qimen
  ) / totalWeight;

  const veto = (config.qimen.vetoRules || []).find((rule) => rule.star === qimen.star && rule.door === qimen.door);
  if (veto) composite = Math.min(composite, veto.maxComposite);
  composite = round1(composite);

  const levelInfo = [...config.levels]
    .sort((a, b) => b.min - a.min)
    .find((item) => composite >= item.min) || config.levels.at(-1);

  const result = {
    date: normalizedDate,
    profile_version_id: profileVersionId,
    meta: mergedMeta,
    auto_derived: Boolean(mergedMeta.derived),
    composite_score: composite,
    level: levelInfo.level,
    verdict: levelInfo.verdict,
    action: levelInfo.action,
    qimen_veto: Boolean(veto),
    veto_note: veto?.note || '',
    breakdown: { bazi, heluo, qimen },
  };
  result.friendly = buildFriendlySummary(result);
  return result;
}

export function validateScoringConfig(config) {
  const required = ['weights', 'levels', 'bazi', 'heluo', 'qimen'];
  for (const key of required) {
    if (!config || typeof config[key] !== 'object') {
      throw new Error(`Missing scoring config section: ${key}`);
    }
  }

  const weightTotal = Object.values(config.weights).reduce((sum, value) => sum + Number(value || 0), 0);
  if (weightTotal <= 0) throw new Error('Weights must have a positive total.');
  if (!Array.isArray(config.levels) || !config.levels.length) throw new Error('Levels must be a non-empty array.');
  return config;
}
