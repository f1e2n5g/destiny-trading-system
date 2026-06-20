import { requireAdmin } from '../shared/admin-auth.js';
import { errorJson } from '../shared/http.js';

const html = String.raw;

function page(admin) {
  return html`<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>天樞參數後台</title>
  <style>
    :root { color-scheme: dark; --bg:#0a0e1a; --panel:#111827; --line:#26334f; --gold:#d6ad3a; --text:#e5e7eb; --muted:#94a3b8; --ok:#22c55e; --danger:#ef4444; }
    * { box-sizing: border-box; }
    body { margin:0; font-family: "Segoe UI", "PingFang TC", sans-serif; background:var(--bg); color:var(--text); }
    header { padding:22px 24px; border-bottom:1px solid var(--line); display:flex; justify-content:space-between; gap:16px; align-items:center; }
    h1 { margin:0; font-size:1.25rem; color:var(--gold); letter-spacing:2px; }
    main { max-width:1180px; margin:0 auto; padding:24px; display:grid; grid-template-columns: 340px 1fr; gap:18px; }
    section { background:var(--panel); border:1px solid var(--line); border-radius:8px; padding:16px; }
    h2 { margin:0 0 14px; font-size:.92rem; color:var(--gold); letter-spacing:1px; }
    label { display:block; color:var(--muted); font-size:.78rem; margin:12px 0 5px; }
    input, textarea { width:100%; background:#0f172a; border:1px solid var(--line); color:var(--text); border-radius:6px; padding:9px 10px; font:inherit; }
    textarea { min-height:520px; font-family:Consolas, monospace; font-size:.82rem; line-height:1.45; }
    button { border:0; border-radius:6px; padding:9px 12px; background:#4f46e5; color:white; cursor:pointer; margin-right:8px; }
    button.secondary { background:#334155; }
    button.danger { background:#991b1b; }
    .muted { color:var(--muted); font-size:.8rem; }
    .row { display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; }
    .version { border:1px solid var(--line); border-radius:6px; padding:10px; margin-bottom:8px; }
    .active { border-color:var(--ok); }
    .pos-head, .pos-row { display:grid; grid-template-columns: 1fr 1.3fr 1fr 1.2fr .7fr .9fr auto; gap:8px; align-items:center; }
    .pos-head { font-size:.7rem; color:var(--muted); padding:0 4px 6px; }
    .pos-row { margin-bottom:8px; }
    .pos-row input { padding:7px 8px; font-size:.82rem; }
    .pos-row .rm { background:#991b1b; width:32px; padding:7px 0; margin:0; }
    @media (max-width: 860px) { .pos-head { display:none; } .pos-row { grid-template-columns:1fr 1fr; } }
    pre { white-space:pre-wrap; color:var(--muted); font-size:.82rem; }
    @media (max-width: 860px) { main { grid-template-columns:1fr; } }
  </style>
</head>
<body>
  <header>
    <h1>天樞・流日格局參數後台</h1>
    <div class="muted">Access user: ${admin.email}</div>
  </header>
  <main>
    <section>
      <h2>版本</h2>
      <div id="versions">載入中…</div>
      <button class="secondary" id="refresh">重新載入</button>
      <button id="snapshot">生成今日快照</button>
      <pre id="snapshotResult"></pre>
    </section>
    <section>
      <h2>Active 參數</h2>
      <div class="row">
        <div><label>八字權重</label><input id="w_bazi" type="number" step="0.01"></div>
        <div><label>河洛權重</label><input id="w_heluo" type="number" step="0.01"></div>
        <div><label>奇門權重</label><input id="w_qimen" type="number" step="0.01"></div>
      </div>
      <div class="row">
        <div><label>A 級門檻</label><input id="l_a" type="number" step="1"></div>
        <div><label>B 級門檻</label><input id="l_b" type="number" step="1"></div>
        <div><label>C 級門檻</label><input id="l_c" type="number" step="1"></div>
      </div>
      <label>新版本標籤</label>
      <input id="label" placeholder="例如：2026 Q3 保守版">
      <label>備註</label>
      <input id="notes" placeholder="說明本次調整原因">
      <label>完整 JSON</label>
      <textarea id="config"></textarea>
      <div style="margin-top:12px;">
        <button id="syncFields" class="secondary">將欄位套入 JSON</button>
        <button id="saveDraft">保存新版本</button>
        <button id="saveActive">保存並啟用</button>
      </div>
      <pre id="result"></pre>
    </section>
    <section style="grid-column:1/-1">
      <h2>預設示範倉位（market.defaultPositions）</h2>
      <p class="muted" style="margin:0 0 12px">這裡設定的是公開頁面首次載入時的示範倉位；訪客可在前端自行覆蓋並存於各自瀏覽器。</p>
      <div class="pos-head">
        <span>代號</span><span>名稱</span><span>行權價</span><span>到期日</span><span>口數</span><span>權利金</span><span></span>
      </div>
      <div id="positions"></div>
      <div style="margin-top:12px;">
        <button id="addPos" class="secondary">＋ 新增倉位</button>
        <button id="applyPos" class="secondary">將倉位套入 JSON</button>
        <span class="muted">改完記得按右上「保存並啟用」。</span>
      </div>
    </section>
  </main>
<script>
let activeConfig = null;

function $(id) { return document.getElementById(id); }
function pretty(value) { return JSON.stringify(value, null, 2); }
function level(level) { return activeConfig.levels.find((item) => item.level === level); }

function setFields(config) {
  $('w_bazi').value = config.weights.bazi;
  $('w_heluo').value = config.weights.heluo;
  $('w_qimen').value = config.weights.qimen;
  $('l_a').value = level('A').min;
  $('l_b').value = level('B').min;
  $('l_c').value = level('C').min;
}

function applyFieldsToConfig() {
  activeConfig.weights.bazi = Number($('w_bazi').value);
  activeConfig.weights.heluo = Number($('w_heluo').value);
  activeConfig.weights.qimen = Number($('w_qimen').value);
  level('A').min = Number($('l_a').value);
  level('B').min = Number($('l_b').value);
  level('C').min = Number($('l_c').value);
  applyPositionsToConfig();
  $('config').value = pretty(activeConfig);
}

// ── 倉位編輯 ──
function positionsList() {
  if (!activeConfig.market) activeConfig.market = {};
  if (!Array.isArray(activeConfig.market.defaultPositions)) activeConfig.market.defaultPositions = [];
  return activeConfig.market.defaultPositions;
}
function renderPositions() {
  const rows = positionsList().map((p, i) =>
    '<div class="pos-row">' +
    '<input data-i="' + i + '" data-k="ticker" value="' + (p.ticker || '') + '" placeholder="2330">' +
    '<input data-i="' + i + '" data-k="name" value="' + (p.name || '') + '" placeholder="名稱">' +
    '<input data-i="' + i + '" data-k="strike" value="' + (p.strike ?? '') + '" placeholder="行權價">' +
    '<input data-i="' + i + '" data-k="expiry" value="' + (p.expiry || '') + '" placeholder="2026-05-01" type="date">' +
    '<input data-i="' + i + '" data-k="contracts" value="' + (p.contracts ?? 1) + '" placeholder="口數">' +
    '<input data-i="' + i + '" data-k="premium" value="' + (p.premium ?? '') + '" placeholder="權利金">' +
    '<button class="rm" data-rm="' + i + '">✕</button>' +
    '</div>'
  ).join('');
  $('positions').innerHTML = rows || '<div class="muted">尚無倉位，點「新增倉位」。</div>';
}
function applyPositionsToConfig() {
  const list = positionsList();
  $('positions').querySelectorAll('input[data-i]').forEach((input) => {
    const i = Number(input.dataset.i), k = input.dataset.k;
    if (!list[i]) list[i] = {};
    const numeric = ['strike', 'contracts', 'premium'];
    list[i][k] = numeric.includes(k) ? Number(input.value) : input.value.trim();
  });
}

async function load() {
  const resp = await fetch('/api/admin/profile');
  if (!resp.ok) throw new Error(await resp.text());
  const data = await resp.json();
  activeConfig = data.active.version.config;
  $('config').value = pretty(activeConfig);
  setFields(activeConfig);
  renderPositions();
  $('versions').innerHTML = data.versions.map((version) => {
    const activeClass = version.is_active ? 'active' : '';
    const activeBadge = version.is_active ? '<span style="color:var(--ok)"> active</span>' : '';
    const activateButton = version.is_active ? '' : '<button data-activate="' + version.id + '">啟用</button>';
    return '<div class="version ' + activeClass + '">' +
      '<strong>v' + version.version + '</strong> ' + version.label + activeBadge +
      '<div class="muted">' + (version.created_at || '') + ' ' + (version.created_by || '') + '</div>' +
      '<div class="muted">' + (version.notes || '') + '</div>' +
      activateButton +
      '</div>';
  }).join('');
}

async function save(activate) {
  applyFieldsToConfig();
  const config = JSON.parse($('config').value);
  const resp = await fetch('/api/admin/profile', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      label: $('label').value || undefined,
      notes: $('notes').value || undefined,
      config,
      activate,
    }),
  });
  const data = await resp.json();
  $('result').textContent = pretty(data);
  await load();
}

document.addEventListener('click', async (event) => {
  // 移除倉位列
  const rm = event.target.dataset.rm;
  if (rm !== undefined) {
    applyPositionsToConfig();
    positionsList().splice(Number(rm), 1);
    renderPositions();
    return;
  }
  // 啟用版本
  const id = event.target.dataset.activate;
  if (!id) return;
  const resp = await fetch('/api/admin/profile', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ versionId: id }),
  });
  $('result').textContent = pretty(await resp.json());
  await load();
});

$('addPos').onclick = () => {
  applyPositionsToConfig();
  positionsList().push({ ticker: '', name: '', strike: 0, expiry: '', contracts: 1, premium: 0 });
  renderPositions();
};
$('applyPos').onclick = () => { applyPositionsToConfig(); $('config').value = pretty(activeConfig); };

$('refresh').onclick = () => load().catch((error) => $('result').textContent = error.message);
$('syncFields').onclick = applyFieldsToConfig;
$('saveDraft').onclick = () => save(false).catch((error) => $('result').textContent = error.message);
$('saveActive').onclick = () => save(true).catch((error) => $('result').textContent = error.message);
$('snapshot').onclick = async () => {
  const resp = await fetch('/api/admin/snapshot', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ symbols: ['2330'] }),
  });
  $('snapshotResult').textContent = pretty(await resp.json());
};

load().catch((error) => $('result').textContent = error.message);
</script>
</body>
</html>`;
}

export function onRequestGet(context) {
  try {
    const admin = requireAdmin(context.request, context.env);
    return new Response(page(admin), {
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
      },
    });
  } catch (error) {
    return errorJson(error, 401);
  }
}
