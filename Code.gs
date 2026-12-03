/**
 * نظام متابعة التشغيل - روكا
 * Google Apps Script: واجهة برمجية بين صفحة GitHub Pages وملف Google Sheet (نسخة v7).
 * الاستخدام: الصقي الكود في Extensions > Apps Script داخل الشيت، ثم شغلي setup() مرة واحدة، ثم Deploy > Web app.
 */

var MAX_ROW = 500; // آخر صف فيه معادلات جاهزة في v7
var USERS_SHEET = 'المستخدمون';
var LEVELS = { 'عرض': 1, 'إدخال': 2, 'تعديل': 3 };

// لكل تبويب: الاسم في الشيت، ونوع كل عمود إدخال (text / date / num / combo:القائمة)
var TABS = {
  yarn: { name: 'الغزل', title: 'توريدات الغزل', key: 'كود التوريدة', types: {
    'كود التوريدة': 'text', 'تاريخ التوريد': 'date', 'المورد': 'combo:suppliers', 'نوع الخامة': 'select:yarnTypes',
    'رقم الفتلة': 'text', 'وزن الغزل (كجم)': 'num', 'سعر الكيلو': 'num', 'الخطة المستهدفة': 'text', 'ملاحظات / للتأكيد': 'text' } },
  batches: { name: 'النسيج والصباغة', title: 'النسيج والصباغة', key: 'كود الدفعة', types: {
    'كود الدفعة': 'text', 'كود التوريدة (N)': 'combo:yarnCodes', 'مورد النسيج': 'combo:knitters', 'تاريخ الإرسال للنسيج': 'date',
    'وزن الغزل المرسل': 'num', 'وزن القماش بعد النسيج': 'num', 'المصبغة': 'combo:dyers', 'تاريخ استلام الصباغة': 'date',
    'وزن القماش بعد الصباغة (دخول مخزن القص)': 'num', 'عدد الاتواب': 'num', 'تاريخ دخول مخزن القص': 'date', 'ملاحظات / للتأكيد': 'text' } },
  cuts: { name: 'القص', title: 'القص', key: 'رقم القص', types: {
    'تاريخ القص': 'date', 'رقم القص': 'text', 'الموديل': 'select:models', 'عدد الاتواب': 'num', 'عرض التوب (سم)': 'num',
    'وزن الشريط (كجم)': 'num', 'وزن الهالك (كجم)': 'num' } },
  draws: { name: 'سحب القص', title: 'سحب القماش للقص', key: 'رقم القص', types: {
    'رقم القص': 'combo:cutNumbers', 'كود الدفعة (F)': 'combo:batchCodes', 'وزن مسحوب (كجم)': 'num' } },
  cutlines: { name: 'بنود القص', title: 'بنود القص (صنف / لون / مقاس)', key: 'رقم القص', types: {
    'رقم القص': 'combo:cutNumbers', 'الصنف': 'select:mainItems', 'اللون': 'combo:colors', 'المقاس': 'text', 'الراقات': 'num', 'الخرط': 'num' } },
  ribbing: { name: 'الشريط', title: 'الشريط', key: 'رقم القص', types: {
    'رقم القص': 'combo:cutNumbers', 'تاريخ': 'date', 'وزن الشريط المقصوص (كجم)': 'num', 'عدد قطع الشريط الناتجة': 'num', 'ملاحظات': 'text' } },
  hall: { name: 'الصالة', title: 'الصالة (التسليم والدرجات)', key: 'رقم القص', types: {
    'التاريخ': 'date', 'رقم القص': 'combo:cutNumbers', 'الصنف': 'combo:mainItems', 'المقاس': 'text', 'مسلم للصالة': 'num',
    'مسلم للمخزن': 'num', 'عيب تشغيل': 'num', 'هالك': 'num', 'ريجا': 'num', 'صباغة': 'num', 'نسيج': 'num' } }
};
var TAB_KEYS = Object.keys(TABS);
var SCREENS = ['dashboard'].concat(TAB_KEYS);

