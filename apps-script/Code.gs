/**
 * 장유중앙교회 목회일정 앱 — 서버 (구글 앱스 스크립트)
 * 구글 시트 「목회일정 앱 (데이터)」의 확장 프로그램 → Apps Script 에 붙여 넣습니다. 설치 방법은 GUIDE.md.
 * 일정·준비단계는 이 시트에, 일정은 교회 구글 캘린더에도 함께 저장합니다.
 * 들어갈 때는 「설정」 탭의 메일로 여섯 자리 번호를 보냅니다. 번호나 메일 주소를 여기에 적지 않습니다.
 */
var TZ = 'Asia/Seoul';
var COLS = {
  '일정': ['id', 'date', 'end', 'time', 'endTime', 'title', 'type', 'owner', 'place', 'memo', 'flow', 'src', 'batch', 'cal', 'calId', 'check', 'updated', 'by', 'pub', 'chg', 'act', 'svc', 'until', 'note'],
  '준비단계': ['id', 'itemId', 'text', 'due', 'owner', 'done', 'doneAt', 'doneBy'],
  '주간계획': ['date', 'church', 'main', 'pm', 'org'],
  '서식': ['type', 'json'],
  '설정': ['key', 'value', 'desc']
};
var HEAD = {
  id: '아이디', date: '날짜', end: '마지막 날', time: '시작', endTime: '끝', title: '일정', type: '종류', owner: '담당', place: '장소', memo: '메모', flow: '진행 순서', src: '출처', batch: '불러온 묶음', cal: '캘린더', calId: '캘린더 아이디', check: '확인할 점', updated: '고친 때', by: '고친 사람', pub: '교인앱 일정', chg: '교인앱 예배 안내', act: '쉼·변경', svc: '해당 예배', until: '쉬는 마지막 날', note: '교인 안내 글',
  itemId: '일정 아이디', text: '할 일', due: '마감일', done: '완료', doneAt: '완료한 때', doneBy: '완료한 사람', church: '교회력', main: '주요행사(사업)', pm: '주일오후예배', org: '해당기관 및 비고', json: '내용', key: '항목', value: '값', desc: '설명'
};
var ME = '담임목사', K_MAIL = '알림 메일 — 담임목사', VER = 4;   // 지금은 담임목사 혼자 씁니다
var K_CAL = '캘린더 주소';

/* ───────── 시트 메뉴 (쓰지 않아도 됩니다. 앱에 처음 들어올 때 저절로 준비합니다) ───────── */
function onOpen() { SpreadsheetApp.getUi().createMenu('목회일정 관리').addItem('처음 설정 다시 하기', 'firstSetup').addItem('지금 캘린더와 맞추기', 'menuSync').addItem('아침 알림 메일 시험하기', 'testMail').addToUi(); }
function zone_() { return Session.getScriptTimeZone() === TZ ? '' : '이 스크립트의 시간대가 한국이 아닙니다. Apps Script 왼쪽 톱니바퀴(프로젝트 설정)에서 시간대를 「(GMT+09:00) 서울」로 바꿔 주세요.'; }
function setup_(force) {
  var want = ['dailyMail', 'autoSync'], have = ScriptApp.getProjectTriggers().filter(function (t) { return want.indexOf(t.getHandlerFunction()) > -1; });
  if (!force && have.length === 2) return;
  Object.keys(COLS).forEach(tab_); have.forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('dailyMail').timeBased().everyDays(1).atHour(7).inTimezone(TZ).create();
  ScriptApp.newTrigger('autoSync').timeBased().everyHours(1).create();
}
function firstSetup() {
  var z = zone_(); if (z) { SpreadsheetApp.getUi().alert(z); return; }
  secret_(); setup_(true); var c = cal_();
  SpreadsheetApp.getUi().alert(c ? '준비됐습니다.\n\n캘린더: ' + c.getName() + '\n매일 아침 7시 알림 메일과 1시간마다 캘린더 맞추기를 켰습니다.' : '캘린더를 찾지 못했습니다. 「설정」 탭의 ' + K_CAL + ' 를 확인해 주세요.');
}
function menuSync() { var r = locked_(function () { return sync_(); }); SpreadsheetApp.getUi().alert('캘린더와 맞췄습니다. 바뀐 일정 ' + r.changed + '개'); }
function testMail() { var n = mail_(true); SpreadsheetApp.getUi().alert(n ? '보냈습니다.' : '「설정」 탭에 메일 주소가 없습니다.'); }

