# 天樞 (Dubhe) · 命理量化交易輔助系統 v1.1

> 結合東方玄學（八字、河洛理數、奇門遁甲）與美股期權 Greeks 的混合量化風控框架。
> 核心哲學：**玄學不預測絕對價格，玄學預測「操作時機」與「人性失誤」。**

---

## 架構

```
destiny-trading-system/
├── core/
│   ├── bazi.py      # 八字能量計算（含大運修正）
│   ├── heluo.py     # 河洛理數流日評分
│   └── qimen.py     # 奇門遁甲值符值使
├── engine/
│   ├── scorer.py    # 多系統融合評分（正規化加權）
│   └── fusion.py    # 命理+市場數據整合建議
├── data/
│   └── profile.json # 個人八字 & 倉位設定
├── config.py        # 環境變數管理
├── main.py          # 主程式（支援 CLI 參數）
└── scheduler.py     # 定時任務（每日三次推送）
```

## 快速開始

```bash
# 1. 安裝依賴
pip install -r requirements.txt

# 2. 設定憑證
cp .env.example .env
# 編輯 .env：填入 TELEGRAM_TOKEN, TELEGRAM_CHAT_ID

# 3. 每日執行（加入今日命理資料）
python main.py \
  --heluo-gua 需 --heluo-yao 3 \
  --qimen-star 天輔 --qimen-door 生門 \
  --jin-suo 2312

# 4. 測試模式（不推送 Telegram）
python main.py --dry-run

# 5. 啟動定時排程
tmux new -s destiny
python scheduler.py
# Ctrl+B D 背景掛起
```

## 決策邏輯

| 等級 | 分數 | 行動 |
|------|------|------|
| 🟢 A | ≥75 | 可主動開倉 |
| 🟡 B | 55-74 | 謹慎，維持現倉 |
| 🟠 C | 35-54 | 觀望，不新開 |
| 🔴 D | <35 | 強制休息 |

**特殊攔截**：奇門「天芮+死門」雙凶組合 → 強制壓低至 D 級

## 風險聲明

本系統為個人操盤輔助工具，不構成投資建議。期權交易有損失本金風險，請確認您完全理解相關風險後再操作。
