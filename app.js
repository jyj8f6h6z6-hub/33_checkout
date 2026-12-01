'use strict';

const TITLE = '【33.58.93.94會場使用後離場檢查】';
const DEFAULT_UNIT = '文二學生專項';
const DEFAULT_PURPOSE = '禱告聚會';
const STATE_KEY = 'checkout-state-v1';
const LEADER_KEY = 'checkout-leader';
const STATE_MAX_AGE = 12 * 60 * 60 * 1000; // 填到一半離開，12 小時內回來會保留

const SECTIONS = {
  big: {
    title: '一、大會場（前）',
    items: [
      '電燈關閉',
      '水冷式落地箱型機關閉',
      '大會場抽排風開關關閉',
      '麥克風W1、W2收納',
      'B1大會場門外燈關閉',
      'B1往1F樓梯燈關閉',
      '1F外招牌燈關閉',
      '大會場門關好',
      '大會場電動鐵捲門拉下',
    ],
  },
  small: {
    title: '二、小會場（後）',
    items: [
      '電燈關閉',
      '水冷式落地箱型機關閉',
      '小會場抽排風開關關閉',
      '麥克風W3、W4收納',
      '小會場門關好',
      '小會場外通往一樓的門關好',
    ],
  },
  last: {
    title: '三、最後離開者',
    hint: '（確認大、小會場都已結束）',
    items: [
      '男、女廁洗手台水龍頭關緊',
      '電器室機櫃電源關閉（含大、小會場麥克風）',
      '電盤空調冷卻水塔開關、風扇開關關閉',
    ],
  },
};

const VENUE_NAME = { big: '大會場', small: '小會場' };
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

const $ = (id) => document.getElementById(id);
const checked = new Set();

function radio(name) {
  const el = document.querySelector(`input[name="${name}"]:checked`);
  return el ? el.value : '';
}

function setRadio(name, value) {
  const el = document.querySelector(`input[name="${name}"][value="${value}"]`);
  if (el) el.checked = true;
}

function todayStr() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/* ---------- 依目前選擇決定各區的狀態 ---------- */

function plan() {
  const space = radio('space');
  if (!space) return null;
  const unused = space === 'both' ? null : space === 'big' ? 'small' : 'big';
  const othersUsing = unused && radio('unused') === 'others';
  const othersUnit = $('othersUnit').value.trim();
  const othersLeader = $('othersLeader').value.trim();
  const sections = [];

  for (const key of ['big', 'small']) {
    if (key === unused && othersUsing) {
      sections.push({ key, mode: 'handover', text: `${othersUnit || '○○'}使用，負責人${othersLeader || '○○○'}` });
    } else {
      sections.push({ key, mode: 'check' });
    }
  }

  const weAreLast = !othersUsing || radio('last') === 'yes';
  if (othersUsing && radio('last') === 'no') {
    sections.push({ key: 'last', mode: 'handover', text: `${othersUnit || '○○'}尚在使用，由對方負責` });
  } else if (weAreLast) {
    sections.push({ key: 'last', mode: 'check' });
  } else {
    sections.push({ key: 'last', mode: 'pending' });
  }

  return { space, unused, othersUsing, sections };
}

/* ---------- 畫面 ---------- */

function renderChecklist() {
  const p = plan();
  const box = $('checklist');
  box.innerHTML = '';

  $('unusedBlock').hidden = !p || !p.unused;
  if (p && p.unused) {
    $('unusedLabel').textContent = `未使用的${VENUE_NAME[p.unused]}`;
    $('othersBlock').hidden = !p.othersUsing;
    $('lastBlock').hidden = !p.othersUsing;
  }

  if (!p) return;

  for (const s of p.sections) {
    const def = SECTIONS[s.key];
    const card = document.createElement('section');
    card.className = 'card';
    card.id = `sec-${s.key}`;

    const head = document.createElement('h2');
    head.className = 'section-title';
    const t = document.createElement('span');
    t.textContent = def.title + (s.mode === 'check' && def.hint ? def.hint : '');
    head.appendChild(t);
    card.appendChild(head);

    if (s.mode === 'handover') {
      const msg = document.createElement('p');
      msg.className = 'handover';
      msg.textContent = s.text;
      card.appendChild(msg);
    } else if (s.mode === 'pending') {
      const msg = document.createElement('p');
      msg.className = 'handover';
      msg.textContent = '請先回答上方「我們是最後離開者嗎？」';
      card.appendChild(msg);
    } else {
      const count = document.createElement('span');
      count.className = 'count';
      head.appendChild(count);
      def.items.forEach((item, i) => {
        const id = `${s.key}-${i}`;
        const row = document.createElement('label');
        row.className = 'check';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.dataset.id = id;
        input.checked = checked.has(id);
        const boxEl = document.createElement('span');
        boxEl.className = 'box';
        const text = document.createElement('span');
        text.className = 'text';
        text.textContent = item;
        row.append(input, boxEl, text);
        card.appendChild(row);
      });
    }
    box.appendChild(card);
  }
  update();
}