/* ───────── 시트 읽고 쓰기 ───────── */
function tab_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1, 1, COLS[name].length).setValues([COLS[name].map(function (k) { return HEAD[k]; })]); sh.setFrozenRows(1); }
  sh.getRange(1, 1, sh.getMaxRows(), COLS[name].length).setNumberFormat('@');
  sh.getRange(1, 1, 1, COLS[name].length).setValues([COLS[name].map(function (k) { return HEAD[k]; })]);
  return sh;
}
function sheet_(name) { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name) || tab_(name); }
function str_(v, k) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, /time/i.test(k) ? 'HH:mm' : 'yyyy-MM-dd');
  return v == null ? '' : String(v).replace(/^'(?=[=+\-@])/, '');
}
function rows_(name) {
  var sh = sheet_(name), n = sh.getLastRow() - 1, ks = COLS[name]; if (n < 1) return [];
  return sh.getRange(2, 1, n, ks.length).getValues().map(function (r, i) { var o = { _r: i + 2 }; ks.forEach(function (k, j) { o[k] = str_(r[j], k); }); return o; }).filter(function (o) { return o[ks[0]]; });
}
function line_(name, o) { return COLS[name].map(function (k) { var v = o[k] === true ? '완료' : o[k] === false || o[k] == null ? '' : String(o[k]); return /^[=+\-@]/.test(v) ? "'" + v : v; }); }
function put_(name, o) {
  var sh = sheet_(name), w = COLS[name].length;
  if (o._r) { sh.getRange(o._r, 1, 1, w).setNumberFormat('@').setValues([line_(name, o)]); return; }
  addAll_(name, [o]);
}
function addAll_(name, list) {
  if (!list.length) return;
  var sh = sheet_(name), w = COLS[name].length, at = sh.getLastRow() + 1;
  if (at + list.length - 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), at + list.length - 1 - sh.getMaxRows());
  sh.getRange(at, 1, list.length, w).setNumberFormat('@').setValues(list.map(function (o) { return line_(name, o); }));
}
function dropWhere_(name, test) {
  var sh = sheet_(name), rs = rows_(name).filter(test); if (rs.length && sh.getMaxRows() - rs.length < 2) sh.insertRowsAfter(sh.getMaxRows(), 1);   // 시트는 마지막 한 줄을 지울 수 없음
  rs.sort(function (a, b) { return b._r - a._r; });
  for (var i = 0; i < rs.length;) { var j = i; while (j + 1 < rs.length && rs[j + 1]._r === rs[j]._r - 1) j++; sh.deleteRows(rs[j]._r, j - i + 1); i = j + 1; }
  return rs.length;
}
function conf_() { var o = {}; rows_('설정').forEach(function (r) { o[r.key] = r.value; }); return o; }
function confSet_(k, v, d) { var r = rows_('설정').filter(function (x) { return x.key === k; })[0] || { key: k, desc: d || '' }; r.value = v; put_('설정', r); }

