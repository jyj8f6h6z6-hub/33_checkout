'use strict';

const TITLE = '【第33.58.93.94聚會所使用後離場檢查】';
const DEFAULT_UNIT = '文二學生專項';
const DEFAULT_PURPOSE = '禱告聚會';
const MORNING_PURPOSE = '主日晨興';
const STATE_KEY = 'checkout-state-v4'; // 項目有增減時換新編號，避免舊的勾選對錯項目
const LEADER_KEY = 'checkout-leader';
const STATE_MAX_AGE = 12 * 60 * 60 * 1000; // 填到一半離開，12 小時內回來會保留

// 每一項寫成「設備：狀態」，網頁上狀態靠右顯示，LINE 文字照原樣
const SECTIONS = {
  big: {
    title: '大會場',
    items: [
      '電燈：關閉',
      '水冷式落地箱型機：關閉',
      '大會場抽排風開關：關閉',
      '麥克風W1、W2：放在電器室防潮箱內',
      'B1大會場門外燈：關閉',
      'B1往1F樓梯燈：關閉',
      '1F外招牌燈：關閉',
      '大會場門：關好並上鎖',
      '大會場電動鐵捲門：拉下',
    ],
  },
  small: {
    title: '小會場',
    items: [
      '電燈：關閉',
      '水冷式落地箱型機：關閉',
      '小會場抽排風開關：關閉',
      '麥克風W3、W4：放在電器室防潮箱內',
      '小會場門：關好',
      '小會場外通往一樓的門：關好',
    ],
  },
  doors: {
    title: '安全門',
    items: [
      '黑板後方安全門：關好並上鎖',
      '小會場安全門：關好並上鎖',
    ], // 門禁：不論使用哪個會場、是否最後離開都要檢查
  },
  rooms: {
    title: '小房間',
    items: ['所有小房間空調及電燈：關閉'],
  },
  toilet: {
    title: '廁所',
    items: [
      '男、女廁洗手台水龍頭：關緊',
      '男、女廁洗手台下清潔用水龍頭：關緊',
      '男、女廁電燈：關閉',
    ],
  },
  water: {
    title: '飲水機',
    items: ['飲水機開關：關閉'], // 只有最後離開時列出
  },
  power: {
    title: '電器室及電盤',
    items: [
      '電器室機櫃電源：關閉',
      '電盤空調冷卻水塔開關、風扇開關：關閉',
    ],
  },
};

// 主日晨興（早上 8–9 點）只列用得到的項目（數字為上方 items 的順序，從 0 起算）
const MORNING_ITEMS = {
  big: [0, 1, 2, 7, 8], // 不列麥克風、門外燈、樓梯燈、招牌燈
  small: [0, 1, 2, 4, 5], // 不列麥克風
  power: [1], // 不列電器室機櫃電源
};

const PLACES = ['大會場', '小會場', '101.102室', '103室', '104室', '105室'];
const ROOMS = new Set(['101.102室', '103室', '104室', '105室']);
const NUMS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

const $ = (id) => document.getElementById(id);
const checked = new Set();
let showErrors = false; // 第一次按「複製文字」或「傳送到 LINE」後才顯示紅字
let doneAt = null; // 檢查完成時間：第一次按「複製文字」或「傳送到 LINE」時記錄；之後改了內容就重新記錄

