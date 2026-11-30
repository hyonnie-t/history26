---
paths:
  - "index.html"
  - "js/*.js"
---

# index.html · js/ 구조와 함정

## 구조
- 뷰 4개(`<div id="...View">`)를 JS로 표시/숨김: `#loginView`(학생 로그인 책 표지 + 교사 토큰 게이트 + 학생 화면 테스트 진입) /
  `#checkinView`(웰컴 체크인: 감정 온도·단어칩·문항) / `#portalView`("나의 역사책": 탐구 나무·타임라인·자가체크·공지·질문함) /
  `#dashView`(교사 대시보드 탭: 학생 기록·질문함·공지 관리·커리큘럼 관리·체크인·탐구포인트).
- (v134) `js/08-dash-today.js`는 07 뒤에 붙는다. 로드 시점 코드는 `TD_DEEP`(주소의 `?dash=` 읽기)와 visibilitychange 등록뿐이고, 07의 `initPortal`은 `await BOOT_SCRIPTS_READY`(v173 — js/10 맨 끝이 `bootScriptsReady_()`를 불러 푼다) 뒤에야 08을 부르므로 순서 문제는 없다 — `initPortal`에서 `tdDeepLink_`·자동 로그인 앞의 이 기다림을 없애면 08이 실리기 전에 돌아 `?dash=`가 조용히 건너뛰어진다(v171에서 실제로 난 일). `index.html`에서 js/10 뒤에 classic script를 더하면 `bootScriptsReady_()` 호출을 그 새 파일 끝으로 옮긴다. `DOMContentLoaded`를 기다리지는 않는다(module·defer 스크립트까지 기다려 책이 늦게 열린다, v172). (v135) 06·07은 `typeof tdXxx_ === 'function'` 가드로만 08을 부른다(`switchDashTab`→`tdSyncUrl_`, `enterDash`→`tdAfterEnter_`, `initPortal`→`tdDeepLink_`, `btnDashOut`→`tdClearUrl_`). 시간표 앱과 오가는 주소 규칙(`?dash=탭&cls=반` ↔ 시간표 `?tab=탭&task=ID&add=글`)은 08 맨 위 주석과 시간표 레포 CLAUDE.md «시작 주소 규칙»에 있다 — 한쪽을 바꾸면 둘 다.
- JS는 v104(2026-10-25)부터 `index.html` 인라인이 아니라 `js/` 아래 파일들이다(파일 목록 = `index.html`의 script 순서. 아래 표는 내용 안내이고 수·줄 수는 적지 않는다). `index.html` 맨 아래 `<script src="js/...?v=NN">` 순서가 실행 순서이고, 전부 classic script라
  최상위 `const`/`let`·함수는 파일 사이에 공유된다(`type="module"`로 바꾸지 않는다 — 전역 스코프 공유가 깨진다). 옛 `/* ══` 구분선이 그대로 파일 경계이고,
  파일 안에서는 `/* ──` 구분선으로 찾는다. 마지막 파일 끝의 `initPortal()` IIFE로 부팅.
  | 파일 | 내용 |
  |---|---|
  | `js/01-core-login.js` | config 가드, `$`·`store`·`fetchJsonRetry_`·`portalPost_`(v184 학생 저장 POST 재시도), 세션 상태 변수, 학생 로그인(`login`·`parseStudentId`), 커리큘럼·체크인 계획 로드 |
  | `js/02-checkin-portal.js` | 웰컴 체크인, 탐구 나무 SVG, 포털 렌더, 자가체크, 공지, 피드백 모아보기, 상단 탭, 질문함, 개인 메시지, 유틸 |
  | `js/03-help.js` | (v177) 선생님 도와주세요 — 학생 포털 고정 버튼·창(`helpPortalInit_`·`helpSend_`·`helpCancel_`), 교사 대시보드 도움 요청 칸·30초 읽기(`helpDashStart_`·`helpResolve_`). 로드 시점 코드는 상태 객체·visibilitychange뿐 |
  | `js/12-timed.js` | (v181) 대시보드 «📅 오늘» 탭 «⏱ 반별 제출 시간» 칸(`#timedCard`) — `mode=timedAdmin` 1분마다, «N분 열기» `timedOpen`(`timedDashStart_`·`timedDashStop_`·`timedOpen_`). 03 바로 뒤에 싣는다(로드 시점 코드는 상태 객체뿐) |
  | `js/13-reading.js` | (v189) 교과 독서기록장 — 학생 탭 «📚 독서기록장»(`readingPortalInit_`·`readingTabOpen_`·`readingSave_`·`readingCopy_`), 교사 탭 «📚 독서»(`dashReadingOpen_`·`rdaRender_`·`rdaPostJudge_`·`rdaCsv_`·`rdaBooksSave_`). 12 바로 뒤에 싣는다(로드 시점 코드는 상수·상태 객체뿐) |
  | `js/04-perf-score.js` | 수행평가 점수 확인 |
  | `js/05-badges-events.js` | 칭호첩, 로그인 화면 이벤트 바인딩, 비밀번호 변경·초기화 요청, 자동 재조회, 대시보드→실제 학생 화면 보기 |
  | `js/06-dashboard.js` | 교사 대시보드(탭·공지·커리큘럼·웰컴 체크인·문항·이미지 업로드·질문함·메시지·AI 의심·학급 피드백·발표 포인트·re_judge·성적 업로드) |
  | `js/08-dash-today.js` | (v134) 대시보드 «📅 오늘» 탭 — 시간표 앱 모듈 동적 import(탭을 열 때만). (v135) `?dash=` 딥링크·주소 동기화·시간표 앱으로 가는 링크(`tdOpenTimetable_`·`tdQuickAdd_`·`tdGoRecords_`) |
  | `js/09-dash-culture.js` | (v142) 대시보드 «🏺 문화사 팀» 탭 — 3학년 문화사(culture-dig) 팀 뽑기·결산. 로드 시점 코드 없음(선언만). 탭을 열 때 culture-dig `logic.js`를 script로 불러 `Logic.drawTeams/teamResults/parseNumbers`를 쓴다. 백엔드 `cultureTeamsSave`·`mode=cultureTeams`. v158: 제출 기록은 탭이 따로 읽음(`ctLoadRows_`, `game=` 필터·no-store, 탭 열 때·다시 읽기·30초 자동, 맨 위 «새로고침»도 부름), «✋ 팀 옮기기»(`ctMove_`). 시험 `tests/webapp-testing/culture_check.js` |
  | `js/10-dash-groups.js` | (v145) 대시보드 «👥 모둠·팀» 탭(v146부터 09 문화사 팀도 이 탭 안, `grSetSub_`로 고름) — 성적 균형 수업 모둠 미리보기·확정·칠판 보기. 로드 시점 코드는 `GR` 상태와 맨 끝 `bootScriptsReady_()` 한 줄뿐(v173, 마지막 classic script라서). 09의 `ctEsc_`를 쓴다. 계산은 백엔드 `groupAssign`, 조회 `mode=groups`, 확정 취소 `groupCancel`(v151) |
  | `js/14-perf-why.js` | (v203) 교사 «📋 점수 근거 보기» 전체 화면 창(`perfWhyOpen_`·`pwRender_`·`perfWhyClear_`), `mode=perfDetailAdmin` 반 단위 조회. 07 바로 뒤·08 앞에 싣는다(로드 시점 코드는 상태 객체뿐). 클래스 접두어 `why-`(옛 `pw-`는 비밀번호 창) |
  | `js/07-dash-admin-boot.js` | 학생 계정(v83), 학기말 성적·수행평가 현황, 고민리스트 보너스, AI 검토·중복 삭제·AI 코멘트 관리, 학생 화면 미리보기, 초기 부팅 |
  | `js/11-pwa-install.js` | (v157) «홈 화면에 추가» 버튼. `<head>`에서 먼저 싣는다(포털 js와 무관, 쓰기 없음) |
  | `js/picker.js` · `js/group-board.js` | 포털이 아니라 `picker.html`(발표자 뽑기)·`groups.html`(확정 모둠 공개 보기)이 싣는다. 포털 js와 전역을 공유하지 않는다 |