/* المنطقة الزمنية: لو الشيت أو السكريبت مفيهوش واحدة نستخدم القاهرة */
function tz_() {
  var z = null;
  try { z = SpreadsheetApp.getActive().getSpreadsheetTimeZone(); } catch (e) {}
  if (!z) { try { z = Session.getScriptTimeZone(); } catch (e2) {} }
  return (typeof z === 'string' && z) ? z : 'Africa/Cairo';
}

/* ---------- نقطة الدخول ---------- */
function doPost(e) {
  var out;
  try {
    var req = JSON.parse(e.postData.contents);
    out = route_(req);
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, msg: 'API شغال' })).setMimeType(ContentService.MimeType.JSON);
}

function route_(req) {
  if (req.action === 'check') return checkName_(req.user);
  var u = auth_(req.user, req.pin);
  switch (req.action) {
    case 'login': return { ok: true, me: u };
    case 'all': var t0 = Date.now(); var dd = readAll_(u), ll = lists_(); return { ok: true, me: u, data: dd, lists: ll, ms: Date.now() - t0 };
    case 'add': return withLock_(function () { return addRows_(u, req.tab, req.rows); });
    case 'update': return withLock_(function () { return updateRow_(u, req.tab, req.row, req.values); });
    case 'remove': return withLock_(function () { return removeRow_(u, req.tab, req.row); });
    case 'addCut': return withLock_(function () { return addCut_(u, req); });
    case 'adminUsers': needAdmin_(u); return { ok: true, users: allUsers_(), screens: SCREENS };
    case 'saveUsers': needAdmin_(u); return withLock_(function () { return saveUsers_(req.users); });
  }
  throw new Error('طلب غير معروف');
}
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { try { var cc = CacheService.getScriptCache(); cc.remove('lists7'); cc.remove('users7'); } catch (e) {} lock.releaseLock(); }
}

