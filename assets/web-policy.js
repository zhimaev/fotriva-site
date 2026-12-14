






 

(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.FotrivaPolicy = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

   

  
 
  function normalizeMoney(raw) {
    var text = String(raw == null ? '' : raw);
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (/\s/.test(ch) || ch === ' ' || ch === ' ') continue;
      out += ch === ',' ? '.' : ch;
    }
    return out;
  }

   
  function trimLeadingZeros(raw) {
    var text = normalizeMoney(raw);
    if (!text) return text;
    var dot = text.indexOf('.');
    var integerPart = dot < 0 ? text : text.slice(0, dot);
    var tail = dot < 0 ? '' : text.slice(dot);
    if (!integerPart) return text;
    if (!/^[0-9]+$/.test(integerPart)) return text;
    var trimmed = integerPart.replace(/^0+/, '');
    return (trimmed || '0') + tail;
  }

   

   
  var PRESET_CATEGORIES = ['Такси', 'Печать', 'Подрядчик'];

  var MAX_CATEGORY_LENGTH = 60;
  var ERROR_AMOUNT = 'Сумма должна быть больше нуля';
  var ERROR_CATEGORY = 'Укажите статью расхода';

  function normalizeCategory(raw) {
    var collapsed = String(raw == null ? '' : raw).trim().replace(/\s+/g, ' ');
    return collapsed.slice(0, MAX_CATEGORY_LENGTH).trim();
  }

   
  function validateExpense(amount, category) {
    var value = Number(amount);
    if (!isFinite(value) || value <= 0) return { error: ERROR_AMOUNT };
    if (!normalizeCategory(category)) return { error: ERROR_CATEGORY };
    return { error: null };
  }

  function expenseTotal(expenses) {
    if (!expenses || !expenses.length) return 0;
    var sum = 0;
    for (var i = 0; i < expenses.length; i++) {
      var value = Number(expenses[i] && expenses[i].amount);
      if (isFinite(value)) sum += value;
    }
    return sum;
  }

   

  function digitsOnly(text) {
    return String(text == null ? '' : text).replace(/[^0-9]/g, '');
  }

  
 
  function filterContacts(contacts, query) {
    var list = contacts || [];
    var q = String(query == null ? '' : query).trim().toLowerCase();
    if (!q) return list.slice();
    var qDigits = digitsOnly(q);
    return list.filter(function (c) {
      if (!c) return false;
      var name = String(c.name || '').toLowerCase();
      if (name.indexOf(q) >= 0) return true;
      if (!qDigits) return false;
      return digitsOnly(c.phone).indexOf(qDigits) >= 0;
    });
  }

  
 
  function importContacts(contacts, selectedIds, existingClients) {
    var existing = existingClients || [];
    var seen = {};
    var existingPhones = {};
    for (var i = 0; i < existing.length; i++) {
      var phone = digitsOnly(existing[i] && existing[i].phone);
      if (phone) existingPhones[phone] = true;
    }
    var imported = [];
    var skipped = 0;
    var selected = {};
    for (var s = 0; s < (selectedIds || []).length; s++) {
      selected[selectedIds[s]] = true;
    }
    var list = contacts || [];
    for (var j = 0; j < list.length; j++) {
      var c = list[j];
      if (!c || !selected[c.id]) continue;
      if (seen[c.id]) { skipped++; continue; }
      seen[c.id] = true;
      var digits = digitsOnly(c.phone);
      if (digits && existingPhones[digits]) { skipped++; continue; }
      imported.push({ name: String(c.name || '').trim(), phone: String(c.phone || '').trim() });
    }
    return { imported: imported, skipped: skipped };
  }

   

   
  function clientsWithoutShoots(clients, projects) {
    var busy = {};
    var list = projects || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].clientId) busy[list[i].clientId] = true;
    }
    return (clients || []).filter(function (c) { return c && !busy[c.id]; });
  }

   

  function normalizeTime(value) {
    var text = String(value == null ? '' : value).trim();
    var m = /^(\d{1,2}):(\d{1,2})$/.exec(text);
    if (!m) return '';
    var hours = Number(m[1]);
    var minutes = Number(m[2]);
    if (hours > 23 || minutes > 59) return '';
    return (hours < 10 ? '0' + hours : String(hours)) + ':' + (minutes < 10 ? '0' + minutes : String(minutes));
  }

  function formatTimeRange(start, end) {
    var from = normalizeTime(start);
    var to = normalizeTime(end);
    if (from && to) return from + ' — ' + to;
    if (from) return from;
    if (to) return to;
    return '';
  }

   

  var MAX_APP_URL = 'https://max.ru';

  
 
  function maxChatUrl() { return ''; }

  function maxCopiedHint() {
    return 'Номер скопирован — найдите контакт в МАКС по номеру';
  }


 


 
function normalizeMode(value) {
  return value === 'video' || value === 'photo_video' ? value : 'photo';
}

function modeHasPhotos(mode) {
  mode = normalizeMode(mode);
  return mode === 'photo' || mode === 'photo_video';
}

function modeHasVideos(mode) {
  mode = normalizeMode(mode);
  return mode === 'video' || mode === 'photo_video';
}


 
function splitBudget(mode, singleBudget, photoInput, videoInput) {
  mode = normalizeMode(mode);
  var single = Math.max(0, Math.round(Number(singleBudget) || 0));
  var photo = Math.max(0, Math.round(Number(photoInput) || 0));
  var video = Math.max(0, Math.round(Number(videoInput) || 0));
  if (mode === 'photo') return { budget: single, photoBudget: single, videoBudget: 0 };
  if (mode === 'video') return { budget: single, photoBudget: 0, videoBudget: single };
  return { budget: photo + video, photoBudget: photo, videoBudget: video };
}

 
function isBudgetSplit(photoBudget, videoBudget) {
  return Number(photoBudget) > 0 && Number(videoBudget) > 0;
}


 
function deliveryBadge(mode, photosAt, videosAt) {
  mode = normalizeMode(mode);
  var photos = !modeHasPhotos(mode) || !!photosAt;
  var videos = !modeHasVideos(mode) || !!videosAt;
  if (photos && videos) return 'none';
  if (!photos && !videos) return 'both';
  return !photos ? 'photos' : 'videos';
}

