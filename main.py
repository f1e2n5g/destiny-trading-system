"""
DESTINY TRADING SYSTEM v1.1
命理量化交易輔助系統 · 主程式
改進：Telegram 憑證從 .env 讀取，命理資料支援 CLI 參數覆蓋
"""

import argparse
import requests
import sys
from datetime import date, datetime
from engine.scorer import get_daily_score
from engine.fusion import get_market_status, generate_advice
from config import TELEGRAM_TOKEN, TELEGRAM_CHAT_ID, SCORE_API_URL, PROFILE

for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, 'reconfigure'):
        try:
            stream.reconfigure(encoding='utf-8')
        except Exception:
            pass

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

def fetch_server_score(today: date, meta: dict | None) -> dict:
    """從 Cloudflare Pages score API 取得與網站一致的評分。

    meta 為 None 時不帶任何命理參數，由伺服器「依日期自動推算」，
    讓不懂命理的人也能直接拿到當日評分。
    """
    params = {'date': today.strftime('%Y-%m-%d')}
    if meta:
        params.update({
            'heluo_gua': meta['heluo_gua'],
            'heluo_yao': meta['heluo_yao'],
            'qimen_star': meta['qimen_star'],
            'qimen_door': meta['qimen_door'],
            'jin_suo': meta.get('jin_suo', '2361'),
        })
    resp = requests.get(SCORE_API_URL, params=params, timeout=15)
    resp.raise_for_status()
    data = resp.json()
    return data['score']

def run_daily_report(meta: dict | None = None, dry_run: bool = False) -> tuple:
    today = date.today()

    if SCORE_API_URL:
        # meta=None → 伺服器依日期自動推算（推薦給非命理使用者）
        score = fetch_server_score(today, meta)
    else:
        # 本機引擎尚未支援自動推算，沿用預設命理參數
        meta = meta or DEFAULT_META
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
    parser.add_argument('--manual', action='store_true',
                        help='手動指定命理參數（預設依日期自動推算）')
    parser.add_argument('--heluo-gua',  default=DEFAULT_META['heluo_gua'])
    parser.add_argument('--heluo-yao',  type=int, default=DEFAULT_META['heluo_yao'])
    parser.add_argument('--qimen-star', default=DEFAULT_META['qimen_star'])
    parser.add_argument('--qimen-door', default=DEFAULT_META['qimen_door'])
    parser.add_argument('--jin-suo',    default=DEFAULT_META['jin_suo'])
    return parser.parse_args()

if __name__ == '__main__':
    args = _parse_args()
    # 預設 meta=None → 依日期自動推算；加 --manual 或任何命理旗標才手動指定
    manual_flags = {'--heluo-gua', '--heluo-yao', '--qimen-star', '--qimen-door', '--jin-suo'}
    used_manual = args.manual or any(flag in sys.argv for flag in manual_flags)
    meta = None
    if used_manual:
        meta = {
            'heluo_gua':  args.heluo_gua,
            'heluo_yao':  args.heluo_yao,
            'qimen_star': args.qimen_star,
            'qimen_door': args.qimen_door,
            'jin_suo':    args.jin_suo,
        }
    print("🔥 DESTINY TRADING SYSTEM v1.1 啟動...")
    run_daily_report(meta=meta, dry_run=args.dry_run)
