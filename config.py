"""
系統配置管理
從 .env 檔案或環境變數載入敏感設定
"""

import json
import os
from pathlib import Path

BASE_DIR = Path(__file__).parent
DATA_DIR = BASE_DIR / 'data'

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
SCORE_API_URL    = os.getenv('SCORE_API_URL', '')

# ── 展示/私人資金目標 ──
GOAL_CURRENT = float(os.getenv('GOAL_CURRENT', os.getenv('HARBIN_CURRENT', '6647.51')))
GOAL_TARGET  = float(os.getenv('GOAL_TARGET',  os.getenv('HARBIN_TARGET',  '8000.00')))

# Backward-compatible aliases for older local .env files.
HARBIN_CURRENT = GOAL_CURRENT
HARBIN_TARGET = GOAL_TARGET

# ── 讀取倉位設定 ──
def load_profile() -> dict:
    profile_path = os.getenv('PROFILE_PATH')
    if profile_path:
        path = Path(profile_path)
    else:
        local_path = DATA_DIR / 'profile.local.json'
        path = local_path if local_path.exists() else DATA_DIR / 'profile.json'

    with open(path, encoding='utf-8') as f:
        return json.load(f)

PROFILE = load_profile()
