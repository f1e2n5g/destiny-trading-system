import { json, errorJson } from '../../shared/http.js';
import { rateLimit, clientIp } from '../../shared/ratelimit.js';

// AI 解答：用 MiniMax 把「命理交易系統」的結論翻成白話、回答使用者問題。
// 金鑰只存在伺服器端（Cloudflare Pages secret: MINIMAX_API_KEY），前端永遠不接觸。

const DEFAULT_BASE = 'https://api.minimaxi.com/v1';
const DEFAULT_MODEL = 'MiniMax-M3';
const MAX_QUESTION_LEN = 600;

const SYSTEM_PROMPT = `你是「天樞・命理交易系統」的友善 AI 助理，服務對象是「完全不懂八字命理」的一般投資人。

你的任務：
1. 用「白話、繁體中文」解釋系統今天的結論，以及任何交易或命理名詞（例如 Sell Put、行權價、Rolling、八字、河洛、奇門）。
2. 回答要簡短、好懂，盡量在 4 句內講完重點，可用簡單比喻與少量 emoji。
3. 緊扣下方提供的「今日狀態」資料來回答；若資料沒有的就照常識說明，不要亂編數字。

重要界線：
- 這是「操作紀律輔助工具」，命理只用來抓「時機與人性」，不預測絕對股價。
- 絕不保證獲利、不給「保證賺」的字眼、不預測明確點位。
- 一律提醒這不構成投資建議、交易有風險。語氣務必溫和、務實。`;

function buildContextText(ctx = {}) {
  if (!ctx || typeof ctx !== 'object') return '（無今日資料）';
  const lines = [];
  if (ctx.date) lines.push(`日期：${ctx.date}`);
  if (ctx.composite != null) lines.push(`綜合分數：${ctx.composite}/100（等級 ${ctx.level || '?'}）`);
  if (ctx.headline) lines.push(`系統結論：${ctx.headline}`);
  if (ctx.todo) lines.push(`建議動作：${ctx.todo}`);
  if (Array.isArray(ctx.reasons) && ctx.reasons.length) {
    lines.push('三大面向：' + ctx.reasons.map((r) => `${r.label}=${r.level}（${r.text}）`).join('；'));
  }
  if (Array.isArray(ctx.riskNotes) && ctx.riskNotes.length) {
    lines.push('風險提醒：' + ctx.riskNotes.join('；'));
  }
  if (ctx.meta) {
    const m = ctx.meta;
    lines.push(`命理參數（自動推算）：八字 ${m.ganzhi || '?'}、河洛 ${m.gua || '?'}卦${m.yao ? '第' + m.yao + '爻' : ''}、奇門 ${m.star || '?'}/${m.door || '?'}`);
    if (m.dayMaster) lines.push(`日主：${m.dayMaster}（${m.personalChart ? '使用者本人命盤' : '系統預設命盤'}）`);
  }
  if (ctx.chart) {
    const c = ctx.chart;
    lines.push(`使用者命盤：日主${c.dayMaster || '?'}、喜用神${(c.favorable || []).join('/') || '—'}、忌神${(c.unfavorable || []).join('/') || '—'}${c.summary ? '。' + c.summary : ''}`);
  }
  if (Array.isArray(ctx.positions) && ctx.positions.length) {
    lines.push('目前倉位：' + ctx.positions.map((p) =>
      `${p.market || ''} ${p.ticker}${p.name ? '(' + p.name + ')' : ''} 現價約${p.price ?? '未知'}` +
      `${p.plPct != null ? '、損益' + p.plPct + '%' : ''}、狀態${p.risk}`).join('；'));
  }
  return lines.length ? lines.join('\n') : '（無今日資料）';
}

// 預設開放跨域，方便預覽／CodePen 等外部頁面使用。
// 若設定 env.ALLOWED_AI_ORIGINS（逗號分隔），則只允許名單內的來源呼叫，藉此鎖定金鑰。
function originAllowed(request, env) {
  const allow = String(env.ALLOWED_AI_ORIGINS || '').trim();
  if (!allow) return true; // 未設定 = 全部放行（搭配長度/額度上限）
  const origin = request.headers.get('origin');
  if (!origin) return true; // 非瀏覽器來源（curl 等）無法用 Origin 擋，交給上限把關
  const list = allow.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  try {
    const reqHost = new URL(request.url).host.toLowerCase();
    const originHost = new URL(origin).host.toLowerCase();
    if (originHost === reqHost) return true;
    if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(originHost)) return true;
    return list.includes(origin.toLowerCase()) || list.includes(originHost);
  } catch (_) {
    return false;
  }
}

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400',
};

// CORS 預檢：永遠回 204，讓瀏覽器接著送出真正的 POST（由 POST 決定放行或 403）
export function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestPost(context) {
  try {
    const { request, env } = context;

    if (!originAllowed(request, env)) {
      return json({ error: '此來源未獲授權呼叫 AI 端點。' }, { status: 403 });
    }
    if (!env.MINIMAX_API_KEY) {
      return json({ error: 'AI 功能尚未設定（缺少 MINIMAX_API_KEY）。' }, { status: 503 });
    }

    const rl = rateLimit(`ask:${clientIp(request)}`, 15, 60_000);
    if (!rl.ok) {
      return json({ error: `問太快了，請 ${rl.retryAfter} 秒後再試。` }, { status: 429, headers: { 'retry-after': String(rl.retryAfter) } });
    }

    const body = await request.json().catch(() => ({}));
    const question = String(body.question || '').trim().slice(0, MAX_QUESTION_LEN);
    if (!question) {
      return json({ error: '請輸入問題。' }, { status: 400 });
    }

    const base = (env.MINIMAX_BASE_URL || DEFAULT_BASE).replace(/\/+$/, '');
    const model = env.MINIMAX_MODEL || DEFAULT_MODEL;

    const payload = {
      model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `【今日狀態】\n${buildContextText(body.context)}\n\n【我的問題】\n${question}` },
      ],
      max_tokens: 3000,
      temperature: 0.7,
      top_p: 0.95,
    };

    const resp = await fetch(`${base}/text/chatcompletion_v2`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.MINIMAX_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await resp.json().catch(() => null);
    if (!resp.ok || !data) {
      return json({ error: `AI 服務暫時無法回應（${resp.status}）。` }, { status: 502 });
    }
    if (data.base_resp && data.base_resp.status_code !== 0) {
      return json({ error: `AI 服務錯誤：${data.base_resp.status_msg || data.base_resp.status_code}` }, { status: 502 });
    }

    const answer = (data.choices && data.choices[0] && data.choices[0].message
      && data.choices[0].message.content || '').trim();
    if (!answer) {
      return json({ error: 'AI 沒有產生回應，請換個問法再試一次。' }, { status: 502 });
    }

    return json({ answer, model }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    return errorJson(error);
  }
}