- `groups.html`(v150): 토큰 없이 보는 확정 모둠 페이지. 포털 js를 싣지 않으므로 `window.PORTAL_CONFIG`를 직접 쓴다. 백엔드 `mode=groupsPublic`. (v152) 칸 그리기·불러오기는 `js/group-board.js`로, `picker.html`의 «👥 모둠 보기»와 공용. 포털 js와 따로 돈다.
- **파일 경계 규칙**: 함수 선언 호이스팅은 파일을 넘지 않는다. 앞 파일의 로드 시점 코드(최상위 문·IIFE·`forEach` 같은 동기 콜백, 그때 불리는 함수 본문까지)가 뒤 파일 선언을
  부르면 ReferenceError. 코드를 다른 파일로 옮기거나 새 파일을 끼울 땐 이 조건을 다시 확인한다(v104 분리 때 AST로 0건 확인).
- `js/*.js`를 고치면 `index.html`의 해당 `<script src="...?v=NN">` 번호를 올린다(GitHub Pages 캐시, `style.css?v=`와 같은 방식).
- **TDZ 함정**: 즉시 실행(IIFE) 코드에서 파일 아래쪽에 선언된 `const`(DOM 참조 등)를 참조하면 스크립트 전체가 멈춰 모든 버튼이 죽는다.
  init은 함수로 선언하고 모든 const·이벤트 바인딩 뒤 맨 아래에서 호출.

