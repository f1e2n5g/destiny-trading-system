# 天樞 (Dubhe) · 命理量化交易輔助系統 v1.2

> 結合東方玄學（八字、河洛理數、奇門遁甲）與期權倉位風控的展示型輔助系統。
> 核心哲學：**玄學不預測絕對價格，玄學預測「操作時機」與「人性失誤」。**

## v1.2：不懂命理也能用

過去要使用本系統，必須自己知道今天的河洛流日卦、爻位、奇門星門、金鎖銀匙——這對非命理使用者是無法跨越的門檻。

v1.2 把整套命理參數改為**依日期自動推算**（與八字干支相同，皆為日期的確定性函數）：

- **簡易模式（預設）**：只要選一個日期 → 一鍵得到「今天適不適合操作」的白話結論，附三大面向（個人氣場／大環境／出手時機）的白話解讀。
- **專家模式（可折疊）**：懂命理的人仍可手動覆蓋流日卦、奇門星門等，再重新計算。
- 後端新增 `deriveMeta(date)`（`shared/scoring.js`）與白話翻譯層 `shared/friendly.js`；`/api/score` 不帶命理參數時即自動推算。

> 註：命理參數採以「當日干支序」為基礎的確定性映射（同一天恆得同一組值），定位為操作紀律輔助，非逐項天文排盤。

本 repo 目前分成兩條用途：

- `web/`：可公開部署到 Cloudflare Pages 的展示版。
- Python CLI：私人日報與 Telegram 推送工具。

## 架構

```text
destiny-trading-system/
├── core/                  # 八字、河洛、奇門計算
├── engine/                # 分數融合與倉位建議
├── data/
│   ├── profile.json       # 公開 demo 資料
│   └── profile.local.example.json
├── functions/api/         # Cloudflare Pages Functions API 雛形
├── migrations/            # D1 schema migrations
├── shared/                # Pages Functions / Worker 共用邏輯
├── workers/               # Cloudflare Workers Cron 任務
├── web/                   # Cloudflare Pages 靜態展示頁
├── config.py              # 環境變數與 profile 載入
├── main.py                # CLI 日報入口
├── scheduler.py           # 本機排程器
└── wrangler.jsonc         # Cloudflare Pages 設定
```

## Cloudflare Pages 展示版

最小部署設定：

- Build command：留空
- Build output directory：`web`
- Wrangler config：`wrangler.jsonc`

本機預覽：

```bash
npx wrangler pages dev web
```

直接部署：

```bash
npx wrangler pages deploy web --project-name destiny-trading-system
```

已上線 API：

- `/api/health`：部署健康檢查
- `/api/quote?symbol=2330`：TWSE 即時股價
- `/api/quote?symbols=2330,NVDA`：多檔查詢；台股走 TWSE，美股目前為 demo fallback
- `/api/history?symbol=2330&date=20250502`：查詢指定日期歷史股價
- `/api/history?symbol=2330&month=202505`：查詢指定月份歷史股價
- `/api/score?date=2026-06-20`：依日期**自動推算**命理並計算流日格局，回傳含白話建議 `score.friendly`
- `/api/score?date=2026-06-20&heluo_gua=泰&qimen_star=天輔&qimen_door=生門&...`：手動覆蓋命理參數（專家模式）
- `/api/ask`（POST）：AI 解答，用 MiniMax 把當日結論與交易／命理名詞翻成白話。金鑰只存伺服器端，僅允許本站同源呼叫
- `/api/quote?symbol=NVDA&market=us`：即時報價。`market` 支援 `tw`（TWSE）、`us`（Yahoo）、`opt`（CBOE 期權，symbol 用 OCC 代號）
- `/api/options?underlying=NVDA`：期權可選到期日；加 `&expiry=YYYY-MM-DD` 取該到期的可選履約價
- `/api/analyze-chart`（POST `{ chart }`）：用 MiniMax 解析使用者命盤／生辰，回傳結構化八字（日主、喜用神、忌神）
- `/api/score?...&day_master=甲&favorable=水,木&unfavorable=金`：帶入使用者命盤，個人化「個人氣場（八字）」分數
- `/admin`：參數後台，需 Cloudflare Access 保護

台股資料來源為臺灣證券交易所公開 API。若後續改接需要金鑰的 provider，請把 API key 放在 Cloudflare Pages secret，前端只呼叫 `/api/quote`，不要把金鑰放進瀏覽器。

## AI 解答（MiniMax）

