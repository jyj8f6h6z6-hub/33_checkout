'use strict';

const TITLE = '【第33.58.93.94聚會所使用後離場檢查】';
const PURPOSES = { default: '禱告聚會', morning: '主日晨興', bread: '主日擘餅聚會', fellowship: '事奉交通' }; // 其他：填空
// 暫時只給學生專項使用；要恢復四個會所時改成 false
const ONLY_STUDENT = false;

const STUDENT = ['college', 'youth', 'both']; // 學生專項三個選項（單選）
const UNIT_LABELS = {
  college: '文山二大區學生專項（大專）', youth: '文山二大區學生專項（青少年）', both: '文山二大區學生專項（大專及青少年）',
  33: '33會所', 58: '58會所', 93: '93會所', 94: '94會所',
};
const UNIT_ORDER = [...STUDENT, '33', '58', '93', '94', 'other'];
const SPACE_KEYS = ['big', 'small', 'r12', 'r103', 'r104', 'r105'];
// LINE 文字用的名稱
const SPACE_NAMES = { big: '大會場', small: '小會場', r12: '101.102室', r103: '103室（兒童室）', r104: '104室', r105: '105室（長老室）' };
// 和「還在使用的單位」場地選項對應的名稱
const PLACE_OF = { big: '大會場', small: '小會場', r12: '101.102室', r103: '103室', r104: '104室', r105: '105室' };
const ROOM_KEYS = ['r103', 'r104', 'r105']; // 對應 SECTIONS.rooms 的項目順序
const STATE_KEY = 'checkout-state-v11'; // 項目有增減時換新編號，避免舊的勾選對錯項目
const LEADER_KEY = 'checkout-leader';
const STATE_MAX_AGE = 12 * 60 * 60 * 1000; // 填到一半離開，12 小時內回來會保留

// 每一項寫成「設備：狀態」，網頁上狀態靠右顯示，LINE 文字照原樣
const SECTIONS = {
  entrance: {
    title: 'B1前庭',
    items: [
      '1F外招牌燈：關閉',
      '前庭樓梯燈：關閉',
      'B1前庭燈：關閉',
    ], // 戶外燈：結束時間晚於 18:00 才列；使用大會場就要關
  },
  big: {
    title: '大會場',
    items: [
      '電燈：關閉',
      '水冷式落地箱型機：關閉',
      '麥克風W1、W2：放在電器室防潮箱內',
      '鵝頸麥克風：放回機櫃上充電座',
      '大會場門：關好並上鎖',
      '大會場電動鐵捲門：拉下',
    ],
  },
  small: {
    title: '小會場',
    items: [
      '電燈：關閉',
      '浸池電熱器：關閉', // 開關和小會場電燈在同一個電盤
      '水冷式落地箱型機：關閉',
      '麥克風W3、W4：放在電器室防潮箱內',
      '小會場門：關好',
      '1F後門：關好並上鎖',
    ],
  },
  r12: {
    title: '101.102室',
    items: [
      '電燈：關閉',
      '水冷式落地箱型機：關閉',
      '分離式冷氣：關閉',
    ],
  },
  doors: {
    title: '安全門',
    items: [
      '大會場黑板後方安全門：關好並上鎖',
      '小會場安全門：關好並上鎖',
    ], // 門禁：不論使用哪個會場、是否最後離開都要檢查
  },
  rooms: {
    title: '小房間',
    items: [
      '103室（兒童室）空調及電燈：關閉',
      '104室空調及電燈：關閉',
      '105室（長老室）空調及電燈：關閉',
    ], // 依序對應使用空間 r103、r104、r105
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
      '大會場抽排風開關：關閉',
      '小會場抽排風開關：關閉',
      '其他抽排風開關：全部關閉', // 非最後離開時狀態改為「無人使用區域已關閉」
    ],
  },
};

// 勾選畫面上的灰色小字（LINE 文字與圖片不放）
const HINTS = {
  'power-4': '男女廁、電器室、中廊、101、102、103、105、106',
  'doors-1': '104室前',
  'small-4': '兩道都要關：內側鐵網門（有彈簧會自動闔上，防蚊用）、外側深綠色門',
  'small-5': '從1F下樓梯往小會場會經過，門上有「凡呼求主名的就必得救」招牌',
  'power-0': '先將混音機軟體關機，再關總開關',
};
const CLEAN_HINTS = { corridor: '左、右兩條連通道' };

// 勾選畫面的「看圖」照片（images/check/；LINE 文字與圖片不放）
const PHOTO = {
  frontTimer: { src: 'images/check/front-timer.jpg', cap: 'B1前庭電箱（定時器）' },
  frontSwitch: { src: 'images/check/front-switch.jpg', cap: 'B1前庭牆上開關盒' },
  doorBig: { src: 'images/check/door-big.jpg', cap: '大會場黑板後方安全門' },
  panelSmall: { src: 'images/check/panel-small.jpg', cap: '小會場電盤：熱水器（浸池電熱器）、小會場電燈①②' },
  water: { src: 'images/check/water-switch.jpg', cap: '飲水機上方牆上的開關' },
  panelFan: { src: 'images/check/panel-fan.jpg', cap: '抽排風對照表與開關' },
  micW12: { src: 'images/check/mic-w12.jpg', cap: '大會場麥克風 W1、W2' },
  micW34: { src: 'images/check/mic-w34.jpg', cap: '小會場麥克風 W3、W4' },
  doorSmall: { src: 'images/check/door-small.jpg', cap: '小會場安全門（104室前）' },
  acUnit: { src: 'images/check/ac-unit.jpg', cap: '水冷式落地箱型機' },
  acPanel: { src: 'images/check/ac-panel.jpg', cap: '箱型機右下角小蓋子內：運轉操作轉到「停止」' },
  panelBig: { src: 'images/check/panel-big.jpg', cap: '大會場電燈電盤' },
  lockBig: { src: 'images/check/lock-big.jpg', cap: '大會場玻璃門旋鈕鎖' },
  shutterBig: { src: 'images/check/shutter-big.jpg', cap: '大會場電動鐵捲門（拉下）' },
  doorSmallMesh: { src: 'images/check/door-small-mesh.jpg', cap: '小會場門：內側鐵網門（彈簧自動闔上）' },
  doorSmallGreen: { src: 'images/check/door-small-green.jpg', cap: '小會場門：外側深綠色門' },
  doorBackOut: { src: 'images/check/door-back-out.jpg', cap: '1F後門外觀（凡呼求主名的就必得救）' },
  doorBackIn: { src: 'images/check/door-back-in.jpg', cap: '1F後門內側（門閂、門鎖）' },
  tapSinkF: { src: 'images/check/tap-sink-f.jpg', cap: '女廁洗手台水龍頭' },
  tapSinkM: { src: 'images/check/tap-sink-m.jpg', cap: '男廁洗手台水龍頭' },
  tapCleanF: { src: 'images/check/tap-clean-f.jpg', cap: '女廁洗手台下清潔用水龍頭' },
  tapCleanM: { src: 'images/check/tap-clean-m.jpg', cap: '男廁洗手台下清潔用水龍頭' },
  rackPower: { src: 'images/check/rack-power.jpg', cap: '電器室機櫃電源（PW-12）與鵝頸麥克風充電座' },
};
const PHOTOS = {
  'entrance-0': ['frontTimer', 'frontSwitch'],
  'entrance-1': ['frontTimer', 'frontSwitch'],
  'entrance-2': ['frontTimer', 'frontSwitch'],
  'big-0': ['panelBig'],
  'big-1': ['acUnit', 'acPanel'],
  'big-2': ['micW12'],
  'big-3': ['rackPower'],
  'doors-0': ['doorBig'],
  'doors-1': ['doorSmall'],
  'small-2': ['acUnit', 'acPanel'],
  'small-3': ['micW34'],
  'r12-1': ['acUnit', 'acPanel'],
  'big-4': ['lockBig'],
  'big-5': ['shutterBig'],
  'small-4': ['doorSmallMesh', 'doorSmallGreen'],
  'toilet-0': ['tapSinkF', 'tapSinkM'],
  'toilet-1': ['tapCleanF', 'tapCleanM'],
  'power-0': ['rackPower'],
  'small-0': ['panelSmall'],
  'small-1': ['panelSmall'],
  'small-5': ['doorBackOut', 'doorBackIn'],
  'water-0': ['water'],
  'power-1': ['panelFan'],
  'power-2': ['panelFan'],
  'power-3': ['panelFan'],
  'power-4': ['panelFan'],
};