function fmtDateTime(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()}（${WEEKDAYS[d.getDay()]}）${p(d.getHours())}:${p(d.getMinutes())}`;
}

function stampDone() {
  if (!doneAt) doneAt = new Date();
  update();
}

/* ---------- 時間防呆：使用結束 3 分鐘後才能送出（避免沒檢查就送出） ---------- */

const SEND_DELAY_MIN = 3;
let timeBlock = null; // 被擋下時記住「幾點後可送出」，用來顯示紅字

function useEndAt() {
  const date = $('date').value;
  const end = $('timeEnd').value;
  if (!date || !end) return null;
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = end.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
}

function sendAllowedAt() {
  const end = useEndAt();
  return end ? new Date(end.getTime() + SEND_DELAY_MIN * 60 * 1000) : null;
}

/* 今天只寫時間，不是今天就連日期一起寫 */
function fmtWhen(d) {
  const p = (n) => String(n).padStart(2, '0');
  const now = new Date();
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  return sameDay ? `${p(d.getHours())}:${p(d.getMinutes())}` : fmtDateTime(d);
}

function tooEarly() {
  const at = sendAllowedAt();
  return !!(at && Date.now() < at.getTime());
}

/* 還沒到可送出的時間：標紅字、捲到使用時間、跳提示，回傳 true 表示擋下 */
function blockedByTime() {
  if (!tooEarly()) { timeBlock = null; return false; }
  timeBlock = sendAllowedAt();
  update();
  toast(`使用時間 ${fmtWhen(useEndAt())} 結束，${fmtWhen(timeBlock)} 後才能傳送。如果提早結束，請修改使用時間。`, 5000);
  const row = document.querySelector('.time-row');
  const top = row.getBoundingClientRect().top + window.scrollY - 120;
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  return true;
}
let others = [newOther()];

function newOther() {
  return { unit: '', places: [] };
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

function ourUnit() {
  return radio('unit') === 'other' ? $('unitOther').value.trim() || '○○' : DEFAULT_UNIT;
}

/* ---------- 依目前選擇決定要檢查哪些區塊 ---------- */

function plan() {
  const space = radio('space');
  const last = radio('last');
  if (!space || !last) return null;

  // 每個區塊：{ key, items: [索引...] }
  const sections = [];
  const morning = radio('purpose') === 'morning';
  const all = (key) => (morning && MORNING_ITEMS[key] ? MORNING_ITEMS[key] : SECTIONS[key].items.map((_, i) => i));
  const venues = morning ? ['small', 'big'] : ['big', 'small']; // 晨興主要用小會場，排前面
  let handover = null;
  let onlyRooms = false;

  if (last === 'yes') {
    [...venues, 'doors', 'rooms', 'toilet', 'water', 'power'].forEach((key) => sections.push({ key, items: all(key) }));
  } else {
    venues.forEach((key) => {
      if (space === key || space === 'both') sections.push({ key, items: all(key) });
    });
    sections.push({ key: 'doors', items: all('doors') }); // 安全門一律檢查

    const list = filledOthers();
    const places = list.flatMap((o) => o.places);

    // 廁所：留下來的單位有用大會場或小會場，就由他們負責，不列；只用小房間（或還沒勾場地）才列
    const othersUseVenue = places.some((p) => p === '大會場' || p === '小會場');
    if (!othersUseVenue) sections.push({ key: 'toilet', items: all('toilet') });

    // 還在的人只用小房間：電器室機櫃仍由我們關（小房間不用麥克風），冷卻水塔交給對方
    onlyRooms = places.length > 0 && places.every((p) => ROOMS.has(p));
    if (onlyRooms) {
      // 小房間沒開箱型機時，冷卻水塔也由我們關
      const items = (radio('roomAc') === 'no' ? [0, 1] : [0]).filter((i) => all('power').includes(i));
      if (items.length) sections.push({ key: 'power', items });
    }
    handover = true;
  }

  return { space, last, sections, handover, onlyRooms };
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
    unit.placeholder = '請填寫使用單位';
    unit.value = o.unit;
    unit.dataset.field = 'unit';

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

    entry.append(unit, pl, seg);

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
  const showAc = !!(p && p.onlyRooms);
  $('acBlock').hidden = !showAc;
  $('acHint').hidden = !(showAc && radio('roomAc') === 'yes');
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
      const [name, state] = def.items[i].split('：');
      const text = document.createElement('span');
      text.className = 'text';
      text.textContent = name;
      const st = document.createElement('span');
      st.className = 'state';
      st.textContent = state || '';
      row.append(input, boxEl, text, st);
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

function otherSentence(o) {
  const unit = o.unit.trim() || '○○';
  const places = o.places.length ? o.places.join('、') : '○○';
  return `${unit}在使用${places}`;
}

/* 結尾段落：一個單位一句話；兩個以上分行列出 */
function handoverLines() {
  const list = filledOthers();
  const items = (list.length ? list : [newOther()]).map(otherSentence);
  const head = `${ourUnit()}會後已檢查完成，`;
  const p = plan();
  const ac = p && p.onlyRooms && radio('roomAc') === 'yes';
  if (items.length === 1) return [`${head}尚有${items[0]}${ac ? '（使用箱型機）' : ''}。`];
  return [`${head}尚有以下單位在使用${ac ? '（小房間使用箱型機）' : ''}：`, ...items.map((t) => `${t}。`)];
}

function renderHandover() {
  const p = plan();
  const ul = document.querySelector('#sec-handover ul');
  if (!p || !p.handover || !ul) return;
  ul.innerHTML = '';
  handoverLines().forEach((line) => {
    const li = document.createElement('li');
    li.textContent = line;
    ul.appendChild(li);
  });
}

function requiredChecks(p) {
  const ids = [];
  for (const s of p.sections) s.items.forEach((i) => ids.push(`${s.key}-${i}`));
  return ids;
}

/* 列出所有還沒完成的地方（依畫面由上到下）：{ el: 紅字要放在它後面, msg, scroll } */
function findAllMissing() {
  const list = [];
  const add = (el, msg) => { if (el) list.push({ el, msg }); };
  if (radio('unit') === 'other' && !$('unitOther').value.trim()) add($('unitOther'), '尚未填寫');
  if (!$('date').value) add($('date'), '尚未選擇');
  if (!$('timeStart').value || !$('timeEnd').value) add(document.querySelector('.time-row'), '尚未選擇');
  else if ($('timeEnd').value <= $('timeStart').value) add(document.querySelector('.time-row'), '結束時間要晚於開始時間');
  if (!$('leader').value.trim()) add($('leader'), '尚未填寫');
  if (!radio('space')) add(document.querySelector('.seg3'), '尚未選擇');
  if (!radio('last')) add(document.querySelector('input[name="last"]').closest('.seg'), '尚未選擇');
  if (radio('last') === 'no') {
    const entries = document.querySelectorAll('.other-entry');
    if (!filledOthers().length) {
      add(entries[0].querySelector('[data-field="unit"]'), '尚未填寫');
      add(entries[0].querySelector('.seg'), '尚未選擇');
    } else {
      others.forEach((o, i) => {
        if (!o.unit.trim() && !o.places.length) return; // 空白的那筆略過
        if (!o.unit.trim()) add(entries[i].querySelector('[data-field="unit"]'), '尚未填寫');
        if (!o.places.length) add(entries[i].querySelector('.seg'), '尚未選擇');
      });
    }
  }
  const p = plan();
  if (p && p.onlyRooms && !radio('roomAc')) add($('acBlock').querySelector('.seg'), '尚未選擇');
  if (p) {
    for (const id of requiredChecks(p)) {
      if (checked.has(id)) continue;
      const input = document.querySelector(`input[data-id="${id}"]`);
      if (input) list.push({ el: input.closest('.check').querySelector('.text'), msg: '尚未檢查', inside: true });
    }
  }
  return list;
}

/* 在畫面上標紅字 */
function markErrors(list) {
  document.querySelectorAll('.err-msg').forEach((el) => el.remove());
  for (const m of showErrors ? list : []) {
    const tag = document.createElement(m.inside ? 'small' : 'div');
    tag.className = 'err-msg';
    tag.textContent = m.msg;
    if (m.inside) m.el.appendChild(tag);
    else m.el.insertAdjacentElement('afterend', tag);
  }
  // 時間還沒到：在使用時間下方標紅字（時間一到自動消失）
  if (timeBlock && tooEarly()) {
    const tag = document.createElement('div');
    tag.className = 'err-msg';
    tag.textContent = `${fmtWhen(sendAllowedAt())} 後才能傳送（使用結束 ${SEND_DELAY_MIN} 分鐘後）`;
    document.querySelector('.time-row').insertAdjacentElement('afterend', tag);
  }
}

function buildText() {
  const p = plan();
  const unit = radio('unit') === 'other' ? $('unitOther').value.trim() : DEFAULT_UNIT;
  const purpose = radio('purpose') === 'morning' ? MORNING_PURPOSE : DEFAULT_PURPOSE;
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
    `檢查完成時間：${fmtDateTime(doneAt || new Date())}`,
  ];

  p.sections.forEach((s, n) => {
    const def = SECTIONS[s.key];
    lines.push('', `${NUMS[n]}、${def.title}`);
    s.items.forEach((i) => lines.push(`☑${def.items[i]}`));
  });

  if (p.handover) lines.push('', ...handoverLines());
  return lines.join('\n');
}

function update() {
  const p = plan();
  const missingList = findAllMissing();
  const ready = missingList.length === 0;

  if (p) {
    for (const s of p.sections) {
      const done = s.items.filter((i) => checked.has(`${s.key}-${i}`)).length;
      const el = document.querySelector(`#sec-${s.key} .count`);
      if (el) {
        el.textContent = `${done}/${s.items.length}`;
        el.classList.toggle('done', done === s.items.length);
        el.classList.toggle('bad', showErrors && done < s.items.length);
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
    if (ready && tooEarly()) prog.textContent = `全部完成，${fmtWhen(sendAllowedAt())} 後可傳送`;
    else prog.textContent = ready ? '全部完成，可以傳送' : `已勾選 ${done}/${ids.length} 項`;
  }
  prog.classList.toggle('ready', ready);

  $('previewCard').hidden = !ready;
  if (ready) $('preview').textContent = buildText();
  markErrors(missingList);

  saveState();
}

