"""
定時任務排程 v1.1
每日自動推送命理交易報告
使用 tmux：Ctrl+B 再按 D 背景掛起
"""

import schedule
import time
import logging
from pathlib import Path
from main import run_daily_report

OUTPUT_DIR = Path('output')
OUTPUT_DIR.mkdir(exist_ok=True)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(message)s',
    handlers=[
        logging.FileHandler(OUTPUT_DIR / 'scheduler.log', encoding='utf-8'),
        logging.StreamHandler()
    ]
)

def _job():
    try:
        logging.info("⏰ 執行定時任務...")
        run_daily_report()
    except Exception as e:
        logging.error(f"排程任務失敗：{e}")

# 台灣時間排程（UTC+8，請依伺服器時區調整）
schedule.every().day.at("09:00").do(_job)   # 早安簡報
schedule.every().day.at("21:00").do(_job)   # 美股開盤前
schedule.every().day.at("05:00").do(_job)   # 美股收盤後

logging.info("✅ 天樞排程器啟動（09:00 / 21:00 / 05:00）")
logging.info("📌 使用 tmux：Ctrl+B 再按 D 背景掛起")

while True:
    schedule.run_pending()
    time.sleep(30)  # 縮短至 30 秒，避免誤差跨分鐘
