import { DEFAULT_SCORING_CONFIG } from './scoring-config.js';
import { buildFriendlySummary } from './friendly.js';

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

// ── 十神（通用計算，支援任何日主，不再寫死「丁」）──
const GAN_ELEMENT = { 甲:'木', 乙:'木', 丙:'火', 丁:'火', 戊:'土', 己:'土', 庚:'金', 辛:'金', 壬:'水', 癸:'水' };
const GAN_YANG = { 甲:1, 乙:0, 丙:1, 丁:0, 戊:1, 己:0, 庚:1, 辛:0, 壬:1, 癸:0 };
const ELEMENT_GENERATES = { 木:'火', 火:'土', 土:'金', 金:'水', 水:'木' }; // 我生
const ELEMENT_CONTROLS = { 木:'土', 土:'水', 水:'火', 火:'金', 金:'木' }; // 我剋

export function computeShiShen(dayMaster, targetGan) {
  const de = GAN_ELEMENT[dayMaster];
  const te = GAN_ELEMENT[targetGan];
  if (!de || !te) return '未知';
  const same = GAN_YANG[dayMaster] === GAN_YANG[targetGan];
  if (te === de) return same ? '比肩' : '劫財';
  if (ELEMENT_GENERATES[de] === te) return same ? '食神' : '傷官'; // 我生
  if (ELEMENT_CONTROLS[de] === te) return same ? '偏財' : '正財'; // 我剋
  if (ELEMENT_CONTROLS[te] === de) return same ? '七殺' : '正官'; // 剋我
  if (ELEMENT_GENERATES[te] === de) return same ? '偏印' : '正印'; // 生我
  return '未知';
}

const VALID_GAN = Object.keys(GAN_ELEMENT);
export function isValidGan(gan) {
  return VALID_GAN.includes(gan);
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

export function calcBazi(dateText, config = DEFAULT_SCORING_CONFIG, profile = {}) {
  const bazi = config.bazi;
  const normalizedDate = normalizeDate(dateText);
  const diff = daysBetweenUtc(bazi.baseDate, normalizedDate);
  const index = ((diff % 60) + 60) % 60;
  const tiangan = bazi.tiangan[index % 10];
  const dizhi = bazi.dizhi[index % 12];

  // 使用者命盤優先：日主可由命盤覆蓋，沒有就用設定檔預設
  const dayMaster = isValidGan(profile.dayMaster) ? profile.dayMaster : bazi.dayMaster;
  const usingPersonalChart = isValidGan(profile.dayMaster);

  const shishen = computeShiShen(dayMaster, tiangan);
  const baseScore = bazi.shishenScore[shishen] || 0;

  let hiddenBonus = 0;
  const hidden = (bazi.cangGan[dizhi] || []).map((hiddenGan) => {
    const hiddenShishen = computeShiShen(dayMaster, hiddenGan);
    hiddenBonus += (bazi.shishenScore[hiddenShishen] || 0) * bazi.hiddenWeight;
    return hiddenShishen !== '未知' ? `${hiddenGan}(${hiddenShishen})` : '';
  }).filter(Boolean);

  // 喜用神 / 忌神：今日天干五行命中喜用加分、命中忌神扣分
  const dayElement = GAN_ELEMENT[tiangan] || '未知';
  const favorable = Array.isArray(profile.favorable) ? profile.favorable : [];
  const unfavorable = Array.isArray(profile.unfavorable) ? profile.unfavorable : [];
  const favBonus = bazi.favorableBonus ?? 10;
  let elementMod = 0;
  let elementNote = '';
  if (favorable.includes(dayElement)) { elementMod = favBonus; elementNote = `今日${dayElement}為你的喜用神，+${favBonus}`; }
  else if (unfavorable.includes(dayElement)) { elementMod = -favBonus; elementNote = `今日${dayElement}為你的忌神，-${favBonus}`; }

  // 大運：僅在使用預設命盤時套用（使用者自訂命盤沒有對應大運資料）
  const { year } = dateParts(normalizedDate);
  const dayun = usingPersonalChart
    ? null
    : (bazi.dayunPeriods || []).find((period) => period.start <= year && year <= period.end);
  const dayunMod = dayun?.modifier || 0;

  const total = clamp(bazi.baseScore + baseScore + hiddenBonus + dayunMod + elementMod);

  return {
    date: normalizedDate,
    ganzhi: `${tiangan}${dizhi}`,
    tiangan,
    dizhi,
    day_master: dayMaster,
    personal_chart: usingPersonalChart,
    shishen,
    hidden,
    dayun_mod: dayunMod,
    dayun_note: dayun?.note || '',
    element_mod: elementMod,
    element_note: elementNote,
    score: round1(total),
    wuxing: GAN_ELEMENT[tiangan] || '未知',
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

export function calculateDailyScore({ date, meta = {}, config = DEFAULT_SCORING_CONFIG, profileVersionId = null, chart = null }) {
  const normalizedDate = normalizeDate(date);
  const mergedMeta = mergeMeta(config, meta, normalizedDate);
  const bazi = calcBazi(normalizedDate, config, chart || {});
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