// 項目文字（設備：狀態）；其他抽排風開關在非最後離開時狀態不同
function itemText(key, i) {
  if (key === 'power' && i === 4 && radio('last') === 'no') return '其他抽排風開關：無人使用區域已關閉';
  return SECTIONS[key].items[i];
}

// 主日晨興（早上 8–9 點）只列用得到的項目（數字為上方 items 的順序，從 0 起算）
// 麥克風項目（最後離開時，沒用的會場不列）
const MIC_ITEMS = { big: [2, 3], small: [3] };

const MORNING_ITEMS = {
  big: [0, 1, 4, 5], // 不列麥克風
  small: [0, 1, 2, 4, 5], // 不列麥克風
  power: [1, 2, 3, 4], // 不列電器室機櫃電源
};

/* 第二部分：整潔（只在主日擘餅聚會出現；每項選「完成」或「未使用」） */
const CLEAN = {
  entrance: { title: '1F正門入口', items: ['入口平台：已清掃', '入口樓梯：已清掃'] },
  yard: { title: 'B1前庭', items: ['地面：已清掃', '掃具：已歸位'] },
  big: {
    title: '大會場',
    items: ['地面：已清掃、拖地', '黑板：已擦拭', '桌椅：已歸位', '鋼琴布幔：已蓋好', '餅杯桌：無未清洗杯盤', '餅杯桌用品：已歸位'],
  },
  behind: { title: '黑板後區', items: ['地面：已清掃、拖地'] },
  corridor: { title: '中廊', items: ['地面：已清掃', '儲藏櫃：已整理', '各類用品：已歸位'] },
  toilet: { title: '廁所', items: ['男、女廁地面：已清掃', '男、女廁垃圾：已打包'] },
  water: { title: '飲水機', items: ['旁邊垃圾桶：已打包'] },
  small: {
    title: '小會場',
    items: ['地面：已清掃、拖地', '黑板：已擦拭', '椅子：已歸位', '鋼琴：已蓋好', '浸池：水已排空', '廚房：已整潔'],
  },
  rooms: {
    title: '小房間',
    items: ['101.102室地面：已清掃、拖地', '101.102室鋼琴：已蓋好', '103室（兒童室）地面：已清掃、拖地', '104室地面：已清掃、拖地', '105室（長老室）地面：已清掃、拖地'],
  },
  feast: { title: '愛筵', items: ['愛筵桌：已擦拭並歸位', '餐具：已清洗', '愛筵垃圾：已打包'] },
  back: { title: '後門梯間', items: ['樓梯：已清掃', '掃具：已歸位'] },
  trash: { title: '垃圾清運', items: ['垃圾：已拿到垃圾場倒'] },
};
const CLEAN_ORDER = Object.keys(CLEAN);
// 學生專項選大專／青少年／大專及青少年時，預先勾選的區域（可再取消或補勾）
const AREA_PRESETS = {
  college: ['small', 'rooms'],
  youth: ['big', 'behind'],
  both: ['big', 'behind', 'small', 'rooms'],
};

const PLACES = ['大會場', '小會場', '101.102室', '103室', '104室', '105室'];
const ROOMS = new Set(['101.102室', '103室', '104室', '105室']);
const DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
// 區塊編號（0 起算）：一、二…十、十一…二十、二十一…
function cn(i) {
  const n = i + 1;
  if (n < 10) return DIGITS[n];
  const t = Math.floor(n / 10);
  return `${t === 1 ? '' : DIGITS[t]}十${DIGITS[n % 10]}`;
}
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

const $ = (id) => document.getElementById(id);
const checked = new Set();
const cleanStatus = {}; // 整潔項目：{ 'big-0': 'done' | 'na' }
let cleanAreas = []; // 本次負責整理的區域
let lastPreset = []; // 上一次分組預選的區域（換分組時先取消）
let showErrors = false; // 第一次按「複製文字」或「傳送到 LINE」後才顯示紅字
let doneAt = null; // 檢查完成時間：第一次按「複製文字」或「傳送到 LINE」時記錄；之後改了內容就重新記錄

/* ---------- 日期、時間格式：2026/12/11(週五)、晚上 07:00 ---------- */

const pad2 = (n) => String(n).padStart(2, '0');

