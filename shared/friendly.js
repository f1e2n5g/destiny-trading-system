// 把命理分數翻譯成「不懂八字也看得懂」的白話建議。
// 這個模組刻意不依賴任何玄學名詞，只看分數高低。

// 三大支柱的白話名稱（讓使用者知道每個分項在問什麼）
export const PILLAR_LABELS = {
  bazi: {
    name: '個人氣場',
    hint: '今天「你自己」的狀態好不好（八字流日）',
  },
  heluo: {
    name: '大環境',
    hint: '今天整體環境順不順、阻力大不大（河洛理數）',
  },
  qimen: {
    name: '出手時機',
    hint: '現在這個時間點適不適合行動（奇門遁甲）',
  },
};

// 等級對應的白話標題與行動指引
export const LEVEL_FRIENDLY = {
  A: {
    emoji: '🟢',
    headline: '今天適合主動出手',
    tone: 'good',
    todo: '可以主動評估新開倉，但仍要避開財報、FOMC 等重大事件前夕。',
  },
  B: {
    emoji: '🟡',
    headline: '今天可以做，但要謹慎',
    tone: 'ok',
    todo: '維持原本的計畫就好，不要臨時起意加碼；等更好的日子再主動進場。',
  },
  C: {
    emoji: '🟠',
    headline: '今天建議觀望',
    tone: 'warn',
    todo: '只看不做。可以記錄盤面、整理名單，但不要新開倉。',
  },
  D: {
    emoji: '🔴',
    headline: '今天建議休息',
    tone: 'bad',
    todo: '今天能量偏低，容易做錯決定。關掉盤面，去做別的事。',
  },
};

function bandText(value) {
  if (value >= 75) return { level: '很強', tone: 'good' };
  if (value >= 55) return { level: '不錯', tone: 'ok' };
  if (value >= 35) return { level: '普通', tone: 'warn' };
  return { level: '偏弱', tone: 'bad' };
}

function pillarSentence(key, band) {
  const map = {
    bazi: {
      很強: '你今天個人狀態很好，判斷力在線。',
      不錯: '你今天狀態還不錯，可以正常發揮。',
      普通: '你今天狀態普通，容易猶豫，別勉強。',
      偏弱: '你今天狀態偏弱，很容易衝動犯錯。',
    },
    heluo: {
      很強: '大環境很順，阻力小。',
      不錯: '大環境算順，沒什麼大阻力。',
      普通: '大環境普通，方向不太明朗。',
      偏弱: '大環境混亂，能見度低。',
    },
    qimen: {
      很強: '現在是很好的出手時機。',
      不錯: '時機還算可以。',
      普通: '時機普通，不上不下。',
      偏弱: '時機不對，不適合行動。',
    },
  };
  return map[key][band.level];
}

// 主函式：把一筆 score 結果轉成白話摘要
export function buildFriendlySummary(score) {
  const level = LEVEL_FRIENDLY[score.level] || LEVEL_FRIENDLY.C;
  const b = score.breakdown;

  const reasons = [
    { key: 'bazi', value: b.bazi.score },
    { key: 'heluo', value: b.heluo.total_score },
    { key: 'qimen', value: b.qimen.total_score },
  ].map(({ key, value }) => {
    const band = bandText(value);
    return {
      key,
      label: PILLAR_LABELS[key].name,
      value,
      level: band.level,
      tone: band.tone,
      text: pillarSentence(key, band),
    };
  });

  let oneLiner;
  if (score.qimen_veto) {
    oneLiner = '今天同時出現多個強烈的風險訊號，系統建議完全休息，不要做任何交易。';
  } else {
    oneLiner = `${level.headline}。綜合分數 ${score.composite_score} 分（滿分 100），屬於 ${score.level} 級。`;
  }

  const riskNotes = [];
  if (score.qimen_veto) {
    riskNotes.push('⛔ 觸發「強制休息」規則：今天禁止任何操作。');
  }
  if (b.bazi.dayun_mod < 0 && b.bazi.dayun_note) {
    riskNotes.push('⚠️ 你正處在一段運勢較弱的時期，整體請把部位規模放小、風控收緊。');
  }

  return {
    emoji: level.emoji,
    headline: score.qimen_veto ? '今天建議完全休息' : level.headline,
    tone: score.qimen_veto ? 'bad' : level.tone,
    one_liner: oneLiner,
    todo: score.qimen_veto ? '今天不要進場，也不要因為手癢去調倉。' : level.todo,
    reasons,
    risk_notes: riskNotes,
  };
}