/* ---------- 儲存（填到一半切到 LINE 再回來，不會不見） ---------- */

function saveState() {
  try {
    const state = {
      savedAt: Date.now(),
      unit: radio('unit'), unitOther: $('unitOther').value,
      purpose: radio('purpose'),
      date: $('date').value, timeStart: $('timeStart').value, timeEnd: $('timeEnd').value,
      space: radio('space'), last: radio('last'), roomAc: radio('roomAc'),
      others,
      checked: [...checked],
      doneAt: doneAt ? doneAt.getTime() : null,
    };
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
    localStorage.setItem(LEADER_KEY, $('leader').value.trim());
  } catch (e) { /* 無痕模式等無法儲存時略過 */ }
}

function loadState() {
  try {
    $('leader').value = localStorage.getItem(LEADER_KEY) || '';
    localStorage.removeItem('checkout-state-v1'); // 舊版格式
    localStorage.removeItem('checkout-state-v2');
    localStorage.removeItem('checkout-state-v3');
  } catch (e) { /* ignore */ }
  $('date').value = todayStr();
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STATE_KEY) || 'null'); } catch (e) { s = null; }
  if (!s || Date.now() - s.savedAt > STATE_MAX_AGE) return;
  setRadio('unit', s.unit); $('unitOther').value = s.unitOther || '';
  // 使用事由「其他」已改為跳出提醒、不能選；舊版存的「其他」改回禱告聚會
  setRadio('purpose', s.purpose === 'morning' ? 'morning' : 'default');
  lastPurpose = radio('purpose');
  if (s.date) $('date').value = s.date;
  if (s.timeStart) $('timeStart').value = s.timeStart;
  if (s.timeEnd) $('timeEnd').value = s.timeEnd;
  if (s.space) setRadio('space', s.space);
  if (s.last) setRadio('last', s.last);
  if (s.roomAc) setRadio('roomAc', s.roomAc);
  if (Array.isArray(s.others) && s.others.length) {
    others = s.others.map((o) => ({
      unit: String(o.unit || ''),
      places: Array.isArray(o.places) ? o.places.filter((p) => PLACES.includes(p)) : [],
    }));
  }
  (s.checked || []).forEach((id) => checked.add(id));
  if (s.doneAt) doneAt = new Date(s.doneAt);
}