## 차시-활동
- 커리큘럼 시트 한 행(차시)에 활동 최대 2개. 학생용 `mode=curriculum`은 파싱된 `l.activities` 배열, 교사용 `mode=curriculumAdmin`은
  원본 JSON 문자열 `activitiesRaw` + `activitiesCount` + `sequential`. `dashEditLesson()`이 `activitiesRaw`를 파싱해 폼을 채우고
  `clLessonItemHtml()`이 목록 배지("활동 2개 · 🔒 순차")를 그린다.
- 학생 화면: `renderLessonCard()`/`renderActivityBlock()`. `l.sequential`이면 앞 활동이 `doneIds`에 들기 전까지 다음 활동 잠금(`locked`).
- 완료 판정 AND 조건과 진도 분모(`js/02`의 `lessonDone_`·`lessonCounts_`, 대시보드도 같이 씀)는 AGENTS.md 절대 규칙 10.

## 포인트·칭호
- 실제 포인트: `renderPortal()` 안 `const P = { FIRST: 10, RETRY: 5, RETRY_MAX: 2 }` — 활동 단위, 첫 완료 `FIRST`점,
  재도전마다 활동당 `RETRY_MAX`회까지 `RETRY`점. 배점 변경은 이 리터럴을 고친다(v159에서 정의된 적 없는 `CONFIG.POINTS` 폴백과 `POINTS_PER_LESSON`을 지움).
- "칭호"는 두 시스템: (1) `RANKS` 8단계 계급(권지 사관→…→대제학) — 순수 프론트, `renderPortal()`이 `CONFIG.RANKS[SESSION.grade]`와
  점수 비교. 탐구 나무 8단계와 1:1. (2) "칭호첩" 배지(`.badge-card`; `learning`/`behavior`/`strength` × `once`/`repeat`) —
  `renderBadges()`/`renderBadgeChip()`이 그리고 `checkNewBadges()`가 localStorage 기준선과 비교해 신규만 토스트.
  **판정(`computeBadges_`)은 `history26_backend`의 `code.gs`** → `mode=student`의 `STUDENT_DATA.badges`. 배지 작업은 백엔드 레포도 같이 연다.
  코드 주석의 `backend_v23.gs`·`backend_v24.gs`·`ai_module_v9.gs`(옛 이름, 현재는 `ai_module.gs`)는 옛 파일명일 뿐 실제 파일이 아니다(지금은 `code.gs`·`ai_module.gs`) — "레포에 없는 외부 파일"로 착각 금지.
  `PREVIEW_MODE`에선 `badges` 필드가 없으므로 두 함수 모두 빈 값을 방어한다.

