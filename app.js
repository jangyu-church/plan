(function () {
  'use strict';
  var P = window.JPlan, URL_ = window.JJC_PLAN.GAS_URL;
  var $ = function (q, el) { return (el || document).querySelector(q); }, $$ = function (q, el) { return Array.from((el || document).querySelectorAll(q)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var ico = function (n) { return '<svg class="i" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };
  var ls = { get: function (k) { try { return localStorage.getItem('jjcplan_' + k); } catch (e) { return null; } }, set: function (k, v) { try { v == null ? localStorage.removeItem('jjcplan_' + k) : localStorage.setItem('jjcplan_' + k, v); } catch (e) {} } };
  var today = function () { return P.ymd(new Date()); };
  var S = { items: [], steps: [], weeks: [], tpl: [], ext: [], me: '' }, V = { tab: 'home', month: today().slice(0, 7), day: '', year: 0, q: '' };

  /* ---------- 서버 ---------- */
  async function api(action, o) {
    var b = Object.assign({ action: action, token: ls.get('token') }, o), r;
    if (!URL_) r = await window.JLocal(b);
    else {
      try { r = await (await fetch(URL_, { method: 'POST', body: JSON.stringify(b) })).json(); }
      catch (e) { throw new Error('인터넷 연결을 확인해 주세요.'); }
    }
    if (r.auth) { ls.set('token', null); ls.set('cache', null); showLogin(); }
    if (!r.ok) throw new Error(r.error || '잠시 뒤에 다시 해 주세요.');
    return r;
  }
  /* 자료 읽기. 읽는 사이에 고친 것이 있으면 옛 자료로 덮어쓰지 않고, 다 보낸 뒤 다시 읽습니다. */
  var ver = 0, loadAt = 0, extAt = 0, keep = function () { if (URL_ && S.me) ls.set('cache', JSON.stringify(S)); };
  function take(r) { Object.assign(S, r); loadAt = Date.now(); keep(); draw(); solo(); }
  async function load(quiet, all) {
    var v = ver;
    try { if (box.length) { flush(); return; } var r = await api('load'); if (v !== ver) return; take(r); if (all || Date.now() - extAt > 6e5) loadExt(); }
    catch (e) { if (!quiet) toast(e.message); }
  }
  async function loadExt() {   // 캘린더 읽기는 느려서 화면을 먼저 보여 준 뒤 따로 합니다
    extAt = Date.now(); var v = ver;
    try { var r = await api('ext'); if (v !== ver) { extAt = 0; return; } S.ext = r.ext; if (r.calError) toast(r.calError); keep(); draw(); } catch (e) { extAt = 0; }
  }
  /* 보낼 것 상자: 화면에 먼저 반영하고 뒤에서 저장합니다. 보내기 전에 앱을 닫아도 다음에 열 때 이어서 보냅니다. */
  var box = []; try { box = JSON.parse(ls.get('box')) || []; } catch (e) {}
  var sending = false, retryT, slowT;
  function stat(m) { var e = $('#sav'); e.textContent = m; e.hidden = !m; }
  function send(action, o) { ver++; box.push(Object.assign({ action: action, n: P.uid() }, o)); ls.set('box', JSON.stringify(box)); keep(); return flush(); }
  async function flush() {
    if (sending || !box.length || !(URL_ ? ls.get('token') : true)) return; sending = true; clearTimeout(retryT); clearTimeout(slowT);
    slowT = setTimeout(function () { if (sending) stat('저장하는 중…'); }, 600);
    var part = box.slice(0, 20), bad = '', ok = true;
    try {
      var r = await api('batch', { ops: part }); box = box.slice(part.length); ls.set('box', box.length ? JSON.stringify(box) : null);
      r.results.forEach(function (x, i) {
        var o = part[i]; if (!x.ok || x.warn) bad = x.ok ? x.warn : '저장하지 못했습니다: ' + x.error; if (!x.ok) { ok = false; return; }
        if (x.item && !box.some(function (q) { return q.action === 'pub' ? x.item.id in q.set : q.action !== 'step' && (q.id || q.item.id) === x.item.id; })) S.items = S.items.map(function (y) { return y.id === x.item.id ? x.item : y; });
        if (x.step && !box.some(function (q) { return q.action === 'step' ? q.id === x.step.id : q.item && q.item.id === x.step.itemId; })) { var t = S.steps.find(function (y) { return y.id === x.step.id; }); if (t) Object.assign(t, x.step); }
      });
      stat(''); keep(); if (bad) toast(bad);
    } catch (e) { stat(ls.get('token') || !URL_ ? '아직 저장하지 못했습니다. 연결되면 다시 보냅니다.' : ''); retryT = setTimeout(flush, 8000); sending = false; return; }
    finally { clearTimeout(slowT); }
    sending = false; if (box.length) return flush(); if (!ok) { ver++; await load(true); }
  }
  window.addEventListener('online', flush);
  var toastT; function toast(m) { var t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, Math.min(8000, 2200 + m.length * 60)); }
  async function busy(btn, f) { if (btn.disabled) return; var t = btn.textContent; btn.disabled = true; btn.textContent = '잠시만요…'; try { return await f(); } catch (e) { toast(e.message); } finally { btn.disabled = false; btn.textContent = t; } }

  /* ---------- 글자 만들기 ---------- */
  var md = function (d) { return (+d.slice(5, 7)) + '/' + (+d.slice(8)); }, wd = function (d) { return P.WD[P.dt(d).getDay()]; };
  var long = function (d) { return (+d.slice(5, 7)) + '월 ' + (+d.slice(8)) + '일(' + (wd(d) === '일' ? '주일' : wd(d)) + ')'; };
  function when(i) { return long(i.date) + (i.end ? ' ~ ' + long(i.end) : '') + (i.time ? ' ' + clock(i.time) + (i.endTime ? '~' + clock(i.endTime) : '') : ''); }
  function clock(t) { var h = +t.slice(0, 2), m = +t.slice(3); return (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + '시' + (m ? ' ' + m + '분' : ''); }
  function dd(d) { var n = P.diff(d, today()); return n === 0 ? '오늘' : n > 0 ? 'D-' + n : -n + '일 지남'; }
  function tpl(k) { var base = JTpl.base[k] || JTpl.base.etc, c = S.tpl.find(function (t) { return t.type === k; }); if (c) try { return Object.assign({}, base, JSON.parse(c.json)); } catch (e) {} return base; }
  var stepsOf = function (id) { return S.steps.filter(function (s) { return s.itemId === id; }).sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; }); };
  var itemOf = function (id) { return S.items.find(function (i) { return i.id === id; }); };
  var byDate = function (a, b) { return (a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1; };
  var on = function (i, d) { return i.date <= d && (i.end || i.date) >= d; };
  var openEnd = function (i) { return i.end || i.date; };

  /* 쉬는 일정은 이름만 보면 있는 날처럼 보이므로 「쉼」을 붙여 보여 줍니다 */
  var OFF = /쉼(?!표)|쉽니다|쉬는|방학|휴가|안식/, ttl = function (i) { return i.act === '쉼' && !OFF.test(i.title) ? i.title + ' 쉼' : i.title; };
  /* 첫 화면의 「다음 일정」: 목회계획과 교회 캘린더를 함께 보고, 쉬는 날·광고·공휴일은 뺍니다. 같은 날이면 예배와 큰 행사 먼저. 따로 잡힌 것이 없는 주일은 주일예배 */
  var BIG = ['advent', 'feast', 'dudream', 'baptism', 'supper', 'ceremony', 'camp', 'revival', 'updream', 'outreach', 'devotion'];
  function nextUp() {
    var t = today(), n = new Date(), now = n.getHours() * 60 + n.getMinutes(), sun = P.add(t, (7 - P.dt(t).getDay()) % 7);
    var kind = function (i) { return i.id && i.type || JTpl.typeOf(i.title); }, rank = function (i) { var k = BIG.indexOf(kind(i)); return k < 0 ? 99 : k; };
    var past = function (i) { var e = i.endTime || i.time; return openEnd(i) === t && e && +e.slice(0, 2) * 60 + +e.slice(3) + (i.endTime ? 0 : 120) < now; };
    var day = function (i) { return i.date < t ? t : i.date; };
    var l = S.items.concat(S.ext).filter(function (i) { return openEnd(i) >= t && i.act !== '쉼' && !OFF.test(i.title) && ['ref', 'notice', 'rest', 'season'].indexOf(kind(i)) < 0 && !past(i); });
    [sun, P.add(sun, 7)].forEach(function (d) { var w = { date: d, title: d.slice(5, 7) === '12' && P.add(d, 7).slice(5, 7) === '01' ? '송년주일예배' : '주일예배', type: 'feast', time: '11:00', auto: 1 }; if (!past(w) && !l.some(function (i) { return on(i, d) && rank(i) < 99; })) l.push(w); });
    return l.sort(function (a, b) { return day(a) < day(b) ? -1 : day(a) > day(b) ? 1 : (a.auto ? 0 : rank(a)) - (b.auto ? 0 : rank(b)) || ((a.time || '') < (b.time || '') ? -1 : 1); })[0];
  }

  /* 첫 화면은 행사만 보여 주고, 할 일은 행사를 눌렀을 때 나옵니다 */
  var key = function (i) { return i.id ? 'data-item="' + esc(i.id) + '"' : 'data-ext="' + esc(i.calId + '|' + i.date) + '"'; };
  function prep(i) { var st = i.id ? stepsOf(i.id) : [], z = openEnd(i), bf = st.filter(function (s) { return s.due <= z; }), n = bf.filter(function (s) { return s.done; }).length; return { all: bf.length, done: n, first: bf.find(function (s) { return !s.done; }) }; }
  var prepText = function (p) { return !p.all ? '' : p.done === p.all ? '준비 마침' : '준비 ' + p.done + '/' + p.all; };
  function line(i) {
    var k = JTpl.big(i), p = prep(i), off = i.act === '쉼' || i.type === 'notice' || i.type === 'rest', sub = [i.time ? clock(i.time) : '', i.end ? long(i.end) + '까지' : ''].filter(Boolean).join(' · ');
    return '<button type="button" class="ln' + (k ? ' k k-' + k : '') + (off ? ' off' : '') + '" ' + key(i) + '><span><b>' + esc(ttl(i)) + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + (p.all && !off ? '<em' + (p.done === p.all ? ' class="ok"' : '') + '>' + prepText(p) + '</em>' : '') + ico('r') + '</button>';
  }
  function days(l) {
    var t = today(), g = {}, sc = function (i) { return i.act === '쉼' || i.type === 'rest' ? 200 : i.type === 'notice' ? 190 : i.type === 'season' ? -1 : JTpl.big(i) ? 0 : 1; };
    l.forEach(function (i) { var d = i.date < t ? t : i.date; (g[d] = g[d] || []).push(i); });
    return Object.keys(g).sort().map(function (d) { return '<div class="dy"><h3>' + long(d) + ' <small>' + (d === t ? '오늘' : dd(d)) + '</small></h3>' + g[d].sort(function (a, b) { return sc(a) - sc(b) || ((a.time || '') < (b.time || '') ? -1 : (a.time || '') > (b.time || '') ? 1 : 0); }).map(line).join('') + '</div>'; }).join('');
  }
  function block(i) {
    var p = prep(i);
    return '<button type="button" class="blk k k-' + JTpl.big(i) + '" ' + key(i) + '><i class="dn">' + dd(i.date).replace('D-', '<small>D-</small>') + '</i><span><b>' + esc(i.title) + '</b><small>' + long(i.date) + (i.end ? ' ~ ' + long(i.end) : '') + (i.check ? ' · 날짜 확인 필요' : '') + '</small>' +
      (p.all ? '<span class="bar"><i style="width:' + Math.round(p.done / p.all * 100) + '%"></i></span><small>' + prepText(p) + (p.first ? ' · 먼저 할 일: ' + esc(p.first.text) : '') + '</small>' : '') + '</span>' + ico('r') + '</button>';
  }

  function evRow(i, o) {
    o = o || {}; var st = i.id ? stepsOf(i.id) : [], dn = st.filter(function (s) { return s.done; }).length;
    var day = o.week ? '<span class="day">' + md(i.date) + '(' + wd(i.date) + ')</span>' : '<span class="day' + (wd(i.date) === '일' ? ' sun' : '') + '">' + (+i.date.slice(5, 7)) + '월<b>' + (+i.date.slice(8)) + '</b>' + wd(i.date) + '</span>';
    var sub = [i.end ? '~ ' + md(i.end) + '(' + wd(i.end) + ')' : '', i.time ? clock(i.time) : '', st.length ? '준비 ' + dn + '/' + st.length : ''].filter(Boolean).join(' · ');
    return '<button type="button" class="ev" ' + (i.id ? 'data-item="' + esc(i.id) + '"' : 'data-ext="' + esc(i.calId + '|' + i.date) + '"') + '>' + day + '<span class="m"><b>' + (JTpl.big(i) ? '<i class="dot k-' + JTpl.big(i) + '"></i>' : '') + esc(ttl(i)) + (i.check ? ' <span class="tag w">확인</span>' : '') + (i.id ? '' : ' <span class="tag">캘린더</span>') + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') +
      (!o.week && st.length ? '<span class="bar" style="display:block"><i style="width:' + Math.round(dn / st.length * 100) + '%"></i></span>' : '') + '</span></button>';
  }
  function todoRow(s, o) {
    var i = itemOf(s.itemId); o = o || {};
    return '<li class="todo' + (s.done ? ' done' : '') + '"><label><input type="checkbox" data-step="' + esc(s.id) + '"' + (s.done ? ' checked' : '') + ' aria-label="' + esc(s.text) + ' 완료"></label>' +
      (o.inItem ? '<div class="t">' : '<button type="button" class="t" data-item="' + esc(s.itemId) + '">') + '<b>' + esc(s.text) + (o.inItem && JTpl.admin(s.text) ? ' <span class="tag">행정</span>' : '') + '</b><small>' + (o.inItem ? esc(s.done ? s.doneAt.slice(5, 10).replace('-', '/') + ' 마침' : '') : esc(md(i.date) + ' ' + i.title)) + '</small>' + (o.inItem ? '</div>' : '</button>') +
      '<span class="due' + (!s.done && s.due <= today() ? ' now' : '') + '">' + (!s.done && s.due <= today() ? '지금' : md(s.due) + '(' + wd(s.due) + ')') + '</span></li>';
  }

  /* ---------- 화면 ---------- */
  var TABS = [['home', '홈', 'house'], ['cal', '달력', 'cal'], ['plan', '목회계획', 'plan'], ['more', '더보기', 'more']];
  function draw() {
    if (URL_ && S.me && !ls.get('szn')) { ls.set('szn', '1'); ls.set('look_color', 'season'); }   // 처음 한 번 「절기 따라」로. 화면 설정에서 언제든 바꿀 수 있음
    if (look('color') === 'season') paint();
    if (!S.me) return; $('#login').hidden = true; $('#app').hidden = false; $('#demo').hidden = !!URL_; $('#add').hidden = V.tab === 'more';
    $('#tabs').innerHTML = '<div>' + TABS.map(function (t) { return '<button type="button" data-tab="' + t[0] + '"' + (V.tab === t[0] ? ' aria-current="page"' : '') + '>' + ico(t[2]) + t[1] + '</button>'; }).join('') + '</div>'; bar();
    $('#sideB').innerHTML = '<svg class="disc" aria-hidden="true"><use href="#logo"/></svg><p class="sb-t">목회일정</p>' + nextBox(nextUp());
    $('#view').innerHTML = { home: home, cal: cal, plan: plan, more: more }[V.tab](); $('#app').dataset.view = V.tab; pin();
  }
  /* 세로로 긴 PC 창에서 색 상자를 붙여 둘 자리(그림 높이만큼 위로)를 잼. 창이 낮아 내용 자리가 모자라면 붙이지 않음 */
  function pin() {
    var h = $('.hero'), box = h ? h.offsetHeight : 0, r = document.documentElement; if (box) r.style.setProperty('--box', box + 'px');
    r.classList.toggle('pin', box > 0 && $('#top').offsetHeight + box + 72 <= innerHeight * .66);
  }
  window.addEventListener('resize', pin); if (document.fonts && document.fonts.ready) document.fonts.ready.then(pin);
  var admins = function (l) { var z = P.add(today(), 7); return l.filter(function (s) { return JTpl.admin(s.text) && s.due <= z; }); };
  var cards = function (l) { return l.length ? '<div class="card">' + l.map(function (i) { return evRow(i); }).join('') + '</div>' : ''; }, head = function (t) { return '<header class="page-h"><div class="wrap"><h1>' + t + '</h1></div></header><div class="wrap">'; };
  /* 다음 일정: 폰은 첫 화면 머리에, PC는 왼쪽 교회 전경 아래에 */
  function nextBox(next) {
    var t = today(), st = next && next.id ? stepsOf(next.id) : [], left = st.filter(function (s) { return !s.done; }).length;
    return (next ? '<p class="next"><small>다음 일정</small><b>' + esc(next.title) + '</b><span>' + long(next.date) + ' · ' + (next.date <= t ? '오늘' : dd(next.date)) + '</span></p><div class="hero-act">' + (next.auto ? '<button type="button" class="main" data-tab="plan">' + ico('plan') + '목회계획 보기</button>' : '<button type="button" class="main" ' + (next.id ? 'data-item="' + esc(next.id) : 'data-ext="' + esc(next.calId + '|' + next.date)) + '">' + ico('home') + (left ? '준비할 일 ' + left + '개' : '일정 보기') + '</button>') + '<button type="button" data-tab="cal">' + ico('cal') + '달력</button></div>' : '<p class="next"><b>잡힌 일정이 없습니다</b></p>');
  }
  function home() {
    var t = today(), all = S.items.filter(function (i) { return i.type !== 'ref'; }), next = nextUp();
    var sun = P.add(t, (7 - P.dt(t).getDay()) % 7), wk = S.weeks.find(function (w) { return w.date === sun; });
    var chk = checks(), adm = admTodo(), soon = all.concat(S.ext).filter(function (i) { return openEnd(i) >= t && i.date <= P.add(t, 21); });
    var far = all.filter(function (i) { return JTpl.big(i) && i.date > P.add(t, 7) && i.date <= P.add(t, 70); }).sort(byDate), week = soon.filter(function (i) { return i.date <= P.add(t, 7); }), later = soon.filter(function (i) { return i.date > P.add(t, 7) && far.indexOf(i) < 0; });
    return '<header class="hero"><div class="wrap"><svg class="disc" aria-hidden="true"><use href="#logo"/></svg><p class="hello"><b>' + long(t) + '</b>' + (wk ? (sun === t ? '오늘은 ' : '이번 주일은 ') + esc(wk.church) : '목회일정') + '</p>' +
      nextBox(next) +
      '</div></header><header class="page-h daybar"><div class="wrap"><h1>' + long(t) + '</h1><p>' + esc(wk && sun === t ? wk.church : JTpl.weekName(t, S.items)) + '</p></div></header><div class="wrap">' +
      (!S.items.length ? '<div class="note info">아직 넣은 일정이 없습니다. 1년 목회계획표(한글 파일)를 올리면 일정과 준비 체크리스트가 한 번에 만들어집니다.</div>' + '<p style="margin-top:.75rem"><button type="button" class="btn" data-act="import">주간목회계획 불러오기</button></p>' :
      '<div class="cols hm"><div>' +
      '<section class="sec o1"><h2>눈앞의 일정 <small>오늘부터 7일</small></h2>' + (days(week) || '<p class="empty">7일 안에 잡힌 일정이 없습니다.</p>') + '</section>' +
      (later.length ? '<section class="sec o3"><h2>그다음 2주</h2>' + days(later) + '</section>' : '') + '</div><div>' +
      (far.length ? '<section class="sec o2"><h2>미리 준비할 큰 행사</h2>' + far.slice(0, V.allBig ? 999 : 5).map(block).join('') + (far.length > 5 && !V.allBig ? '<button type="button" class="link" data-act="allbig">' + (far.length - 5) + '개 더 보기</button>' : '') + '</section>' : '') +
      (adm.length || chk.length ? '<section class="sec o4"><h2>모아 둔 일</h2><div class="menu one">' +
        (adm.length ? tile('admlist', '간사에게 부탁할 일', adm.length + '개를 한 번에 카톡으로 보냅니다', 'people', '#0B7A4B') : '') + (chk.length ? tile('chklist', '날짜를 정할 일정', chk.length + '개가 기다리고 있습니다', 'cal', '#C2541A') : '') + '</div></section>' : '') + '</div></div>') + '</div>';
  }
  var byDue = function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; };
  var checks = function () { return S.items.filter(function (i) { return i.check; }).sort(byDate); }, admTodo = function () { return admins(S.steps.filter(function (s) { return !s.done && itemOf(s.itemId); })).sort(byDue); };
  var tile = function (a, t, d, g, c) { return '<button type="button" data-act="' + a + '"><i class="g" style="background:' + c + '">' + ico(g) + '</i><span><b>' + t + '</b><small>' + d + '</small></span>' + ico('r') + '</button>'; };
  function admList() { var l = admTodo(); sheet('간사에게 부탁할 일', '<p class="muted">앞으로 7일 안에 해야 할 행정 일입니다.</p><ul class="card" style="margin:.75rem 0">' + l.map(function (s) { return todoRow(s); }).join('') + '</ul><div class="foot"><button type="button" class="btn" data-act="admsend">모아서 카톡으로 보내기</button></div>'); }
  function chkList() { sheet('날짜를 정할 일정', '<p class="muted">누르면 날짜를 고치거나 맞다고 확인할 수 있습니다. 확인하기 전에는 교회 캘린더에 올라가지 않습니다.</p><div class="card" style="margin-top:.75rem">' + checks().map(function (i) { return evRow(i); }).join('') + '</div>'); }
  function cal() {
    var y = +V.month.slice(0, 4), m = +V.month.slice(5), first = V.month + '-01', st = P.add(first, -P.dt(first).getDay()), t = today(), all = S.items.concat(S.ext), h = '';
    if (V.day.slice(0, 7) !== V.month) V.day = '';
    for (var k = 0; k < 42; k++) {
      var d = P.add(st, k); if (k === 35 && d.slice(0, 7) !== V.month) break;
      var l = all.filter(function (i) { return on(i, d); }).sort(byDate); l = l.filter(function (i) { return i.type === 'season'; }).concat(l.filter(function (i) { return i.type !== 'season' && JTpl.big(i); }), l.filter(function (i) { return i.type !== 'season' && !JTpl.big(i); }));
      h += '<button type="button" data-day="' + d + '" aria-pressed="' + (V.day === d) + '" aria-label="' + long(d) + ' 일정 ' + l.length + '개" class="' + (d.slice(0, 7) !== V.month ? 'out ' : '') + (k % 7 ? '' : 's ') + (d === t ? 'today' : '') + '"><b>' + (+d.slice(8)) + '</b>' + l.slice(0, 3).map(function (i) { var k = JTpl.big(i); return '<i' + (k ? ' class="k-' + k + '"' : i.id ? '' : ' class="x"') + '>' + esc(ttl(i)) + '</i>'; }).join('') + (l.length > 3 ? '<span class="n">+' + (l.length - 3) + '</span>' : '') + '</button>';
    }
    var list = all.filter(function (i) { return V.day ? on(i, V.day) : i.date.slice(0, 7) === V.month; }).sort(byDate);
    return '<header class="page-h"><div class="wrap"><h1>' + y + '년 ' + m + '월</h1><button type="button" class="now" data-act="now">오늘</button><button type="button" data-mon="-1" aria-label="지난달">' + ico('l') + '</button><button type="button" data-mon="1" aria-label="다음 달">' + ico('r') + '</button></div></header><div class="wrap">' +
      '<div class="grid">' + P.WD.split('').map(function (w) { return '<span>' + w + '</span>'; }).join('') + h + '</div><section class="sec"><h2>' + (V.day ? long(V.day) : m + '월 일정') + ' <small>' + list.length + '개</small></h2>' + (cards(list) || '<p class="empty">일정이 없습니다.</p>') + '</section></div>';
  }
  function years() { var y = {}; S.weeks.forEach(function (w) { y[w.date.slice(0, 4)] = 1; }); return Object.keys(y).sort(); }
  function planList() {
    var q = P.norm(V.q), y = String(V.year), t = today(), out = '', mon = 0;
    if (V.q.trim()) { var r = S.items.filter(function (i) { return P.norm(i.title + i.memo).indexOf(q) > -1; }).sort(byDate); return '<section class="sec"><h2>찾은 일정 <small>' + r.length + '개</small></h2>' + (cards(r) || '<p class="empty">찾는 일정이 없습니다.</p>') + '</section>'; }
    S.weeks.filter(function (w) { return w.date.slice(0, 4) === y; }).sort(byDate).forEach(function (w) {
      var m = +w.date.slice(5, 7), end = P.add(w.date, 6), its = S.items.filter(function (i) { return i.date >= w.date && i.date <= end; }).sort(byDate), cur = t >= w.date && t <= end;
      if (m !== mon) { mon = m; out += '<h2 class="mon" id="m' + m + '">' + m + '월</h2>'; }
      var se = its.find(function (i) { return i.type === 'season' && JTpl.big(i); }); out += '<section class="wk' + (cur ? ' cur' : '') + (se ? ' ss k-' + JTpl.big(se) : '') + '"><h3>' + md(w.date) + ' 주일 <small>' + esc(w.church) + '</small></h3>' + its.map(function (i) { return evRow(i, { week: 1 }); }).join('') +
        '<details><summary>계획표 원문 보기</summary><div class="raw">' + [['주요행사(사업)', w.main], ['주일오후예배', w.pm], ['해당기관 및 비고', w.org]].filter(function (x) { return x[1]; }).map(function (x) { return '<b>' + x[0] + '</b>' + esc(x[1]); }).join('') + '</div></details></section>';
    });
    return out;
  }
  function plan() {
    var ys = years(); if (!V.year || ys.indexOf(String(V.year)) < 0) { var c = String(new Date().getFullYear()); V.year = ys.indexOf(c) > -1 ? c : ys[ys.length - 1] || c; }
    return head(V.year + '년 목회계획') + (ys.length ? '<div class="tools"><input id="q" type="search" placeholder="일정 찾기" aria-label="일정 찾기" value="' + esc(V.q) + '">' + (ys.length > 1 ? '<select id="yr" aria-label="연도">' + ys.map(function (y) { return '<option' + (y === String(V.year) ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' : '') + '</div><div class="chips">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (m) { return '<button type="button" class="chip" data-jump="' + m + '">' + m + '월</button>'; }).join('') + '</div><div id="pl">' + planList() + '</div>' :
      '<p class="empty">불러온 목회계획이 없습니다.</p>' + '<button type="button" class="btn" data-act="import">주간목회계획 불러오기</button>') + '</div>';
  }
  function more() {
    var row = tile, zone = function (t, r) { return '<h2 class="zone-t">' + t + '</h2><div class="menu">' + r + '</div>'; };
    return head('더보기') +
      zone('목회계획', row('import', '주간목회계획 불러오기', '한글 파일로 1년 일정을 만듭니다', 'install', '#6A0A60') + row('tpls', '체크리스트 서식', '며칠 전에 무엇을 할지 정합니다', 'home', '#0B7A4B') + row('undo', '불러온 계획 지우기', '잘못 불러왔을 때 되돌립니다', 'undo', '#8A5A2B')) +
      zone('함께 쓰는 곳', row('sync', '구글 캘린더와 맞추기', '1시간마다 저절로 맞춥니다', 'sync', '#1260B0') + row('pubs', '교인앱에 보이기', '고른 것만 교인에게 보입니다', 'people', '#C2185B')) +
      zone('이 앱', row('look', '화면 설정', '글자 크기, 밝기, 색을 고릅니다', 'tune', '#C2541A') + row('reload', '새로 고침', '다른 기기에서 바꾼 것을 읽습니다', 'reload', '#0A6E8A') + (URL_ ? row('logout', '나가기', '이 기기에서 나갑니다', 'out', '#5F5866') : '')) + '</div>';
  }

  /* ---------- 화면 설정 (교인앱과 같은 색 5가지 · 밝기 · 글자 크기). 이 앱에만 저장하고, 고르기 전에는 교인앱 것을 따라갑니다 ---------- */
  var LOOK = { theme: ['auto', 'light', 'dark'], color: ['plum', 'lamp', 'sky', 'forest', 'sunset', 'season'], size: ['m', 'l', 'xl'] };
  function look(k) { var v = ls.get('look_' + k); if (!v) try { v = localStorage.getItem('jjc_' + k); } catch (e) {} return LOOK[k].indexOf(v) > -1 ? v : LOOK[k][0]; }
  /* 「절기 따라」: 오늘 절기의 색(보라·금·빨강·초록). 다음에 열 때 바로 그리도록 색 이름을 남겨 둡니다 */
  var HN = { vio: '보라', gold: '금색', red: '빨강', grn: '초록' }, now = function () { return JTpl.seasonNow(today(), S.items); };
  function paint() { var d = document.documentElement; Object.keys(LOOK).forEach(function (k) { var v = look(k); if (v === 'season') { v = 's-' + now().hue; if (ls.get('tone') !== v) ls.set('tone', v); } if (v === LOOK[k][0]) d.removeAttribute('data-' + k); else d.setAttribute('data-' + k, v); }); $('meta[name=theme-color]').content = getComputedStyle(d).getPropertyValue('--hero').trim() || '#6A0A60'; }
  function bar() { $('#top').classList.toggle('solid', V.tab !== 'home' || scrollY > 8); }
  function lookForm() {
    var n = now(), b = function (k, v, h) { return '<button type="button" data-look="' + k + '" data-v="' + v + '" aria-pressed="' + (look(k) === v) + '">' + h + '</button>'; }, c = function (v, n, g) { return b('color', v, '<i style="background:' + g + '"></i>' + n); };
    sheet('화면 설정', '<h3 class="sub-h" style="margin-top:.25rem">글자 크기</h3><div class="sg sizes">' + b('size', 'm', '보통') + b('size', 'l', '크게') + b('size', 'xl', '아주 크게') + '</div><h3 class="sub-h">화면 밝기</h3><div class="sg">' + b('theme', 'auto', ico('auto') + '기기 따라') + b('theme', 'light', ico('sun') + '밝게') + b('theme', 'dark', ico('moon') + '어둡게') +
      '</div><h3 class="sub-h">색</h3><button type="button" class="szn" data-look="color" data-v="season" aria-pressed="' + (look('color') === 'season') + '"><i></i><span><b>절기 따라</b><small>지금은 ' + n.season + ' ' + HN[n.hue] + '<br>' + long(n.next.date) + '부터 ' + n.next.season + '</small></span></button><div class="swatches">' + c('plum', '교회색', '#6A0A60') + c('lamp', '등불', 'linear-gradient(135deg,#3B8DE0 0 58%,#FFD166 58%)') + c('sky', '하늘', '#0A5C97') + c('forest', '숲', '#17563D') + c('sunset', '노을', '#A23B27') + '</div>');
  }
  window.addEventListener('scroll', bar, { passive: true });
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);
  paint();

  /* ---------- 창 ---------- */
  var dirty = false, back = null;
  function sheet(title, html) { if ($('#sheet').hidden) { back = document.activeElement; history.pushState({ s: 1 }, ''); } $('#shT').textContent = title; $('#shB').innerHTML = html; $('#sheet').hidden = false; document.body.classList.add('locked'); $('.box').scrollTop = 0; dirty = false; $('#shX').focus({ preventScroll: true }); }
  function hide() { $('#sheet').hidden = true; document.body.classList.remove('locked'); $('#shB').innerHTML = ''; dirty = false; if (back && back.isConnected) back.focus({ preventScroll: true }); }
  function closeSheet() { if (dirty && !confirm('저장하지 않은 내용이 있습니다. 닫을까요?')) return; dirty = false; history.back(); }
  window.addEventListener('popstate', function () { if ($('#sheet').hidden) return; if (dirty && !confirm('저장하지 않은 내용이 있습니다. 닫을까요?')) { history.pushState({ s: 1 }, ''); return; } hide(); });

  function pgBar(id) { var i = itemOf(id), p = prep(i), k = JTpl.big(i) || 'cere'; return '<div id="pg"' + (p.all ? ' class="k k-' + k + '"' : ' hidden') + '><b>' + (p.done === p.all ? '준비를 마쳤습니다' : '준비 ' + p.done + '/' + p.all) + '</b>' + (p.first ? '<small>먼저 할 일: ' + esc(p.first.text) + '</small>' : '') + '<span class="bar"><i style="width:' + (p.all ? Math.round(p.done / p.all * 100) : 0) + '%"></i></span></div>'; }
  function showItem(id) {
    var i = itemOf(id); if (!i) return; var st = stepsOf(id), z = openEnd(i), T = tpl(i.type), flow = (i.flow || T.flow || '').split('\n').filter(Boolean);
    var ph = [['준비', st.filter(function (s) { return s.due < i.date; })], ['당일', st.filter(function (s) { return s.due >= i.date && s.due <= z; })], ['마친 뒤', st.filter(function (s) { return s.due > z; })]];
    sheet(i.title, pgBar(id) + (i.check ? '<div class="note"><b>확인할 점</b><br>' + esc(i.check) + '<br><button type="button" class="link" data-act="checked" data-id="' + esc(id) + '">' + (i.cal === 'on' || i.cal === '기존' ? '확인했습니다' : '이 날짜가 맞습니다 — 캘린더에 올리기') + '</button>' + '</div>' : '') +
      '<dl class="meta" style="margin:.75rem 0"><dt>날짜</dt><dd>' + when(i) + ' <span class="tag">' + dd(i.date) + '</span></dd>' + (i.place ? '<dt>장소</dt><dd>' + esc(i.place) + '</dd>' : '') + (i.memo ? '<dt>메모</dt><dd>' + esc(i.memo) + '</dd>' : '') + '<dt>캘린더</dt><dd>' + (i.cal === 'on' ? (i.calId ? '교회 캘린더에 올라가 있음' : '아직 올라가지 않음') : i.cal === '기존' ? '원래 캘린더에 있던 일정 (캘린더에서 고쳐 주세요)' : '올리지 않음') + '</dd>' + (i.pub || i.chg ? '<dt>교인앱</dt><dd>' + [i.pub ? '이번 주 일정에 보임' : '', i.chg ? (i.act === '쉼' ? '쉰다고 알림' : '달라진다고 알림') + (i.until ? ' (' + md(i.until) + '까지)' : '') : ''].filter(Boolean).join(' · ') + '</dd>' : '') + '</dl>' +
      ph.map(function (p) { return p[1].length ? '<h3 class="ph">' + p[0] + '</h3><ul>' + p[1].map(function (s) { return todoRow(s, { inItem: 1 }); }).join('') + '</ul>' : ''; }).join('') + (st.length ? '' : '<p class="empty">체크리스트가 없습니다.</p>') +
      (flow.length ? '<h3 class="ph">진행 순서' + (i.flow ? '' : ' (예시 — 고쳐 쓰세요)') + '</h3><ol class="flow" style="margin:0;padding:0;list-style:none">' + flow.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ol>' : '') +
      '<div class="row" style="margin-top:1.5rem"><button type="button" class="btn" data-act="share" data-id="' + esc(id) + '">카톡으로 보내기</button>' + '<button type="button" class="btn sub" data-act="edit" data-id="' + esc(id) + '">고치기</button>' + '</div>' + (i.act === '쉼' || i.type === 'ref' ? '' : '<button type="button" class="link" style="display:block;margin:.5rem auto 0" data-act="star" data-id="' + esc(id) + '">' + (JTpl.big(i) ? '큰 행사에서 빼기' : '큰 행사로 올리기') + '</button>'));
    $('#sheet').dataset.id = id;
  }
  function showExt(k) {
    var e = S.ext.find(function (x) { return x.calId + '|' + x.date === k; }); if (!e) return;
    sheet(e.title, '<dl class="meta"><dt>날짜</dt><dd>' + when(e) + '</dd>' + (e.place ? '<dt>장소</dt><dd>' + esc(e.place) + '</dd>' : '') + '</dl><p class="muted" style="margin:.75rem 0 1.25rem">구글 캘린더에 바로 넣은 일정입니다.</p>' + '<button type="button" class="btn" data-act="adopt" data-id="' + esc(k) + '">준비 체크리스트 붙이기</button>');
  }

  /* 일정 넣기 · 고치기 */
  var E = null;
  function editItem(i, isNew, mem) {
    E = { item: Object.assign({}, i), steps: isNew ? null : stepsOf(i.id).map(function (s) { return Object.assign({}, s); }), isNew: isNew, typed: !isNew || !!i.type, from: i.date, mem: mem };
    var o = E.item, lock = o.cal === '기존';
    sheet(isNew ? '일정 넣기' : '일정 고치기', '<form id="ed" autocomplete="off"><label for="eT">일정 이름</label><input id="eT" required maxlength="100" value="' + esc(o.title) + '" placeholder="예) 가을 힐링캠프"' + (lock ? ' readonly' : '') + '>' +
      '<div class="row"><div><label for="eD">날짜</label><input id="eD" type="date" required value="' + esc(o.date) + '"' + (lock ? ' readonly' : '') + '></div><div><label for="eZ">마지막 날 (여러 날이면)</label><input id="eZ" type="date" value="' + esc(o.end) + '"' + (lock ? ' readonly' : '') + '></div></div>' +
      '<div class="row"><div><label for="eA">시작 시각</label><input id="eA" type="time" value="' + esc(o.time) + '"' + (lock ? ' readonly' : '') + '></div><div><label for="eB">끝 시각</label><input id="eB" type="time" value="' + esc(o.endTime) + '"' + (lock ? ' readonly' : '') + '></div></div>' +
      '<div class="row"><div><label for="eK">종류</label><select id="eK">' + Object.keys(JTpl.base).map(function (k) { return '<option value="' + k + '"' + (k === (o.type || 'etc') ? ' selected' : '') + '>' + esc(JTpl.base[k].name) + '</option>'; }).join('') + '</select></div></div>' +
      '<label for="eP">장소</label><input id="eP" maxlength="60" value="' + esc(o.place) + '"><label for="eM">메모</label><textarea id="eM" rows="2">' + esc(o.memo) + '</textarea>' +
      (lock ? '<p class="note info">원래 캘린더에 있던 일정이라 이름과 날짜는 구글 캘린더에서 고쳐 주세요.</p>' : '<label class="check"><input id="eC" type="checkbox"' + (o.cal === 'on' || o.check ? ' checked' : '') + '>교회 구글 캘린더에 올리기</label>') +
      memberForm(o) + '<h3 class="ph">준비 체크리스트</h3><div id="eS"></div><button type="button" class="link" data-act="addstep">할 일 더하기</button> <button type="button" class="link" data-act="refill">서식대로 다시 채우기</button>' +
      '<label for="eF">진행 순서 (한 줄에 하나)</label><textarea id="eF" rows="5">' + esc(o.flow || tpl(o.type || 'etc').flow) + '</textarea>' +
      '<div class="foot"><button class="btn" type="submit">저장</button></div>' + (isNew ? '' : '<button type="button" class="btn danger" data-act="del" data-id="' + esc(o.id) + '">이 일정 지우기</button>') + '</form>');
    if (isNew) refill(); else drawSteps();
  }
  /* 교인앱에 보이기 (A 이번 주 일정 · C 예배 쉼·변경 안내) */
  function memberForm(o) {
    var g = o.act ? o : JTpl.changeOf(o, S.items) || {}, sv = String(g.svc || '').split(',');
    return '<details class="mem"' + (o.pub || o.chg || E.mem ? ' open' : '') + '><summary>교인앱에 보이기</summary>' + (o.check ? '<p class="note">날짜를 확인해야 교인앱에 보입니다.</p>' : '') +
      '<label class="check"><input id="eU" type="checkbox"' + (o.pub ? ' checked' : '') + '>「이번 주 교회 일정」에 보이기</label><label class="check"><input id="eV" type="checkbox"' + (o.chg ? ' checked' : '') + '>예배·모임이 쉬거나 달라진다고 알리기</label>' +
      '<div id="eW"' + (o.chg ? '' : ' hidden') + '><div class="seg" role="radiogroup" aria-label="쉼 또는 변경">' + [['쉼', '쉽니다'], ['변경', '달라집니다']].map(function (a) { return '<label><input type="radio" name="eAct" value="' + a[0] + '"' + ((g.act || '변경') === a[0] ? ' checked' : '') + '><span>' + a[1] + '</span></label>'; }).join('') + '</div>' +
      '<fieldset class="svc"><legend>어느 예배인가요? (목장·동아리처럼 예배가 아니면 비워 두세요)</legend>' + JTpl.SVC.map(function (a) { return '<label class="pk"><input type="checkbox" name="eSv" value="' + a[0] + '"' + (sv.indexOf(a[0]) > -1 ? ' checked' : '') + '><span>' + a[1] + '</span></label>'; }).join('') + '</fieldset>' +
      '<div id="eQ"' + ((g.act || '변경') === '쉼' ? '' : ' hidden') + '><label for="eL">언제까지 쉬나요? (비우면 그날만)</label><input id="eL" type="date" value="' + esc(g.until) + '"></div>' +
      '<label for="eN">교인에게 보일 안내 글 (선택)</label><input id="eN" maxlength="60" value="' + esc(g.note) + '" placeholder="예) 9월 3일 금요일에 다시 시작합니다"></div></details>';
  }
  function readMember(o) {
    o.pub = $('#eU').checked ? '공개' : ''; o.chg = $('#eV').checked ? '공개' : '';
    if (!o.chg && !o.act) return;
    o.act = $('[name=eAct]:checked').value; o.svc = $$('[name=eSv]:checked').map(function (x) { return x.value; }).join(','); o.until = o.act === '쉼' && $('#eL').value > (o.end || o.date) ? $('#eL').value : ''; o.note = $('#eN').value.trim();
  }
  /* 「쉽니다」를 고르면 종류는 방학·휴가로, 준비 체크리스트는 쉴 때 것으로, 어느 예배인지는 이름을 보고 채웁니다 */
  function offForm() {
    if (!$('#eV').checked || $('[name=eAct]:checked').value !== '쉼') return;
    if ($('#eK').value !== 'rest') { $('#eK').value = 'rest'; E.typed = true; readSteps(); if (!E.steps.some(function (s) { return s.done; })) refill(); $('#eF').value = ''; }
    if (!$$('[name=eSv]:checked').length) JTpl.svcIn($('#eT').value).forEach(function (k) { $('[name=eSv][value=' + k + ']').checked = true; });
  }
  function readForm() { var o = E.item, v = function (q) { return $(q).value.trim(); }; o.title = v('#eT'); o.date = v('#eD'); o.end = v('#eZ') > o.date ? v('#eZ') : ''; o.time = v('#eA'); o.endTime = o.time ? v('#eB') : ''; o.type = v('#eK'); o.place = v('#eP'); o.memo = v('#eM'); if ($('#eC')) o.cal = $('#eC').checked ? 'on' : 'off'; var f = v('#eF'); o.flow = f === (tpl(o.type).flow || '') ? '' : f; readMember(o); readSteps(); }
  function readSteps() { $$('#eS .se').forEach(function (r) { var s = E.steps[+r.dataset.n]; s.text = $('.x', r).value.trim(); s.due = $('.y', r).value || E.item.date; }); }
  function drawSteps() { $('#eS').innerHTML = E.steps.map(function (s, n) { return '<div class="se" data-n="' + n + '"><input class="x" aria-label="할 일" maxlength="100" value="' + esc(s.text) + '"><input class="y" type="date" aria-label="마감일" value="' + esc(s.due) + '"><button type="button" class="ic" data-rm="' + n + '" aria-label="지우기">' + ico('x') + '</button></div>'; }).join('') || '<p class="empty">없습니다.</p>'; }
  function refill() { var k = $('#eK').value; E.item.date = $('#eD').value; E.item.end = $('#eZ').value; E.steps = P.stepsFor(E.item, tpl(k), today()); drawSteps(); }
  function blank(d) { return { id: 'i' + P.uid(), date: d || today(), end: '', time: '', endTime: '', title: '', type: '', owner: '', place: '', memo: '', flow: '', src: '직접', batch: '', cal: 'on', calId: '', check: '', pub: '', chg: '', act: '', svc: '', until: '', note: '' }; }
  function saveEdit() {
    readForm(); var o = E.item, steps = E.steps.filter(function (s) { return s.text; }); if (!o.title) return toast('일정 이름을 넣어 주세요.');
    if (o.chg && o.act === '쉼' && !o.until && !o.end && /방학/.test(o.title)) { $('.mem').open = true; $('#eL').focus(); return toast('언제까지 쉬는지 날짜를 넣어 주세요.'); }
    if (o.chg && o.act === '쉼') { if (!o.svc) o.svc = JTpl.svcIn(o.title).join(','); if (o.cal !== '기존') o.title = ttl(o); }
    if (!E.isNew && o.date !== E.from) o.check = '';
    S.items = S.items.filter(function (x) { return x.id !== o.id; }).concat(o); S.steps = S.steps.filter(function (s) { return s.itemId !== o.id; }).concat(steps); S.ext = S.ext.filter(function (e) { return e.calId + e.date !== o.calId + o.date; });
    dirty = false; draw(); showItem(o.id); toast(o.cal === 'on' && URL_ ? '저장했습니다. 교회 캘린더에도 올립니다.' : '저장했습니다.'); send('saveItem', { item: Object.assign({}, o), steps: steps.map(function (s) { return Object.assign({}, s); }) });
  }

  /* ---------- 주간목회계획 불러오기 ---------- */
  var I = null;
  function importStart() {
    var y = new Date().getFullYear() + (new Date().getMonth() > 8 ? 1 : 0); I = null;
    sheet('주간목회계획 불러오기', '<p class="muted">월 · 주일 · 교회력 · 주요행사 · 오후예배 칸이 있는 계획표를 읽습니다. 저장하기 전에 하나씩 확인하실 수 있습니다.</p>' +
      '<label class="drop" for="fl"><b>한글 파일 고르기</b><span class="muted">.hwp 또는 .hwpx</span></label><input id="fl" type="file" accept=".hwp,.hwpx" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0;padding:0">' +
      '<label for="yy">연도</label><input id="yy" type="number" min="2020" max="2099" value="' + y + '"><p class="small muted" style="margin-top:.375rem">파일에 연도가 적혀 있으면 그 연도를 먼저 씁니다.</p>' +
      '<label for="pp">또는 표를 복사해서 여기에 붙여넣기</label><textarea id="pp" rows="3" placeholder="한글이나 엑셀에서 표 전체를 복사해 붙여넣으세요"></textarea><p id="iMsg" class="err" role="alert"></p>');
  }
  function gotDoc(doc, name) {
    var y = P.yearOf(doc, name) || +$('#yy').value, w = P.weeksOf(doc, y); if (!w.length) throw new Error('계획표를 찾지 못했습니다. 첫 줄에 「월」과 「주일」 칸이 있는지 확인해 주세요.');
    var list = P.itemsOf(w); list.forEach(function (i) { i.dup = S.items.some(function (x) { return x.date === i.date && P.norm(x.title) === P.norm(i.title); }); });
    I = { year: y, weeks: w, list: list, only: false, open: -1 }; review();
  }
  function review() {
    var bad = I.list.filter(function (i) { return i.warn; }).length, n = I.list.filter(function (i) { return i.use && !i.dup; }).length, mon = 0, off = I.weeks.filter(function (w) { return w.warn; });
    var top = $('.box').scrollTop;
    var html = '<p>주일 <b>' + I.weeks.length + '주</b>에서 일정 <b>' + I.list.length + '개</b>를 찾았습니다.' + (bad ? ' <span class="err">날짜를 확인할 일정이 ' + bad + '개</span> 있습니다. 확인하실 때까지 캘린더에는 올리지 않습니다.' : '') + '</p>' + (off.length ? '<div class="note">' + off.map(function (w) { return md(w.date); }).join(', ') + '은 ' + I.year + '년에 주일이 아닙니다. 연도가 맞는지 확인해 주세요.</div>' : '') +
      '<div class="chips"><button type="button" class="chip" data-only="0" aria-pressed="' + !I.only + '">모두</button><button type="button" class="chip" data-only="1" aria-pressed="' + I.only + '">확인할 것 ' + bad + '</button></div>' +
      I.list.map(function (i, k) {
        if (I.only && !i.warn) return ''; var m = +i.week.slice(5, 7), h = ''; if (m !== mon) { mon = m; h = '<h3 class="ph">' + m + '월</h3>'; }
        return h + '<div class="rv' + (i.use && !i.dup ? '' : ' off') + '"><div class="hd"><label class="check"><input type="checkbox" data-use="' + k + '"' + (i.use && !i.dup ? ' checked' : '') + (i.dup ? ' disabled' : '') + ' aria-label="' + esc(i.title) + ' 넣기"></label><button type="button" data-open="' + k + '" aria-expanded="' + (I.open === k) + '"><b>' + esc(i.title) + '</b><small>' + when(i) + ' · ' + esc(JTpl.base[i.type].name) + (i.dup ? ' · 이미 있음' : '') + '</small>' + (i.warn ? '<small class="warn">' + esc(i.warn) + '</small>' : '') + '</button></div>' +
          (i.fix ? '<button type="button" class="link" data-fix="' + k + '">' + long(i.fix) + '로 바꾸기</button>' : '') +
          (I.open === k ? '<div class="row"><div><label for="rT">이름</label><input id="rT" data-f="title" value="' + esc(i.title) + '"></div><div><label for="rK">종류</label><select id="rK" data-f="type">' + Object.keys(JTpl.base).map(function (t) { return '<option value="' + t + '"' + (t === i.type ? ' selected' : '') + '>' + esc(JTpl.base[t].name) + '</option>'; }).join('') + '</select></div></div><div class="row"><div><label for="rD">날짜</label><input id="rD" type="date" data-f="date" value="' + i.date + '"></div><div><label for="rZ">마지막 날</label><input id="rZ" type="date" data-f="end" value="' + i.end + '"></div></div><label class="check"><input type="checkbox" data-f="cal"' + (i.cal ? ' checked' : '') + '>교회 구글 캘린더에 올리기</label>' : '') + '</div>';
      }).join('') + '<div class="foot"><button type="button" class="btn" data-act="doimport"' + (n ? '' : ' disabled') + '>' + n + '개 일정 넣기</button></div>';
    sheet(I.year + '년 목회계획 확인', html); $('.box').scrollTop = top; dirty = true;
  }
  async function doImport(btn) {
    var batch = I.year + '년 계획 ' + today(), t = today(), its = I.list.filter(function (i) { return i.use && !i.dup; }).map(function (i) { return Object.assign(blank(i.date), { end: i.end, time: i.time, title: i.title, type: i.type, memo: i.memo || '', src: '목회계획', batch: batch, cal: i.cal && !i.warn ? 'on' : 'off', check: i.warn || '' }); });
    btn.disabled = true; var done = 0, warn = '';
    try {
      await api('importWeeks', { year: I.year, weeks: I.weeks });
      for (var k = 0; k < its.length; k += 12) {
        var part = its.slice(k, k + 12), st = []; part.forEach(function (i) { st = st.concat(P.stepsFor(i, tpl(i.type), t)); });
        btn.textContent = '넣는 중… ' + k + ' / ' + its.length; var r = await api('importItems', { items: part, steps: st }); done += r.added; warn = r.warn || warn;
      }
      dirty = false; history.back(); V.tab = 'plan'; V.year = I.year; await load(false, true); toast(warn || '일정 ' + done + '개와 준비 체크리스트를 넣었습니다.');
    } catch (e) { btn.disabled = false; btn.textContent = '이어서 넣기'; toast((done ? done + '개까지 넣고 멈췄습니다. 다시 누르면 이어서 넣습니다. ' : '') + e.message); }
  }

  /* ---------- 서식 · 알림 · 되돌리기 ---------- */
  function tplList() { sheet('체크리스트 서식', '<p class="muted">일정 종류마다 할 일을 정합니다. 고친 뒤 이미 넣은 일정에도 바로 쓸 수 있습니다.</p><div class="menu">' + Object.keys(JTpl.base).filter(function (k) { return k !== 'ref'; }).map(function (k) { return '<button type="button" data-tpl="' + k + '"><span><b>' + esc(JTpl.base[k].name) + '</b><small>할 일 ' + tpl(k).steps.length + '개' + (S.tpl.some(function (t) { return t.type === k; }) ? ' · 고침' : '') + '</small></span>' + ico('r') + '</button>'; }).join('') + '</div>'); }
  var T = null;
  function tplEdit(k) { var t = tpl(k); T = { k: k, steps: t.steps.map(function (s) { return s.slice(); }) }; sheet(t.name + ' 서식', '<p class="muted">0은 당일, -7은 끝나고 7일 뒤입니다.</p><div id="tS"></div><button type="button" class="link" data-act="taddstep">할 일 더하기</button><label for="tF">진행 순서 예시 (한 줄에 하나)</label><textarea id="tF" rows="6">' + esc(t.flow) + '</textarea><div class="foot"><button type="button" class="btn" data-act="tsave">저장</button></div>' + (S.tpl.some(function (x) { return x.type === k; }) ? '<button type="button" class="btn sub" data-act="treset">처음 서식으로 되돌리기</button>' : '')); tDraw(); }
  function tDraw() { $('#tS').innerHTML = T.steps.map(function (s, n) { return '<div class="te" data-n="' + n + '"><input class="y" type="number" min="-60" max="200" aria-label="며칠 전" value="' + s[0] + '"><input class="x" aria-label="할 일" value="' + esc(s[1]) + '"><button type="button" class="ic" data-trm="' + n + '" aria-label="지우기">' + ico('x') + '</button></div>'; }).join(''); }
  function tRead() { $$('#tS .te').forEach(function (r) { T.steps[+r.dataset.n] = [parseInt($('.y', r).value, 10) || 0, $('.x', r).value.trim()]; }); }
  /* ---------- 교인앱에 보이기 ---------- */
  var KA = '교인앱 — 이번 주 일정', KC = '교인앱 — 예배 변경 안내', svcName = function (l) { return String(l || '').split(',').filter(Boolean).map(function (k) { var s = JTpl.SVC.find(function (x) { return x[0] === k; }); return s ? s[1] : k; }).join(', '); };
  function pubItems() { var t = today(); return S.items.filter(function (i) { return openEnd(i) >= t && !i.check && i.type !== 'ref' && i.type !== 'rest' && i.type !== 'notice' && !(i.act === '쉼'); }).sort(byDate); }
  function pubForm() {
    var c = S.conf || {}, t = today(), l = pubItems(), n = l.filter(function (i) { return i.pub; }).length, mon = '', out = '';
    var sw = function (k, m) { return '<label class="check sw"><input type="checkbox" data-sw="' + k + '"' + (c[k] === '끔' ? '' : ' checked') + '>' + m + '</label>'; };
    var ch = S.items.filter(function (i) { return (i.act === '쉼' && i.until || openEnd(i)) >= t && (i.act || JTpl.changeOf(i, S.items)); }).sort(byDate);
    l.forEach(function (i) { var m = i.date.slice(0, 7); if (m !== mon) { out += (mon ? '</details>' : '') + '<details class="pm"' + (!mon || V.pm === m ? ' open' : '') + '><summary>' + (+m.slice(5)) + '월</summary>'; mon = m; } out += '<label class="check"><input type="checkbox" data-pub="' + esc(i.id) + '"' + (i.pub ? ' checked' : '') + '><span>' + esc(i.title) + '<small>' + md(i.date) + '(' + wd(i.date) + ')' + (i.time ? ' ' + clock(i.time) : '') + '</small></span></label>'; });
    sheet('교인앱에 보이기', '<p class="muted">여기서 고른 것만 교인앱에 나옵니다. 이름·날짜·시각·장소만 보이고, 메모와 체크리스트는 보이지 않습니다.</p>' +
      '<h3 class="ph">이번 주 교회 일정 <small id="pubN">' + n + '개 고름</small></h3>' + sw(KA, '교인앱 첫 화면에 켜 두기') + '<p class="muted">고른 일정이 앞으로 7일 안에 들어오면 저절로 나옵니다.</p>' +
      '<div class="row"><button type="button" class="btn sub" data-act="pubrec">추천대로 고르기</button><button type="button" class="btn sub" data-act="pubnone">모두 빼기</button></div>' + (out ? out + '</details>' : '<p class="empty">앞으로 잡힌 일정이 없습니다.</p>') +
      '<h3 class="ph">예배·모임 쉼·변경 안내</h3>' + sw(KC, '교인앱에 안내 켜 두기') + '<p class="muted">쉬는 예배는 교인앱의 「다음 예배」에서도 저절로 빠집니다. 7일 전부터 안내합니다.</p>' +
      ch.map(function (i) { return '<button type="button" class="ev" data-mem="' + esc(i.id) + '"><span class="day">' + md(i.date) + '(' + wd(i.date) + ')</span><span class="m"><b>' + esc(i.title) + '</b><small>' + (i.act ? (i.act === '쉼' ? '쉼' : '변경') + (i.svc ? ' · ' + esc(svcName(i.svc)) : '') + (i.until ? ' · ' + md(i.until) + '까지' : '') : '누르면 안내를 켤 수 있습니다') + '</small></span><span class="tag' + (i.chg ? '' : ' g') + '">' + (i.chg ? '알림 켬' : '꺼짐') + '</span></button>'; }).join('') +
      '<div class="foot"><button type="button" class="btn" data-act="memnew">쉬거나 달라지는 예배 넣기</button></div>');
    $('#sheet').dataset.id = '';
  }
  function setPub(set) { S.items.forEach(function (i) { if (i.id in set) i.pub = set[i.id] ? '공개' : ''; }); send('pub', { set: set }); }
  function pubAll(f) { var set = {}; pubItems().forEach(function (i) { var v = !!f(i); if (!!i.pub !== v) set[i.id] = v; }); if (!Object.keys(set).length) return toast('바꿀 것이 없습니다.'); setPub(set); var y = $('.box').scrollTop; pubForm(); $('.box').scrollTop = y; }
  /* 이미 넣은 일정의 체크리스트를 지금 서식으로 다시 만들기 */
  async function resteps(l, mark) {
    if (box.length) await flush(); var st = []; l.forEach(function (i) { st = st.concat(P.stepsFor(i, tpl(i.type), today())); });
    var r = await api('resteps', { ids: l.map(function (i) { return i.id; }), steps: st, mark: mark }); ver++; S.steps = r.steps; if (r.conf) S.conf = r.conf; if (r.items) S.items = r.items; keep(); draw();
  }
  /* 예전(담당을 나누던) 체크리스트를 혼자 하기에 맞는 것으로 한 번만 바꿈 */
  var fixing = false;
  async function solo() {
    if (!URL_ || fixing || !S.conf || S.conf['체크리스트 판'] === '2' || box.length) return;
    var l = S.items.filter(function (i) { return i.src === '목회계획' && openEnd(i) >= today(); }); if (!l.length) return; fixing = true;
    try { await resteps(l, 2); toast('체크리스트를 혼자 하시기에 맞게 줄였습니다.'); } catch (e) {} fixing = false;
  }
  function undoList() { var b = {}; S.items.forEach(function (i) { if (i.batch) b[i.batch] = (b[i.batch] || 0) + 1; }); sheet('불러온 계획 지우기', '<p class="muted">앱이 캘린더에 올린 일정도 함께 지워집니다. 원래 캘린더에 있던 일정은 그대로 둡니다.</p>' + (Object.keys(b).map(function (k) { return '<button type="button" class="btn danger" style="margin-top:.75rem" data-undo="' + esc(k) + '">' + esc(k) + ' — ' + b[k] + '개 지우기</button>'; }).join('') || '<p class="empty">불러온 계획이 없습니다.</p>')); }

  function shareText(i) { var st = stepsOf(i.id), flow = i.flow; return '[장유중앙교회] ' + i.title + '\n' + when(i) + (i.place ? '\n장소: ' + i.place : '') + (i.memo ? '\n' + i.memo : '') + (st.length ? '\n\n준비할 일\n' + st.map(function (s) { return (s.done ? '✓ ' : '□ ') + md(s.due) + '(' + wd(s.due) + ') ' + s.text; }).join('\n') : '') + (flow ? '\n\n진행 순서\n' + flow.split('\n').filter(Boolean).map(function (f, n) { return (n + 1) + '. ' + f; }).join('\n') : ''); }
  async function share(i) { return shareIt(shareText(i)); }
  async function shareIt(t) { if (navigator.share) { try { await navigator.share({ text: t }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(t); toast('복사했습니다. 카톡 대화방에 붙여넣으세요.'); } catch (e) { sheet('보낼 글', '<textarea rows="14">' + esc(t) + '</textarea>'); } }

  /* ---------- 누르기 ---------- */
  var ACTS = {
    pubs: pubForm, pubrec: function () { pubAll(function (i) { return i.pub || JTpl.pubOk(i); }); }, pubnone: function () { if (confirm('고른 일정을 모두 뺄까요?')) pubAll(function () { return false; }); },
    memnew: function () { editItem(Object.assign(blank(), { cal: 'off', type: 'rest', act: '쉼', chg: '공개' }), true, true); },
    import: importStart, allbig: function () { V.allBig = true; draw(); }, admlist: admList, chklist: chkList,
    star: function (b) { var i = Object.assign({}, itemOf(b.dataset.id)), k = JTpl.big(i); i.owner = ''; if (!!JTpl.big(i) === !!k) i.owner = k ? '보통' : '중요'; S.items = S.items.filter(function (x) { return x.id !== i.id; }).concat(i); draw(); showItem(i.id); toast(k ? '큰 행사에서 뺐습니다.' : '큰 행사로 올렸습니다. 첫 화면에 색 블록으로 나옵니다.'); send('saveItem', { item: Object.assign({}, i) }); }, admsend: function () { shareIt('[장유중앙교회] 이번 주 부탁드릴 일\n\n' + admins(S.steps.filter(function (s) { return !s.done && itemOf(s.itemId); })).sort(function (a, b) { return a.due < b.due ? -1 : 1; }).map(function (s) { var i = itemOf(s.itemId); return '□ ' + (s.due < today() ? '되는 대로' : md(s.due) + '(' + wd(s.due) + ')까지') + ' ' + s.text + '\n   ' + i.title + ' · ' + md(i.date) + '(' + wd(i.date) + ')'; }).join('\n')); }, now: function () { V.month = today().slice(0, 7); V.day = today(); draw(); },
    tpls: tplList, look: lookForm, undo: undoList, doimport: doImport,
    reload: function (b) { load(false, true).then(function () { toast('새로 읽었습니다.'); }); }, logout: function () { if (box.length && !confirm('아직 저장하지 못한 것이 ' + box.length + '개 있습니다. 나가면 사라집니다. 나갈까요?')) return; ls.set('box', null); ls.set('token', null); ls.set('cache', null); location.reload(); },
    sync: async function () { toast('캘린더와 맞추는 중입니다…'); try { var r = await api('sync'); await load(false, true); toast(r.changed ? '바뀐 일정 ' + r.changed + '개를 가져왔습니다.' : '이미 맞춰져 있습니다.'); } catch (e) { toast(e.message); } },
    share: function (b) { share(itemOf(b.dataset.id)); }, edit: function (b) { editItem(itemOf(b.dataset.id)); },
    adopt: function (b) { var e = S.ext.find(function (x) { return x.calId + '|' + x.date === b.dataset.id; }), k = JTpl.typeOf(e.title); editItem(Object.assign(blank(e.date), { title: e.title, end: e.end, time: e.time, endTime: e.endTime, place: e.place, cal: '기존', calId: e.calId, src: '캘린더', type: k }), true); },
    checked: function (b) { var i = Object.assign({}, itemOf(b.dataset.id)); if (i.cal !== '기존') i.cal = 'on'; i.check = ''; S.items = S.items.filter(function (x) { return x.id !== i.id; }).concat(i); draw(); showItem(i.id); toast('확인했습니다.'); send('saveItem', { item: Object.assign({}, i) }); },
    addstep: function () { readSteps(); E.steps.push({ id: 's' + P.uid(), itemId: E.item.id, text: '', due: $('#eD').value, owner: '', done: false, doneAt: '', doneBy: '' }); drawSteps(); $$('#eS .x').pop().focus(); },
    refill: function () { readSteps(); if (E.steps.some(function (s) { return s.done; }) && !confirm('체크한 기록이 사라집니다. 다시 채울까요?')) return; refill(); dirty = true; },
    del: function (b) { var i = itemOf(b.dataset.id); if (!confirm('「' + i.title + '」 일정을 지울까요?' + (i.cal === 'on' && i.calId ? '\n교회 캘린더에서도 지워집니다.' : ''))) return; S.items = S.items.filter(function (x) { return x.id !== i.id; }); S.steps = S.steps.filter(function (s) { return s.itemId !== i.id; }); dirty = false; history.back(); draw(); toast('지웠습니다.'); send('delItem', { id: i.id }); },
    taddstep: function () { tRead(); T.steps.push([7, '']); tDraw(); $$('#tS .x').pop().focus(); },
    tsave: function (b) { tRead(); var j = JSON.stringify({ steps: T.steps.filter(function (s) { return s[1]; }).sort(function (a, c) { return c[0] - a[0]; }), flow: $('#tF').value.trim() }); busy(b, async function () { await api('saveTpl', { type: T.k, json: j }); S.tpl = S.tpl.filter(function (t) { return t.type !== T.k; }).concat({ type: T.k, json: j }); var l = S.items.filter(function (i) { return i.type === T.k && openEnd(i) >= today(); }); if (l.length && confirm('앞으로 있을 「' + JTpl.base[T.k].name + '」 일정 ' + l.length + '개의 체크리스트도 바꿀까요? 체크한 것은 그대로 둡니다.')) await resteps(l); tplList(); toast('서식을 저장했습니다.'); }); },
    treset: function (b) { busy(b, async function () { await api('saveTpl', { type: T.k, json: '' }); S.tpl = S.tpl.filter(function (t) { return t.type !== T.k; }); tplList(); }); }
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (e.target.id === 'sheet') return closeSheet(); if (!b) return; var d = b.dataset;
    if (b.id === 'shX') closeSheet(); else if (b.id === 'lgSend' || b.id === 'lgAgain') sendCode(b); else if (b.id === 'add') editItem(blank(V.tab === 'cal' && V.day ? V.day : ''), true);
    else if (d.tab) { V.tab = d.tab; draw(); scrollTo(0, 0); } else if (d.item) showItem(d.item); else if (d.ext) showExt(d.ext);
    else if (d.day) { V.day = V.day === d.day ? '' : d.day; if (V.day && V.day.slice(0, 7) !== V.month) V.month = V.day.slice(0, 7); draw(); }
    else if (d.look) { ls.set('look_' + d.look, d.v); paint(); $$('[data-look=' + d.look + ']').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); }
    else if (d.mon) { var x = new Date(+V.month.slice(0, 4), +V.month.slice(5) - 1 + +d.mon, 1); V.month = P.ymd(x).slice(0, 7); draw(); }
    else if (d.jump) { if (V.q) { V.q = ''; draw(); } var h = $('#m' + d.jump), hd = $('.page-h'); if (h) h.nextElementSibling.scrollIntoView(), scrollBy(0, -(h.offsetHeight + (getComputedStyle(hd).position === 'sticky' ? hd : $('#top')).offsetHeight)); }
    else if (d.rm) { readSteps(); E.steps.splice(+d.rm, 1); drawSteps(); dirty = true; } else if (d.trm) { tRead(); T.steps.splice(+d.trm, 1); tDraw(); dirty = true; } else if (d.tpl) tplEdit(d.tpl);
    else if (d.only) { I.only = d.only === '1'; I.open = -1; review(); } else if (d.open) { I.open = I.open === +d.open ? -1 : +d.open; review(); } else if (d.fix) { var i = I.list[+d.fix]; i.date = i.fix; i.fix = ''; i.warn = ''; review(); }
    else if (d.undo) { if (confirm('「' + d.undo + '」로 넣은 일정을 모두 지울까요?')) busy(b, async function () { for (var r = { left: 1 }; r.left;) r = await api('undoImport', { batch: d.undo }); await load(false, true); undoList(); toast('지웠습니다.'); }); }
    else if (d.mem) { var mi = Object.assign({}, itemOf(d.mem)); if (!mi.act) Object.assign(mi, JTpl.changeOf(mi, S.items), { chg: '공개' }); editItem(mi, false, true); } else if (d.act) ACTS[d.act](b);
  });
  document.addEventListener('change', async function (e) {
    var t = e.target, d = t.dataset;
    if (d.step) { var s = S.steps.find(function (x) { return x.id === d.step; }), iid = !$('#sheet').hidden && $('#sheet').dataset.id; s.done = t.checked; s.doneBy = t.checked ? S.me : ''; s.doneAt = t.checked ? today() : ''; t.closest('.todo').classList.toggle('done', s.done); if ($('#pg') && iid) $('#pg').outerHTML = pgBar(iid);
      if (s.done && !iid) toast('마쳤습니다: ' + s.text); setTimeout(draw, 350); send('step', { id: s.id, done: s.done }); }
    else if (t.id === 'fl' && t.files[0]) { $('#iMsg').textContent = ''; try { gotDoc(await P.readFile(t.files[0]), t.files[0].name); } catch (x) { $('#iMsg').textContent = x instanceof RangeError || x instanceof TypeError ? '파일을 읽지 못했습니다. 한글에서 다시 저장한 뒤 올려 주세요.' : x.message; t.value = ''; } }
    else if (d.use) { I.list[+d.use].use = t.checked; review(); }
    else if (d.f) { var i = I.list[I.open]; if (d.f === 'cal') i.cal = t.checked; else if (d.f !== 'date' || t.value) i[d.f] = t.value; if (d.f === 'date') { i.warn = ''; i.fix = ''; } if (i.end && i.end <= i.date) i.end = ''; review(); }
    else if (d.pub) { var ps = {}; ps[d.pub] = t.checked; setPub(ps); $('#pubN').textContent = pubItems().filter(function (i) { return i.pub; }).length + '개 고름'; }
    else if (d.sw) { var sc = {}; sc[d.sw] = t.checked ? '켬' : '끔'; try { S.conf = (await api('conf', { conf: sc })).conf; keep(); toast(t.checked ? '교인앱에 켰습니다.' : '교인앱에서 껐습니다.'); } catch (x) { t.checked = !t.checked; toast(x.message); } }
    else if (t.id === 'eV') { $('#eW').hidden = !t.checked; offForm(); } else if (t.name === 'eAct') { $('#eQ').hidden = t.value !== '쉼'; offForm(); }
    else if (t.id === 'yr') { V.year = t.value; draw(); }
    else if (t.id === 'eK') { E.typed = true; if (E.isNew) { refill(); $('#eF').value = tpl(t.value).flow; } }
    else if (t.id === 'eD' && E) { if (E.isNew) refill(); else if (t.value) { readSteps(); var n = P.diff(t.value, E.item.date); E.steps.forEach(function (s) { if (!s.done) s.due = P.add(s.due, n); }); E.item.date = t.value; drawSteps(); } }
    if (t.closest('#ed') || t.closest('.te')) dirty = true;
  });
  document.addEventListener('input', function (e) {
    var t = e.target; if (t.id === 'q') { V.q = t.value; $('#pl').innerHTML = planList(); }
    if (t.id === 'eT' && E.isNew && !E.typed) { var k = JTpl.typeOf(t.value); if ($('#eK').value !== k) { $('#eK').value = k; $('#eF').value = tpl(k).flow; refill(); } }
  });
  document.addEventListener('paste', function (e) { if (e.target.id !== 'pp') return; e.preventDefault(); $('#iMsg').textContent = ''; try { gotDoc(P.readPaste(e.clipboardData.getData('text/html'), e.clipboardData.getData('text/plain')), ''); } catch (x) { $('#iMsg').textContent = x.message; } });
  document.addEventListener('submit', function (e) { e.preventDefault(); if (e.target.id === 'ed') saveEdit(); if (e.target.id === 'lgForm') login(e.target); });
  document.addEventListener('keydown', function (e) { if ($('#sheet').hidden) return; if (e.key === 'Escape') closeSheet(); if (e.key === 'Tab') { var f = $$('#sheet button,#sheet input,#sheet select,#sheet textarea,#sheet summary').filter(function (x) { return x.offsetParent; }), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } });

  /* ---------- 들어가기 ---------- */
  function showLogin() { if (!$('#sheet').hidden) hide(); S.me = ''; $('#app').hidden = true; $('#login').hidden = false; $('#lgA').hidden = false; $('#lgB').hidden = true; $('#lgPin').value = ''; }
  function sendCode(b) {
    $('#lgMsg').textContent = '';
    busy(b, async function () {
      try { await api('code'); $('#lgA').hidden = true; $('#lgB').hidden = false; $('#lgPin').value = ''; $('#lgPin').focus(); toast('메일을 보냈습니다. 지메일을 열어 번호를 확인해 주세요.'); }
      catch (e) { $('#lgMsg').textContent = /다시 들어와/.test(e.message) ? '구글 시트의 코드가 예전 것입니다. 새 Code.gs로 바꾸고 새 버전으로 배포해 주세요.' : e.message; }
    });
  }
  async function login(f) {
    if ($('#lgB').hidden) return; $('#lgMsg').textContent = ''; var b = $('[type=submit]', f); b.disabled = true; b.textContent = '확인 중…';
    try { var r = await api('login', { code: $('#lgPin').value }); ls.set('token', r.token); if (box.length) { await flush(); await load(); } else { take(r.data); loadExt(); } } catch (e) { $('#lgMsg').textContent = e.message; } finally { b.disabled = false; b.textContent = '들어가기'; }
  }
  if (history.state && history.state.s) history.replaceState(null, '');
  if (!URL_) load(); else if (!ls.get('token')) showLogin(); else { try { var c = JSON.parse(ls.get('cache')); if (c) { Object.assign(S, c); draw(); } } catch (e) {} if (box.length) flush().then(function () { load(); }); else load(); }
  document.addEventListener('visibilitychange', function () { if (document.hidden || !S.me || !URL_) return; if (box.length) flush(); else if ($('#sheet').hidden && Date.now() - loadAt > 6e4) load(true); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
})();
