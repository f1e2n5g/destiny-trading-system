export const DEFAULT_PROFILE_ID = 'default';
export const DEFAULT_VERSION_ID = 'default-v1';

export const DEFAULT_SCORING_CONFIG = {
  schemaVersion: 1,
  label: 'Default v1',
  defaults: {
    meta: {
      heluo_gua: '需',
      heluo_yao: 3,
      qimen_star: '天芮',
      qimen_door: '杜門',
      jin_suo: '2361',
    },
  },
  weights: {
    bazi: 0.4,
    heluo: 0.35,
    qimen: 0.25,
  },
  levels: [
    { level: 'A', min: 75, verdict: '🟢 強力建議操作日', action: '可主動評估開倉或調倉' },
    { level: 'B', min: 55, verdict: '🟡 可操作但需謹慎', action: '維持既有計劃，不臨時起意' },
    { level: 'C', min: 35, verdict: '🟠 建議觀望', action: '只監控不操作，記錄市場動態' },
    { level: 'D', min: 0, verdict: '🔴 禁止操作日', action: '強制休息，遠離盤面' },
  ],
  bazi: {
    baseDate: '2000-01-07',
    baseScore: 50,
    tiangan: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'],
    dizhi: ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'],
    wuxing: {
      甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
      己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
    },
    shishenByDayMaster: {
      丁: {
        甲: '正印', 乙: '偏印', 丙: '劫財', 丁: '比肩', 戊: '傷官',
        己: '食神', 庚: '正財', 辛: '偏財', 壬: '正官', 癸: '七殺',
      },
    },
    shishenScore: {
      比肩: 10, 劫財: 5, 食神: 15, 傷官: 8, 偏財: 20,
      正財: 15, 七殺: -15, 正官: -5, 偏印: 12, 正印: 18,
    },
    cangGan: {
      子: ['壬'], 丑: ['己', '癸', '辛'], 寅: ['甲', '丙', '戊'], 卯: ['乙'],
      辰: ['戊', '乙', '癸'], 巳: ['丙', '庚', '戊'], 午: ['丁', '己'],
      未: ['己', '丁', '乙'], 申: ['庚', '壬', '戊'], 酉: ['辛'],
      戌: ['戊', '辛', '丁'], 亥: ['壬', '甲'],
    },
    hiddenWeight: 0.3,
    dayMaster: '丁',
    dayunPeriods: [
      {
        name: '水地比',
        start: 2025,
        end: 2031,
        modifier: -8,
        note: '⚠️ 大運行水，丁火受剋，整體風控降一級，嚴控部位',
      },
    ],
  },
  heluo: {
    guaScores: {
      乾: 85, 坤: 60, 屯: 45, 蒙: 40, 需: 55, 訟: 30, 師: 50, 比: 65,
      小畜: 70, 履: 60, 泰: 90, 否: 20, 同人: 80, 大有: 95, 謙: 65, 豫: 75,
      隨: 70, 蠱: 35, 臨: 75, 觀: 55, 噬嗑: 40, 賁: 60, 剝: 15, 復: 70,
      無妄: 65, 大畜: 90, 頤: 50, 大過: 30, 坎: 25, 離: 80, 咸: 75, 恆: 70,
      遯: 40, 大壯: 85, 晉: 80, 明夷: 25, 家人: 70, 睽: 35, 蹇: 20, 解: 75,
      損: 45, 益: 85, 夬: 60, 姤: 55, 萃: 65, 升: 80, 困: 15, 井: 70,
      革: 75, 鼎: 50, 震: 70, 艮: 45, 漸: 75, 歸妹: 40, 豐: 85, 旅: 50,
      巽: 60, 兌: 75, 渙: 55, 節: 65, 中孚: 80, 小過: 35, 既濟: 70, 未濟: 55,
    },
    yaoModifiers: {
      1: -10,
      2: 15,
      3: -15,
      4: -5,
      5: 20,
      6: -10,
    },
    jinSuo: {
      2361: { key: '風吹海水動，巨蟹四方游', tendency: 'WAIT', score_mod: -5, note: '環境推動，橫向移動，等待時機' },
      2211: { key: '重重又重重，好彈無絃琴', tendency: 'HOLD', score_mod: -10, note: '壓力重疊，有能力但時機未到' },
      2462: { key: '四海塵埃起，隨風蔽九天', tendency: 'STOP', score_mod: -20, note: '環境混濁，視線不清，禁止操作' },
      2312: { key: '將火照明月，浮雲一點無', tendency: 'ACT', score_mod: 20, note: '天空清澈，光明無阻，適合行動' },
    },
  },
  qimen: {
    starScores: {
      天蓬: 40, 天芮: 20, 天沖: 65, 天輔: 85, 天禽: 60,
      天心: 80, 天柱: 30, 天任: 70, 天英: 75,
    },
    doorScores: {
      休門: 55, 生門: 90, 傷門: 40, 杜門: 20, 景門: 70,
      死門: 10, 驚門: 35, 開門: 85, 兌: 75, 姤: 55,
    },
    starWeight: 0.45,
    doorWeight: 0.55,
    combos: [
      { star: '天輔', door: '生門', bonus: 15, note: '天輔+生門：才能展現，最佳開倉組合' },
      { star: '天芮', door: '死門', bonus: -20, note: '天芮+死門：雙凶疊加，絕對禁止操作' },
      { star: '天任', door: '開門', bonus: 10, note: '天任+開門：穩健開始，適合月選開倉' },
    ],
    vetoRules: [
      { star: '天芮', door: '死門', maxComposite: 25, note: '奇門雙凶否決：天芮+死門' },
    ],
  },
  market: {
    defaultPositions: [
      { ticker: '2330', name: '台積電', strike: 2300, expiry: '2026-05-01', contracts: 1, premium: 80, income: 80000 },
      { ticker: 'NVDA', name: 'NVIDIA', strike: 175, expiry: '2026-05-01', contracts: 1, premium: 6.25, income: 625 },
    ],
    dangerPct: 3,
    warningPct: 5,
  },
};