/* ───────── 들어오기 (메일로 받은 여섯 자리 번호 → 확인표) ───────── */
function secret_() { var p = PropertiesService.getScriptProperties(), s = p.getProperty('SECRET'); if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('SECRET', s); } return s; }
function b64_(bytes) { return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, ''); }
function mac_(t) { return b64_(Utilities.computeHmacSha256Signature(t, secret_(), Utilities.Charset.UTF_8)); }
function code_() {
  var z = zone_(); if (z) return { ok: false, error: z };
  var c = CacheService.getScriptCache(), k = 'codes' + Math.floor(Date.now() / 36e5), n = +(c.get(k) || 0), to = conf_()[K_MAIL];
  if (!to) return { ok: false, error: '번호를 받을 메일이 없습니다. 구글 시트 「설정」 탭의 「' + K_MAIL + '」에 적어 주세요.' };
  if (c.get('codeAt') && c.get('code')) return { ok: true };                     // 1분 안에 또 누르면 먼저 보낸 번호를 그대로 씀
  if (n >= 8) return { ok: false, error: '번호를 너무 여러 번 받았습니다. 한 시간 뒤에 다시 해 주세요.' };
  var num = ('00000' + parseInt(Utilities.getUuid().slice(0, 8), 16) % 1000000).slice(-6);
  MailApp.sendEmail(to, '[목회일정] 들어가는 번호 ' + num, '목회일정 앱에 들어가는 번호입니다.\n\n' + num + '\n\n10분 안에 넣어 주세요. 직접 요청하지 않으셨으면 무시하셔도 됩니다.', { name: '장유중앙교회 목회일정' });
  c.put('code', JSON.stringify({ h: mac_('code|' + num), n: 0 }), 600); c.put('codeAt', '1', 60); c.put(k, String(n + 1), 3600);
  return { ok: true };
}
function login_(b) {
  var c = CacheService.getScriptCache(), r = JSON.parse(c.get('code') || 'null');
  if (!r || r.n >= 5) return { ok: false, error: '번호를 다시 받아 주세요.' };
  if (r.h !== mac_('code|' + String(b.code || '').replace(/\D/g, ''))) { r.n++; c.put('code', JSON.stringify(r), 600); return { ok: false, error: r.n >= 5 ? '여러 번 틀렸습니다. 번호를 다시 받아 주세요.' : '번호가 맞지 않습니다.' }; }
  c.remove('code'); c.remove('codeAt'); setup_();
  var body = '0.' + (Date.now() + 365 * 864e5);
  return { ok: true, token: body + '.' + mac_(body + '|mail') };
}
function who_(t) { var p = String(t || '').split('.'); return p.length === 3 && +p[1] > Date.now() && p[2] === mac_(p[0] + '.' + p[1] + '|mail') ? ME : ''; }

/* ───────── 요청 받기 ───────── */
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function locked_(f) { var l = LockService.getScriptLock(); l.waitLock(25000); try { var r = f(); SpreadsheetApp.flush(); CacheService.getScriptCache().remove('public'); return r; } finally { l.releaseLock(); } }
function doGet(e) {
  if (e && e.parameter && e.parameter.action === 'public') { try { return json_(public_()); } catch (err) { return json_({ ok: false }); } }
  return json_({ ok: true, app: '장유중앙교회 목회일정', v: VER });
}
/* 교인앱이 비밀번호 없이 읽는 자료. 「교인앱에 보이기」에서 고른 일정의 이름·날짜·시각·장소·안내 글만 내보냅니다.
 * 담당·메모·체크리스트와, 날짜를 확인하지 못한 일정은 절대 내보내지 않습니다. */
