"""
河洛理數流日判斷模組
根據流月卦和流日，輸出操作建議
"""

# 六十四卦能量評分表（交易視角）
GUA_TRADING_SCORE = {
    '乾': 85, '坤': 60, '屯': 45, '蒙': 40,
    '需': 55, '訟': 30, '師': 50, '比': 65,
    '小畜': 70, '履': 60, '泰': 90, '否': 20,
    '同人': 80, '大有': 95, '謙': 65, '豫': 75,
    '隨': 70, '蠱': 35, '臨': 75, '觀': 55,
    '噬嗑': 40, '賁': 60, '剝': 15, '復': 70,
    '無妄': 65, '大畜': 90, '頤': 50, '大過': 30,
    '坎': 25, '離': 80, '咸': 75, '恆': 70,
    '遯': 40, '大壯': 85, '晉': 80, '明夷': 25,
    '家人': 70, '睽': 35, '蹇': 20, '解': 75,
    '損': 45, '益': 85, '夬': 60, '姤': 55,
    '萃': 65, '升': 80, '困': 15, '井': 70,
    '革': 75, '鼎': 50, '震': 70, '艮': 45,
    '漸': 75, '歸妹': 40, '豐': 85, '旅': 50,
    '巽': 60, '兌': 75, '渙': 55, '節': 65,
    '中孚': 80, '小過': 35, '既濟': 70, '未濟': 55,
}

# 各爻位的修正分數
YAO_MODIFIER = {
    1: -10,   # 初爻：起步，謹慎
    2: +15,   # 二爻：中正，吉
    3: -15,   # 三爻：多凶，謹慎
    4: -5,    # 四爻：近君，有壓力
    5: +20,   # 五爻：君位，最吉
    6: -10,   # 上爻：亢極，需收斂
}

# 金鎖銀匙交易傾向
JIN_SUO_TENDENCY = {
    '2361': {
        'key': '風吹海水動，巨蟹四方游',
        'tendency': 'WAIT',
        'score_mod': -5,
        'note': '環境推動，橫向移動，等待時機'
    },
    '2211': {
        'key': '重重又重重，好彈無絃琴',
        'tendency': 'HOLD',
        'score_mod': -10,
        'note': '壓力重疊，有能力但時機未到'
    },
    '2462': {
        'key': '四海塵埃起，隨風蔽九天',
        'tendency': 'STOP',
        'score_mod': -20,
        'note': '環境混濁，視線不清，禁止操作'
    },
    '2312': {
        'key': '將火照明月，浮雲一點無',
        'tendency': 'ACT',
        'score_mod': +20,
        'note': '天空清澈，光明無阻，適合行動'
    },
}

def get_heluo_score(gua_name: str, yao: int, jin_suo: str = '2361') -> dict:
    """
    計算河洛理數能量分數
    gua_name: 卦名（如'需'、'大有'）
    yao: 爻位（1-6）
    jin_suo: 金鎖銀匙代碼
    """
    base = GUA_TRADING_SCORE.get(gua_name, 50)
    yao_mod = YAO_MODIFIER.get(yao, 0)
    
    jin_data = JIN_SUO_TENDENCY.get(jin_suo, {})
    jin_mod = jin_data.get('score_mod', 0)
    tendency = jin_data.get('tendency', 'NEUTRAL')
    jin_note = jin_data.get('note', '')
    
    total = base + yao_mod + jin_mod
    total = max(0, min(100, total))
    
    return {
        'gua': gua_name,
        'yao': yao,
        'gua_score': base,
        'yao_mod': yao_mod,
        'jin_suo': jin_suo,
        'jin_mod': jin_mod,
        'tendency': tendency,
        'jin_note': jin_note,
        'total_score': round(total, 1)
    }