`/api/ask` 是伺服器端代理，前端只送問題與當日狀態，金鑰不進瀏覽器。

設定 secret（不要寫進程式碼或 git）：

```bash
wrangler pages secret put MINIMAX_API_KEY --project-name destiny-trading-system
# 可選：wrangler pages secret put MINIMAX_MODEL   （預設 MiniMax-M3）
# 可選：wrangler pages secret put MINIMAX_BASE_URL（預設 https://api.minimaxi.com/v1）
```

跨域：`/api/ask` 會回應 CORS 預檢（OPTIONS），預設**開放跨域**，方便預覽／CodePen 等外部頁面使用，並以問題長度與 token 上限把關。

鎖定來源（選用）：設定 `ALLOWED_AI_ORIGINS`（逗號分隔的來源，如 `https://destiny-trading-system.pages.dev`）後，只有名單內來源可呼叫，藉此保護金鑰。若要完全對外公開，建議再加上 Cloudflare Turnstile 或登入驗證。

```bash
wrangler pages secret put ALLOWED_AI_ORIGINS --project-name destiny-trading-system
```

## D1 / R2

專用 Cloudflare 資源：

- D1：`dts-config-db`
- R2：`dts-snapshots`
- Worker：`dts-snapshot-worker`

D1 migrations：

```bash
npm run migrate:local
npm run migrate:remote
```

部署：

```bash
npm run deploy:pages
npm run deploy:snapshot
```

R2 key 規則：

- `twse/raw/YYYY/MM/DD/{symbol}.json`
- `scores/YYYY/MM/DD/{profileVersion}.json`
- `backtests/{profileVersion}/{dateRange}.json`

Cron 設定為每日 `07:30 UTC`（台灣時間 15:30）。若帳號已達 Free plan 的 5 個 Cron Triggers 上限，Worker 仍可部署，但 schedule 會被 Cloudflare 拒絕；此時可先由 `/admin` 手動生成快照，或釋放既有 trigger 後重跑 `npm run deploy:snapshot`。

## 後台保護

`/admin` 和 `/api/admin/*` 會檢查 Cloudflare Access 注入的 email/JWT header。請在 Cloudflare Zero Trust 建立 Access application：

- Domain：`destiny-trading-system.pages.dev/admin*`
- Policy：Allow email `f1e2n5g@gmail.com`
- 同樣保護 `/api/admin/*`

本地 `localhost` / `127.0.0.1` 開發會自動放行。

## 私人 CLI 使用

安裝依賴：

```bash
pip install -r requirements.txt
```

建立私人設定：

```bash
cp .env.example .env
cp data/profile.local.example.json data/profile.local.json
```

編輯：

- `.env`：填入 `TELEGRAM_TOKEN`、`TELEGRAM_CHAT_ID`、`PROFILE_PATH`
- `data/profile.local.json`：填入私人八字與持倉

測試模式：

```bash
python main.py --dry-run
```

每日執行（預設依日期自動推算命理，需設定 `SCORE_API_URL` 指向已部署的 `/api/score`）：

```bash
python main.py            # 自動推算今日命理
python main.py --dry-run  # 只印出、不推送
```

手動指定命理參數（專家模式）：

```bash
python main.py --manual \
  --heluo-gua 需 --heluo-yao 3 \
  --qimen-star 天輔 --qimen-door 生門 \
  --jin-suo 2312
```

> 自動推算目前由伺服器端 `/api/score` 提供；未設定 `SCORE_API_URL` 而走本機引擎時，仍會使用預設命理參數。

啟動本機排程：

```bash
python scheduler.py
```

## 決策邏輯

| 等級 | 分數 | 行動 |
|------|------|------|
| A | ≥75 | 可主動開倉 |
| B | 55-74 | 謹慎，維持現倉 |
| C | 35-54 | 觀望，不新開 |
| D | <35 | 強制休息 |

特殊攔截：奇門「天芮 + 死門」雙凶組合會強制壓低到 D 級。

## 下一步

1. 在 Cloudflare Zero Trust 啟用 `/admin` 與 `/api/admin/*` 的 Access policy。
2. 釋放一個既有 Cron Trigger 或升級方案，讓 `dts-snapshot-worker` 的每日排程生效。
3. 若要加入上櫃股票，再補充 OTC endpoint adapter。

## 風險聲明

本系統為個人研究與展示用途，不構成投資建議。期權與股票交易可能損失本金，請確認理解相關風險後再操作。