function requiredChecks(p) {
  const ids = [];
  for (const s of p.sections) {
    if (s.mode === 'check') SECTIONS[s.key].items.forEach((_, i) => ids.push(`${s.key}-${i}`));
  }
  return ids;
}

/* 回傳第一個還沒完成的地方：{ el, msg } */
function findMissing() {
  if (radio('unit') === 'other' && !$('unitOther').value.trim()) return { el: $('unitOther'), msg: '請輸入使用單位' };
  if (radio('purpose') === 'other' && !$('purposeOther').value.trim()) return { el: $('purposeOther'), msg: '請輸入使用事由' };
  if (!$('date').value) return { el: $('date'), msg: '請選擇日期' };
  if (!$('timeStart').value || !$('timeEnd').value) return { el: $('timeStart'), msg: '請選擇使用時間' };
  if (!$('leader').value.trim()) return { el: $('leader'), msg: '請輸入會後負責人' };
  const p = plan();
  if (!p) return { el: document.querySelector('.seg3'), msg: '請選擇使用空間' };
  if (p.othersUsing) {
    if (!$('othersUnit').value.trim()) return { el: $('othersUnit'), msg: '請輸入對方單位' };
    if (!$('othersLeader').value.trim()) return { el: $('othersLeader'), msg: '請輸入對方負責人' };
    if (!radio('last')) return { el: $('lastBlock').querySelector('.seg'), msg: '請選擇我們是不是最後離開者' };
  }
  for (const id of requiredChecks(p)) {
    if (!checked.has(id)) {
      const input = document.querySelector(`input[data-id="${id}"]`);
      return { el: input ? input.closest('.check') : null, msg: '還有檢查項目沒有勾選' };
    }
  }
  return null;
}

function buildText() {
  const p = plan();
  const unit = radio('unit') === 'other' ? $('unitOther').value.trim() : DEFAULT_UNIT;
  const purpose = radio('purpose') === 'other' ? $('purposeOther').value.trim() : DEFAULT_PURPOSE;
  const [y, m, d] = $('date').value.split('-').map(Number);
  const wd = WEEKDAYS[new Date(y, m - 1, d).getDay()];
  const time = `${m}/${d}（${wd}）${$('timeStart').value}–${$('timeEnd').value}`;
  const space = p.space === 'both' ? '大會場、小會場' : VENUE_NAME[p.space];

  const lines = [
    TITLE,
    `使用單位：${unit}`,
    `使用事由：${purpose}`,
    `使用時間：${time}`,
    `使用空間：${space}`,
    `會後負責人：${$('leader').value.trim()}`,
  ];

  for (const s of p.sections) {
    const def = SECTIONS[s.key];
    lines.push('');
    if (s.mode === 'handover') {
      lines.push(`${def.title}：${s.text}`);
    } else {
      lines.push(def.title);
      def.items.forEach((item) => lines.push(`☑${item}`));
    }
  }
  return lines.join('\n');
}

function update() {
  const p = plan();
  const missing = findMissing();
  const ready = !missing;

  // 各區已勾數
  if (p) {
    for (const s of p.sections) {
      if (s.mode !== 'check') continue;
      const n = SECTIONS[s.key].items.length;
      let done = 0;
      SECTIONS[s.key].items.forEach((_, i) => { if (checked.has(`${s.key}-${i}`)) done++; });
      const el = document.querySelector(`#sec-${s.key} .count`);
      if (el) {
        el.textContent = `${done}/${n}`;
        el.classList.toggle('done', done === n);
      }
    }
  }

  const prog = $('progress');
  if (!p) {
    prog.textContent = '請先選擇使用空間';
  } else {
    const ids = requiredChecks(p);
    const done = ids.filter((id) => checked.has(id)).length;
    prog.textContent = ready ? '全部完成，可以傳送' : `已勾選 ${done}/${ids.length} 項`;
  }
  prog.classList.toggle('ready', ready);

  $('lineBtn').classList.toggle('locked', !ready);
  $('copyBtn').classList.toggle('locked', !ready);
  $('previewCard').hidden = !ready;
  if (ready) $('preview').textContent = buildText();

  saveState();
}

/* ---------- 儲存（填到一半切到 LINE 再回來，不會不見） ---------- */

