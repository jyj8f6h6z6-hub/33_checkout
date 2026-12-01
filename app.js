'use strict';

const TITLE = '【33.58.93.94會場使用後離場檢查】';
const DEFAULT_UNIT = '文二學生專項';
const DEFAULT_PURPOSE = '禱告聚會';
const STATE_KEY = 'checkout-state-v2';
const LEADER_KEY = 'checkout-leader';
const STATE_MAX_AGE = 12 * 60 * 60 * 1000; // 填到一半離開，12 小時內回來會保留

const SECTIONS = {
  big: {
    title: '大會場（前）',
    items: [
      '電燈關閉',
      '水冷式落地箱型機關閉',
      '大會場抽排風開關關閉',
      '麥克風W1、W2在收納位置',
      'B1大會場門外燈關閉',
      'B1往1F樓梯燈關閉',
      '1F外招牌燈關閉',
      '大會場門關好並上鎖',
      '大會場電動鐵捲門拉下',
    ],
  },
  small: {
    title: '小會場（後）',
    items: [
      '電燈關閉',
      '水冷式落地箱型機關閉',
      '小會場抽排風開關關閉',
      '麥克風W3、W4在收納位置',
      '小會場門關好',
      '小會場外通往一樓的門關好',
    ],
  },
  rooms: {
    title: '小房間',
    items: ['所有小房間空調及電燈均已關閉'],
  },
  toilet: {
    title: '廁所',
    items: ['男、女廁洗手台水龍頭關緊'],
  },
  power: {
    title: '電器室及電盤',
    items: [
      '電器室機櫃電源關閉（含大、小會場麥克風）',
      '電盤空調冷卻水塔開關、風扇開關關閉',
    ],
  },
};

const PLACES = ['大會場', '小會場', '101.102室', '103室', '104室', '105室'];
const ROOMS = new Set(['101.102室', '103室', '104室', '105室']);
const NUMS = ['一', '二', '三', '四', '五', '六'];
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

const $ = (id) => document.getElementById(id);
const checked = new Set();
let others = [newOther()];

function newOther() {
  return { unit: '', leader: '', places: [] };
}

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

/* 有填單位或場地的「還在使用的單位」 */
function filledOthers() {
  return others.filter((o) => o.unit.trim() || o.places.length);
}

/* ---------- 依目前選擇決定要檢查哪些區塊 ---------- */

function plan() {
  const space = radio('space');
  const last = radio('last');
  if (!space || !last) return null;

  // 每個區塊：{ key, items: [索引...] }
  const sections = [];
  const all = (key) => SECTIONS[key].items.map((_, i) => i);
  let handover = null;

  if (last === 'yes') {
    ['big', 'small', 'rooms', 'toilet', 'power'].forEach((key) => sections.push({ key, items: all(key) }));
  } else {
    if (space === 'big' || space === 'both') sections.push({ key: 'big', items: all('big') });
    if (space === 'small' || space === 'both') sections.push({ key: 'small', items: all('small') });
    sections.push({ key: 'toilet', items: all('toilet') });

    // 還在的人只用小房間：電器室機櫃仍由我們關（小房間不用麥克風），冷卻水塔交給對方
    const list = filledOthers();
    const places = list.flatMap((o) => o.places);
    const onlyRooms = places.length > 0 && places.every((p) => ROOMS.has(p));
    if (onlyRooms) {
      sections.push({ key: 'power', items: [0] });
      handover = '空調冷卻水塔由對方負責';
    } else {
      handover = '電器室機櫃電源、空調冷卻水塔由對方負責';
    }
  }

  return { space, last, sections, handover };
}

/* ---------- 還在使用的單位（可多筆） ---------- */

function renderOthers() {
  const box = $('othersList');
  box.innerHTML = '';
  others.forEach((o, idx) => {
    const entry = document.createElement('div');
    entry.className = 'other-entry';
    entry.dataset.idx = idx;

    const unit = document.createElement('input');
    unit.type = 'text';
    unit.placeholder = '單位或小組名稱';
    unit.value = o.unit;
    unit.dataset.field = 'unit';

    const leader = document.createElement('input');
    leader.type = 'text';
    leader.placeholder = '負責人';
    leader.value = o.leader;
    leader.dataset.field = 'leader';

    const pl = document.createElement('span');
    pl.className = 'places-label';
    pl.textContent = '使用場地（可複選）';

    const seg = document.createElement('div');
    seg.className = 'seg places';
    PLACES.forEach((name) => {
      const lab = document.createElement('label');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.dataset.place = name;
      cb.checked = o.places.includes(name);
      const sp = document.createElement('span');
      sp.textContent = name;
      lab.append(cb, sp);
      seg.appendChild(lab);
    });

    entry.append(unit, leader, pl, seg);

    if (others.length > 1) {
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'remove';
      rm.dataset.remove = idx;
      rm.textContent = '刪除這個單位';
      entry.appendChild(rm);
    }
    box.appendChild(entry);
  });
}

