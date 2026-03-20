"""
奇門遁甲值符值使模組
計算當日宮位能量，輸出操盤建議
"""

# 九星交易評分
JIUXING_SCORE = {
    '天蓬': 40,  # 貪狼，投機性強，謹慎
    '天芮': 20,  # 病符，不利，避免操作
    '天沖': 65,  # 行動力強，可小操作
    '天輔': 85,  # 文昌才能，適合分析決策
    '天禽': 60,  # 中宮，穩健
    '天心': 80,  # 吉星，有利
    '天柱': 30,  # 破壞，謹慎
    '天任': 70,  # 穩健積累，適合持倉
    '天英': 75,  # 光明，適合行動
}

# 八門交易評分
BAMEN_SCORE = {
    '休門': 55,   # 休息，不宜主動
    '生門': 90,   # 最吉，開倉好時機
    '傷門': 40,   # 傷害，謹慎
    '杜門': 20,   # 閉塞，不宜操作
    '景門': 70,   # 文書，適合分析
    '死門': 10,   # 最凶，禁止操作
    '驚門': 35,   # 驚嚇，波動大
    '開門': 85,   # 吉門，適合開始新操作
}

def get_qimen_score(star: str, door: str) -> dict:
    """計算奇門遁甲能量分數"""
    star_score = JIUXING_SCORE.get(star, 50)
    door_score = BAMEN_SCORE.get(door, 50)
    
    # 加權平均（門的權重略高）
    total = star_score * 0.45 + door_score * 0.55
    
    # 特殊組合加成
    bonus = 0
    combo_note = ''
    if star == '天輔' and door == '生門':
        bonus = +15
        combo_note = '天輔+生門：才能展現，最佳開倉組合'
    elif star == '天芮' and door == '死門':
        bonus = -20
        combo_note = '天芮+死門：雙凶疊加，絕對禁止操作'
    elif star == '天任' and door == '開門':
        bonus = +10
        combo_note = '天任+開門：穩健開始，適合月選開倉'
    
    total = max(0, min(100, total + bonus))
    
    return {
        'star': star,
        'door': door,
        'star_score': star_score,
        'door_score': door_score,
        'bonus': bonus,
        'combo_note': combo_note,
        'total_score': round(total, 1)
    }