function resetForm() {
  doneAt = null;
  showErrors = false;
  checked.clear();
  others = [newOther()];
  try { localStorage.removeItem(STATE_KEY); } catch (e) { /* ignore */ }
  setRadio('unit', 'default'); $('unitOther').value = '';
  setRadio('purpose', 'default');
  lastPurpose = 'default';
  $('date').value = todayStr();
  $('timeStart').value = '20:00';
  $('timeEnd').value = '21:30';
  document.querySelectorAll('input[name="space"], input[name="last"], input[name="roomAc"]').forEach((el) => { el.checked = false; });
  syncOtherInputs();
  renderOthers();
  renderChecklist();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------- 互動 ---------- */

/* 選主日晨興：時間改 08:00–09:00、使用空間選小會場；改回其他事由時，時間還原成晚上 */
function applyPurposeDefaults(value) {
  if (value === 'morning') {
    $('timeStart').value = '08:00';
    $('timeEnd').value = '09:00';
    setRadio('space', 'small');
  } else if ($('timeStart').value === '08:00' && $('timeEnd').value === '09:00') {
    $('timeStart').value = '20:00';
    $('timeEnd').value = '21:30';
  }
}

let toastTimer = null;
function toast(msg, ms = 2200) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

function showMissing() {
  const list = findAllMissing();
  if (!list.length) return false;
  showErrors = true;
  update();
  toast(`還有 ${list.length} 處尚未完成，已用紅字標示`);
  const first = list[0].el.closest('.check, .field, .seg, .time-row, .other-entry') || list[0].el;
  const top = first.getBoundingClientRect().top + window.scrollY - 90;
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  return true;
}

function syncOtherInputs() {
  $('unitOther').hidden = radio('unit') !== 'other';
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

/* ---------- 使用事由點「其他」：跳出提醒，關閉後回到原本的選擇 ---------- */

let lastPurpose = 'default';
let noticeReturnFocus = null;

function openNotice() {
  noticeReturnFocus = document.activeElement;
  $('notice').hidden = false;
  document.body.classList.add('no-scroll');
  $('noticeClose').focus();
}

function closeNotice() {
  $('notice').hidden = true;
  document.body.classList.remove('no-scroll');
  const back = document.querySelector(`input[name="purpose"][value="${lastPurpose}"]`);
  (back || noticeReturnFocus || document.body).focus?.();
}

document.querySelectorAll('#notice [data-close-notice]').forEach((el) => el.addEventListener('click', closeNotice));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('notice').hidden) closeNotice();
});