/* ---------- 檢查清單 ---------- */

function renderChecklist() {
  $('othersBlock').hidden = radio('last') !== 'no';

  const p = plan();
  const box = $('checklist');
  box.innerHTML = '';
  if (!p) {
    update();
    return;
  }

  p.sections.forEach((s, n) => {
    const def = SECTIONS[s.key];
    const card = document.createElement('section');
    card.className = 'card';
    card.id = `sec-${s.key}`;

    const head = document.createElement('h2');
    head.className = 'section-title';
    const t = document.createElement('span');
    t.textContent = `${NUMS[n]}、${def.title}`;
    const count = document.createElement('span');
    count.className = 'count';
    head.append(t, count);
    card.appendChild(head);

    s.items.forEach((i) => {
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
      text.textContent = def.items[i];
      row.append(input, boxEl, text);
      card.appendChild(row);
    });
    box.appendChild(card);
  });

  if (p.handover) {
    const card = document.createElement('section');
    card.className = 'card';
    card.id = 'sec-handover';
    const head = document.createElement('h2');
    head.textContent = '尚有單位使用';
    const ul = document.createElement('ul');
    ul.className = 'handover-list handover';
    card.append(head, ul);
    box.appendChild(card);
    renderHandover();
  }
  update();
}

function otherLine(o) {
  const unit = o.unit.trim() || '○○';
  const leader = o.leader.trim();
  const places = o.places.length ? o.places.join('、') : '○○';
  return `${unit}${leader ? `（負責人${leader}）` : ''}使用${places}`;
}

function renderHandover() {
  const p = plan();
  const ul = document.querySelector('#sec-handover ul');
  if (!p || !p.handover || !ul) return;
  ul.innerHTML = '';
  const list = filledOthers();
  (list.length ? list : [newOther()]).forEach((o) => {
    const li = document.createElement('li');
    li.textContent = otherLine(o);
    ul.appendChild(li);
  });
  const li = document.createElement('li');
  li.textContent = p.handover;
  ul.appendChild(li);
}

function requiredChecks(p) {
  const ids = [];
  for (const s of p.sections) s.items.forEach((i) => ids.push(`${s.key}-${i}`));
  return ids;
}

/* 回傳第一個還沒完成的地方：{ el, msg } */
function findMissing() {
  if (radio('unit') === 'other' && !$('unitOther').value.trim()) return { el: $('unitOther'), msg: '請輸入使用單位' };
  if (radio('purpose') === 'other' && !$('purposeOther').value.trim()) return { el: $('purposeOther'), msg: '請輸入使用事由' };
  if (!$('date').value) return { el: $('date'), msg: '請選擇日期' };
  if (!$('timeStart').value || !$('timeEnd').value) return { el: $('timeStart'), msg: '請選擇使用時間' };
  if (!$('leader').value.trim()) return { el: $('leader'), msg: '請輸入會後負責人' };
  if (!radio('space')) return { el: document.querySelector('.seg3'), msg: '請選擇使用空間' };
  if (!radio('last')) return { el: document.querySelector('input[name="last"]').closest('.seg'), msg: '請選擇我們是不是最後離開者' };
  if (radio('last') === 'no') {
    const entries = document.querySelectorAll('.other-entry');
    const list = filledOthers();
    if (!list.length) return { el: entries[0], msg: '請輸入還在使用的單位' };
    for (let i = 0; i < others.length; i++) {
      const o = others[i];
      if (!o.unit.trim() && !o.places.length) continue; // 空白的那筆略過
      if (!o.unit.trim()) return { el: entries[i].querySelector('[data-field="unit"]'), msg: '請輸入還在使用的單位或小組名稱' };
      if (!o.places.length) return { el: entries[i].querySelector('.seg'), msg: '請選擇對方使用的場地' };
    }
  }
  const p = plan();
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
  const space = { big: '大會場', small: '小會場', both: '大會場、小會場' }[p.space];

  const lines = [
    TITLE,
    `使用單位：${unit}`,
    `使用事由：${purpose}`,
    `使用時間：${time}`,
    `使用空間：${space}`,
    `會後負責人：${$('leader').value.trim()}`,
  ];

  p.sections.forEach((s, n) => {
    const def = SECTIONS[s.key];
    lines.push('', `${NUMS[n]}、${def.title}`);
    s.items.forEach((i) => lines.push(`☑${def.items[i]}`));
  });

  if (p.handover) {
    lines.push('', '尚有單位使用：');
    filledOthers().forEach((o) => lines.push(otherLine(o)));
    lines.push(p.handover);
  }
  return lines.join('\n');
}