function isFullyDelivered(mode, photosAt, videosAt) {
  return deliveryBadge(mode, photosAt, videosAt) === 'none';
}


 
function toggleDelivery(photosAt, videosAt, today) {
  var everything = !!photosAt && !!videosAt;
  return everything
    ? { photosAt: null, videosAt: null }
    : { photosAt: today, videosAt: today };
}

 

function textKey(value) {
  return String(value == null ? '' : value).trim();
}


 
function isDuplicateProject(a, b) {
  if (!a || !b) return false;
  if (textKey(a.title) !== textKey(b.title)) return false;
  if (textKey(a.clientId) !== textKey(b.clientId)) return false;
  if (textKey(a.type) !== textKey(b.type)) return false;
  if (textKey(a.location) !== textKey(b.location)) return false;
  if (textKey(a.shootDate) !== textKey(b.shootDate)) return false;
  if (normalizeTime(a.startTime) !== normalizeTime(b.startTime)) return false;
  if (normalizeTime(a.endTime) !== normalizeTime(b.endTime)) return false;
  if (normalizeMode(a.mode) !== normalizeMode(b.mode)) return false;
  if (Number(a.budget) !== Number(b.budget)) return false;
  if (Number(a.deposit) !== Number(b.deposit)) return false;
  if (textKey(a.notes) !== textKey(b.notes)) return false;
  var am = a.stages || [];
  var bm = b.stages || [];
  if (am.length !== bm.length) return false;
  for (var i = 0; i < am.length; i++) {
    if (textKey(am[i].title) !== textKey(bm[i].title)) return false;
    if (textKey(am[i].amount) !== textKey(bm[i].amount)) return false;
    if (textKey(am[i].date) !== textKey(bm[i].date)) return false;
  }
  return true;
}

 

var CSV_BOM = '\uFEFF';



 
function csvCell(value) {
  var text = String(value == null ? '' : value);
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  if (/[;"\r\n]/.test(text)) text = '"' + text.replace(/"/g, '""') + '"';
  return text;
}

function csvText(rows) {
  var lines = [];
  var list = rows || [];
  for (var i = 0; i < list.length; i++) {
    var cells = list[i] || [];
    var out = [];
    for (var j = 0; j < cells.length; j++) out.push(csvCell(cells[j]));
    lines.push(out.join(';'));
  }
  return CSV_BOM + lines.join('\r\n') + '\r\n';
}

 

function icsEscape(value) {
  return String(value == null ? '' : value)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

 
function icsDate(dateISO, time) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateISO || ''));
  if (!m) return '';
  var day = m[1] + m[2] + m[3];
  if (!time) return day;
  var t = normalizeTime(time);
  if (!t) return day;
  return day + 'T' + t.replace(':', '') + '00';
}


 
function buildIcsEvent(opts) {
  var o = opts || {};
  var startTime = normalizeTime(o.startTime);
  var endTime = normalizeTime(o.endTime);
  var date = icsDate(o.date, startTime);
  if (!date) return '';
  var lines = [
    'BEGIN:VEVENT',
    'UID:' + icsEscape(o.uid || ('fotriva-' + Date.now() + '@fotriva')),
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''),
    'DTSTART' + (startTime ? ':' : ';VALUE=DATE:') + date
  ];
  if (startTime && endTime) {
    lines.push('DTEND:' + icsDate(o.date, endTime));
  }
  lines.push('SUMMARY:' + icsEscape(o.title || 'Съёмка'));
  if (o.location) lines.push('LOCATION:' + icsEscape(o.location));
  if (o.description) lines.push('DESCRIPTION:' + icsEscape(o.description));
  lines.push('END:VEVENT');
  return lines.join('\r\n');
}

  return {
    trimLeadingZeros: trimLeadingZeros,
    normalizeMoney: normalizeMoney,
    PRESET_CATEGORIES: PRESET_CATEGORIES,
    MAX_CATEGORY_LENGTH: MAX_CATEGORY_LENGTH,
    ERROR_AMOUNT: ERROR_AMOUNT,
    ERROR_CATEGORY: ERROR_CATEGORY,
    normalizeCategory: normalizeCategory,
    validateExpense: validateExpense,
    expenseTotal: expenseTotal,
    filterContacts: filterContacts,
    importContacts: importContacts,
    clientsWithoutShoots: clientsWithoutShoots,
    normalizeTime: normalizeTime,
    formatTimeRange: formatTimeRange,
    MAX_APP_URL: MAX_APP_URL,
    maxChatUrl: maxChatUrl,
    maxCopiedHint: maxCopiedHint,
    normalizeMode: normalizeMode,
    modeHasPhotos: modeHasPhotos,
    modeHasVideos: modeHasVideos,
    splitBudget: splitBudget,
    isBudgetSplit: isBudgetSplit,
    deliveryBadge: deliveryBadge,
    isFullyDelivered: isFullyDelivered,
    toggleDelivery: toggleDelivery,
    isDuplicateProject: isDuplicateProject,
    CSV_BOM: CSV_BOM,
    csvCell: csvCell,
    csvText: csvText,
    icsEscape: icsEscape,
    icsDate: icsDate,
    buildIcsEvent: buildIcsEvent
  };
});
