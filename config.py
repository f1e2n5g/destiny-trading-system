"""
系統配置管理
從 .env 檔案或環境變數載入敏感設定
"""

import os
import json
from pathlib import Path

BASE_DIR = Path(__file__).parent

# ── 嘗試載入 .env ──
env_path = BASE_DIR / '.env'
if env_path.exists():
    with open(env_path) as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith('#') and '=' in line:
                k, v = line.split('=', 1)
                os.environ.setdefault(k.strip(), v.strip())

# ── Telegram ──
TELEGRAM_TOKEN   = os.getenv('TELEGRAM_TOKEN', '')
TELEGRAM_CHAT_ID = os.getenv('TELEGRAM_CHAT_ID', '')

# ── 哈爾濱基金目標 ──
HARBIN_CURRENT = float(os.getenv('HARBIN_CURRENT', '6647.51'))
HARBIN_TARGET  = float(os.getenv('HARBIN_TARGET',  '8000.00'))

# ── 讀取倉位設定 ──
def load_profile() -> dict:
    with open(BASE_DIR / 'data' / 'profile.json', encoding='utf-8') as f:
        return json.load(f)

PROFILE = load_profile()