function update() {
  const p = plan();
  const missing = findMissing();
  const ready = !missing;

  if (p) {
    for (const s of p.sections) {
      const done = s.items.filter((i) => checked.has(`${s.key}-${i}`)).length;
      const el = document.querySelector(`#sec-${s.key} .count`);
      if (el) {
        el.textContent = `${done}/${s.items.length}`;
        el.classList.toggle('done', done === s.items.length);
      }
    }
  }

  const prog = $('progress');
  if (!radio('space')) {
    prog.textContent = '請先選擇使用空間';
  } else if (!radio('last')) {
    prog.textContent = '請選擇我們是不是最後離開者';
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
      space: radio('space'), last: radio('last'),
      others,
      checked: [...checked],
    };
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
    localStorage.setItem(LEADER_KEY, $('leader').value.trim());
  } catch (e) { /* 無痕模式等無法儲存時略過 */ }
}

function loadState() {
  try {
    $('leader').value = localStorage.getItem(LEADER_KEY) || '';
    localStorage.removeItem('checkout-state-v1'); // v1.0.0 的舊格式
  } catch (e) { /* ignore */ }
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
  if (s.last) setRadio('last', s.last);
  if (Array.isArray(s.others) && s.others.length) {
    others = s.others.map((o) => ({
      unit: String(o.unit || ''),
      leader: String(o.leader || ''),
      places: Array.isArray(o.places) ? o.places.filter((p) => PLACES.includes(p)) : [],
    }));
  }
  (s.checked || []).forEach((id) => checked.add(id));
}

function resetForm() {
  checked.clear();
  others = [newOther()];
  try { localStorage.removeItem(STATE_KEY); } catch (e) { /* ignore */ }
  setRadio('unit', 'default'); $('unitOther').value = '';
  setRadio('purpose', 'default'); $('purposeOther').value = '';
  $('date').value = todayStr();
  $('timeStart').value = '20:00';
  $('timeEnd').value = '21:30';
  document.querySelectorAll('input[name="space"], input[name="last"]').forEach((el) => { el.checked = false; });
  syncOtherInputs();
  renderOthers();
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
  if (t.matches('input[type="checkbox"][data-place]')) {
    const o = others[Number(t.closest('.other-entry').dataset.idx)];
    o.places = PLACES.filter((name) => {
      const cb = t.closest('.seg').querySelector(`input[data-place="${name}"]`);
      return cb && cb.checked;
    });
    renderChecklist(); // 只用小房間時，電器室機櫃要出現
    return;
  }
  if (t.name === 'unit' || t.name === 'purpose') {
    syncOtherInputs();
    const other = t.name === 'unit' ? $('unitOther') : $('purposeOther');
    if (t.value === 'other') other.focus();
    update();
    return;
  }
  if (t.name === 'space' || t.name === 'last') {
    renderChecklist();
    return;
  }
  update();
});

document.addEventListener('input', (e) => {
  const t = e.target;
  if (!t.matches('input[type="text"]')) return;
  if (t.dataset.field) {
    others[Number(t.closest('.other-entry').dataset.idx)][t.dataset.field] = t.value;
    renderHandover();
  }
  update();
});

document.addEventListener('click', (e) => {
  const rm = e.target.closest('[data-remove]');
  if (!rm) return;
  others.splice(Number(rm.dataset.remove), 1);
  if (!others.length) others = [newOther()];
  renderOthers();
  renderChecklist();
});

$('addOther').addEventListener('click', () => {
  others.push(newOther());
  renderOthers();
  const entries = document.querySelectorAll('.other-entry');
  entries[entries.length - 1].querySelector('input').focus();
  update();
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
renderOthers();
renderChecklist();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js').catch(() => {});
  });
}
