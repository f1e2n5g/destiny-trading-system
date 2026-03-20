"""
DESTINY TRADING SYSTEM v1.1
命理量化交易輔助系統 · 主程式
改進：Telegram 憑證從 .env 讀取，命理資料支援 CLI 參數覆蓋
"""

import argparse
import requests
from datetime import date, datetime
from engine.scorer import get_daily_score
from engine.fusion import get_market_status, generate_advice
from config import TELEGRAM_TOKEN, TELEGRAM_CHAT_ID, PROFILE

# ── 今日命理資料預設值（每日可用 --meta 參數覆蓋）──
DEFAULT_META = {
    'heluo_gua':  '需',
    'heluo_yao':  3,
    'qimen_star': '天芮',
    'qimen_door': '杜門',
    'jin_suo':    '2361',
}

def send_telegram(msg: str) -> bool:
    """推送報告到 Telegram，回傳是否成功"""
    if not TELEGRAM_TOKEN or TELEGRAM_TOKEN == 'your_bot_token_here':
        print("⚠️  Telegram Token 未設定，跳過推送（請編輯 .env）")
        return False
    try:
        url = f"https://api.telegram.org/bot{TELEGRAM_TOKEN}/sendMessage"
        resp = requests.post(url, data={
            'chat_id': TELEGRAM_CHAT_ID,
            'text': msg,
            'parse_mode': 'HTML'
        }, timeout=10)
        return resp.ok
    except Exception as e:
        print(f"⚠️  Telegram 推送失敗：{e}")
        return False

def run_daily_report(meta: dict | None = None, dry_run: bool = False) -> tuple:
    today = date.today()
    meta  = meta or DEFAULT_META

    score = get_daily_score(
        today.year, today.month, today.day,
        meta['heluo_gua'],
        meta['heluo_yao'],
        meta['qimen_star'],
        meta['qimen_door'],
        meta.get('jin_suo', '2361')
    )

    positions = PROFILE['options']['positions']
    market    = get_market_status(positions)
    advice    = generate_advice(score, market)

    now = datetime.now().strftime('%Y/%m/%d %H:%M')
    header = (
        f"⚔️ <b>天樞・命理交易系統日報</b>\n"
        f"🕐 {now}\n{'─' * 30}\n"
    )

    # 奇門否決警示
    if score.get('qimen_veto'):
        header += "🚫 <b>奇門雙凶否決：天芮+死門，今日禁操！</b>\n"

    full_report = header + advice

    print(full_report)
    if not dry_run:
        send_telegram(full_report)

    return score, market

def _parse_args():
    parser = argparse.ArgumentParser(description='天樞命理交易系統')
    parser.add_argument('--dry-run', action='store_true',
                        help='只印出報告，不推送 Telegram')
    parser.add_argument('--heluo-gua',  default=DEFAULT_META['heluo_gua'])
    parser.add_argument('--heluo-yao',  type=int, default=DEFAULT_META['heluo_yao'])
    parser.add_argument('--qimen-star', default=DEFAULT_META['qimen_star'])
    parser.add_argument('--qimen-door', default=DEFAULT_META['qimen_door'])
    parser.add_argument('--jin-suo',    default=DEFAULT_META['jin_suo'])
    return parser.parse_args()

if __name__ == '__main__':
    args = _parse_args()
    meta = {
        'heluo_gua':  args.heluo_gua,
        'heluo_yao':  args.heluo_yao,
        'qimen_star': args.qimen_star,
        'qimen_door': args.qimen_door,
        'jin_suo':    args.jin_suo,
    }
    print("🔥 DESTINY TRADING SYSTEM v1.1 啟動...")
    run_daily_report(meta=meta, dry_run=args.dry_run)