var K_A = '교인앱 — 이번 주 일정', K_C = '교인앱 — 예배 변경 안내';
function public_() {
  var cache = CacheService.getScriptCache(), hit = cache.get('public'); if (hit) return JSON.parse(hit);
  var c = conf_(), t = day_(new Date()), to = plus_(t, 31), its = rows_('일정').filter(function (i) { return !i.check && i.date <= to; });
  var last = function (i) { return i.end || i.date; }, till = function (i) { return i.act === '쉼' && i.until > last(i) ? i.until : last(i); };
  var sort = function (a, b) { return a.d + (a.t || '') < b.d + (b.t || '') ? -1 : 1; };
  var out = {
    ok: true, day: t,
    a: c[K_A] === '끔' ? [] : its.filter(function (i) { return i.pub === '공개' && last(i) >= t; }).map(function (i) { return { d: i.date, e: i.end, t: i.time, n: i.title, p: i.place }; }).sort(sort),
    c: c[K_C] === '끔' ? [] : its.filter(function (i) { return i.chg === '공개' && i.act && till(i) >= t; }).map(function (i) { return { d: i.date, u: till(i), k: i.act, s: i.svc ? i.svc.split(',') : [], n: i.title, m: i.note, t: i.time, p: i.place }; }).sort(sort)
  };
  cache.put('public', JSON.stringify(out), 600); return out;
}
function doPost(e) {
  try {
    var b = JSON.parse(e.postData.contents);
    if (b.action === 'code') return json_(locked_(code_));
    if (b.action === 'login') { var g = locked_(function () { return login_(b); }); if (g.ok) g.data = ACT.load(b, ME); return json_(g); }
    var me = who_(b.token); if (!me) return json_({ ok: false, auth: true, error: '다시 들어와 주세요.' });
    var f = ACT[b.action]; if (!f) return json_({ ok: false, error: '알 수 없는 요청입니다.' });
    var r = f.read ? f(b, me) : locked_(function () { return f(b, me); });
    r = r || {}; r.ok = true; return json_(r);
  } catch (err) { return json_({ ok: false, error: String(err && err.message || err) }); }
}
var ACT = {};
function act_(name, f, read) { f.read = read; ACT[name] = f; }

