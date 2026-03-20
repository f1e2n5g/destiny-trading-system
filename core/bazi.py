"""
八字能量計算模組 v1.1
計算當日干支與日主的關係，輸出能量分數
新增：大運不利期警告（2025-2031 水地比）
"""

from datetime import date

# 天干地支基礎資料
TIANGAN = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸']
DIZHI   = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥']

# 五行對應
WUXING = {
    '甲':'木','乙':'木','丙':'火','丁':'火','戊':'土',
    '己':'土','庚':'金','辛':'金','壬':'水','癸':'水'
}

# 十神對照（以丁火日主為基準）
SHISHEN_DING = {
    '甲':'正印','乙':'偏印','丙':'劫財','丁':'比肩',
    '戊':'傷官','己':'食神','庚':'正財','辛':'偏財',
    '壬':'正官','癸':'七殺'
}

# 各十神對交易決策的影響分數
SHISHEN_SCORE = {
    '比肩': +10,   # 自我強化，適合堅持
    '劫財': +5,    # 競爭，小心但可操作
    '食神': +15,   # 創意輸出，適合主動操作
    '傷官': +8,    # 大膽但衝動，需要節制
    '偏財': +20,   # 偏財運，適合期權收租
    '正財': +15,   # 正財運，適合穩健操作
    '七殺': -15,   # 壓力大，被剋制，避免冒進
    '正官': -5,    # 規範約束，謹慎操作
    '偏印': +12,   # 直覺強，適合觀察等待
    '正印': +18,   # 貴人助力，適合持倉
}

# 大運週期設定（丁火日主歷史大運）
DAYUN_PERIODS = [
    {'name': '水地比', 'start': 2025, 'end': 2031, 'modifier': -8,
     'note': '⚠️ 大運行水，丁火受剋，整體風控降一級，嚴控部位'},
]

def get_active_dayun(year: int) -> dict | None:
    for d in DAYUN_PERIODS:
        if d['start'] <= year <= d['end']:
            return d
    return None

def get_ganzhi_index(year: int, month: int, day: int) -> tuple:
    """計算某日干支（以 2000/01/07 甲子日為基準）"""
    base = date(2000, 1, 7)
    target = date(year, month, day)
    diff = (target - base).days
    gz_index = diff % 60
    return TIANGAN[gz_index % 10], DIZHI[gz_index % 12]

def calc_day_energy(year: int, month: int, day: int, day_master: str = '丁') -> dict:
    """
    計算當日能量分數（含大運調整）
    回傳 0-100 分數及完整分析
    """
    tg, dz = get_ganzhi_index(year, month, day)
    shishen = SHISHEN_DING.get(tg, '未知')
    base_score = SHISHEN_SCORE.get(shishen, 0)

    CANG_GAN = {
        '子': ['壬'], '丑': ['己','癸','辛'],
        '寅': ['甲','丙','戊'], '卯': ['乙'],
        '辰': ['戊','乙','癸'], '巳': ['丙','庚','戊'],
        '午': ['丁','己'], '未': ['己','丁','乙'],
        '申': ['庚','壬','戊'], '酉': ['辛'],
        '戌': ['戊','辛','丁'], '亥': ['壬','甲']
    }
    hidden_bonus = 0
    hidden_details = []
    for hidden in CANG_GAN.get(dz, []):
        ss = SHISHEN_DING.get(hidden, '')
        bonus = SHISHEN_SCORE.get(ss, 0) * 0.3
        hidden_bonus += bonus
        if ss:
            hidden_details.append(f"{hidden}({ss})")

    # 大運修正
    dayun = get_active_dayun(year)
    dayun_mod = dayun['modifier'] if dayun else 0
    dayun_note = dayun['note'] if dayun else ''

    total = max(0, min(100, 50 + base_score + hidden_bonus + dayun_mod))

    if total >= 70:
        status = "🟢 適合操作"
        action = "可主動評估新倉或調倉"
    elif total >= 40:
        status = "🟡 謹慎觀望"
        action = "維持現有倉位，不新開倉"
    else:
        status = "🔴 禁止衝動"
        action = "只觀察，不操作，做記錄"

    return {
        'date': f"{year}/{month:02d}/{day:02d}",
        'ganzhi': f"{tg}{dz}",
        'tiangan': tg,
        'dizhi': dz,
        'shishen': shishen,
        'hidden': hidden_details,
        'dayun_mod': dayun_mod,
        'dayun_note': dayun_note,
        'score': round(total, 1),
        'status': status,
        'action': action,
        'wuxing': WUXING.get(tg, '未知')
    }