document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.name === 'purpose' && t.value === 'other') {
    setRadio('purpose', lastPurpose); // 「其他」選不起來，內容沒有改變
    openNotice();
    return;
  }
  if (t.name === 'purpose') lastPurpose = t.value;
  doneAt = null; // 內容改了，完成時間重新記錄
  if (t.id === 'date' || t.id === 'timeStart' || t.id === 'timeEnd') timeBlock = null;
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
  if (t.name === 'purpose') applyPurposeDefaults(t.value);
  if (t.name === 'unit' || t.name === 'purpose') {
    syncOtherInputs();
    renderHandover();
    if (t.name === 'unit' && t.value === 'other') $('unitOther').focus();
    if (t.name === 'purpose') renderChecklist(); else update();
    return;
  }
  if (t.name === 'space' || t.name === 'last' || t.name === 'roomAc') {
    renderChecklist();
    return;
  }
  update();
});

document.addEventListener('input', (e) => {
  doneAt = null;
  const t = e.target;
  if (!t.matches('input[type="text"]')) return;
  if (t.dataset.field) {
    others[Number(t.closest('.other-entry').dataset.idx)][t.dataset.field] = t.value;
  }
  renderHandover();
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

/* ---------- 傳送到 LINE：文字或圖片 ---------- */

let imagePromise = null;

function openSheet() {
  $('sheet').hidden = false;
  imagePromise = makeImageFile(); // 先畫好，按「傳送圖片」時可以馬上分享
}

function closeSheet() {
  $('sheet').hidden = true;
}

$('lineBtn').addEventListener('click', () => {
  if (showMissing()) return;
  if (blockedByTime()) return;
  stampDone();
  openSheet();
});

$('sendText').addEventListener('click', () => {
  closeSheet();
  window.location.href = 'https://line.me/R/share?text=' + encodeURIComponent(buildText());
});

$('sendImage').addEventListener('click', async () => {
  const file = await (imagePromise || makeImageFile());
  closeSheet();
  if (!file) {
    toast('無法產生圖片，請改用傳送文字');
    return;
  }
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if (e && e.name !== 'AbortError') downloadFile(file);
    }
    return;
  }
  downloadFile(file);
});