act_('load', function (b, me) {
  return { me: me, conf: conf_(), items: rows_('일정').map(item_), steps: rows_('준비단계').map(step_), weeks: rows_('주간계획').map(bare_), tpl: rows_('서식').map(bare_) };
}, true);
/* 캘린더 읽기는 느려서 따로 받습니다 */
act_('ext', function () { try { return { ext: ext_(rows_('일정')) }; } catch (e) { return { ext: [], calError: '캘린더를 읽지 못했습니다: ' + e.message }; } }, true);
/* 여러 개를 한 번에 저장 (앱이 뒤에서 모아 보냅니다). 하나가 안 되어도 나머지는 저장합니다. */
act_('batch', function (b, me) {
  if (!b.ops || b.ops.length > 20) throw new Error('한 번에 너무 많습니다.');
  return { results: b.ops.map(function (o) {
    try {
      if (['step', 'saveItem', 'delItem', 'pub'].indexOf(o.action) < 0) throw new Error('알 수 없는 요청입니다.');
      var r = ACT[o.action](o, me) || {}; r.ok = true; return r;
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  }) };
});
function bare_(o) { delete o._r; return o; }
function item_(o) { return bare_(o); }
function step_(o) { o.done = !!o.done; return bare_(o); }

act_('saveItem', function (b, me) {
  var it = b.item, old = rows_('일정').filter(function (x) { return x.id === it.id; })[0];
  checkItem_(it); if (old) { it._r = old._r; it.calId = old.calId; it.batch = old.batch; it.src = old.src; if (old.cal === '기존') it.cal = '기존'; }
  it.updated = now_(); it.by = me; var warn = calPut_(it); put_('일정', it);
  if (b.steps) { dropWhere_('준비단계', function (s) { return s.itemId === it.id; }); addAll_('준비단계', b.steps.map(function (s) { s.itemId = it.id; return s; })); }
  return { item: item_(it), warn: warn };
});
/* 교인앱에 보일 일정 고르기: { set: { 일정 아이디: true/false } } */
act_('pub', function (b) {
  var set = b.set || {}, n = 0;
  rows_('일정').forEach(function (i) { if (!(i.id in set)) return; var v = set[i.id] ? '공개' : ''; if (i.pub !== v) { i.pub = v; put_('일정', i); n++; } });
  return { changed: n };
});
act_('delItem', function (b) {
  var it = rows_('일정').filter(function (x) { return x.id === b.id; })[0]; if (!it) return {};
  var warn = it.cal === 'on' ? calDrop_(it) : '';
  dropWhere_('일정', function (x) { return x.id === b.id; }); dropWhere_('준비단계', function (s) { return s.itemId === b.id; });
  return { warn: warn };
});
act_('step', function (b, me) {
  var s = rows_('준비단계').filter(function (x) { return x.id === b.id; })[0]; if (!s) throw new Error('이미 지워진 할 일입니다. 새로 고침해 주세요.');
  s.done = !!b.done; s.doneAt = b.done ? now_() : ''; s.doneBy = b.done ? me : ''; put_('준비단계', s); return { step: step_(s) };
});
/* 계획 불러오기: 앱이 여러 번에 나누어 보냅니다 */
act_('importWeeks', function (b) {
  var y = String(b.year); if (!/^20\d\d$/.test(y)) throw new Error('연도를 확인해 주세요.');
  dropWhere_('주간계획', function (w) { return w.date.slice(0, 4) === y; }); addAll_('주간계획', b.weeks); return {};
});
act_('importItems', function (b, me) {
  if (b.items.length > 25) throw new Error('한 번에 너무 많습니다.');
  var have = {}; rows_('일정').forEach(function (x) { have[x.id] = 1; have[x.date + norm_(x.title)] = 1; });
  var fresh = b.items.filter(function (it) { return !have[it.id] && !have[it.date + norm_(it.title)]; }), ids = {}, warn = '';
  fresh.forEach(function (it) {
    checkItem_(it); it.updated = now_(); it.by = me; ids[it.id] = 1;
    if (it.cal === 'on') { var same = calSame_(it); if (same) { it.cal = '기존'; it.calId = same; } else { warn = calPut_(it) || warn; Utilities.sleep(120); } }
  });
  addAll_('일정', fresh); addAll_('준비단계', b.steps.filter(function (s) { return ids[s.itemId]; }));
  return { added: fresh.length, skipped: b.items.length - fresh.length, items: fresh.map(item_), warn: warn };
});
act_('undoImport', function (b) {
  if (!b.batch) throw new Error('묶음이 없습니다.');
  var its = rows_('일정').filter(function (x) { return x.batch === b.batch; }).slice(0, 25), ids = {};
  its.forEach(function (it) { if (it.cal === 'on') { calDrop_(it); Utilities.sleep(120); } ids[it.id] = 1; });
  dropWhere_('일정', function (x) { return ids[x.id]; }); dropWhere_('준비단계', function (s) { return ids[s.itemId]; });
  return { removed: its.length, left: rows_('일정').filter(function (x) { return x.batch === b.batch; }).length };
});
/* 이미 넣은 일정의 체크리스트를 새 서식으로 바꾸기. 체크한 것은 그대로 둡니다 */
act_('resteps', function (b) {   // mark: 처음 한 번 바꿀 때만
  var ids = {}, kept = {}; b.ids.forEach(function (k) { ids[k] = 1; });
  dropWhere_('준비단계', function (s) { if (!ids[s.itemId]) return false; if (s.done) { kept[s.itemId + s.text] = 1; return false; } return true; });
  addAll_('준비단계', b.steps.filter(function (s) { return ids[s.itemId] && !kept[s.itemId + s.text]; }));
  if (b.mark) { var it = rows_('일정').length; if (it) sheet_('일정').getRange(2, COLS['일정'].indexOf('owner') + 1, it, 1).setValues(rows_('일정').map(function () { return ['']; })); }   // 예전 담당 칸 비우기
  if (b.mark) confSet_('체크리스트 판', String(b.mark), '앱이 쓰는 표시입니다. 그대로 두세요');
  return { steps: rows_('준비단계').map(step_), conf: conf_(), items: rows_('일정').map(item_) };
});
act_('saveTpl', function (b) {
  dropWhere_('서식', function (x) { return x.type === b.type; }); if (b.json) addAll_('서식', [{ type: b.type, json: b.json }]); return {};
});
act_('conf', function (b) {
  Object.keys(b.conf).forEach(function (k) { if (k === K_MAIL) { var v = String(b.conf[k]).trim(); if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new Error('메일 주소를 확인해 주세요: ' + v); if (!v) throw new Error('이 메일로 들어가는 번호를 보내므로 비워 둘 수 없습니다.'); confSet_(k, v, '아침 7시 알림과 들어가는 번호를 받을 메일'); } else if (k === K_A || k === K_C) confSet_(k, b.conf[k] === '끔' ? '끔' : '켬', '교인앱에 보이기 (켬 / 끔)'); });
  return { conf: conf_() };
});
act_('sync', function () { return sync_(); });

function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function norm_(t) { return String(t).replace(/[^가-힣A-Za-z0-9]/g, '').toLowerCase(); }
function checkItem_(it) {
  if (!it.id || !String(it.title || '').trim()) throw new Error('일정 이름을 넣어 주세요.');
  if (!/^\d{4}-\d\d-\d\d$/.test(it.date)) throw new Error('날짜를 확인해 주세요.');
  if (it.end && !(it.end > it.date)) it.end = '';
  if (it.time && !/^\d\d:\d\d$/.test(it.time)) it.time = '';
  if (!it.time || !/^\d\d:\d\d$/.test(it.endTime || '')) it.endTime = '';
  it.pub = it.pub === '공개' ? '공개' : ''; it.act = it.act === '쉼' || it.act === '변경' ? it.act : ''; it.chg = it.act && it.chg === '공개' ? '공개' : '';
  it.svc = it.act ? String(it.svc || '').replace(/[^a-z0-9,]/g, '') : ''; it.until = it.act === '쉼' && /^\d{4}-\d\d-\d\d$/.test(it.until || '') && it.until > (it.end || it.date) ? it.until : ''; it.note = it.act ? String(it.note || '').slice(0, 60) : '';
}

/* ───────── 교회 구글 캘린더 ───────── */
function cal_() { var id = conf_()[K_CAL]; return id ? CalendarApp.getCalendarById(id) : null; }
function at_(d, t) { return Utilities.parseDate(d + ' ' + (t || '00:00'), TZ, 'yyyy-MM-dd HH:mm'); }
function plus_(d, n) { var p = d.split('-'); return new Date(Date.UTC(+p[0], p[1] - 1, +p[2] + n)).toISOString().slice(0, 10); }
function day_(x) { return Utilities.formatDate(x, TZ, 'yyyy-MM-dd'); }
function eid_(ev) { return ev.getId().replace(/@google\.com$/, ''); }
function find_(c, id) { try { return id ? c.getEventById(id + '@google.com') : null; } catch (e) { return null; } }
function span_(it) {
  if (!it.time) return { all: true, s: at_(it.date), e: at_(plus_(it.end || it.date, 1)) };
  var s = at_(it.date, it.time), e = at_(it.end || it.date, it.endTime || it.time); if (e <= s) e = new Date(s.getTime() + 36e5); return { s: s, e: e };
}
function calPut_(it) {
  if (it.cal === '기존') return '';                     // 캘린더에 이미 있던 일정은 앱이 고치지 않습니다
  try {
    var c = cal_(); if (!c) throw new Error('캘린더를 찾지 못했습니다');
    var ev = find_(c, it.calId);
    if (it.cal !== 'on') { if (ev) ev.deleteEvent(); it.calId = ''; return ''; }
    var p = span_(it), desc = (it.memo ? it.memo + '\n\n' : '') + '목회일정 앱에서 올린 일정입니다.';
    if (!ev) ev = p.all ? c.createAllDayEvent(it.title, p.s, p.e) : c.createEvent(it.title, p.s, p.e);
    else { if (ev.getTitle() !== it.title) ev.setTitle(it.title); if (p.all) ev.setAllDayDates(p.s, p.e); else ev.setTime(p.s, p.e); }
    ev.setDescription(desc); ev.setLocation(it.place || ''); it.calId = eid_(ev); return '';
  } catch (e) { return '앱에는 저장했지만 캘린더에는 올리지 못했습니다. (' + e.message + ')'; }
}
function calDrop_(it) { try { var ev = find_(cal_(), it.calId); if (ev) ev.deleteEvent(); return ''; } catch (e) { return '앱에서는 지웠지만 캘린더에서는 지우지 못했습니다. (' + e.message + ')'; } }
function like_(a, b) { a = norm_(a); b = norm_(b); return a.length > 2 && b.length > 2 && (a === b || (Math.min(a.length, b.length) >= 4 && (a.indexOf(b) > -1 || b.indexOf(a) > -1))); }
function calSame_(it) { var c = cal_(); if (!c) return ''; var ev = c.getEventsForDay(at_(it.date)).filter(function (e) { return like_(e.getTitle(), it.title); })[0]; return ev ? eid_(ev) : ''; }
function view_(ev) {
  var all = ev.isAllDayEvent(), s = all ? ev.getAllDayStartDate() : ev.getStartTime(), e = all ? new Date(ev.getAllDayEndDate().getTime() - 432e5) : ev.getEndTime(), d = day_(s), z = day_(e);
  return { calId: eid_(ev), date: d, end: z > d ? z : '', time: all ? '' : Utilities.formatDate(s, TZ, 'HH:mm'), endTime: all ? '' : Utilities.formatDate(e, TZ, 'HH:mm'), title: ev.getTitle(), place: ev.getLocation() || '' };
}
/* 캘린더에만 있는 일정 (다른 분이 구글 캘린더에 바로 넣은 것) */
function ext_(items) {
  var c = cal_(); if (!c) return []; var mine = {}, byDay = {};
  items.forEach(function (i) { if (i.calId) mine[i.cal === '기존' ? i.calId + i.date : i.calId] = 1; (byDay[i.date] = byDay[i.date] || []).push(i.title); });
  var t = day_(new Date());
  return c.getEvents(at_(plus_(t, -31)), at_(plus_(t, 400))).map(view_).filter(function (v) { return !mine[v.calId] && !mine[v.calId + v.date] && !(byDay[v.date] || []).some(function (x) { return like_(x, v.title); }); });
}
/* 구글 캘린더에서 고친 것을 앱으로 가져오기 */
function autoSync() { locked_(sync_); }
function sync_() {
  var c = cal_(); if (!c) throw new Error('캘린더를 찾지 못했습니다.');
  var items = rows_('일정').filter(function (i) { return i.cal === 'on' && i.calId; }), t = day_(new Date()), from = plus_(t, -31), to = plus_(t, 400), map = {};
  c.getEvents(at_(from), at_(to)).forEach(function (ev) { map[eid_(ev)] = ev; });
  var inRange = items.filter(function (i) { return i.date >= from && i.date < to; }), lost = inRange.filter(function (i) { return !map[i.calId]; }), changed = 0, steps = null;
  if (inRange.length > 5 && lost.length > inRange.length / 2) throw new Error('캘린더에서 일정이 한꺼번에 사라져 맞추기를 멈췄습니다. 캘린더를 확인해 주세요.');
  inRange.forEach(function (i) {
    var ev = map[i.calId]; if (!ev) { ev = find_(c, i.calId); }
    if (!ev) { i.cal = 'off'; i.calId = ''; i.check = '구글 캘린더에서 지워진 일정입니다. 앱에서도 지울지 확인해 주세요.'; put_('일정', i); changed++; return; }
    var v = view_(ev); if (v.date === i.date && v.end === i.end && v.title === i.title && v.time === i.time && (!i.endTime || v.endTime === i.endTime)) return;
    var move = Math.round((at_(v.date) - at_(i.date)) / 864e5);
    ['date', 'end', 'time', 'endTime', 'title'].forEach(function (k) { i[k] = v[k]; }); i.updated = now_(); i.by = '구글 캘린더'; put_('일정', i); changed++;
    if (move) { steps = steps || rows_('준비단계'); steps.forEach(function (s) { if (s.itemId === i.id && !s.done && s.due) { s.due = plus_(s.due, move); put_('준비단계', s); } }); }
  });
  /* 올리기로 했는데 아직 캘린더에 없는 일정 올리기 */
  rows_('일정').filter(function (i) { return i.cal === 'on' && !i.calId && i.date >= t; }).slice(0, 40).forEach(function (i) {
    var same = calSame_(i); if (same) { i.cal = '기존'; i.calId = same; } else if (calPut_(i)) return; put_('일정', i); changed++; Utilities.sleep(120);
  });
  return { changed: changed };
}

/* ───────── 아침 알림 메일 ───────── */
function dailyMail() { mail_(false); }
var ADMIN = /주보|광고|공고|단체방|인쇄|명단|증서|회의록|의사록|신청 받기|현수막|포스터|초청장|예약|물품|교적|기록 정리|알리기|예산안 받기|성찬기/;   // templates.js 와 같게
function mail_(test) {
  var c = conf_(), to = c[K_MAIL], t = day_(new Date()), mon = Utilities.formatDate(new Date(), TZ, 'u') === '1', items = {}; if (!to) return 0;
  rows_('일정').forEach(function (i) { items[i.id] = i; });
  var fmt = function (d) { var x = at_(d); return (x.getMonth() + 1) + '/' + x.getDate() + '(' + '일월화수목금토'[x.getDay()] + ')'; };
  var steps = rows_('준비단계').filter(function (s) { return !s.done && items[s.itemId]; }).sort(function (a, b) { return a.due < b.due ? -1 : 1; }), mine = steps.filter(function (s) { return !ADMIN.test(s.text); }), adm = steps.filter(function (s) { return ADMIN.test(s.text) && s.due <= plus_(t, mon ? 7 : 3); });
  var late = mine.filter(function (s) { return s.due < t; }), now = mine.filter(function (s) { return s.due === t; }), soon = mine.filter(function (s) { return s.due > t && s.due <= plus_(t, mon ? 7 : 3); });
  var evs = Object.keys(items).map(function (k) { return items[k]; }).filter(function (i) { return i.type !== 'ref' && i.date >= t && i.date <= plus_(t, mon ? 14 : 7); }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  if (!test && !late.length && !now.length && !soon.length && !adm.length && !(mon && evs.length)) return 0;
  var li = function (s) { return '· ' + fmt(s.due) + ' ' + s.text + ' — ' + items[s.itemId].title; }, few = function (l) { return l.slice(0, 15).map(li).join('\n') + (l.length > 15 ? '\n… 그 밖에 ' + (l.length - 15) + '개' : ''); }, L = [];
  if (now.length) L.push('■ 오늘 할 일', few(now), ''); if (late.length) L.push('■ 날짜가 지난 할 일', few(late), ''); if (soon.length) L.push('■ 곧 할 일', few(soon), '');
  if (adm.length) L.push('■ 간사에게 부탁할 행정 일', few(adm), '');
  if (evs.length) L.push(mon ? '■ 앞으로 2주 일정' : '■ 7일 안의 일정', evs.map(function (i) { return '· ' + fmt(i.date) + (i.time ? ' ' + i.time : '') + ' ' + i.title; }).join('\n'), '');
  if (!L.length) L.push('오늘 알려 드릴 일이 없습니다.', ''); if (c['앱 주소']) L.push('앱 열기: ' + c['앱 주소']);
  MailApp.sendEmail(to, '[목회일정] ' + fmt(t) + (now.length ? ' 오늘 할 일 ' + now.length + '개' : ' 준비 안내') + (late.length ? ' · 지난 일 ' + late.length + '개' : ''), L.join('\n'), { name: '장유중앙교회 목회일정' });
  return 1;
}
