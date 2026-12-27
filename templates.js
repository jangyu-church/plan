/* 일정 종류별 준비 서식. steps = [며칠 전, 할 일] — 0 은 당일, 음수는 끝난 뒤.
 * 앱의 「더보기 → 체크리스트 서식」에서 고치면 구글 시트에 저장되고, 여기 값은 기본값으로만 쓰입니다. */
(function (root) {
  var T = {
    updream:  { name: '업드림기도회', kw: ['업드림'], steps: [[7, '말씀·기도제목 준비'], [6, '주보·단체방 광고'], [1, '찬양·음향 점검']], flow: '찬양\n말씀\n합심기도 (공동 기도제목)\n개인 기도\n마침 기도' },
    dudream:  { name: '더드림예배', kw: ['더드림', '세대통합', '온세대', '함께 드림'], steps: [[10, '예배 순서·맡을 분 정하기'], [6, '주보에 순서 싣기'], [1, '특송·영상·음향 점검']], flow: '예배로 부름\n온세대 찬양\n기도 (다음세대)\n교회학교 특송\n말씀\n축복의 시간\n축도' },
    session:  { name: '정기당회', kw: ['당회'], steps: [[7, '안건 정리'], [3, '회의 자료 인쇄, 모임 알리기'], [-7, '회의록 정리']], flow: '개회 기도\n지난 회의록 확인\n보고\n안건 토의\n결정 사항 확인\n폐회 기도' },
    deacons:  { name: '정기제직회', kw: ['제직회'], steps: [[7, '안건 정리'], [6, '주보 광고'], [3, '재정 보고·회의 자료 인쇄'], [-7, '회의록 정리']], flow: '개회 기도\n회원 점명\n지난 회의록 확인\n재정 보고\n부서 보고\n안건 토의\n폐회 기도' },
    assembly: { name: '공동의회·예결산', kw: ['공동의회', '예결산', '예·결산', '예산'], steps: [[21, '부서별 결산·예산안 받기'], [14, '예결산 살펴보고 당회와 의논'], [7, '공동의회 공고 (주보·광고)'], [2, '회의 자료 인쇄'], [-7, '의사록 정리·보관']], flow: '개회 기도\n회원 점명·개회 선언\n결산 보고\n예산안 심의\n기타 안건\n폐회 기도' },
    groups:   { name: '신도회별 모임', kw: ['신도회별'], steps: [[6, '주보·단체방 광고, 장소 안내']], flow: '찬양·기도\n말씀 나눔\n활동 보고\n안건·광고\n마침 기도' },
    devotion: { name: '헌신예배', kw: ['헌신예배', '연합예배', '찬양제'], steps: [[21, '맡은 기관에 기도·특송·헌금 순서 부탁'], [7, '순서 확정'], [6, '주보에 순서 싣기']], flow: '찬양\n기도 (기관 대표)\n성경 봉독\n특별 찬양 (기관)\n말씀\n헌신의 기도\n봉헌\n축도' },
    season:   { name: '절기 시작 (강단 교체)', kw: [], steps: [[21, '절기 현수막 문구·디자인 정하고 주문'], [14, '강단 배너·스톨 꺼내어 상태 확인'], [1, '현수막 교체'], [1, '강단 배너 교체'], [1, '스톨 교체']], flow: '' },
    feast:    { name: '절기·특별주일', kw: ['부활', '종려', '성령강림주일', '맥추감사', '추수감사', '대림절', '어버이주일', '가정주일', '종교개혁', '신년계약', '새해주일', '장애인주일', '성회수요일', '성금요일'], steps: [[14, '예배 순서·특송 정하기'], [10, '강단 장식·현수막 준비'], [6, '주보·광고 반영'], [1, '마지막 점검']], flow: '예배로 부름\n찬양\n기도\n특별 찬양\n말씀\n결단과 봉헌\n축도' },
    baptclass:{ name: '세례교육', kw: ['세례교육', '세례문답'], steps: [[5, '교육 내용 준비'], [2, '교재 인쇄, 참석 확인 연락']], flow: '환영과 기도\n지난 시간 돌아보기\n오늘의 배움\n질문과 나눔\n다음 시간 안내\n마침 기도' },
    baptism:  { name: '세례식', kw: ['세례식'], steps: [[14, '세례 받을 분 확정'], [10, '세례 증서·예식 물품 준비'], [6, '주보에 명단 싣기'], [1, '예식 리허설'], [-7, '교적 정리']], flow: '세례자 소개\n서약\n기도\n세례\n선포\n축하와 환영' },
    supper:   { name: '성찬식', kw: ['성찬', '성만찬'], steps: [[14, '성찬위원 정하기'], [6, '주보·광고'], [2, '성찬기·떡·포도주 준비'], [0, '성찬상·위원 동선 확인']], flow: '성찬 초대\n제정의 말씀\n기도\n분병\n분잔\n감사 기도' },
    camp:     { name: '수련회·성경학교', kw: ['수련회', '성경캠프', '성경학교', '쉼표 캠프', '온가족 교회'], steps: [[60, '날짜·장소·예산 확정'], [45, '부장·교사와 프로그램·강사 정하기'], [30, '참가 신청 받기 (보호자 동의 포함)'], [14, '보험·차량·식사 예약'], [1, '마지막 점검 (안전·비상 연락망·약품)'], [-7, '결산, 감사 인사']], flow: '등록·환영\n여는 예배\n프로그램 1\n식사\n프로그램 2\n저녁 집회\n나눔·기도\n마무리·귀가 확인' },
    outreach: { name: '힐링캠프·전도 행사', kw: ['힐링캠프', '초청', '총동원', '뉴라이프', '전도'], steps: [[42, '준비위원과 날짜·방향 정하기'], [30, '프로그램·강사 확정'], [21, '초청장·현수막 만들기'], [21, '초청할 분 이름 적기 (태신자 작정)'], [14, '주보·단체방 홍보'], [7, '식사·선물·안내 봉사 정하기'], [1, '마지막 점검'], [-3, '오신 분께 인사, 목장에 연결']], flow: '환영·다과\n마음 열기\n찬양·공연\n메시지\n기도와 초대\n식사·교제\n등록·선물 안내' },
    revival:  { name: '사경회·특별기도회', kw: ['사경회', '특별새벽', '특새', '신년목회기도', '금향로'], steps: [[30, '주제·본문·강사 정하기'], [21, '포스터·현수막 준비'], [14, '주보·단체방 광고'], [7, '찬양팀·봉사자 확인'], [1, '음향·영상·자료 점검']], flow: '찬양\n기도\n말씀\n합심기도\n개인 기도\n마침' },
    study:    { name: '교육·세미나', kw: ['세미나', '교육', '강습회', '훈련', '개강', '리딩바이블', 'basic', 'master'], steps: [[28, '주제·강사·일정 정하기'], [14, '신청 광고'], [5, '강의 준비'], [3, '명단·교재 인쇄']], flow: '환영과 기도\n강의\n쉬는 시간\n실습·나눔\n질문과 답\n광고·마침 기도' },
    visit:    { name: '심방', kw: ['심방'], steps: [[28, '심방 신청 광고'], [14, '목장별 일정 정하기'], [7, '가정에 시간 알리기'], [1, '말씀·기도제목 준비'], [-7, '심방 기록 정리']], flow: '인사\n찬송\n기도\n말씀\n기도제목 나눔\n축복기도' },
    care:     { name: '나눔·봉사', kw: ['김장', '나눔', '꾸러미', '감사 박스', '저금통', '삼계탕', '애찬'], steps: [[28, '예산과 맡을 기관 정하기'], [14, '봉사자 모집 광고'], [7, '물품 준비, 받으실 분 명단'], [0, '진행·안전 확인']], flow: '모임·기도\n역할 나누기\n준비·포장\n전달\n정리\n마침 기도' },
    ceremony: { name: '은퇴·임직·서약·파송', kw: ['은퇴', '임직', '임명', '진급', '서약식', '파송', '결연', '시무식', '추대'], steps: [[21, '대상자·순서 정하기'], [14, '패·증서·꽃 주문, 안내 연락'], [6, '순서지·주보 반영'], [1, '예식 리허설']], flow: '예식사\n약력·대상자 소개\n서약 또는 공포\n증서·패 전달\n축사·답사\n기도' },
    scholar:  { name: '장학금 수여', kw: ['장학금'], steps: [[28, '장학금 신청 받기'], [14, '받을 학생 정하기'], [7, '증서·봉투 준비, 주보 반영'], [-7, '지급 기록 정리']], flow: '취지 소개\n대상자 호명\n장학증서 전달\n축복기도' },
    advent:   { name: '성탄·송구영신', kw: ['성탄', '촛불', '송구영신', '트리'], steps: [[28, '순서·발표 정하기'], [14, '강단 장식·현수막·초 준비'], [6, '주보·광고'], [1, '리허설, 안전 점검']], flow: '예배로 부름\n찬양\n기도\n특별 순서\n말씀\n촛불 또는 결단\n축도' },
    launch:   { name: '사역 시작', kw: ['시작', '구성', '공유', '연결'], steps: [[14, '진행 방법 정하기'], [6, '주보·단체방 안내']], flow: '' },
    meeting:  { name: '준비모임·간담회', kw: ['준비모임', '준비 모임', '간담회', '위로회', '회의', '위원회'], steps: [[7, '모일 분께 알리기'], [2, '의논할 내용 정리']], flow: '기도\n지난 일 돌아보기\n의논\n맡을 일 나누기\n마침 기도' },
    rest:     { name: '방학·휴가', kw: ['방학', '휴가', '안식'], steps: [[14, '쉬는 동안 대신할 일 정하기'], [6, '주보·단체방 안내']], flow: '' },
    notice:   { name: '광고·준비', kw: ['광고', '모집', '조사', '안내', '취합', '제공'], steps: [[4, '주보·단체방에 올리기']], flow: '' },
    etc:      { name: '그 밖의 행사', kw: [], steps: [[21, '날짜·장소·예산 정하기'], [14, '주보·광고, 신청 받기'], [1, '마지막 점검']], flow: '여는 기도\n순서 진행\n광고\n마침 기도' },
    ref:      { name: '참고 (절기·공휴일)', kw: ['설날', '추석', '어린이날', '광복절', '초복', '중복', '말복', '삼일절', '현충일', '한글날'], steps: [], flow: '' }
  };
  /* 위에서부터 먼저 맞는 종류로 정합니다 */
  var ORDER = ['baptclass', 'baptism', 'meeting', 'rest', 'assembly', 'deacons', 'session', 'scholar', 'ceremony', 'visit', 'camp', 'devotion', 'care', 'dudream', 'advent', 'feast', 'supper', 'revival', 'updream', 'groups', 'study', 'launch', 'outreach', 'notice', 'ref'];
  function typeOf(t) {
    t = String(t || '');
    if (/(광고|모집|앙케[이]?트|조사|취합)\s*$/.test(t)) return 'notice';
    if (/^(대림절|성탄절|주현절|사순절|부활절|성령강림절|창조절) 시작/.test(t)) return 'season';
    if (/업드림/.test(t)) return 'updream';
    if (/^더드림/.test(t)) return 'dudream';
    if (/강습회/.test(t)) return 'study';
    if (/선물\s*준비$/.test(t)) return 'notice';
    if (/^(설날|추석|어린이날|광복절|초복|중복|말복|삼일절|현충일|한글날)(\s*연휴)?$/.test(t.trim())) return 'ref';
    if (/헌신예배/.test(t)) return 'devotion';
    if (/신도회별/.test(t)) return 'groups';
    if (/힐링캠프/.test(t) && !/준비\s*모임|연결/.test(t)) return 'outreach';
    for (var i = 0; i < ORDER.length; i++) {
      var k = ORDER[i];
      if (T[k].kw.some(function (w) { return t.indexOf(w) > -1; })) return k;
    }
    return 'etc';
  }
  /* 교인앱에 보일 만한 일정인지 (추천일 뿐, 고르는 것은 사람이 합니다) */
  var PUB = ['updream', 'dudream', 'assembly', 'groups', 'devotion', 'feast', 'baptclass', 'baptism', 'supper', 'camp', 'outreach', 'revival', 'care', 'scholar', 'advent', 'ceremony'];
  function pubOk(i) { return PUB.indexOf(i.type) > -1 && !i.act && !/담임목사|준비|위원회|간사|연결 주간|공유|방학|쉼|시무식/.test(i.title); }
  /* 교인앱 「예배 시간」과 같은 번호 */
  var SVC = [['sun1', '주일 1부', /주일\s*1부/], ['sun2', '주일 2부', /주일\s*2부/], ['sun3', '주일 오후찬양', /오후\s*(찬양|예배)/], ['wed', '수요예배', /수요\s*예배/], ['fri', '금향로기도회', /금향로/], ['dawn', '새벽기도회', /새벽\s*기도/], ['updream', '업드림기도회', /업드림/]];
  var svcIn = function (t) { return SVC.filter(function (s) { return s[2].test(t); }).map(function (s) { return s[0]; }); };
  /* 예배가 쉬거나 달라지는 일정인지 추천. 방학이면 다음 「시작」 전날까지 */
  function changeOf(i, all) {
    var t = i.title, act = /방학|쉽니다|쉼$/.test(t) ? '쉼' : /세대통합|온세대|함께 드림|특별새벽/.test(t) && !/광고|준비/.test(t) ? '변경' : ''; if (!act) return null;
    var svc = svcIn(t), until = '';
    if (act === '쉼' && svc.length) { var n = (all || []).filter(function (x) { return x.date > i.date && /시작/.test(x.title) && svcIn(x.title).some(function (k) { return svc.indexOf(k) > -1; }); }).sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0]; if (n) { var p = n.date.split('-'); until = new Date(Date.UTC(+p[0], p[1] - 1, p[2] - 1)).toISOString().slice(0, 10); } }
    return { act: act, svc: svc.join(','), until: until, note: '' };
  }
  /* 간사가 도울 수 있는 행정 일인지. 담당을 정하지 않아도 할 일의 글만 보고 나눕니다. */
  var ADMIN = /주보|광고|공고|단체방|인쇄|명단|증서|회의록|의사록|신청 받기|현수막|포스터|초청장|예약|물품|교적|기록 정리|알리기|예산안 받기|성찬기/;
  /* 교회력 칸을 보고 절기가 바뀌는 주일을 찾음. 종려주일은 사순절에, 「성령강림후」는 성령강림절에 넣습니다 */
  var SEASON = [['대림절', /^대림|^대강/], ['성탄절', /^성탄/], ['주현절', /^주현/], ['사순절', /^사순|^종려|^고난/], ['부활절', /^부활/], ['성령강림절', /^성령강림|^오순/], ['창조절', /^창조/]];
  function seasonOf(church) { var c = String(church || '').trim(), s = SEASON.find(function (x) { return x[1].test(c); }); return s ? s[0] : ''; }
  function seasonStarts(weeks) {
    var last = '', out = [];
    weeks.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (w) {
      var s = seasonOf(w.church); if (!s) return;
      if (last ? s !== last : /첫째|^부활주일|^성령강림주일/.test(w.church.trim().replace(/^성령강림\s*후/, ''))) out.push({ date: s === '성탄절' && w.date.slice(5) > '12-25' ? w.date.slice(0, 5) + '12-25' : w.date, season: s });
      last = s;
    });
    return out;
  }
  var HUE = { 대림절: 'vio', 사순절: 'vio', 성탄절: 'gold', 주현절: 'grn', 부활절: 'gold', 성령강림절: 'red', 창조절: 'grn' };
  var hueOf = function (i) { return HUE[String(i.title).split(' ')[0]] || 'vio'; };
  /* 오늘이 어느 절기인지. 목회계획에 넣은 절기 시작 날짜를 먼저 따르고, 그 해 것이 없으면 부활절을 계산해서 잡습니다 */
  function easter(y) { var a = y % 19, b = y / 100 | 0, c = y % 100, h = (19 * a + b - (b >> 2) - ((b - ((b + 8) / 25 | 0) + 1) / 3 | 0) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - c % 4) % 7, m = (a + 11 * h + 22 * l) / 451 | 0, n = h + l - 7 * m + 114; return new Date(Date.UTC(y, (n / 31 | 0) - 1, n % 31 + 1)); }
  function seasonsOf(y) {
    var iso = function (d) { return d.toISOString().slice(0, 10); }, go = function (d, n) { return new Date(+d + n * 864e5); }, sun = function (d) { return go(d, (7 - d.getUTCDay()) % 7); }, D = function (m, d) { return new Date(Date.UTC(y, m - 1, d)); }, e = easter(y);
    return [['주현절', sun(D(1, 6))], ['사순절', go(e, -42)], ['부활절', e], ['성령강림절', go(e, 49)], ['창조절', sun(D(9, 1))], ['대림절', sun(D(11, 27))], ['성탄절', D(12, 25)]].map(function (x) { return { date: iso(x[1]), season: x[0] }; });
  }
  function seasonNow(day, items) {
    var y = +day.slice(0, 4), l = [];
    [y - 1, y, y + 1].forEach(function (n) { var own = (items || []).filter(function (i) { return i.type === 'season' && i.date.slice(0, 4) === String(n) && HUE[i.title.split(' ')[0]]; }).map(function (i) { return { date: i.date, season: i.title.split(' ')[0] }; }); l = l.concat(own.length > 4 ? own : seasonsOf(n)); });
    l.sort(function (a, b) { return a.date < b.date ? -1 : 1; }); var k = 0; l.forEach(function (x, n) { if (x.date <= day) k = n; });
    return { season: l[k].season, start: l[k].date, hue: HUE[l[k].season], next: l[k + 1] };
  }
  /* 교회력으로 부르는 이름: 주일이면 「성탄절 첫째주일」, 평일이면 「성탄절 첫째주간」 (교적앱 · 교인앱과 같은 규칙) */
  function weekName(t, items) {
    var day = 864e5, at = function (x) { return Date.parse(x + 'T00:00:00Z'); }, now = at(t), dow = new Date(now).getUTCDay(), s = seasonNow(t, items), start = at(s.start), first = start + (7 - new Date(start).getUTCDay()) % 7 * day, sun = now - dow * day;
    if (sun < first) return s.season;
    var n = Math.round((sun - first) / (7 * day));
    if (!n && !dow && s.season === '부활절') return '부활주일';
    if (!n && !dow && s.season === '성령강림절') return '성령강림주일';
    return s.season + ' ' + (['첫', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'][n] || n + 1 + '번') + '째' + (dow ? '주간' : '주일');
  }
  /* 큰 행사: 미리 준비해야 해서 색 블록으로 먼저 보여 주는 것. 일정의 owner 칸에 「중요」「보통」을 적어 두면 그것을 따릅니다 */
  var KIND = { camp: 'camp', outreach: 'camp', care: 'camp', feast: 'feast', advent: 'feast', baptism: 'cere', ceremony: 'cere', revival: 'pray' };
  var SMALL = /시무|성회수요일|종교개혁|성금요일|신년목회기도|기도회.*시작|장애인|트리|광고|준비|꾸러미|지역연합|서약식|결연식|발표$|진급식/;
  function big(i) {
    var ty = i.id && i.type || typeOf(i.title), k = /운동회/.test(i.title) ? 'camp' : KIND[ty]; if (i.owner === '보통' || i.act === '쉼') return ''; if (ty === 'season') return hueOf(i);
    return i.owner === '중요' ? k || 'cere' : k && !SMALL.test(i.title) ? k : '';
  }
  root.JTpl = { big: big, seasonNow: seasonNow, weekName: weekName, seasonsOf: seasonsOf, seasonStarts: seasonStarts, admin: function (t) { return ADMIN.test(t); }, base: T, typeOf: typeOf, pubOk: pubOk, changeOf: changeOf, svcIn: svcIn, SVC: SVC };
  if (typeof module !== 'undefined') module.exports = root.JTpl;
})(typeof window !== 'undefined' ? window : globalThis);
