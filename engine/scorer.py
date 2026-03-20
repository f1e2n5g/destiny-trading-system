"""
多系統融合評分引擎 v1.1
整合所有命理系統，輸出最終決策分數
修正：權重加總正規化，避免分母錯誤
"""

from core.bazi import calc_day_energy
from core.heluo import get_heluo_score
from core.qimen import get_qimen_score

# 各系統有效權重（僅列入已實作的系統）
WEIGHTS = {
    'bazi':  0.40,   # 八字（最個人化）
    'heluo': 0.35,   # 河洛理數
    'qimen': 0.25,   # 奇門遁甲
}

def get_daily_score(
    year: int, month: int, day: int,
    heluo_gua: str, heluo_yao: int,
    qimen_star: str, qimen_door: str,
    jin_suo: str = '2361',
    manual_notes: str = ''
) -> dict:
    """
    計算當日綜合命理分數（權重正規化版）
    回傳完整分析報告
    """
    bazi_result  = calc_day_energy(year, month, day)
    heluo_result = get_heluo_score(heluo_gua, heluo_yao, jin_suo)
    qimen_result = get_qimen_score(qimen_star, qimen_door)

    total_weight = sum(WEIGHTS.values())
    composite = (
        bazi_result['score']        * WEIGHTS['bazi'] +
        heluo_result['total_score'] * WEIGHTS['heluo'] +
        qimen_result['total_score'] * WEIGHTS['qimen']
    ) / total_weight

    # 奇門死門/天芮雙凶強制攔截
    qimen_veto = (
        qimen_result['star'] == '天芮' and qimen_result['door'] == '死門'
    )

    if qimen_veto:
        composite = min(composite, 25)

    if composite >= 75:
        level = 'A'; verdict = '🟢 強力建議操作日'
        action = '可主動評估開倉或調倉'
    elif composite >= 55:
        level = 'B'; verdict = '🟡 可操作但需謹慎'
        action = '維持既有計劃，不臨時起意'
    elif composite >= 35:
        level = 'C'; verdict = '🟠 建議觀望'
        action = '只監控不操作，記錄市場動態'
    else:
        level = 'D'; verdict = '🔴 禁止操作日'
        action = '強制休息，遠離盤面'

    return {
        'date': f"{year}/{month:02d}/{day:02d}",
        'composite_score': round(composite, 1),
        'level': level,
        'verdict': verdict,
        'action': action,
        'qimen_veto': qimen_veto,
        'breakdown': {
            'bazi':  bazi_result,
            'heluo': heluo_result,
            'qimen': qimen_result,
        },
        'manual_notes': manual_notes
    }