## 네트워크·세션·학번
- `fetch` 직접 호출과 `fetchJsonRetry_()`(기본 3회·700ms, Apps Script 재배포 직후 일시적 404/JSON 실패 흡수)가 섞여 있다.
  `Promise.all`로 묶는 곳(대시보드)은 `fetchJsonRetry_`를 쓴다(하나만 실패해도 전체 reject).
- (v169) 학생 `login()`은 `mode=student`·공지·오늘 체크인(`checkinTodayFetch_`)을 동시에 보내고, 판정·`CHECKIN_CTX`·화면 반영은 학생 기록이 성공한 뒤에만 한다(needLogin·실패면 먼저 보낸 응답은 버린다). 로그인 길에 조회를 더할 때도 이 꼴로 — 학생 기록 응답 뒤에 줄 세우지 않는다. 체크인 계획은 `checkinPlanReady_()`로 기다린다(받는 중인 요청을 다시 보내지 않음). (v170) 이 조회 묶음은 `loginPrefetch_()`(js/01) 한 곳에서 보낸다 — 자동 입장은 `initPortal`이 커리큘럼과 같이 미리 보내 `login(…, pre)`로 넘기고, 상태·화면은 건드리지 않는다. 책을 여는 데 필요한 조회를 더할 땐 `loginPrefetch_`에 넣는다(커리큘럼에 기대지 않게). (v171) 학생 기록·오늘 체크인 조회는 `fetchJsonJitter_`(오류·JSON 아님만 2번 더, 600~1500ms 무작위, 정상 JSON은 재시도 없음)로 보낸다. 커리큘럼·체크인 계획은 localStorage 저장본(`h26_cache_*_v1`, 12시간)이 있으면 부팅 때 기다리지 않고 `bootCacheRefreshLater_`가 로그인 조회 뒤 1~5초에 새로 받는다 — 한 반이 같이 들어올 때 동시 조회를 줄이려는 것(배포 백엔드는 동시 100건에서 37% 실패, 60건은 0%). 부팅 순간 조회를 더하면 이 숫자가 늘어난다. (v182) `loginPrefetch_`는 백엔드 `mode=studentBoot` 하나만 보낸다(학생 기록·공지·오늘 체크인이 옛 mode 모양 그대로 한 응답에, 저장본으로 시작했으면 `shared=1`로 커리큘럼·체크인 계획도 — `bootApplyShared_`가 반영). 응답에 `boot`가 없으면 옛 조회 셋으로 돌아간다. 저장본은 7일 유효, 부팅 뒤 따로 새로 받기(`bootCacheRefreshLater_`)는 자동 입장일 때의 대비로만 남았다. 책을 여는 데 필요한 학생별 조회를 더할 땐 새 GET을 만들지 말고 백엔드 `studentBootGet_`에 부분을 더한다. 로그인 GET 수는 `node tests/webapp-testing/mock_check.js <폴더> boot`로 센다.
- 학생 세션: `localStorage` `portal_session`(`store.get/set/del`)에 `{ sid, name }`(자동 입장할 학번 기억용)과, v83부터 로그인 세션 `h26_auth`
  (`{token, exp, sid, name}`, `H26Auth.get/set/clear` — `snippets/portal_auth.js`, 웹앱과 공유). 자동 입장은 `h26_auth`의 학번이 같을 때만.
  `portal_auth.js`가 `window.fetch`를 감싸 Apps Script 호출에 `session`을 붙이므로 각 호출부는 세션을 직접 다루지 않는다. 교사 `TOKEN`·`PREVIEW_MODE`는 메모리 변수.
  "이 기기에서 로그인 유지"(`#tokenRemember`)를 켤 때만 `dash_token_saved`에 저장(v67, 옛 키 `dash_token`은 부팅 때 삭제).