/* ---------- المستخدمون والصلاحيات ---------- */
function usersSheet_() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(USERS_SHEET);
  if (!sh) {
    sh = ss.insertSheet(USERS_SHEET);
    sh.getRange(1, 1, 1, 5).setValues([['الاسم', 'الدور', 'الشاشات (مفصولة بفاصلة)', 'الصلاحية', 'مفعّل']]).setFontWeight('bold');
    sh.getRange(2, 1, 5, 5).setValues([
      ['روكا', 'أدمن', 'dashboard,' + TAB_KEYS.join(','), 'تعديل', 'نعم'],
      ['محمد', 'مدير', 'dashboard,' + TAB_KEYS.join(','), 'تعديل', 'نعم'],
      ['أحمد', 'محاسب', 'dashboard,yarn,batches', 'إدخال', 'نعم'],
      ['حسن', 'تسجيل قص', 'cuts,draws,cutlines,ribbing', 'إدخال', 'نعم'],
      ['موظف الصالة', 'تسجيل صالة', 'hall', 'إدخال', 'نعم']
    ]);
    sh.setFrozenRows(1);
  }
  return sh;
}
function allUsers_() {
  var uc = null;
  try { uc = CacheService.getScriptCache(); var uh = uc.get('users7'); if (uh) return JSON.parse(uh); } catch (e) {}
  var res = allUsersRead_();
  try { if (uc) uc.put('users7', JSON.stringify(res), 120); } catch (e2) {}
  return res;
}
function allUsersRead_() {
  var sh = usersSheet_();
  var n = Math.max(sh.getLastRow() - 1, 0);
  if (!n) return [];
  return sh.getRange(2, 1, n, 5).getValues().filter(function (r) { return String(r[0]).trim(); }).map(function (r) {
    return { name: String(r[0]).trim(), role: String(r[1]).trim(), screens: String(r[2]).split(',').map(function (s) { return s.trim(); }).filter(String),
      level: String(r[3]).trim() || 'عرض', active: String(r[4]).trim() !== 'لا' };
  });
}
// كلمة سر الأدمن محفوظة في: Project Settings > Script properties > ADMIN_PASSWORD
function adminPassword_() { return String(PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD') || '').trim(); }
function norm_(x) { return String(x || '').replace(/\s+/g, ' ').trim(); }
function findUser_(name) {
  var n = norm_(name);
  if (!n) return null;
  return allUsers_().filter(function (x) { return norm_(x.name) === n && x.active; })[0] || null;
}
// الخطوة الأولى في الدخول: هل الاسم مسجل؟ وهل يحتاج كلمة سر (الأدمن فقط)؟
function checkName_(name) {
  var u = findUser_(name);
  if (!u) return { ok: false, error: 'الاسم غير مسجل. اتأكدي من كتابته زي ما هو عند الأدمن.' };
  var admin = u.role === 'أدمن';
  if (admin && !adminPassword_()) return { ok: false, error: 'كلمة سر الأدمن لسه مش متسجلة في إعدادات السكريبت (ADMIN_PASSWORD).' };
  return { ok: true, name: u.name, role: u.role, needsPassword: admin };
}
function auth_(name, pin) {
  var u = findUser_(name);
  if (!u) throw new Error('الاسم غير مسجل أو موقوف');
  var isAdmin = u.role === 'أدمن';
  if (isAdmin) {
    var pw = adminPassword_();
    if (!pw) throw new Error('كلمة سر الأدمن غير مسجلة في إعدادات السكريبت');
    if (String(pin || '').trim() !== pw) throw new Error('كلمة السر غير صحيحة');
  }
  return { name: u.name, role: u.role, admin: isAdmin, level: isAdmin ? 3 : (LEVELS[u.level] || 1),
    screens: isAdmin ? SCREENS : u.screens.filter(function (s) { return SCREENS.indexOf(s) >= 0; }) };
}
function needAdmin_(u) { if (!u.admin) throw new Error('للأدمن فقط'); }
function need_(u, tab, level) {
  if (!TABS[tab]) throw new Error('تبويب غير معروف');
  if (u.screens.indexOf(tab) < 0) throw new Error('ليس لديك صلاحية على هذه الشاشة');
  if (u.level < level) throw new Error('صلاحيتك لا تسمح بهذا الإجراء');
}
function saveUsers_(list) {
  if (!list || !list.length) throw new Error('لازم يفضل مستخدم واحد على الأقل');
  if (!list.some(function (x) { return x.role === 'أدمن' && x.active !== false; })) throw new Error('لازم يفضل أدمن واحد مفعّل');
  var sh = usersSheet_();
  var old = sh.getLastRow() - 1;
  if (old > 0) sh.getRange(2, 1, old, 5).clearContent();
  var rows = list.map(function (x) {
    return [String(x.name).trim(), x.role, (x.screens || []).join(','), x.level, x.active === false ? 'لا' : 'نعم'];
  });
  sh.getRange(2, 1, rows.length, 5).setValues(rows);
  return { ok: true };
}

/* ---------- قراءة ---------- */
function schema_(tab) {
  var cfg = TABS[tab];
  var sh = SpreadsheetApp.getActive().getSheetByName(cfg.name);
  if (!sh) throw new Error('التبويب غير موجود: ' + cfg.name);
  var cache = null, key = 'schema7_' + tab;
  try { cache = CacheService.getScriptCache(); var hit = cache.get(key); if (hit) { var o = JSON.parse(hit); return { sh: sh, nc: o.nc, headers: o.headers, calc: o.calc }; } } catch (e) {}
  var nc = sh.getLastColumn();
  var headers = sh.getRange(1, 1, 1, nc).getValues()[0].map(String);
  var last = sh.getRange(MAX_ROW, 1, 1, nc).getFormulas()[0];
  var calc = last.map(function (f) { return String(f).charAt(0) === '='; });
  try { if (cache) cache.put(key, JSON.stringify({ nc: nc, headers: headers, calc: calc }), 300); } catch (e2) {}
  return { sh: sh, nc: nc, headers: headers, calc: calc };
}
function cell_(v, tz) {
  if (v instanceof Date) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  return v;
}
function readTab_(tab) {
  var s = schema_(tab), cfg = TABS[tab];
  var tz = tz_();
  var vals = s.sh.getRange(2, 1, MAX_ROW - 1, s.nc).getValues();
  var rows = [];
  for (var i = 0; i < vals.length; i++) {
    var has = false;
    for (var j = 0; j < s.nc; j++) { if (!s.calc[j] && vals[i][j] !== '' && vals[i][j] !== null) { has = true; break; } }
    if (has) rows.push({ r: i + 2, v: vals[i].map(function (x) { return cell_(x, tz); }) });
  }
  var fields = [];
  for (var c = 0; c < s.nc; c++) {
    if (s.calc[c]) continue;
    fields.push({ i: c, h: s.headers[c], t: cfg.types[s.headers[c]] || 'text' });
  }
  return { title: cfg.title, key: cfg.key, headers: s.headers, calc: s.calc, fields: fields, rows: rows, max: MAX_ROW };
}
function readAll_(u) {
  var out = {};
  var all = u.screens.indexOf('dashboard') >= 0;
  TAB_KEYS.forEach(function (k) { if (all || u.screens.indexOf(k) >= 0) out[k] = readTab_(k); });
  return out;
}
function col_(tabName, colIdx, from) {
  var sh = SpreadsheetApp.getActive().getSheetByName(tabName);
  if (!sh) return [];
  var n = Math.max(sh.getLastRow() - (from - 1), 0);
  if (!n) return [];
  var seen = {}, out = [];
  sh.getRange(from, colIdx, n, 1).getValues().forEach(function (r) {
    var v = String(r[0]).trim();
    if (v && !seen[v]) { seen[v] = 1; out.push(v); }
  });
  return out;
}
function modelCfg_() {
  var sh = SpreadsheetApp.getActive().getSheetByName('الإعدادات'), out = {};
  if (!sh) return out;
  sh.getRange(2, 18, 9, 6).getValues().forEach(function (r) {
    var m = String(r[0]).trim();
    if (m) out[m] = { rib: r[1] === '' ? null : Number(r[1]), tol: r[2] === '' ? 0.03 : Number(r[2]), wmax: r[3] === '' ? null : Number(r[3]), wmin: r[4] === '' ? null : Number(r[4]), type: String(r[5]).trim() };
  });
  if (!Object.keys(out).length) {
    out = { Roka: { rib: 0.15, tol: 0.03, wmax: 0.12, wmin: null, type: 'قطن' }, Golden: { rib: 0.15, tol: 0.03, wmax: 0.12, wmin: null, type: 'اسبن' }, Relax: { rib: 0.15, tol: 0.03, wmax: 0.12, wmin: null, type: 'مخلوط' } };
  }
  return out;
}
function modelNames_() {
  var m = col_('الإعدادات', 18, 2);
  return m.length ? m : ['Roka', 'Golden', 'Relax'];
}
/* تشخيص: شغليها من Apps Script وشوفي النتيجة في Execution log */
function checkV7() {
  var ss = SpreadsheetApp.getActive(), out = [];
  ['القص', 'بنود القص', 'سحب القص', 'الإعدادات'].forEach(function (n) {
    var sh = ss.getSheetByName(n);
    out.push(n + ': ' + (sh ? ('موجود، الأعمدة ' + sh.getLastColumn() + '، العنوان الأول: ' + sh.getRange(1, 1).getValue()) : 'غير موجود'));
  });
  out.push('الموديلات في الإعدادات (R): ' + col_('الإعدادات', 18, 2).join(' / '));
  out.push('MAX_ROW = ' + MAX_ROW + ' (لازم 500)');
  Logger.log(out.join('\n'));
  return out.join('\n');
}
function clearCache_() { try { var c = CacheService.getScriptCache(); TAB_KEYS.forEach(function (k) { c.remove('schema7_' + k); }); } catch (e) {} }
function lists_() {
  var lc = null;
  try { lc = CacheService.getScriptCache(); var lh = lc.get('lists7'); if (lh) return JSON.parse(lh); } catch (e) {}
  var res = listsRead_();
  try { if (lc) lc.put('lists7', JSON.stringify(res), 120); } catch (e2) {}
  return res;
}
function listsRead_() {
  return {
    yarnTypes: col_('الإعدادات', 10, 2), mainItems: col_('الإعدادات', 1, 2),
    yarnCodes: col_('الغزل', 1, 2), suppliers: col_('الغزل', 3, 2),
    batchCodes: col_('النسيج والصباغة', 1, 2), knitters: col_('النسيج والصباغة', 3, 2), dyers: col_('النسيج والصباغة', 9, 2),
    cutNumbers: col_('القص', 2, 2),
    models: modelNames_(), colors: col_('بنود القص', 4, 2), modelCfg: modelCfg_()
  };
}

/* ---------- كتابة ---------- */
function blocks_(calc) {   // مجموعات أعمدة الإدخال المتجاورة
  var out = [], start = -1;
  for (var i = 0; i <= calc.length; i++) {
    var isIn = i < calc.length && !calc[i];
    if (isIn && start < 0) start = i;
    if (!isIn && start >= 0) { out.push([start, i - 1]); start = -1; }
  }
  return out;
}
function toCell_(val, type, tz) {
  if (val === null || val === undefined || val === '') return '';
  if (type === 'date') { return Utilities.parseDate(String(val), tz, 'yyyy-MM-dd'); }
  if (type === 'num') { var n = Number(val); if (isNaN(n)) throw new Error('قيمة رقمية غير صحيحة: ' + val); return n; }
  return String(val).trim();
}
function lastUsed_(s) {
  var vals = s.sh.getRange(2, 1, MAX_ROW - 1, s.nc).getValues(), last = 1;
  for (var i = 0; i < vals.length; i++)
    for (var j = 0; j < s.nc; j++) if (!s.calc[j] && vals[i][j] !== '' && vals[i][j] !== null) { last = i + 2; break; }
  return last;
}
// rows: [{ "<رأس العمود>": قيمة }]
function appendObjs_(tab, rows) {
  var s = schema_(tab), cfg = TABS[tab];
  var tz = tz_();
  var start = lastUsed_(s) + 1;
  if (start + rows.length - 1 > MAX_ROW) throw new Error('الصفوف المعادلة جاهزة لحد الصف ' + MAX_ROW + ' بس. مفيش مكان كفاية في ' + cfg.name);
  rows.forEach(function (r) { checkRequired_(cfg, r); });
  blocks_(s.calc).forEach(function (b) {
    var data = rows.map(function (r) {
      var line = [];
      for (var c = b[0]; c <= b[1]; c++) line.push(toCell_(r[s.headers[c]], cfg.types[s.headers[c]] || 'text', tz));
      return line;
    });
    s.sh.getRange(start, b[0] + 1, rows.length, b[1] - b[0] + 1).setValues(data);
  });
  SpreadsheetApp.flush();
  return start;
}
function checkRequired_(cfg, r) {
  var v = r[cfg.key];
  if (v === undefined || v === null || String(v).trim() === '') throw new Error('الحقل مطلوب: ' + cfg.key);
}
function addRows_(u, tab, rows) {
  need_(u, tab, 2);
  if (!rows || !rows.length) throw new Error('مفيش صفوف');
  var start = appendObjs_(tab, rows);
  log_(u, 'إضافة', tab, rows.length + ' صف من الصف ' + start);
  return { ok: true, added: rows.length, firstRow: start, data: readTab_(tab), lists: lists_() };
}
function updateRow_(u, tab, row, values) {
  need_(u, tab, 3);
  row = Number(row); if (row < 2 || row > MAX_ROW) throw new Error('صف غير صحيح');
  var s = schema_(tab), cfg = TABS[tab], tz = tz_();
  checkRequired_(cfg, values);
  blocks_(s.calc).forEach(function (b) {
    var line = [];
    for (var c = b[0]; c <= b[1]; c++) line.push(toCell_(values[s.headers[c]], cfg.types[s.headers[c]] || 'text', tz));
    s.sh.getRange(row, b[0] + 1, 1, line.length).setValues([line]);
  });
  SpreadsheetApp.flush();
  log_(u, 'تعديل', tab, 'الصف ' + row);
  return { ok: true, data: readTab_(tab), lists: lists_() };
}
function removeRow_(u, tab, row) {
  need_(u, tab, 3);
  row = Number(row); if (row < 2 || row > MAX_ROW) throw new Error('صف غير صحيح');
  var s = schema_(tab);
  blocks_(s.calc).forEach(function (b) { s.sh.getRange(row, b[0] + 1, 1, b[1] - b[0] + 1).clearContent(); });
  SpreadsheetApp.flush();
  log_(u, 'حذف', tab, 'الصف ' + row);
  return { ok: true, data: readTab_(tab), lists: lists_() };
}
// تسجيل قص كامل: القص + سحب القماش + المقاسات في خطوة واحدة
function addCut_(u, req) {
  ['cuts', 'draws', 'cutlines'].forEach(function (t) { need_(u, t, 2); });
  var cut = req.cut || {}, draws = req.draws || [], lines = req.lines || [];
  var no = String(cut['رقم القص'] || '').trim();
  if (!no) throw new Error('رقم القص مطلوب');
  if (readTabNumbers_().indexOf(no) >= 0) throw new Error('رقم القص موجود قبل كده: ' + no);
  if (!draws.length) throw new Error('سجلي دفعة قماش واحدة على الأقل');
  if (!String(cut['الموديل'] || '').trim()) throw new Error('الموديل مطلوب');
  if (!lines.length) throw new Error('سجلي بند واحد على الأقل (صنف ولون ومقاس)');
  lines.forEach(function (l) { if (!(Number(l['الراقات']) > 0) || !(Number(l['الخرط']) > 0)) throw new Error('الراقات والخرط لازم يكونوا أكبر من صفر'); });
  draws = draws.map(function (d) { d['رقم القص'] = no; return d; });
  lines = lines.map(function (d) { d['رقم القص'] = no; return d; });
  appendObjs_('cuts', [cut]);
  appendObjs_('draws', draws);
  appendObjs_('cutlines', lines);
  log_(u, 'قص كامل', 'cuts', 'قص ' + no);
  return { ok: true, data: { cuts: readTab_('cuts'), draws: readTab_('draws'), cutlines: readTab_('cutlines') }, lists: lists_() };
}
function readTabNumbers_() { return col_('القص', 2, 2); }

/* ---------- سجل العمليات ---------- */
function log_(u, what, tab, detail) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName('سجل العمليات');
  if (!sh) { sh = ss.insertSheet('سجل العمليات'); sh.appendRow(['الوقت', 'المستخدم', 'العملية', 'التبويب', 'تفاصيل']); sh.setFrozenRows(1); }
  sh.appendRow([new Date(), u.name, what, TABS[tab] ? TABS[tab].name : tab, detail]);
}

/* ---------- تشغيل مرة واحدة ---------- */
function setup() {
  usersSheet_();
  if (!adminPassword_()) Logger.log('مهم: سجلي ADMIN_PASSWORD في Project Settings > Script properties');
  TAB_KEYS.forEach(function (k) { schema_(k); });  // يتأكد إن كل التبويبات موجودة
  Logger.log('تم. الآن: Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone)');
}