document.querySelectorAll('#sheet [data-close]').forEach((el) => el.addEventListener('click', closeSheet));

function downloadFile(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast('已下載圖片，請從相簿傳到 LINE');
}

/* 圖片內容：和 LINE 文字相同 */
function buildModel() {
  const lines = buildText().split('\n');
  const p = plan();
  const infoEnd = lines.indexOf('');
  const info = lines.slice(1, infoEnd).map((l) => l.split('：'));
  const sections = p.sections.map((s, n) => ({
    title: `${NUMS[n]}、${SECTIONS[s.key].title}`,
    items: s.items.map((i) => SECTIONS[s.key].items[i].split('：')),
  }));
  const tail = p.handover ? handoverLines() : [];
  return { title: TITLE.replace(/[【】]/g, ''), info, sections, tail };
}

const FONT = '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
const C = { green: '#2f5d50', soft: '#e6efeb', ink: '#1f2a27', muted: '#66736f', line: '#d8dfdc', bg: '#ffffff' };

const NO_LINE_START = '。，、：；）」』！？';

function wrapText(ctx, text, maxWidth) {
  const out = [];
  let line = '';
  for (const ch of text) {
    if (line && ctx.measureText(line + ch).width > maxWidth) {
      if (NO_LINE_START.includes(ch) && line.length > 1) {
        // 標點不放在行首：把上一個字一起帶到下一行
        out.push(line.slice(0, -1));
        line = line.slice(-1) + ch;
      } else {
        out.push(line);
        line = ch;
      }
    } else {
      line += ch;
    }
  }
  if (line) out.push(line);
  return out.length ? out : [''];
}