function fmtDate(d) {
  return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}(週${WEEKDAYS[d.getDay()]})`;
}

/* 'HH:MM' → ['晚上', '07:00']：00–11 上午、12–17 下午、18–23 晚上（12 小時制） */
function periodOf(hm) {
  const [h, m] = hm.split(':').map(Number);
  const period = h < 12 ? '上午' : h < 18 ? '下午' : '晚上';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return [period, `${pad2(h12)}:${pad2(m)}`];
}

function fmt12(hm) {
  return periodOf(hm).join(' ');
}

/* 同一時段只寫一次：晚上 07:00–09:00；跨時段：下午 05:00–晚上 07:00 */
function fmtRange(a, b) {
  const [pa, ta] = periodOf(a);
  const [pb, tb] = periodOf(b);
  return pa === pb ? `${pa} ${ta}–${tb}` : `${pa} ${ta}–${pb} ${tb}`;
}

function fmtDateTime(d) {
  return `${fmtDate(d)} ${fmt12(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`)}`;
}

/* ---------- 時間下拉選單：每 30 分鐘一格；結束只列開始之後 ---------- */

const SLOTS = Array.from({ length: 48 }, (_, i) => `${pad2(Math.floor(i / 2))}:${i % 2 ? '30' : '00'}`);
const addMin = (hm, min) => {
  const [h, m] = hm.split(':').map(Number);
  const t = Math.min(23 * 60 + 30, h * 60 + m + min);
  return `${pad2(Math.floor(t / 60))}:${pad2(t % 60)}`;
};

function fillOptions(sel, list, value) {
  sel.innerHTML = '';
  for (const v of list) {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = fmt12(v);
    sel.appendChild(o);
  }
  if (value && list.includes(value)) sel.value = value;
}

/* 設定開始、結束時間；結束時間不晚於開始就改成開始 + 2 小時 */
function setTimes(start, end) {
  fillOptions($('timeStart'), SLOTS.slice(0, -1), start);
  const s0 = $('timeStart').value;
  const ends = SLOTS.filter((v) => v > s0);
  let e0 = end && end > s0 && ends.includes(end) ? end : addMin(s0, 120);
  if (!ends.includes(e0)) e0 = ends[ends.length - 1];
  fillOptions($('timeEnd'), ends, e0);
}

/* 開網頁時的預設時間：現在的整點往前 3 小時開始，再加 2 小時結束 */
let openTimes = ['', ''];
function defaultTimes() {
  const h = Math.max(0, new Date().getHours() - 3);
  const start = `${pad2(h)}:00`;
  openTimes = [start, addMin(start, 120)];
  return openTimes;
}

function showDateLabel() {
  const v = $('date').value;
  if (!v) { $('dateLabel').textContent = ''; return; }
  const [y, m, d] = v.split('-').map(Number);
  $('dateLabel').textContent = fmtDate(new Date(y, m - 1, d));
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
  return sameDay ? fmt12(`${p(d.getHours())}:${p(d.getMinutes())}`) : fmtDateTime(d);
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

function isBread() {
  return radio('purpose') === 'bread';
}

/* 使用單位（單選）：點選的按鈕，或「其他單位」輸入框有文字時為 'other' */
function units() {
  const picked = [...document.querySelectorAll('input[name="unit"]:checked')].map((el) => el.value);
  if (picked.length) return picked;
  return $('unitOther').value.trim() ? ['other'] : [];
}

function setUnits(list) {
  document.querySelectorAll('input[name="unit"]').forEach((el) => { el.checked = list.includes(el.value); });
}

/* 學生專項選了哪一組（大專／青少年／大專及青少年），沒選回傳 null */
function studentGroup() {
  return STUDENT.find((v) => units().includes(v)) || null;
}

/* 使用單位文字 */
function unitText() {
  const out = [];
  for (const v of UNIT_ORDER) {
    if (!units().includes(v)) continue;
    if (v === 'other') out.push($('unitOther').value.trim() || '○○');
    else out.push(UNIT_LABELS[v]);
  }
  return out.join('、') || '○○';
}

/* 使用空間（可複選） */
function spaces() {
  return SPACE_KEYS.filter((v) => document.querySelector(`input[name="space"][value="${v}"]`).checked);
}

function setSpaces(list) {
  document.querySelectorAll('input[name="space"]').forEach((el) => { el.checked = list.includes(el.value); });
}

function ourUnit() {
  return unitText();
}

/* 第一部分各區要列哪幾項 */
/* B1前庭是戶外，結束時間晚於 18:00 才列 */
function evening() {
  return ($('timeEnd').value || '') > '18:00';
}

function itemsFor(key) {
  const purpose = radio('purpose');
  if (key === 'entrance' && !evening()) return [];
  if (purpose === 'morning' && MORNING_ITEMS[key]) return MORNING_ITEMS[key];
  return SECTIONS[key].items.map((_, i) => i);
}

/* ---------- 依目前選擇決定要檢查哪些區塊 ---------- */

function plan() {
  const ours = spaces();
  const last = radio('last');
  if (!ours.length || !last) return null;

  // 每個區塊：{ key, items: [索引...] }
  const sections = [];
  const morning = radio('purpose') === 'morning';
  const all = itemsFor;
  const venues = morning ? ['small', 'big', 'r12'] : ['big', 'small', 'r12']; // 晨興主要用小會場，排前面
  const push = (key, items) => { if (items.length) sections.push({ key, items }); };
  let handover = null;
  let onlyRooms = false;
  let shared = [];

  if (last === 'yes') {
    // 全部順帶檢查；但麥克風只列我們用過的會場（W 系列與鵝頸麥克風）
    ['entrance', ...venues, 'doors', 'rooms', 'toilet', 'water', 'power'].forEach((key) => {
      const skip = MIC_ITEMS[key] && !ours.includes(key) ? MIC_ITEMS[key] : [];
      push(key, all(key).filter((i) => !skip.includes(i)));
    });
  } else {
    const list = filledOthers();
    const places = list.flatMap((o) => o.places);
    // 我們用過、但還有單位在用的場地：整區不列（含麥克風、抽排風），由最後離開的人檢查
    shared = ours.filter((k) => places.includes(PLACE_OF[k]));
    const free = ours.filter((k) => !shared.includes(k));

    if (free.includes('big')) push('entrance', all('entrance')); // 前庭燈跟著大會場
    venues.forEach((key) => { if (free.includes(key)) push(key, all(key)); });
    // 安全門跟著所屬會場：我們用過且沒人續用的會場才列（只用小房間不列）
    push('doors', [free.includes('big') ? 0 : -1, free.includes('small') ? 1 : -1].filter((i) => i >= 0));
    // 小房間：只列我們用過、且沒人續用的房間
    push('rooms', ROOM_KEYS.map((k, i) => (free.includes(k) ? i : -1)).filter((i) => i >= 0));

    // 廁所：留下來的單位有用大會場或小會場，就由他們負責，不列；只用小房間（或還沒勾場地）才列
    const othersUseVenue = places.some((p) => p === '大會場' || p === '小會場');
    if (!othersUseVenue) sections.push({ key: 'toilet', items: all('toilet') });

    // 還在的人只用小房間：電器室機櫃仍由我們關（小房間不用麥克風），冷卻水塔交給對方
    onlyRooms = places.length > 0 && places.every((p) => ROOMS.has(p));
    const power = [];
    if (onlyRooms) {
      // 小房間沒開箱型機時，冷卻水塔也由我們關
      power.push(...(radio('roomAc') === 'no' ? [0, 1] : [0]));
    }
    // 抽排風：我們用過、且沒有其他單位還在用的會場才關；其他抽排風一律列（無人使用區域已關閉）
    if (free.includes('big')) power.push(2);
    if (free.includes('small')) power.push(3);
    power.push(4);
    push('power', power.filter((i) => all('power').includes(i)));
    handover = true;
  }

  return { spaces: ours, last, sections, handover, onlyRooms, shared };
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
  renderClean();
  if (!p) {
    update();
    return;
  }

  box.appendChild(partTitle('power', '水電門禁'));
  applyCollapse();

  // 勾選畫面說明：還有單位在用的會場不列（LINE 文字與圖片不放）
  if (p.shared.length) {
    const note = document.createElement('p');
    note.className = 'shared-note';
    note.textContent = `${p.shared.map((k) => SPACE_NAMES[k]).join('、')}仍有單位使用，不需檢查`;
    box.appendChild(note);
  }

  p.sections.forEach((s, n) => {
    const def = SECTIONS[s.key];
    const card = document.createElement('section');
    card.className = 'card';
    card.id = `sec-${s.key}`;

    const head = document.createElement('h2');
    head.className = 'section-title';
    const t = document.createElement('span');
    t.textContent = `${cn(n)}、${def.title}`;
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
      const [name, state] = itemText(s.key, i).split('：');
      const text = document.createElement('span');
      text.className = 'text';
      text.textContent = name;
      if (HINTS[id]) {
        const hint = document.createElement('small');
        hint.className = 'hint';
        hint.textContent = HINTS[id];
        text.appendChild(hint);
      }
      const st = document.createElement('span');
      st.className = 'state';
      st.textContent = state || '';
      row.append(input, boxEl, text, st);
      if (PHOTOS[id]) {
        const pb = document.createElement('button');
        pb.type = 'button';
        pb.className = 'photo-btn';
        pb.dataset.photos = id;
        pb.textContent = '看圖';
        pb.setAttribute('aria-label', `看${name}的照片`);
        row.appendChild(pb);
      }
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

/* ---------- 第二部分：整潔 ---------- */

function buildAreaChips() {
  const seg = $('areaSeg');
  CLEAN_ORDER.forEach((key) => {
    const lab = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.name = 'area';
    cb.value = key;
    const sp = document.createElement('span');
    sp.textContent = CLEAN[key].title;
    lab.append(cb, sp);
    seg.appendChild(lab);
  });
}

function syncAreaChips() {
  document.querySelectorAll('input[name="area"]').forEach((el) => { el.checked = cleanAreas.includes(el.value); });
}

function selectedAreas() {
  return CLEAN_ORDER.filter((k) => cleanAreas.includes(k));
}

/* ---------- 看圖：照片檢視 ---------- */

let viewerList = [];
let viewerIdx = 0;
let viewerBack = null;

function showPhoto() {
  const ph = PHOTO[viewerList[viewerIdx]];
  $('viewerImg').src = ph.src;
  $('viewerImg').alt = ph.cap;
  $('viewerCap').textContent = viewerList.length > 1 ? `${ph.cap}（${viewerIdx + 1}/${viewerList.length}）` : ph.cap;
  $('viewerPrev').hidden = $('viewerNext').hidden = viewerList.length < 2;
}

function openPhotos(list) {
  if (!list.length) return;
  viewerList = list;
  viewerIdx = 0;
  viewerBack = document.activeElement;
  showPhoto();
  $('viewer').hidden = false;
  document.body.classList.add('no-scroll');
  $('viewerClose').focus();
}

function closePhotos() {
  $('viewer').hidden = true;
  document.body.classList.remove('no-scroll');
  viewerBack?.focus?.();
}

function stepPhoto(d) {
  viewerIdx = (viewerIdx + d + viewerList.length) % viewerList.length;
  showPhoto();
}

/* ---------- 大標題（水電門禁／整潔）：點一下收合、展開；捲動時固定在頂端 ---------- */

const collapsed = { power: false, clean: false };
const PART_BOX = { power: 'checklist', clean: 'cleanPart' };

function partTitle(part, text) {
  const h = document.createElement('h2');
  h.className = 'part-title';
  h.dataset.part = part;
  h.setAttribute('role', 'button');
  h.tabIndex = 0;
  const t = document.createElement('span');
  t.textContent = text;
  const c = document.createElement('span');
  c.className = 'part-count';
  const chev = document.createElement('span');
  chev.className = 'chev';
  chev.setAttribute('aria-hidden', 'true');
  h.append(t, c, chev);
  return h;
}

function applyCollapse() {
  Object.entries(PART_BOX).forEach(([part, id]) => {
    const box = $(id);
    box.classList.toggle('collapsed', collapsed[part]);
    const h = box.querySelector(':scope > .part-title');
    if (h) h.setAttribute('aria-expanded', String(!collapsed[part]));
  });
}

function togglePart(h) {
  const part = h.dataset.part;
  const stuck = h.getBoundingClientRect().top <= 1; // 標題正固定在頂端
  collapsed[part] = !collapsed[part];
  applyCollapse();
  // 收合時若標題原本固定在頂端，捲回標題的位置，避免畫面跳到別處
  if (collapsed[part] && stuck) {
    const top = $(PART_BOX[part]).getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: Math.max(0, top - 8) });
  }
}

function renderClean() {
  const show = isBread();
  $('cleanPart').hidden = !show;
  const box = $('cleanList');
  box.innerHTML = '';
  if (!show) return;
  syncAreaChips();
  selectedAreas().forEach((key, n) => {
    const def = CLEAN[key];
    const card = document.createElement('section');
    card.className = 'card';
    card.id = `csec-${key}`;

    const head = document.createElement('h2');
    head.className = 'section-title';
    const t = document.createElement('span');
    t.textContent = `${cn(n)}、${def.title}`;
    if (CLEAN_HINTS[key]) {
      const hint = document.createElement('small');
      hint.className = 'hint inline';
      hint.textContent = CLEAN_HINTS[key];
      t.appendChild(hint);
    }
    const count = document.createElement('span');
    count.className = 'count';
    head.append(t, count);
    card.appendChild(head);

    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'ghost all-done';
    allBtn.dataset.allDone = key;
    allBtn.textContent = '這區全部完成';
    card.appendChild(allBtn);

    def.items.forEach((item, i) => {
      const id = `${key}-${i}`;
      const [name, state] = item.split('：');
      const row = document.createElement('div');
      row.className = 'check clean-row';
      const text = document.createElement('span');
      text.className = 'text';
      text.textContent = name;
      const target = document.createElement('small');
      target.className = 'target';
      target.textContent = state;
      text.appendChild(target);
      const seg = document.createElement('div');
      seg.className = 'seg mini';
      [['done', '完成'], ['na', '未使用']].forEach(([v, label]) => {
        const lab = document.createElement('label');
        const r = document.createElement('input');
        r.type = 'radio';
        r.name = `clean-${id}`;
        r.value = v;
        r.dataset.clean = id;
        r.checked = cleanStatus[id] === v;
        const sp = document.createElement('span');
        sp.textContent = label;
        lab.append(r, sp);
        seg.appendChild(lab);
      });
      row.append(text, seg);
      card.appendChild(row);
    });
    box.appendChild(card);
  });
}

function cleanIds() {
  if (!isBread()) return [];
  return selectedAreas().flatMap((key) => CLEAN[key].items.map((_, i) => `${key}-${i}`));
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
  if (!units().length) add($('unitSeg'), '尚未選擇');
  if (!radio('purpose')) add(document.querySelector('input[name="purpose"]').closest('.seg'), '尚未選擇');
  if (radio('purpose') === 'other' && !$('purposeOther').value.trim()) add($('purposeOther'), '尚未填寫');
  if (!$('date').value) add($('date'), '尚未選擇');
  if (!$('timeStart').value || !$('timeEnd').value) add(document.querySelector('.time-row'), '尚未選擇');
  else if ($('timeEnd').value <= $('timeStart').value) add(document.querySelector('.time-row'), '結束時間要晚於開始時間');
  if (!$('leader').value.trim()) add($('leader'), '尚未填寫');
  if (!spaces().length) add(document.querySelector('.seg3'), '尚未選擇');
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
  if (isBread()) {
    if (!cleanAreas.length) add($('areaSeg'), '尚未選擇');
    for (const id of cleanIds()) {
      if (cleanStatus[id]) continue;
      const r = document.querySelector(`input[data-clean="${id}"]`);
      if (r) list.push({ el: r.closest('.check').querySelector('.text'), msg: '尚未選擇', inside: true });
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
  const unit = unitText();
  const purpose = radio('purpose') === 'other' ? ($('purposeOther').value.trim() || '○○') : PURPOSES[radio('purpose')] || PURPOSES.default;
  const [y, m, d] = $('date').value.split('-').map(Number);
  const time = `${fmtDate(new Date(y, m - 1, d))} ${fmtRange($('timeStart').value, $('timeEnd').value)}`;
  const space = p.spaces.map((k) => SPACE_NAMES[k]).join('、');

  const lines = [
    TITLE,
    `使用單位：${unit}`,
    `使用事由：${purpose}`,
    `使用時間：${time}`,
    `使用空間：${space}`,
    `會後負責人：${$('leader').value.trim()}`,
    `檢查完成時間：${fmtDateTime(doneAt || new Date())}`,
  ];

  const bread = isBread();
  if (bread) lines.push('', '【水電門禁】');
  p.sections.forEach((s, n) => {
    const def = SECTIONS[s.key];
    if (!(bread && n === 0)) lines.push('');
    lines.push(`${cn(n)}、${def.title}`);
    s.items.forEach((i) => lines.push(`☑${itemText(s.key, i)}`));
  });

  if (p.handover) lines.push('', ...handoverLines());

  if (bread) {
    const areas = selectedAreas();
    lines.push('', `【整潔】負責區域：${areas.map((k) => CLEAN[k].title).join('、')}`);
    areas.forEach((key, n) => {
      if (n > 0) lines.push('');
      lines.push(`${cn(n)}、${CLEAN[key].title}`);
      CLEAN[key].items.forEach((item, i) => {
        if (cleanStatus[`${key}-${i}`] === 'na') lines.push(`${item.split('：')[0]}：未使用`);
        else lines.push(`☑${item}`);
      });
    });
  }
  return lines.join('\n');
}

function update() {
  const p = plan();
  const missingList = findAllMissing();
  const ready = missingList.length === 0;

  // 大標題上的進度
  const pc = document.querySelector('#checklist .part-count');
  if (pc) {
    const ids = p ? requiredChecks(p) : [];
    pc.textContent = ids.length ? `${ids.filter((id) => checked.has(id)).length}/${ids.length}` : '';
  }
  const cc = document.querySelector('#cleanPart .part-count');
  if (cc) {
    const cids = cleanIds();
    cc.textContent = cids.length ? `${cids.filter((id) => cleanStatus[id]).length}/${cids.length}` : '';
  }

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

  for (const key of isBread() ? selectedAreas() : []) {
    const n = CLEAN[key].items.length;
    const done = CLEAN[key].items.filter((_, i) => cleanStatus[`${key}-${i}`]).length;
    const el = document.querySelector(`#csec-${key} .count`);
    if (el) {
      el.textContent = `${done}/${n}`;
      el.classList.toggle('done', done === n);
      el.classList.toggle('bad', showErrors && done < n);
    }
  }

  const prog = $('progress');
  if (!spaces().length) {
    prog.textContent = '請先選擇使用空間';
  } else if (!radio('last')) {
    prog.textContent = '請選擇離開前會所還有沒有其他單位';
  } else {
    const ids = requiredChecks(p);
    const cids = cleanIds();
    const done = ids.filter((id) => checked.has(id)).length + cids.filter((id) => cleanStatus[id]).length;
    ids.push(...cids);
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
      units: units(), unitOther: $('unitOther').value,
      cleanAreas, cleanStatus, lastPreset,
      purpose: radio('purpose'), purposeOther: $('purposeOther').value,
      date: $('date').value, timeStart: $('timeStart').value, timeEnd: $('timeEnd').value, openTimes,
      spaces: spaces(), last: radio('last'), roomAc: radio('roomAc'),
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
    localStorage.removeItem('checkout-state-v4');
    localStorage.removeItem('checkout-state-v5');
    localStorage.removeItem('checkout-state-v6');
    localStorage.removeItem('checkout-state-v7');
    localStorage.removeItem('checkout-state-v8');
    localStorage.removeItem('checkout-state-v9');
    localStorage.removeItem('checkout-state-v10');
  } catch (e) { /* ignore */ }
  $('date').value = todayStr();
  setTimes(...defaultTimes());
  showDateLabel();
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STATE_KEY) || 'null'); } catch (e) { s = null; }
  if (!s || Date.now() - s.savedAt > STATE_MAX_AGE) return;
  if (Array.isArray(s.units)) setUnits(s.units.filter((v) => UNIT_ORDER.includes(v) && (!ONLY_STUDENT || STUDENT.includes(v))));
  $('unitOther').value = s.unitOther || '';
  if (Array.isArray(s.cleanAreas)) cleanAreas = s.cleanAreas.filter((k) => CLEAN[k]);
  if (Array.isArray(s.lastPreset)) lastPreset = s.lastPreset;
  if (s.cleanStatus && typeof s.cleanStatus === 'object') Object.assign(cleanStatus, s.cleanStatus);
  if (PURPOSES[s.purpose] || s.purpose === 'other') setRadio('purpose', s.purpose);
  if (Array.isArray(s.openTimes)) openTimes = s.openTimes;
  if (typeof s.purposeOther === 'string') $('purposeOther').value = s.purposeOther;
  lastPurpose = radio('purpose');
  if (s.date) $('date').value = s.date;
  showDateLabel();
  if (s.timeStart) setTimes(s.timeStart, s.timeEnd);
  if (Array.isArray(s.spaces)) setSpaces(s.spaces);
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
  setUnits([]); $('unitOther').value = ''; $('purposeOther').value = '';
  cleanAreas = [];
  lastPreset = [];
  Object.keys(cleanStatus).forEach((k) => delete cleanStatus[k]);
  document.querySelectorAll('input[name="purpose"]').forEach((el) => { el.checked = false; });
  lastPurpose = '';
  $('date').value = todayStr();
  showDateLabel();
  setTimes(...defaultTimes());
  setSpaces([]);
  document.querySelectorAll('input[name="last"], input[name="roomAc"]').forEach((el) => { el.checked = false; });
  syncOtherInputs();
  renderOthers();
  renderChecklist();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------- 互動 ---------- */

/* 選主日晨興：時間改 08:00–09:00、使用空間選小會場；改回其他事由時，時間還原成晚上 */
const PURPOSE_TIMES = { default: ['20:00', '21:30'], morning: ['08:00', '09:00'], bread: ['09:30', '13:00'] };

/* 換事由時：時間若還是某個事由的預設值，就換成新事由的預設；晨興預選小會場、擘餅預選兩個都用 */
function applyPurposeDefaults(value, prev) {
  const [s0, e0] = [$('timeStart').value, $('timeEnd').value];
  // 時間沒手動改過（還是某事由的預設或開網頁時的預設）才自動換
  const untouched = [...Object.values(PURPOSE_TIMES), openTimes].some(([a, b]) => a === s0 && b === e0);
  if (untouched) {
    if (PURPOSE_TIMES[value]) setTimes(...PURPOSE_TIMES[value]);
    else setTimes(...defaultTimes()); // 事奉交通、其他：現在的整點往前 3 小時，加 2 小時
  }
  if (value === 'other') {
    $('purposeOther').hidden = false;
    $('purposeOther').focus();
  }
  if (value === 'morning') setSpaces(['small']);
  if (value === 'bread') {
    setSpaces(['big', 'small']);
    if (prev !== 'bread' && !cleanAreas.length && studentGroup()) applyGroupPreset(studentGroup());
  }
}

/* 學生專項選組：預選常用整潔區域（換組時先取消上一次預選的） */
function applyGroupPreset(group) {
  cleanAreas = cleanAreas.filter((k) => !lastPreset.includes(k));
  const add = AREA_PRESETS[group] || [];
  add.forEach((k) => { if (!cleanAreas.includes(k)) cleanAreas.push(k); });
  lastPreset = add;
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
  // 收合的部分有漏勾，先展開
  Object.entries(PART_BOX).forEach(([part, id]) => {
    if (list.some((m) => $(id).contains(m.el))) collapsed[part] = false;
  });
  applyCollapse();
  update();
  toast(`還有 ${list.length} 處尚未完成，已用紅字標示`);
  const first = list[0].el.closest('.check, .field, .seg, .time-row, .other-entry') || list[0].el;
  const top = first.getBoundingClientRect().top + window.scrollY - 90;
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  return true;
}

function syncOtherInputs() {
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

let lastPurpose = '';

document.addEventListener('change', (e) => {
  const t = e.target;
  const prevPurpose = lastPurpose;
  if (t.name === 'purpose') lastPurpose = t.value;
  doneAt = null; // 內容改了，完成時間重新記錄
  if (t.id === 'date' || t.id === 'timeStart' || t.id === 'timeEnd') timeBlock = null;
  if (t.matches('input[type="radio"][data-clean]')) {
    cleanStatus[t.dataset.clean] = t.value;
    update();
    return;
  }
  if (t.name === 'area') {
    cleanAreas = [...document.querySelectorAll('input[name="area"]:checked')].map((el) => el.value);
    renderClean();
    update();
    return;
  }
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
  if (t.name === 'purpose') applyPurposeDefaults(t.value, prevPurpose);
  if (t.name === 'unit') {
    $('unitOther').value = ''; // 點了按鈕就清空「其他單位」
    if (isBread()) applyGroupPreset(studentGroup()); // 擘餅聚會時依學生專項組別預選整潔區域
    renderClean();
  }
  if (t.name === 'unit' || t.name === 'purpose') {
    syncOtherInputs();
    renderHandover();
    if (t.name === 'purpose') renderChecklist(); else update();
    return;
  }
  if (t.id === 'date') showDateLabel();
  if (t.id === 'timeStart') setTimes(t.value, $('timeEnd').value); // 結束選單只列開始之後
  if (t.name === 'space' || t.name === 'last' || t.name === 'roomAc' || t.id === 'timeEnd' || t.id === 'timeStart') {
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
  if (t.id === 'unitOther' && t.value.trim()) {
    // 有輸入「其他單位」就取消按鈕
    const had = studentGroup();
    document.querySelectorAll('input[name="unit"]').forEach((el) => { el.checked = false; });
    if (had && isBread()) { applyGroupPreset(null); renderClean(); }
  }
  renderHandover();
  update();
});

document.addEventListener('click', (e) => {
  const pb = e.target.closest('.photo-btn');
  if (pb) {
    e.preventDefault(); // 不要勾到旁邊的方框
    e.stopPropagation();
    openPhotos(PHOTOS[pb.dataset.photos] || []);
    return;
  }
  const partH = e.target.closest('.part-title[data-part]');
  if (partH) {
    togglePart(partH);
    return;
  }
  const allBtn = e.target.closest('[data-all-done]');
  if (allBtn) {
    const key = allBtn.dataset.allDone;
    CLEAN[key].items.forEach((_, i) => { cleanStatus[`${key}-${i}`] = 'done'; });
    doneAt = null;
    renderClean();
    update();
    return;
  }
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
  if (!IS_DESKTOP) imagePromise = makeImageFiles(); // 手機先畫好，按「傳送圖片」時可以馬上分享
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
  const files = await (imagePromise || makeImageFiles());
  closeSheet();
  if (!files) {
    toast('無法產生圖片，請改用傳送文字');
    return;
  }
  if (navigator.canShare && navigator.canShare({ files })) {
    try {
      await navigator.share({ files });
    } catch (e) {
      if (e && e.name !== 'AbortError') downloadFiles(files);
    }
    return;
  }
  downloadFiles(files);
});

/* 電腦版：不用分享，一律下載（一張圖；格式 PNG／JPG／PDF） */
document.querySelectorAll('#downloadRow [data-format]').forEach((btn) => btn.addEventListener('click', async () => {
  const fmt = btn.dataset.format;
  const file = await makeDownloadFile(fmt);
  closeSheet();
  if (!file) {
    toast('無法產生檔案，請改用複製文字');
    return;
  }
  downloadFiles([file]);
}));

document.querySelectorAll('#sheet [data-close]').forEach((el) => el.addEventListener('click', closeSheet));

function downloadFiles(files) {
  files.forEach((file, i) => setTimeout(() => {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }, i * 400));
  if (IS_DESKTOP) toast(`已下載 ${files[0].name}，請從「下載」資料夾拖進 LINE`);
  else toast(files.length > 1 ? `已下載 ${files.length} 張圖片，請從相簿傳到 LINE` : '已下載圖片，請從相簿傳到 LINE');
}

/* 圖片內容：和 LINE 文字相同；每張水電門禁最多 4 區、整潔最多 6 區，超過的換下一張 */
const POWER_PER_PAGE = 4;
const CLEAN_PER_PAGE = 6;

function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

function buildPages() {
  const lines = buildText().split('\n');
  const p = plan();
  const infoEnd = lines.indexOf('');
  const info = lines.slice(1, infoEnd).map((l) => {
    const k = l.indexOf('：');
    return [l.slice(0, k), l.slice(k + 1)];
  });
  const get = (label) => (info.find(([l]) => l === label) || [])[1] || '';
  const bread = isBread();
  const groups = []; // 每張圖的區塊

  // 水電門禁
  const power = p.sections.map((s, n) => ({
    type: 'section',
    title: `${cn(n)}、${SECTIONS[s.key].title}`,
    items: s.items.map((i) => [...itemText(s.key, i).split('：'), true]),
  }));
  const powerPages = chunk(power, POWER_PER_PAGE);
  powerPages.forEach((secs, i) => {
    const blocks = [];
    if (bread) blocks.push({ type: 'part', text: i ? '水電門禁（續）' : '水電門禁' });
    blocks.push(...secs);
    if (i === powerPages.length - 1 && p.handover) blocks.push({ type: 'tail', lines: handoverLines() });
    groups.push(blocks);
  });

  // 整潔（擘餅聚會）
  if (bread) {
    const areas = selectedAreas();
    const clean = areas.map((key, n) => ({
      type: 'section',
      title: `${cn(n)}、${CLEAN[key].title}`,
      items: CLEAN[key].items.map((item, i) => {
        const [name, state] = item.split('：');
        return cleanStatus[`${key}-${i}`] === 'na' ? [name, '未使用', false] : [name, state, true];
      }),
    }));
    const areaText = areas.map((k) => CLEAN[k].title).join('、');
    chunk(clean, CLEAN_PER_PAGE).forEach((secs, i) => {
      groups.push([{ type: 'part', text: i ? '整潔（續）' : `整潔　負責區域：${areaText}` }, ...secs]);
    });
  }

  // 第 1 張放完整基本資料，其他張放精簡兩行，單獨看也知道是哪一次
  const brief = [
    [null, `${get('使用時間')}｜${get('使用事由')}`],
    [null, `${get('使用單位')}｜會後負責人：${get('會後負責人')}`],
  ];
  const total = groups.length;
  return groups.map((blocks, i) => ({
    page: total > 1 ? `第${i + 1}頁，共${total}頁` : '',
    info: i ? brief : info,
    blocks,
  }));
}

const FONT = '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
// 墨綠金：主色、淡色色帶、強調色（金）、文字、次要文字、分隔線、背景
const C = { green: '#24493d', soft: '#e3e9e2', gold: '#a9822f', ink: '#1f2622', muted: '#7a7d76', line: '#e4dfd3', bg: '#f4f2ea' };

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

  // 頁碼（左上角）
  if (m.page) {
    if (draw) {
      ctx.fillStyle = C.muted;
      ctx.font = `400 26px ${FONT}`;
      ctx.textBaseline = 'top';
      ctx.fillText(m.page, P, 34);
    }
    y = 78;
  } else {
    y = 48;
  }
  y = drawHeader(ctx, m.info, P, W - P * 2, y, draw);
  for (const b of m.blocks) y = drawBlock(ctx, b, P, W - P, y, draw);
  return y + P;
}

/* 標題與基本資料（左邊 L、寬 Wd），回傳下一段的 y */
function drawHeader(ctx, info, L, Wd, y, draw) {
  // 標題：左邊一條主色線
  if (draw) {
    ctx.fillStyle = C.green;
    roundRect(ctx, L, y, 10, 108, 5);
    ctx.fill();
    ctx.textBaseline = 'top';
    ctx.fillStyle = C.muted;
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText('第33.58.93.94聚會所', L + 30, y + 4);
    ctx.fillStyle = C.green;
    ctx.font = `700 50px ${FONT}`;
    ctx.fillText('使用後離場檢查', L + 30, y + 46);
  }
  y += 108 + 38;

  // 基本資料
  for (const [label, value] of info) {
    ctx.font = `400 34px ${FONT}`;
    const lw = label ? ctx.measureText(`${label}：`).width : 0;
    ctx.font = `${label ? 700 : 400} 34px ${FONT}`;
    const vl = wrapText(ctx, value || '', Wd - lw);
    if (draw) {
      ctx.textBaseline = 'top';
      if (label) {
        ctx.fillStyle = C.muted;
        ctx.font = `400 34px ${FONT}`;
        ctx.fillText(`${label}：`, L, y);
      }
      ctx.fillStyle = C.ink;
      ctx.font = `${label ? 700 : 400} 34px ${FONT}`;
      vl.forEach((l, i) => ctx.fillText(l, L + lw, y + i * 48));
    }
    y += vl.length * 48 + 4;
  }
  y += 20;

  return y;
}

/* 一個區塊（分部標題／區域／交代句），畫在 L～R 之間，回傳下一段的 y */
function drawBlock(ctx, b, L, R, y, draw) {
  const boxS = 40;
  const nameX = L + boxS + 22;
  const stateRight = R;
  if (b.type === 'part') {
    // 分部標題（水電門禁／整潔）
    y += 10;
    ctx.font = `700 36px ${FONT}`;
    const pl = wrapText(ctx, b.text, R - L - 40);
    const h = pl.length * 48 + 36;
    if (draw) {
      ctx.fillStyle = C.soft;
      roundRect(ctx, L, y, R - L, h, 14);
      ctx.fill();
      ctx.fillStyle = C.green;
      ctx.textBaseline = 'top';
      pl.forEach((l, i) => ctx.fillText(l, L + 24, y + 22 + i * 48));
    }
    y += h + 16;
    return y;
  }
  if (b.type === 'tail') {
    // 結尾交代
    y += 10;
    ctx.font = `400 34px ${FONT}`;
    const lines = b.lines.flatMap((t) => wrapText(ctx, t, R - L - 40));
    const boxH = lines.length * 50 + 44;
    if (draw) {
      ctx.fillStyle = C.soft;
      roundRect(ctx, L, y, R - L, boxH, 18);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.textBaseline = 'top';
      lines.forEach((l, i) => ctx.fillText(l, L + 20, y + 22 + i * 50));
    }
    y += boxH + 20;
    return y;
  }
  const sec = b;
  y += 14;
  if (draw) {
    ctx.fillStyle = C.green;
    ctx.font = `700 38px ${FONT}`;
    ctx.textBaseline = 'top';
    ctx.fillText(sec.title, L, y);
    const done = sec.items.filter((it) => it[2]).length;
    ctx.fillStyle = C.gold;
    ctx.font = `700 30px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${done}/${sec.items.length}`, R, y + 6);
    ctx.textAlign = 'left';
  }
  y += 62;
  for (const [name, state, done] of sec.items) {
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
      ctx.moveTo(L, y - 13);
      ctx.lineTo(R, y - 13);
      ctx.stroke();
      const by = y + (rowH - 26 - boxS) / 2;
      if (done) {
        // 勾選框
        ctx.fillStyle = C.green;
        roundRect(ctx, L, by, boxS, boxS, 9);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(L + 10, by + 21);
        ctx.lineTo(L + 17, by + 29);
        ctx.lineTo(L + 31, by + 12);
        ctx.stroke();
      } else {
        // 未使用：空框
        ctx.strokeStyle = C.line;
        ctx.lineWidth = 3;
        roundRect(ctx, L + 1.5, by + 1.5, boxS - 3, boxS - 3, 9);
        ctx.stroke();
      }
      // 設備名稱
      ctx.fillStyle = done ? C.ink : C.muted;
      ctx.font = `400 34px ${FONT}`;
      ctx.textBaseline = 'top';
      const textTop = y + (rowH - 26 - nameLines.length * 46) / 2 + 4;
      nameLines.forEach((l, i) => ctx.fillText(l, nameX, textTop + i * 46));
      // 狀態
      ctx.fillStyle = done ? C.green : C.muted;
      ctx.font = `700 34px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(state || '', stateRight, y + (rowH - 26 - 46) / 2 + 4);
      ctx.textAlign = 'left';
    }
    y += rowH;
  }
  y += 16;
  return y;
}

/* 一頁式 A4 直式：3 張以上合併成三欄；電腦版 2 張合併成兩欄（左：第 1 張，右：第 2 張） */
const SHEET_W = 2480;
const SHEET_H = 3508;

/* 電腦版：分享不好用（電腦版 LINE 只收第一張），一律改下載（iPad 會偽裝成 Mac，用觸控點判斷排除） */
const IS_DESKTOP = !/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  && !(/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

function drawSheet(pages, cols = 3) {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET_W;
  canvas.height = SHEET_H;
  const ctx = canvas.getContext('2d');
  const M = 80; // 頁邊
  const G = 56; // 欄距
  // 合併各頁的區塊，拿掉「（續）」分部標題
  const keep = (b) => !(b.type === 'part' && b.text.includes('（續）'));
  const blocks = pages.flatMap((pg) => pg.blocks).filter(keep);
  const info = pages[0].info;
  const firstLen = pages[0].blocks.filter(keep).length; // 兩欄時以第 1 張、第 2 張分欄

  // 依縮放比例 s 排版：三欄連續分配，讓最高的一欄盡量矮
  const layout = (s) => {
    const um = M / s;
    const ug = G / s;
    const cw = (SHEET_W / s - um * 2 - ug * (cols - 1)) / cols;
    const hh = drawHeader(ctx, info, um, SHEET_W / s - um * 2, um, false) + 10;
    const hs = blocks.map((b) => drawBlock(ctx, b, 0, cw, 0, false));
    const sum = (i, j) => hs.slice(i, j).reduce((a, c) => a + c, 0);
    if (cols === 2) {
      const tall = Math.max(sum(0, firstLen), sum(firstLen, blocks.length));
      return { s, um, ug, cw, hh, cuts: [0, firstLen, blocks.length], total: (hh + tall + um) * s };
    }
    let best = null;
    for (let i = 0; i <= blocks.length; i += 1) {
      for (let j = i; j <= blocks.length; j += 1) {
        const tall = Math.max(sum(0, i), sum(i, j), sum(j, blocks.length));
        if (!best || tall < best.tall) best = { i, j, tall };
      }
    }
    return { s, um, ug, cw, hh, cuts: [0, best.i, best.j, blocks.length], total: (hh + best.tall + um) * s };
  };
  let lay = layout(1.1);
  for (let k = 0; k < 8 && lay.total > SHEET_H; k += 1) lay = layout(lay.s * (SHEET_H / lay.total) * 0.98);

  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, SHEET_W, SHEET_H);
  ctx.save();
  ctx.scale(lay.s, lay.s);
  drawHeader(ctx, info, lay.um, SHEET_W / lay.s - lay.um * 2, lay.um, true);
  for (let c = 0; c < cols; c += 1) {
    const x = lay.um + c * (lay.cw + lay.ug);
    let y = lay.hh;
    for (let k = lay.cuts[c]; k < lay.cuts[c + 1]; k += 1) y = drawBlock(ctx, blocks[k], x, x + lay.cw, y, true);
    if (c > 0) {
      // 欄與欄之間的細線
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - lay.ug / 2, lay.hh);
      ctx.lineTo(x - lay.ug / 2, SHEET_H / lay.s - lay.um);
      ctx.stroke();
    }
  }
  ctx.restore();
  return canvas;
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

function drawPage(m, name) {
  const canvas = pageCanvas(m);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob ? new File([blob], name, { type: 'image/png' }) : null), 'image/png');
  });
}

function pageCanvas(m) {
  const W = 1080;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const H = drawCheckout(ctx, m, W, false);
  canvas.width = W;
  canvas.height = H;
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  drawCheckout(ctx, m, W, true);
  return canvas;
}

/* ---------- 電腦版下載：一律一個檔案（1 張直接、2 張兩欄、3 張以上三欄） ---------- */

const toBlob = (canvas, type, q) => new Promise((resolve) => canvas.toBlob(resolve, type, q));

async function makeDownloadFile(fmt) {
  try {
    const pages = buildPages();
    const base = `checkout-${$('date').value.replace(/-/g, '')}`;
    const canvas = pages.length === 1 ? pageCanvas(pages[0]) : drawSheet(pages, pages.length >= 3 ? 3 : 2);
    if (fmt === 'png') {
      const blob = await toBlob(canvas, 'image/png');
      return blob && new File([blob], `${base}.png`, { type: 'image/png' });
    }
    const jpg = await toBlob(canvas, 'image/jpeg', 0.9);
    if (!jpg) return null;
    if (fmt === 'jpg') return new File([jpg], `${base}.jpg`, { type: 'image/jpeg' });
    const pdf = jpegToPdf(new Uint8Array(await jpg.arrayBuffer()), canvas.width, canvas.height);
    return new File([pdf], `${base}.pdf`, { type: 'application/pdf' });
  } catch (e) {
    return null;
  }
}

/* 把一張 JPG 放進一頁 A4 直式 PDF（等比例縮放、置中靠上） */
function jpegToPdf(jpg, w, h) {
  const PW = 595.28;
  const PH = 841.89;
  const M = 24;
  const s = Math.min((PW - M * 2) / w, (PH - M * 2) / h);
  const dw = (w * s).toFixed(2);
  const dh = (h * s).toFixed(2);
  const dx = ((PW - w * s) / 2).toFixed(2);
  const dy = (PH - M - h * s).toFixed(2);
  const content = `q ${dw} 0 0 ${dh} ${dx} ${dy} cm /Im0 Do Q`;
  const enc = new TextEncoder();
  const parts = [];
  const offsets = [];
  let len = 0;
  const push = (x) => {
    const b = typeof x === 'string' ? enc.encode(x) : x;
    parts.push(b);
    len += b.length;
  };
  const obj = (n, body) => {
    offsets[n] = len;
    push(`${n} 0 obj\n${body}\nendobj\n`);
  };
  push('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  offsets[4] = len;
  push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
  push(jpg);
  push('\nendstream\nendobj\n');
  obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  const xref = len;
  push(`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

/* 產生圖片檔（擘餅聚會兩張，其他一張）；失敗回傳 null */
async function makeImageFiles() {
  try {
    const pages = buildPages();
    const base = `checkout-${$('date').value.replace(/-/g, '')}`;
    if (pages.length >= 3) {
      // 3 張以上合併成一張 A4 直式三欄（電腦版另走 makeDownloadFile）
      const canvas = drawSheet(pages, 3);
      const file = await new Promise((resolve) => {
        canvas.toBlob((blob) => resolve(blob ? new File([blob], `${base}.png`, { type: 'image/png' }) : null), 'image/png');
      });
      return file ? [file] : null;
    }
    const files = await Promise.all(pages.map((m, i) => drawPage(m, pages.length > 1 ? `${base}-${i + 1}.png` : `${base}.png`)));
    return files.every(Boolean) ? files : null;
  } catch (e) {
    return null;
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

// 電腦版：「傳送圖片」換成「下載圖片 PNG／JPG／PDF」
if (IS_DESKTOP) {
  $('sendImage').hidden = true;
  $('downloadRow').hidden = false;
}

// 只給學生專項使用時，隱藏「會所」與「其他單位」兩區
if (ONLY_STUDENT) {
  document.querySelectorAll('#unitSeg .unit-church, #unitSeg .unit-other').forEach((el) => el.remove());
}
// 看圖視窗
$('viewerClose').addEventListener('click', closePhotos);
$('viewerBackdrop').addEventListener('click', closePhotos);
$('viewerPrev').addEventListener('click', () => stepPhoto(-1));
$('viewerNext').addEventListener('click', () => stepPhoto(1));
document.addEventListener('keydown', (e) => {
  if ($('viewer').hidden) return;
  if (e.key === 'Escape') closePhotos();
  if (e.key === 'ArrowLeft') stepPhoto(-1);
  if (e.key === 'ArrowRight') stepPhoto(1);
});
$('cleanPart').prepend(partTitle('clean', '整潔'));
buildAreaChips();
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

let swReg = null;

/* 點頁尾版號：清掉手機裡存的舊檔案，重新載入最新版（萬一卡住時用） */
async function forceUpdate() {
  saveState();
  toast('正在載入最新版…');
  try {
    if (swReg) await swReg.update();
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('checkout-')).map((k) => caches.delete(k)));
  } catch (e) { /* ignore */ }
  window.location.reload();
}
document.querySelector('.foot').addEventListener('click', forceUpdate);

if ('serviceWorker' in navigator) {
  // 第一次安裝不提示；之前已有舊版在運作，換成新版時才提示
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) showUpdateBar();
  });
  window.addEventListener('load', () => {
    // updateViaCache: 'none'：檢查新版時不用手機暫存的 service-worker.js（iPhone 主畫面 App 才會更新）
    navigator.serviceWorker.register('service-worker.js', { updateViaCache: 'none' }).then((reg) => {
      swReg = reg;
      reg.update().catch(() => {});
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