- 학번 파싱은 `parseStudentId()`가 단일 소스 — 학번 로직은 이것을 재사용.
- (v166) 화면 전환은 `setView_('login'|'checkin'|'portal'|'dash')`(js/01)만, 모드 불리언(`PREVIEW_MODE`·`PREVIEW_REAL`·`PREVIEW_FROM_DASH`·`TEST_WRITE_MODE`)은 `setPortalMode_('student'|'sample'|'readonly'|'test')`만 바꾼다. 화면 div의 `style.display`나 이 불리언에 직접 대입하지 않는다(읽기는 그대로).
- (v167) 대시보드 탭의 읽기 상태는 `DASH_LOAD[탭]`(idle·loading·ready·error, js/06), 실패 안내에는 `dashRetryBtn_()`. 모둠 탭 상태는 `grState_()`(js/10), 커리큘럼 폼의 수정 모드는 `clSetEditing_()`/`clEditing_()`, 공개 범위는 `lessonVisibility_()`(off·all·bans)로만 판정한다.
- `PREVIEW_MODE`: 포털 함수를 고칠 때 이 플래그로 API 호출/기록이 분기되는 지점이 있는지 확인(미리보기 종류는 features.md "학생 화면 미리보기").
  주의: 로그인 화면 "🧪 학생 화면 테스트"는 v70부터 99번 `미리보기 학생`으로 진짜 로그인하는 `TEST_WRITE_MODE`(시트에 실제 저장, `PREVIEW_MODE` 아님)다.
  읽기 전용 미리보기는 대시보드의 `previewAsStudent()`(`PREVIEW_REAL=true`)뿐.

## AI 코멘트·외부 연동
- `aiReview`/`aiEdit` action은 AI 코멘트 **검토/수정/숨김 UI**일 뿐, 생성은 백엔드. 손글씨 사진·Vision 같은 이미지 워크플로우는 이 레포에 없다.
- "🧭 SEL 특성 보기"는 `SEL_APP_URL`(별도 Apps Script, `sel_backend_v1.gs`)을 `openSelPopup(sid)`로 학번만 실어 여는 딥링크.
  팝업 안 화면·데이터·계산은 이 레포 책임이 아니다.

## 기능별 함정 한 줄 (상세는 `docs/features.md` 해당 섹션)
- 체크인 문항 폼은 선택된 학년 탭(`CKQ_GRADE`)으로 저장된다. 옛 문항의 회수질문·재확인 값은 저장하면 교사 메모로 합쳐져 되돌릴 수 없다.
- 학급 공통 피드백·발표 탐구포인트·성적조회·개인 메시지 등 백엔드 의존 기능은 "백엔드 재배포 전 동작"이 섹션마다 적혀 있다 — 고치기 전 그 섹션부터.
- (v184) 학생이 누르는 저장 POST는 `portalPost_`(js/01)로 보낸다 — 오류 화면·HTTP 오류·끊김·30초 초과면 같은 `clientId`로 1~3초 뒤 최대 2번 더. 새 학생 저장 action을 더하면 «두 번 들어오면 괜찮은지»를 따져 `PORTAL_POST_RETRY_ACTIONS`에 넣거나(덮어쓰기면 그대로, 행을 더하면 백엔드 `ACTION_DEDUP_ACTIONS`에도) 빼 둔다. 시험 `node tests/webapp-testing/post_retry_check.js`, `mock_check.js <폴더> retry`.