function saveState() {
  try {
    const state = {
      savedAt: Date.now(),
      unit: radio('unit'), unitOther: $('unitOther').value,
      purpose: radio('purpose'), purposeOther: $('purposeOther').value,
      date: $('date').value, timeStart: $('timeStart').value, timeEnd: $('timeEnd').value,
      space: radio('space'), unused: radio('unused'), last: radio('last'),
      othersUnit: $('othersUnit').value, othersLeader: $('othersLeader').value,
      checked: [...checked],
    };
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
    localStorage.setItem(LEADER_KEY, $('leader').value.trim());
  } catch (e) { /* 無痕模式等無法儲存時略過 */ }
}

function loadState() {
  try { $('leader').value = localStorage.getItem(LEADER_KEY) || ''; } catch (e) { /* ignore */ }
  $('date').value = todayStr();
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STATE_KEY) || 'null'); } catch (e) { s = null; }
  if (!s || Date.now() - s.savedAt > STATE_MAX_AGE) return;
  setRadio('unit', s.unit); $('unitOther').value = s.unitOther || '';
  setRadio('purpose', s.purpose); $('purposeOther').value = s.purposeOther || '';
  if (s.date) $('date').value = s.date;
  if (s.timeStart) $('timeStart').value = s.timeStart;
  if (s.timeEnd) $('timeEnd').value = s.timeEnd;
  if (s.space) setRadio('space', s.space);
  if (s.unused) setRadio('unused', s.unused);
  if (s.last) setRadio('last', s.last);
  $('othersUnit').value = s.othersUnit || '';
  $('othersLeader').value = s.othersLeader || '';
  (s.checked || []).forEach((id) => checked.add(id));
}

function resetForm() {
  checked.clear();
  try { localStorage.removeItem(STATE_KEY); } catch (e) { /* ignore */ }
  setRadio('unit', 'default'); $('unitOther').value = '';
  setRadio('purpose', 'default'); $('purposeOther').value = '';
  $('date').value = todayStr();
  $('timeStart').value = '20:00';
  $('timeEnd').value = '21:30';
  document.querySelectorAll('input[name="space"], input[name="last"]').forEach((el) => { el.checked = false; });
  setRadio('unused', 'empty');
  $('othersUnit').value = '';
  $('othersLeader').value = '';
  syncOtherInputs();
  renderChecklist();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------- 互動 ---------- */

let toastTimer = null;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
}

function showMissing() {
  const m = findMissing();
  if (!m) return false;
  toast(m.msg);
  if (m.el) {
    m.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    m.el.classList.add('missing');
    setTimeout(() => m.el.classList.remove('missing'), 1800);
  }
  return true;
}

function syncOtherInputs() {
  $('unitOther').hidden = radio('unit') !== 'other';
  $('purposeOther').hidden = radio('purpose') !== 'other';
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    ta.remove();
    return ok;
  }
}

document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.matches('input[type="checkbox"][data-id]')) {
    if (t.checked) checked.add(t.dataset.id); else checked.delete(t.dataset.id);
    update();
    return;
  }
  if (t.name === 'unit' || t.name === 'purpose') {
    syncOtherInputs();
    const other = t.name === 'unit' ? $('unitOther') : $('purposeOther');
    if (t.value === 'other') other.focus();
    update();
    return;
  }
  if (t.name === 'space' || t.name === 'unused' || t.name === 'last') {
    if (t.name === 'unused' && t.value === 'empty') {
      document.querySelectorAll('input[name="last"]').forEach((el) => { el.checked = false; });
    }
    renderChecklist();
    return;
  }
  update();
});

document.addEventListener('input', (e) => {
  if (e.target.matches('input[type="text"]')) {
    // 對方單位、負責人會出現在檢查區塊的文字裡
    if (e.target.id === 'othersUnit' || e.target.id === 'othersLeader') {
      const p = plan();
      if (p) {
        for (const s of p.sections) {
          if (s.mode === 'handover') {
            const el = document.querySelector(`#sec-${s.key} .handover`);
            if (el) el.textContent = s.text;
          }
        }
      }
    }
    update();
  }
});

$('lineBtn').addEventListener('click', () => {
  if (showMissing()) return;
  const url = 'https://line.me/R/share?text=' + encodeURIComponent(buildText());
  window.location.href = url;
});

$('copyBtn').addEventListener('click', async () => {
  if (showMissing()) return;
  const ok = await copyText(buildText());
  toast(ok ? '已複製，可以貼到 LINE' : '無法自動複製，請長按下方傳送內容複製');
});

let resetArmed = false;
$('resetBtn').addEventListener('click', () => {
  if (!resetArmed) {
    resetArmed = true;
    toast('再按一次「重新填寫」會清除勾選（負責人姓名會保留）');
    setTimeout(() => { resetArmed = false; }, 3000);
    return;
  }
  resetArmed = false;
  resetForm();
  toast('已清除，可以重新填寫');
});

/* ---------- 啟動 ---------- */

loadState();
syncOtherInputs();
renderChecklist();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js').catch(() => {});
  });
}
