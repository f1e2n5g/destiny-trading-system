import { json, errorJson } from '../../shared/http.js';
import { rateLimit, clientIp } from '../../shared/ratelimit.js';

// 解析使用者貼上的「命盤 / 生辰」文字，用 MiniMax 萃取出結構化八字資料，
// 供評分系統以「使用者本人的命盤」進行個人化分析。
const DEFAULT_BASE = 'https://api.minimaxi.com/v1';
const DEFAULT_MODEL = 'MiniMax-M3';
const MAX_INPUT_LEN = 4000;
const VALID_GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ELEMENTS = ['木', '火', '土', '金', '水'];

const SYSTEM_PROMPT = `你是專業的八字命理師。使用者會貼上他的命盤、四柱或出生年月日時。
請判讀並「只輸出一個 JSON 物件」，不要任何多餘文字或 markdown。

JSON 欄位：
{
  "day_master": "日主天干，必須是 甲乙丙丁戊己庚辛壬癸 其中一個字",
  "day_master_element": "日主五行（木火土金水）",
  "strength": "身強 或 身弱 或 中和",
  "favorable": ["喜用神五行，1~3 個，元素只能是 木火土金水"],
  "unfavorable": ["忌神五行，0~2 個，元素只能是 木火土金水"],
  "summary": "用白話繁體中文 2~3 句總結此命盤的特性與用神方向"
}

規則：
- 若使用者只給出生年月日時，請依此推算日主與用神。
- 若資訊不足以判斷日主，day_master 回空字串 ""，並在 summary 說明還需要什麼資訊。
- favorable / unfavorable 內只能是「木火土金水」單字，不要寫「正官」等十神。`;

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400',
};

export function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

function extractJson(text) {
  if (!text) return null;
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch (_) {
    return null;
  }
}

export async function onRequestPost(context) {
  try {
    const { request, env } = context;
    if (!env.MINIMAX_API_KEY) {
      return json({ error: 'AI 功能尚未設定（缺少 MINIMAX_API_KEY）。' }, { status: 503 });
    }

    // 命盤解析很貴（約 8000 tokens / 70 秒），限制較嚴
    const rl = rateLimit(`chart:${clientIp(request)}`, 5, 600_000);
    if (!rl.ok) {
      return json({ error: `命盤解析較耗資源，請 ${rl.retryAfter} 秒後再試。` }, { status: 429, headers: { 'retry-after': String(rl.retryAfter) } });
    }

    const body = await request.json().catch(() => ({}));
    const chartText = String(body.chart || '').trim().slice(0, MAX_INPUT_LEN);
    if (!chartText) return json({ error: '請貼上你的命盤或出生年月日時。' }, { status: 400 });

    const base = (env.MINIMAX_BASE_URL || DEFAULT_BASE).replace(/\/+$/, '');
    const model = env.MINIMAX_MODEL || DEFAULT_MODEL;

    const resp = await fetch(`${base}/text/chatcompletion_v2`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.MINIMAX_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: chartText },
        ],
        max_tokens: 8000, // M3 需要逐步排盤，保留足夠 token 給推理＋輸出
        temperature: 0.3,
      }),
    });

    const data = await resp.json().catch(() => null);
    if (!resp.ok || !data) return json({ error: `AI 服務暫時無法回應（${resp.status}）。` }, { status: 502 });
    if (data.base_resp && data.base_resp.status_code !== 0) {
      return json({ error: `AI 服務錯誤：${data.base_resp.status_msg || data.base_resp.status_code}` }, { status: 502 });
    }

    const content = data.choices?.[0]?.message?.content || '';
    const parsed = extractJson(content);
    if (!parsed) return json({ error: 'AI 回傳格式無法解析，請換個方式描述你的命盤。' }, { status: 502 });

    const dayMaster = String(parsed.day_master || '').trim();
    if (!VALID_GAN.includes(dayMaster)) {
      return json({
        error: parsed.summary || '無法從你的描述判斷日主，請提供更完整的八字或出生年月日時（含時辰）。',
        need_more: true,
      }, { status: 422 });
    }

    const cleanEls = (arr) => (Array.isArray(arr) ? arr : []).map((s) => String(s).trim()).filter((s) => ELEMENTS.includes(s));
    const profile = {
      day_master: dayMaster,
      element: ELEMENTS.includes(parsed.day_master_element) ? parsed.day_master_element : '',
      strength: String(parsed.strength || '').trim(),
      favorable: cleanEls(parsed.favorable),
      unfavorable: cleanEls(parsed.unfavorable),
      summary: String(parsed.summary || '').trim(),
    };

    return json({ profile, model }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    return errorJson(error);
  }
}