/* 畫一次量高度，再畫一次真的畫 */
function drawCheckout(ctx, m, W, draw) {
  const P = 56;
  let y = 0;

  // 標題列
  const titleH = 150;
  if (draw) {
    ctx.fillStyle = C.green;
    ctx.fillRect(0, 0, W, titleH);
    ctx.fillStyle = '#fff';
    ctx.font = `700 46px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(m.title, P, titleH / 2);
  }
  y = titleH + 40;

  // 基本資料
  ctx.font = `400 34px ${FONT}`;
  for (const [label, value] of m.info) {
    if (draw) {
      ctx.textBaseline = 'top';
      ctx.fillStyle = C.muted;
      ctx.font = `400 34px ${FONT}`;
      ctx.fillText(`${label}：`, P, y);
      const lw = ctx.measureText(`${label}：`).width;
      ctx.fillStyle = C.ink;
      ctx.font = `700 34px ${FONT}`;
      ctx.fillText(value || '', P + lw, y);
    }
    y += 52;
  }
  y += 20;

  // 各區
  const boxS = 40;
  const nameX = P + boxS + 22;
  const stateRight = W - P;
  for (const sec of m.sections) {
    y += 14;
    if (draw) {
      ctx.fillStyle = C.green;
      ctx.font = `700 38px ${FONT}`;
      ctx.textBaseline = 'top';
      ctx.fillText(sec.title, P, y);
    }
    y += 62;
    for (const [name, state] of sec.items) {
      ctx.font = `700 34px ${FONT}`;
      const stateW = ctx.measureText(state || '').width;
      ctx.font = `400 34px ${FONT}`;
      const nameLines = wrapText(ctx, name, stateRight - stateW - 28 - nameX);
      const rowH = Math.max(boxS, nameLines.length * 46) + 26;
      if (draw) {
        // 分隔線
        ctx.strokeStyle = C.line;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(P, y - 13);
        ctx.lineTo(W - P, y - 13);
        ctx.stroke();
        // 勾選框
        const by = y + (rowH - 26 - boxS) / 2;
        ctx.fillStyle = C.green;
        roundRect(ctx, P, by, boxS, boxS, 9);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(P + 10, by + 21);
        ctx.lineTo(P + 17, by + 29);
        ctx.lineTo(P + 31, by + 12);
        ctx.stroke();
        // 設備名稱
        ctx.fillStyle = C.ink;
        ctx.font = `400 34px ${FONT}`;
        ctx.textBaseline = 'top';
        const textTop = y + (rowH - 26 - nameLines.length * 46) / 2 + 4;
        nameLines.forEach((l, i) => ctx.fillText(l, nameX, textTop + i * 46));
        // 狀態
        ctx.fillStyle = C.green;
        ctx.font = `700 34px ${FONT}`;
        ctx.textAlign = 'right';
        ctx.fillText(state || '', stateRight, y + (rowH - 26 - 46) / 2 + 4);
        ctx.textAlign = 'left';
      }
      y += rowH;
    }
    y += 16;
  }

  // 結尾交代
  if (m.tail.length) {
    y += 10;
    ctx.font = `400 34px ${FONT}`;
    const lines = m.tail.flatMap((t) => wrapText(ctx, t, W - P * 2 - 40));
    const boxH = lines.length * 50 + 44;
    if (draw) {
      ctx.fillStyle = C.soft;
      roundRect(ctx, P, y, W - P * 2, boxH, 18);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.textBaseline = 'top';
      lines.forEach((l, i) => ctx.fillText(l, P + 20, y + 22 + i * 50));
    }
    y += boxH;
  }
  return y + P;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function makeImageFile() {
  try {
    const m = buildModel();
    const W = 1080;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const H = drawCheckout(ctx, m, W, false);
    canvas.width = W;
    canvas.height = H;
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);
    drawCheckout(ctx, m, W, true);
    const name = `checkout-${$('date').value.replace(/-/g, '')}.png`;
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob ? new File([blob], name, { type: 'image/png' }) : null), 'image/png');
    });
  } catch (e) {
    return Promise.resolve(null);
  }
}

$('copyBtn').addEventListener('click', async () => {
  if (showMissing()) return;
  if (blockedByTime()) return;
  stampDone();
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

/* ---------- 有新版本時提示更新 ---------- */

function showUpdateBar() {
  $('updateBar').hidden = false;
}

$('updateBar').addEventListener('click', () => {
  saveState(); // 已勾的項目先存起來，重新整理後還在
  window.location.reload();
});

if ('serviceWorker' in navigator) {
  // 第一次安裝不提示；之前已有舊版在運作，換成新版時才提示
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) showUpdateBar();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js').then((reg) => {
      // iPhone 主畫面 App 從背景切回來時不會重新載入，所以切回來時主動檢查有沒有新版
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    }).catch(() => {});
  });
}

/* 時間到了自動更新「幾點後可傳送」的提示與紅字 */
setInterval(() => {
  if (document.visibilityState === 'visible' && (timeBlock || tooEarly())) update();
}, 30 * 1000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && timeBlock) update();
});
