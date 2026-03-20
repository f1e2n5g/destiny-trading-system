"""
命理+市場數據融合模組 v1.1
把命理分數和期權倉位狀態整合成最終建議
改進：讀取 config 中的哈爾濱基金設定、補充 stop-loss 警報
"""

import yfinance as yf
from config import HARBIN_CURRENT, HARBIN_TARGET, PROFILE

def get_market_status(positions: list) -> list:
    """取得所有倉位的即時市場狀態"""
    opts_cfg = PROFILE.get('options', {})
    danger_pct  = opts_cfg.get('danger_pct', 3.0)
    warning_pct = opts_cfg.get('warning_pct', 5.0)
    stop_loss_pct = opts_cfg.get('stop_loss_pct', 50.0)

    result = []
    for pos in positions:
        try:
            stock = yf.Ticker(pos['ticker'])
            price = stock.fast_info['lastPrice']
            pct_from_strike = ((price - pos['strike']) / pos['strike']) * 100

            # 止損評估：當前期權損益估算（簡化）
            premium = pos.get('premium', 0)
            contracts = pos.get('contracts', 1)
            max_loss = premium * contracts * 100
            # 粗估目前損失（若已穿破行權價）
            if pct_from_strike < 0:
                estimated_loss_pct = min(abs(pct_from_strike) * 2, 100)
            else:
                estimated_loss_pct = 0

            if pct_from_strike < 0:
                risk = 'BREACHED'; emoji = '🚨'
            elif pct_from_strike < danger_pct:
                risk = 'DANGER'; emoji = '🚨'
            elif pct_from_strike < warning_pct:
                risk = 'WARNING'; emoji = '⚠️'
            else:
                risk = 'SAFE'; emoji = '✅'

            stop_loss_hit = estimated_loss_pct >= stop_loss_pct

            result.append({
                'ticker': pos['ticker'],
                'type': pos['type'],
                'strike': pos['strike'],
                'expiry': pos['expiry'],
                'contracts': contracts,
                'price': round(price, 2),
                'pct_from_strike': round(pct_from_strike, 2),
                'risk': risk,
                'emoji': emoji,
                'open_income': round(pos.get('open_income', 0), 2),
                'stop_loss_hit': stop_loss_hit,
            })
        except Exception as e:
            result.append({'ticker': pos['ticker'], 'error': str(e)})

    return result


def generate_advice(destiny_score: dict, market_data: list) -> str:
    """
    融合命理分數和市場狀態，生成最終操作建議文字
    """
    level     = destiny_score['level']
    composite = destiny_score['composite_score']
    verdict   = destiny_score['verdict']
    bazi      = destiny_score['breakdown']['bazi']

    has_danger    = any(p.get('risk') in ['DANGER', 'BREACHED'] for p in market_data)
    has_warning   = any(p.get('risk') == 'WARNING' for p in market_data)
    has_stop_loss = any(p.get('stop_loss_hit') for p in market_data)

    lines = []
    lines.append(f"⚔️ 命理分數：{composite}/100 {verdict}")
    if bazi.get('dayun_note'):
        lines.append(f"   {bazi['dayun_note']}")
    lines.append(f"   八字：{bazi['ganzhi']} ｜十神：{bazi['shishen']} ({bazi['score']}分)")
    lines.append("")

    # 止損緊急警報（優先級最高）
    if has_stop_loss:
        lines.append("🆘 【止損警報】倉位損失已達 50% 門檻，立即執行損控平倉！")
        lines.append("")

    # 倉位狀態列表
    for p in market_data:
        if 'error' in p:
            lines.append(f"❓ {p['ticker']} 取價失敗：{p['error']}")
        else:
            sl_tag = " ⛔止損" if p.get('stop_loss_hit') else ""
            lines.append(
                f"{p['emoji']} {p['ticker']} ${p['price']}"
                f" ｜行權${p['strike']}｜距{p['pct_from_strike']:+.1f}%"
                f" ｜到期{p['expiry']}{sl_tag}"
            )
    lines.append("")

    # 決策矩陣
    if level == 'D':
        lines.append("🔴 【命理禁操日 × 強制休息】")
        lines.append("今日命理能量極低，禁止任何操作。")
        if has_danger:
            lines.append("⚠️ 倉位有警訊但今日禁操，明日優先處理。")

    elif level == 'C' and has_danger:
        lines.append("🟠 【命理觀望日 × 倉位警訊】")
        lines.append("僅允許損控性平倉，不開新倉。")

    elif level in ['A', 'B'] and has_danger:
        lines.append("🟡 【命理可操作 × 危險倉位待處理】")
        lines.append("先 Rolling 或平倉危險部位，再評估新機會。")

    elif level == 'A' and not has_danger:
        lines.append("🟢 【命理強力操作日 × 倉位全安全】")
        lines.append("可主動評估新 Sell Put，FOMC/財報前仍需確認。")

    elif level == 'B' and not has_danger:
        lines.append("🟡 【命理謹慎操作日 × 倉位安全】")
        lines.append("維持現有倉位，等待更佳命理窗口。")

    # 哈爾濱基金進度（從 config 讀取，不再硬碼）
    harbin_pct = HARBIN_CURRENT / HARBIN_TARGET * 100
    remaining  = HARBIN_TARGET - HARBIN_CURRENT
    lines.append("")
    lines.append(
        f"🏠 哈爾濱基金：{HARBIN_CURRENT:.0f}/{HARBIN_TARGET:.0f} "
        f"({harbin_pct:.1f}%) ｜還差 ${remaining:.2f}"
    )

    return "\n".join(lines)