# 部落格展示素材：天樞・每日交易運勢

專案連結：[https://destiny-trading-system.pages.dev](https://destiny-trading-system.pages.dev)

圖標：`/web/dubhe-icon.svg`

## 一句話介紹

天樞是一個把八字、河洛理數、奇門遁甲與即時股價風控結合起來的每日交易紀律輔助系統。

## 短版介紹

天樞不是用命理預測股價，而是把「今天適不適合出手」變成一個可視化的風控儀表板。系統會依日期自動推算流日格局，整合個人氣場、大環境與出手時機，並搭配臺股／美股／期權報價與倉位風險，給出 A 到 D 的操作等級與白話建議。

## 長版介紹

天樞是一個命理量化交易輔助系統，設計核心是：市場價格交給市場資料，人的操作節奏交給紀律管理。

在這個系統裡，八字代表個人當日狀態，河洛理數代表流日格局，奇門遁甲代表出手時機。系統會把這三個面向轉換成分數，再融合即時報價、履約價距離、倉位風險與資金目標，產生每日操作建議。

它的定位不是投資建議，也不是算命式預言，而是一個幫助自己降低衝動交易、維持紀律、記錄市場與自身狀態的實驗型工具。對不懂命理的人，可以直接選日期看白話結論；懂命理的人，也能進入專家模式調整流日卦、奇門星門與其他參數。

## 展示重點

- 日期一選，即可得到今日交易狀態評分。
- 支援臺股 TWSE 即時報價，也保留美股與期權資料擴充方向。
- 使用 Cloudflare Pages、Functions、D1、R2 部署。
- D1 保存可版本化的評分參數，R2 保存每日快照與原始資料。
- 後台可調整流日格局參數，讓模型能持續迭代。
- MiniMax AI 會把命理與交易術語翻成比較好懂的白話解讀。

## 建議部落格卡片文案

**標題**：天樞・每日交易運勢

**副標**：命理 × 股價 × 期權風控的交易紀律儀表板

**描述**：  
把八字、河洛、奇門與即時報價整合成每日操作分數。它不預測股價，而是提醒我今天該積極、觀望，還是休息。

**按鈕文字**：查看線上展示

**連結**：`https://destiny-trading-system.pages.dev`

## 可嵌入 HTML 卡片

```html
<a class="project-card" href="https://destiny-trading-system.pages.dev" target="_blank" rel="noopener">
  <img src="/assets/dubhe-icon.svg" alt="天樞 icon" class="project-card__icon">
  <div>
    <h3>天樞・每日交易運勢</h3>
    <p>命理 × 股價 × 期權風控的交易紀律儀表板。不預測股價，而是提醒今天該積極、觀望，還是休息。</p>
    <span>查看線上展示 →</span>
  </div>
</a>
```

```css
.project-card {
  display: flex;
  gap: 16px;
  align-items: center;
  padding: 18px;
  border: 1px solid rgba(212, 175, 55, 0.28);
  border-radius: 16px;
  color: #e8eefc;
  background: linear-gradient(135deg, #0b1224, #111a2e);
  text-decoration: none;
}
.project-card__icon {
  width: 72px;
  height: 72px;
  border-radius: 18px;
  flex: 0 0 auto;
}
.project-card h3 {
  margin: 0 0 6px;
  color: #f5d76e;
}
.project-card p {
  margin: 0 0 8px;
  color: #a7b2cf;
  line-height: 1.55;
}
.project-card span {
  color: #d4af37;
  font-weight: 700;
}
```

## 備註

本系統為個人研究與展示用途，不構成投資建議。
