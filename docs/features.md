# history26 기능별 상세 노트

옛 `CLAUDE.md`에서 옮겨온 기능별 설명이다(내용은 그대로, 구조만 `##` 제목으로 바꿨다). **해당 기능을 고칠 때만** 읽는다 —
`grep -n "^## " docs/features.md`로 제목을 보고 필요한 섹션만 `sed -n`으로 읽을 것. 모든 기능에 걸리는 함정은
`AGENTS.md` "절대 규칙"과 `.claude/rules/*`에 남겨뒀다. 버전별 경위는 `CHANGELOG.md`.

## 📅 오늘 탭 — 시간표 앱 연결 (v134, 양방향 v135)
교사 대시보드 첫 탭. 로직은 `js/08-dash-today.js` 하나(탭을 처음 열 때 `dashTodayOpen_()`가 시간표 앱 모듈을 불러옴). 학생 화면에서는 부르지 않는다.
- (v135) 오가기: 시간표 앱으로는 `tdOpenTimetable_(tab, params)`(`?tab=탭`, 할 일 ✏️는 `task=ID`, «➕ 할 일» 줄은 `add=글` — 저장은 시간표 앱 Enter). 시간표 앱에서는 `?dash=탭[&cls=반]`으로 들어온다(`tdDeepLink_`: «로그인 유지» 토큰이 있으면 바로 enterDash, 낡은 토큰이면 게이트를 열어 오류를 보임; `tdAfterEnter_`가 탭으로). 오늘 수업의 반 버튼 → `tdGoRecords_`(기록 탭 selGrade/selBan, 기록 없는 반이면 전체 반 + 토스트). 탭을 바꾸면 주소 `?dash=탭`(`tdSyncUrl_`), «나가기»가 지움. 주소 규칙 짝은 시간표 레포 CLAUDE.md «시작 주소 규칙».
- 시간표 앱(`TD_TT_BASE` = hyonnie-t.github.io/timetable/)의 `firebase.js`·`engine/progress-engine.js`·`engine/task-engine.js`를 동적 import. 같은 origin이라 시간표 앱 로그인이 그대로 이어지고, 아니면 «구글로 로그인» 카드(`#tdLogin`). 시간표 앱이 이 파일 경로·함수 이름을 바꾸면 이 탭이 깨진다.
- 오늘 수업(`#tdLessons`): `scheduleOn`→교시마다 `calendarEvent`(수업 없음)·`specialAt`(특별)·`stepAt`(차시) + 시간표 앱 `curriculum[반_과목][차시]` 주제. 반별 진도(`#tdProgress`): `allKeys`마다 `nextLesson`(남은 수업 없는 반은 뺌).
- 할 일(`#tdTasks`): `classify`의 마감 지남·오늘·지켜볼 일 + 오늘 끝낸 일(↺), 이번 주 나머지는 개수만. ✓/↺는 `planComplete`/`planUndoComplete`(매일 하는 일은 `planDailyDone`/`planDailyUndo`) patch에 시간표 앱과 같은 `log/` 한 줄을 붙여 `assertPlannerPatch` 뒤 `update`. `PREVIEW_MODE`면 쓰지 않는다. 추가·편집·시간표·진도 고치기는 시간표 앱에서(«✅ 할 일 탭 열기» = `?tab=tasks`).

## 발표 탐구포인트
발표처럼 웹앱 밖에서 일어나는 활동에 포인트를 즉시 지급하는 통로. 교사가 학생 상세
카드(`.pp-box`) 또는 "탐구포인트" 탭(`dashPointBoxHtml_()`)에서 사고유형
(판단/비교/해석/관점, 또는 "유형 없이")과 수준(하/중/상 — `PP_LEVELS`, +4/+6/+9점)을 골라 지급하면
`grantPresentationPoint` action이 `level`과 함께 호출된다. 학생 화면은 `STUDENT_DATA.presentationGrants`를
커리큘럼 순회와 별도로 합산한다(`Number(g.points) || 6` 폴백). **서버가 `level`을
실제로 반영해 배포됐는지는 `history26_backend`의 `docs/deploy-status.md`를 확인할 것** — 배포 전이면 항상
+6점·achievement='상'으로 고정 동작한다. ⚠️ '하'/'중'으로 지급한 발표는 학습 칭호(결정왕 등) 집계 대상에서
빠진다(백엔드가 achievement==='상'인 것만 집계) — 포인트는 그대로 들어간다.

## 발표자 뽑기 (v127)
별도 페이지 `picker.html` + `js/picker.js`(포털 `js/01~07`과 독립, `config.js`의 `BAN_SIZE`만 읽음). 교사 토큰 없이 연다 — 이름을 쓰지 않고 번호만 다루기 때문.
후보는 «실제 학급 번호»(v130, `rosterInfo_()`): 그 기기 «✏️ 번호 명단» 값 `nums['2-1']` → `config.js BAN_NUMS['2-1']`(예 `'1-12, 14-28'`, 번호만) → `BAN_SIZE[학년][반]`의 1~N번 순. 반 목록은 `BAN_SIZE`가 0보다 큰 반. 명단을 바꾸면 빠진 번호는 `picked`·`absent`에서 지운다. 뽑기 순서: 결석 제외 → 이번 바퀴에 안 나온 번호 → (2명 이상이면) 직전 학생 제외 → `randInt_()`.
«👥 모둠 보기»(v152): 고른 반의 확정 모둠을 창(`#pkGroups`)으로 띄운다. `js/group-board.js`(`groups.html`과 공용)가 `mode=groupsPublic`을 읽고 칸을 그린다. 페이지를 열 때 미리 받고 창을 열 때 다시 받는다. 그 반의 모둠이 없으면 안내만 뜬다.
«🎲 모둠 뽑기»(v155): 모둠 창 안의 버튼 `groupDraw_()`. 번호 뽑기와 같은 `randInt_()`·한 바퀴·직전 제외 규칙. 저장은 같은 `classes['2-1']`의 `groupPicked`·`groupLast`·`todayGroups`(`[{no, nums}]`, 날짜가 바뀌면 비움). 무대는 `stageStart_()`로 공용이고 모둠은 릴 하나만 쓴다. 모둠 창이 떠 있으면 리모컨·→·스페이스는 `drawAny_()`를 거쳐 모둠을 뽑는다. 모둠 구성(`groupSig`)이 바뀌면 이번 바퀴 기록(`groupPicked`·`groupLast`)을 비운다. 결석 표시는 모둠 뽑기에 쓰지 않는다. 결과 무대가 떠 있으면 모둠 창은 열리지 않는다.
번호를 **먼저 확정·저장한 뒤** 릴 연출을 돌린다(연출은 결과에 영향 없음). 저장은 localStorage `h26_picker_v1` = `{ lastClass, classes: { '2-1': {picked, last, absent, day, todayNums, groupPicked, groupLast, groupSig, todayGroups} } }`
— 그 기기 하나에만 남는다(다른 PC에선 바퀴가 따로 돈다). 서버에 쓰지 않으므로 `PREVIEW_MODE`와 무관. 칩을 누르면 결석 토글, 뽑힌 칩을 누르면 확인 뒤 후보로 되돌림.
`absent`·`todayNums`는 `day`가 오늘이 아니면 비운다. 반 선택 우선순위: 주소 `?ban=` → `lastClass` → 첫 반. 입구는 로그인 화면 `.teacher-entry`의 링크와 대시보드 탐구포인트 탭 지급 카드의 링크.
고양이 테마(v129): `body.pk-theme-cat`일 때 무대에 `#pkCat`(그림 `images/cat/cat-{up,down,cheer}.jpg` 플립북)이 보인다. `catStart_()`가 릴이 도는 동안 up↔down을 갈아 끼우고 `catStop_(번호)`가 cheer로 바꿔 `#pkCatSign`에 번호를 띄운다. 팻말 위치 %는 cheer 그림에 맞춘 값이라 그림을 바꾸면 style.css도 고친다. 저장 `theme:"cat"`, 주소 `?theme=cat`.

점검 페이지(v153): `picker-check.html`은 진짜 `picker.js`를 가짜 저장소로 돌려 그 PC에서 순서가 섞이는지 잰다. 실제 기록(`h26_picker_v1`)은 읽기만 한다. `picker.js`의 `pkDrawBtn`·`pkResetBtn`·`pkClass`·`pkResult`를 쓰므로 이 id를 바꾸면 같이 고친다.

## 학급 공통 피드백 & 피드백 알림
교사 대시보드 "학생 기록" 탭에서 학년+반+활동(하나)을 모두 골랐을
때만 `#classFbBox`가 나타나(`dashRenderClassFeedback()`) 그 범위 학생 글을
모아 AI로 "교사용 리포트"·"학생 공지용 문구"·"대표적인 오개념"을 생성한다(`generateClassFeedback` action,
조회는 `mode=classFeedback`). 학생 공지용 문구는 자동으로 학생 포털 활동 완료 카드에도 표시되고,
**오개념은 교사 전용**이라 학생 화면엔 절대 안 내려간다. 반은 숫자 하나 또는 **"내 담당 반"**
(`selBan==='mine'`) — `dashClassFeedbackBanParam_()`이 `dashMyBans_()` 결과를 콤마 문자열("5,6,7,8")로
풀어서 서버에 보낸다. **'전체 반' 옵션은 지원하지 않는다** — 효니가 "학급 단위" 밖의 범위를 원하지 않음.
박스 제목은 ban이 2개 반 이상이면 "학년 공통", 하나면 "학급"으로 갈리고(v76), 같은 학년·활동의 다른 범위 행과 "개별 반 우선" 적용 반이 박스 아래 목록에 나온다(`dashFbScopeListHtml_`). 학생 포털 라벨은 "학급 공통 피드백" 고정이다.
학생 쪽은 개인 AI 코멘트·학급 공통 피드백을 합쳐 최신순으로 보여주는 "피드백 모아보기" 카드와 도착 1회
알림 팝업이 있고, 확인 여부는 `ackFeedback` action으로 서버에 남긴다. 모아보기 각 항목의 "이 피드백에
대해 질문하기" 버튼(`askAboutFeedback_()`)은 질문함 입력창에 피드백을 인용구로 채워주는 **순수 프론트
UX 연결**일 뿐 — 백엔드에 피드백과 질문을 실제로 연결하는 참조 필드는 없다.

## 학생 포털 레이아웃
(v193 지금 순서) `#portalView` 메인은 성적 카드 → 지금 할 활동 → 공지(최신 1건 한 줄 + «이전 공지» 접기) →
**`#refTabsCard`(바로가기 타일: 패들렛·클래스카드·교과서, `.link-tiles`)** → **`#quickTabsCard`** → **학습 연표** → 피드백 모아보기.
KPI 세 칸과 단원 관통 질문 배너는 v193에서 지웠다(진도는 연표 머리줄, 포인트는 나무 카드, 피드백은 피드백 카드). 타일은 링크가 있고
`hidden`이 아닌 것만 보인다 — 교사가 커리큘럼 탭 «학년 정보»에서 카드마다 체크를 풀면 백엔드 학년정보 «링크숨김» 칸에 저장되고
`mode=curriculum`이 그 카드에 `hidden:true`만 붙인다(주소는 그대로라 `padletParam_()`의 «패들렛 열기»는 계속 된다).
아래는 v193 전 경위다. 옛 순서: 사이드카드(나무·칭호첩) → 공지 → KPI → 단원질문 →
**`#quickTabsCard`(질문하기·나의 달성도·기록 보관함 탭)** → **학습 연표(실제 차시 목록)** 순으로 오고,
`.section-divider`("📎 그 밖의 기록") 아래에는 **`#refTabsCard`(패들렛·클래스카드 탭)** · 성적조회 ·
피드백 모아보기만 참고용으로 몰려 있다. v42는 질문함·달성도·보관함까지 전부 "그 밖의 기록" 아래로
보냈었는데, v57에서 자주 쓰는 기능이라는 효니 피드백으로 그 셋만 다시 상단으로 옮기되 세 카드를
그대로 쌓지 않고 `.tab-card`(`switchQuickTab()`)로 묶어 카드 하나 높이만 차지하게 압축했다 — 학습
연표는 v42 취지(실제로 매번 할 일) 그대로 탭 밖에 남아 있다. `.tab-card`/`.tab-nav`/`.tab-btn`/
`.tab-panel`은 카드 하나를 탭 여러 개로 나눌 때 쓰는 공용 컴포넌트로, `#refTabsCard`(`switchRefTab()`)도
같은 컴포넌트를 재사용한다 — 패들렛·클래스카드 둘 다 데이터가 없으면 카드째 숨고, 하나만 있으면 탭
내비게이션 자체를 숨긴 채 그 패널만 보여준다(`renderPortal()`의 `pfHas`/`ccHas` 분기). "나의 달성도"
탭은 `achieveMap`의 `rec.timestamp` 기준 최근순 3개만 기본 노출하고 나머지는 `#overviewMoreBtn`
(`toggleOverviewMore()`)으로 펼친다 — 렌더마다 접힌 상태로 초기화된다. `renderPortal()`은 `$('id')`
참조라 마크업 순서와 무관하게 동작한다. 세로모드에서 `.layout`이 2단→1단으로 붕괴하는 기준은
**폭이 아니라 orientation**
(`@media (max-width:1024px) and (orientation:portrait), (max-width:640px) and (orientation:landscape)`)이다 — 그 외 가로모드는 폭이 좁아도 좌(서재)/우(본문) 2단을 유지한다. **⚠️ `.side-card`의
sticky↔static 전환 조건과 `.side-combined` 내부 스크롤 높이 제한 조건은
정확히 같은 조건으로 맞춰야 한다** — 하나만 바꾸면 sticky는 걸리는데 높이
제한이 안 걸려 카드가 뷰포트를 넘어가는 등 어긋난다. 사이드카드(나무·칭호첩) 높이는
`layoutSideCard_()`(`renderBadges()` 뒤에 정의)가 `renderPortal()` 끝·`resize`/`orientationchange`
시점에 `.side-combined`의 실제 `getBoundingClientRect().top`을 재서 `window.innerHeight - top - 16`을
인라인 `style.maxHeight`로 넣는 방식이다(CSS의 vh 고정값이 아님). **⚠️ 이 값은 절대 뷰포트 여유보다 크게
잡으면 안 된다** — sticky는 "고정"되면 카드 전체가 뷰포트 기준으로 안 움직여서, 뷰포트보다 큰 부분은
페이지를 아무리 스크롤해도 화면에 안 들어온다. 칭호첩 스크롤 영역이 실제로 넘칠 때만
(`scrollHeight - clientHeight > 4`) `#badgeGroups`에 `.has-more` 클래스가 붙어 아래쪽에 페이드가 뜬다.

## 복습용 클래스카드
`#portfolioCard`(패들렛 포트폴리오)와 같은 구조로 `#classcardCard`가 있다.
`cur.classcard`(`{title, desc, url}` 또는 반별로 다르면 `urlByBan`)가 있고 그 반의 URL이 비어있지
않을 때만 렌더링되며(`renderPortal()`), 없으면 조용히 숨는다. 값(제목·설명·
초대코드 안내 문구·링크)은 교사 대시보드 "커리큘럼 관리 > 학년정보" 탭(`gi-cc-title`/`gi-cc-desc`/
`gi-cc-url`, `dashSaveGradeInfo()`)에서 학년별로 저장하며, 포트폴리오와 같은 `action=updateGradeInfo`
하나로 같이 저장된다. 서버 쪽 필드 배포 상태는 `history26_backend` `docs/deploy-status.md` 참고.

## 포트폴리오·클래스카드 링크의 스킴 보정
`renderPortal()`이 href를 세팅할 때 `ensureUrlScheme_()`
(`lessonActivityUrl()` 바로 앞)를 거쳐 스킴이 없으면 `https://`를 붙인다 — 스킴 없이(`www.example.com`)
저장된 값이 `<a href>`에 그대로 들어가면 브라우저가 상대경로로 오해석하는 문제를 막기 위함.

## 반별 제출 시간 (v181)
2026-11-17 효니 쪽지 «수행평가 (2) → 수업 시작 기준 45분 안에만 수정, 그 뒤 제출 막기, 2-1은 다음 시간에 교사가 잠깐 허용». 백엔드 v181(`98_timed_submit.gs`)이 `TIMED_SUBMIT` 활동(지금은 nation-building 2차시 `35차시_국민국가건설_탐구글` 45분)을 반마다 «그 반 학생 3명이 10분 안에 연 때(가장 이른 시각, 한 명이 미리 열어 봐도 시작 안 함) 또는 첫 제출부터 45분»만 받는다. 대시보드 «📅 오늘» 탭 도움 요청 아래 «⏱ 반별 제출 시간» 칸(`js/12-timed.js`)이 반별 «시작 전 / N분 남음 / 마감»과 «N분 열기»(10·20·30·45분, 지금부터 그만큼)·«열어 준 시간 끝내기»를 보인다. 반 목록은 담당 반(`dashMyBans_`) → 차시 반(`clLessonBans_`). 옛 백엔드면 칸이 숨는다. 학생 화면은 nation-building이 남은 시간 띠를 보이고 닫힌 동안 1분마다 다시 물어, 열어 주면 1분 안에 제출 버튼이 살아난다.

## 선생님 도와주세요 (v177)
수업 중 막힌 학생 신호. 로직은 `js/03-help.js` 하나, 백엔드는 `history26_backend` `97_help_request.gs`(시트 `도움요청`, 오늘 요청만 본다).
- 학생: 포털 고정 버튼 `#helpFab` → `#helpDialog`(`<dialog>`) → `action=helpAsk`(한 학생 «대기» 줄은 하나, 다시 누르면 질문만 고침) / «혼자 해결했어요» `helpCancel`. 기다리는 동안만 30초마다 `mode=helpMine`, 교사가 해결하면 토스트. `renderPortal`이 `helpPortalInit_`를 부르고, 들어올 때 조회는 `localStorage h26_help_wait`(학번|날짜)가 있을 때만. `PREVIEW_MODE`면 보내지 않는다.
- 교사: `enterDash`가 `helpDashStart_`(30초 `mode=helpAdmin`, 창 숨김·다른 화면이면 건너뜀, `dashClearSession_`이 `helpDashStop_`). `#helpPill`·`#helpTabBadge`·창 제목에 인원, 오늘 탭 `#helpCard`에 반별 묶음. `helpResolve_(ids, undo)` → `action=helpResolve`(되돌리기는 «해결»만, 학생이 취소한 줄은 안 됨).
- 활동 웹앱(v178): 웹앱 레포는 고치지 않는다. 모든 웹앱이 싣는 `snippets/portal_auth.js`가 `snippets/help_button.js`를 불러 같은 버튼·창을 Shadow DOM 안에 그린다(웹앱 CSS와 안 섞임). 보이는 때: 세션 있음·`?preview=1` 아님·주소 sid가 있으면 세션 학번과 같음. 포털(`data-guard="off"`)·`data-help="off"`인 웹앱은 안 부른다. 웹앱의 아래 고정 버튼 줄(fixed/sticky)과 겹치면 그 위로 비키고(2초마다·스크롤·크기 변경 때 다시 잼), 페이지 끝에 80px 빈 칸을 둔다. 화면을 덮는 고정 창(모달·아래 시트)의 누를 것이 버튼 밑에 깔리면 창이 닫힐 때까지 숨는다. `h26_help_wait`를 포털과 같이 써서 포털↔웹앱을 오가도 «곧 와요»가 이어진다.
- 점검: `node tests/webapp-testing/help_check.js <출력 폴더>`(포털·대시보드), `node tests/webapp-testing/help_apps_check.js <출력 폴더> [앱,...]`(배포된 활동 웹앱에 두 스니펫만 바꿔 끼움).

## 교과 독서기록장 (v189, 2026-11-24)
2027 1학기 교과 독서. 로직은 `js/13-reading.js` 하나, 백엔드 `history26_backend` `99_reading.gs`(v192, 시트 `독서기록`·`독서도서목록`). 독서로(read365)는 공개 API·교사 일괄 등록이 없어 공식 기록은 학생이 독서로에 직접 붙인다 — 여기는 수업 활동 기록과 채점 보조다.
- 학생: 상단 탭 «📚 독서기록장»(`#qtabReading`·`#qpReading`). `READING_FROM`(2027-03-01)부터 보이고, 그 전엔 `READING_EARLY_BANS`(2026-11-24 효니 «1~4반(2학년)만» — 종이 독서기록장 옮겨 적기)·`?reading=1`·«🧪 학생 화면 테스트»에서만. 탭을 열 때만 `mode=readingMine`(로그인 묶음 studentBoot엔 안 넣음). 쓰기 폼은 탭 안에 펼침 — (v198) 효니 종이 «역사 독서 기록장»(`학교업무\…\2학년 세계사\역사 독서 기록장.hwpx`)과 같은 칸·순서·문구: 책 제목(선생님 추천 책은 `datalist` 자동 완성, 고르면 지은이를 같이 저장)·읽은 날짜·읽은 쪽수(꼭 써야 저장, 10쪽 미만은 안내만 하고 막지는 않음 — 인정 후보에서만 빠짐)·«오늘 읽은 내용을 한 문장으로 말해보자»·«오늘 새롭게 알게 된 역사적 사실은?»·선택 질문(`READING_CHOICES` 6가지 ①~⑥ 번호 고르기 + 답 칸, 번호만·답만이면 막음). 칸 키는 `title·date·pages·summary·fact·choice·answer`(+`author`). v189~v197의 옛 칸(밑줄·내 질문·한 줄 평·150자 글·시작/끝쪽)으로 쓴 기록은 카드·고치기 창에 «예전 칸에 쓴 내용»으로 읽기만 보이고, 고쳐 저장해도 옛 칸 키를 안 보내 백엔드가 그대로 둔다(쪽수 칸은 시작~끝쪽으로 미리 채움). 저장 `readingSave`(기록ID는 화면이 만듦 → 재시도해도 한 행, `PORTAL_POST_RETRY_ACTIONS`), 지우기 `readingDelete`(앱 안 `#rdConfirm`). 쓰던 글은 기기에 임시 저장(`h26_reading_draft_학번`), «책 덮기» 때 지움. «📋 독서로에 옮겨 적기» = «도서명(저자)» + 줄마다 한 문장·«새롭게 알게 된 역사적 사실: …»·선택 질문 문구·답(새 칸이 비었으면 옛 글·한 줄 평) 복사, «📖 독서로 열기»(v201에 패들렛 단추를 뺌 — 같은 패들렛은 포털 «나의 역사 패들렛» 카드).
- 학생 화면에 교사 판정(인정·보류·메모)은 받지도 그리지도 않는다(백엔드도 안 내려보냄). 회차 점 5개는 «내 기록 수»일 뿐 점수가 아니다. PREVIEW_MODE에선 읽지도 쓰지도 않고 안내만.
- 교사: 탭 «📚 독서»(`#panelReading`·`#rdaBox`). `mode=readingAdmin` 한 번(전 학년)에 학년(2·3, `dash_reading_grade` 기억)·반(내 담당 반·전체·반별) 거르기는 화면에서. «지금 할 일» 칩, 반별 표(숫자 → 명단 팝업 `perfModalOpen_`·복사·새로고침), 인정 후보(판정 안 함 + (v198) 한 문장·새 사실·선택 질문 번호와 답이 다 있고 읽은 쪽수 10쪽 이상 `rdaPaperOk_`, 또는 옛 칸 기록은 옛 기준 밑줄·질문 + 글 150자 `rdaLegacyOk_` — 기준은 효니가 따로 안 정해 세션 지시의 기본값, 2026-11-30) 골라 한 번에 `readingJudge`, 학생별 표(반-번호·기록·권수·인정·보류·점수=인정 회당 2점 최대 5회)를 펼쳐 기록마다 인정/보류/안 함 → 아래 «한 번에 저장» 줄. 판정 뒤 학생이 고친 기록은 «고침» 표시. CSV(BOM) 3종: 반별 독서 목록 «도서명(저자)», 기록 전체(v198: 종이 양식 칸이 앞, «(예전) …» 옛 칸이 뒤), 점수(저장된 판정만, 꼴은 그대로). 도서 목록: 한 줄 «제목 / 저자 / ISBN / 출판사»(탭 구분 가능, «숨김») → 미리보기 → `readingBooksSave`(그 학년 통째 교체). «나가기»(`dashClearSession_`)가 `dashReadingClear_`로 비운다.
- 점검: `node tests/webapp-testing/reading_check.js <출력 폴더>`(가짜 응답, 시트에 안 씀).

## 공지 대상 3분류 / 질문함 담당 반 필터링
공지 작성 시 대상을 "담당 학급반"(`dashMyBans_()`가 콤마
리스트로 반환)/"전체"/"개별 반" 3분류 라디오로 고르며, "담당 학급반"으로 게시하면 `ban` 필드에
`"5,6,7,8"`처럼 콤마 리스트가 저장된다(서버 `parseBanListField_()`가 풀어서 매칭 — 콤마 없는 기존
단일 반/전체 공지와 하위 호환). 질문함 목록도 로그인한 교사가 담당하지 않는 반의 질문은 아예 제외한다.

## 역사법정 → re_judge 자동 등록
교사 대시보드 "탐구포인트" 탭 하단 `courtCasePush` 카드에서 3학년
반을 고르고 버튼을 누르면, `his_judge_goryeo`(`CONFIG.GAME_NAME = "3차시_권문세족_역사법정"`,
`COURT_CASE_GAME_NAME` 상수로 이 저장소에도 하드코딩돼 있음. 다른 역할극 웹앱이 생기면 같이 늘릴 것)의
검사/변호인 발언문+배심원 판결을 모아 백엔드가 re_judge(`hyonnie-t/re_judge`, 완전 별도 시스템)에 새
사건으로 자동 등록해준다(`dashCourtCasePush()`). 실제 취합·호출 로직은 `history26_backend`의
`courtCasePushPost_` 책임 — 이 저장소는 버튼과 결과 메시지 표시만 담당한다. 서버가 `result:'partial'`을
돌려주면 사건은 만들어졌지만 진술은 자동으로 안 채워진 상태라는 뜻 — 안내 메시지를 그대로 보여준다.

## 고민리스트 자원 카드 보너스
교사 대시보드 "탐구포인트" 탭 맨 아래 `#gmBonusBox` 카드
(`dashRenderGongminBonus_()`)가 개별 웹앱 `gongmin`
(`GONGMIN_GAME_NAME = "4차시_공민왕개혁_고민리스트"`)의 2단계 자원 여부를 모아 보여주고 일괄 지급한다.
`gongmin`은 학생용 웹앱이라 교사 토큰을 심을 수 없어 `choicesJson.volunteer` 플래그만 기록해서 보내고,
여기서 교사가 확인한 뒤 자원자에게만 지급한다. 이미 로드된 `ROWS`를 gameName으로 걸러 쓰므로 별도 네트워크
요청은 없다. **새 action은 없다** — 기존 `grantPresentationPoint`를
`reason: GONGMIN_BONUS_REASON`("고민리스트 2단계 자원 카드 보너스") 고정 문자열로 호출할 뿐이다.
중복 지급 방지도 `choiceSummary === GONGMIN_BONUS_REASON`인 기존 행 유무로 프론트가 자체 판별한다 —
**⚠️ 같은 이유 문자열을 다른 용도로 재사용하면 이 dedupe가 오작동한다.**

## 체크인 문항 자료(텍스트/이미지/없음)
관리자 폼의 "자료 형식"이 judgment/source_emotion 두 타입
공통 필드다. judgment는 자료가 선택(비워두면 발문만), source_emotion은 필수. 이미지 선택 시
`ckqHandleImageFileChange()`가 base64로 읽어 `uploadCheckinImage` action으로 Drive에 저장하고 반환된
URL을 자동으로 채운다. 학생 화면은 `renderCheckinSourceBoxHtml_()` 하나로
텍스트/이미지 자료를 공통 렌더링한다. "자료 형식"에 "없음"을 고르면 텍스트/이미지 입력 UI가 (사료 출처
필드까지) 통째로 숨는다 — `ckqDefaultSourceFormatForType_()`가 유형별 기본값(judgment=없음,
source_emotion=텍스트)을 정한다.

## 체크인 문항 관리 폼
각 필드에 `<label>` + 빨간 `*필수`(`.cl-req`)/회색 `선택`(`.cl-opt`) 태그가
있다. 기준은 `dashSubmitCheckinLessonForm()`의 검증 로직과 동일 — 학년·차시id·제목·발문은 항상 필수,
옵션A/B는 judgment일 때만, 사료(텍스트 또는 이미지)는 source_emotion일 때만 필수. 학년 선택은
`#ckqGradeTabs`(`switchCkqGradeTab_()`, 상태는 모듈 변수 `CKQ_GRADE`) 탭 하나뿐이다 — **v58부터 "새 문항
추가" 폼 안에 따로 있던 학년 select(`ckqFormGrade`)를 없앴다.** 폼은 항상 지금 선택된 `CKQ_GRADE`로
저장되며(`ckqCollectFormData()`), 편집 중 탭을 바꾸면 그 학년으로 저장된다는 뜻이라 편집은 항상 그
탭이 그리고 있는 목록에서 시작하는 게 전제다.
**v58 — 회수 질문(`recall`)/재확인 체크박스(`verify`)/검증 메모(`verifyNote`) 세 필드를 없애고
교사 메모(`note`) 하나로 합쳤다.** 셋 다 거의 안 쓰였다는 효니 피드백으로 폼에서 뺐다. 시트 컬럼
(`CHECKIN_LESSON_HEADERS`의 회수질문/사실검증/검증메모)은 `history26_backend`에 그대로 남아 있고,
프론트가 그냥 그 필드들을 안 보내면 서버가 빈 값으로 저장할 뿐이라 **백엔드 변경은 필요 없다.**
기존 문항에 이 값들이 남아있으면 `dashEditCheckinLesson()`이 편집 폼을 열 때 `[재확인 필요]`/
`[예전 회수 질문]` 접두어를 붙여 교사 메모 앞에 합쳐서 보여준다 — 그대로 두고 저장하면 note 컬럼으로
옮겨 담기고, 그 뒤로 recall/verify/verifyNote 컬럼은 빈 채로 남는다(한 번 저장하면 되돌릴 수 없음,
값이 필요하면 저장 전에 확인할 것). 등록된 문항 목록은 진행중(`#ckqActiveList`, 기본 펼침)과 지난
(`#ckqPastList`, `<details class="cl-past-collapse">`, 기본 접힘) 두 그룹으로 나뉘며, 개별 문항 항목의
"지난 체크인으로 표시" 버튼(`dashToggleCheckinLessonPast()`)이 `toggleCheckinLessonPast` action을
호출한다. 서버 배포 상태는 `history26_backend` `docs/deploy-status.md` 참고 — 배포 전엔 모든 문항이 항상 진행중
그룹에만 보이고 토글도 반영되지 않는다.


## 기본 감정 체크인 (v88)
오늘 차시가 비었거나 "감정체크인"이면 `maybeStartCheckin()`이 `CHECKIN_CTX.lesson.type="emotion_default"`로 만들고 `renderEmotionDefaultBody_()`가 오른쪽 페이지를 그린다(온도 → 감정칩 6개 + 맨 끝 중립 칩 1개/기타 입력 → `renderFortuneStep_()` 포춘쿠키 → `finishCheckinFlow`). 데이터는 `checkin_data.js`의 `CHECKIN_EMOTION`(고정 문구, AI 없음). 칩·쿠키 문구·판단형 A/B 순서는 `ckSeed_()`(학생+날짜) 시드 난수로 정해져 새로고침해도 같다. 저장은 기존 `checkin` action 그대로(`lessonId:"감정체크인"`, `source_emotion`, `word`=감정). `alreadyChecked`는 학생+날짜 기준이라 백엔드 변경 없음. 학생 화면에 교사용 표현(검수·확인 전 등)을 넣지 말 것.
v128: 칩은 유쾌 3 + 불쾌 3에 중립(n) 1개를 맨 끝에 붙이고, `h:1`(무거운 단어)은 `heavyMax`(1)개까지만 뜬다. 단어를 늘릴 땐 `pool`에 넣고 무거운 단어에만 `h:1`을 붙인다. 점검은 `node tests/webapp-testing/mock_check.js <폴더> chips`.
v124: 그 학년 시험기간(`config.js EXAM_PERIOD`, `treeExamActive_()` 재사용)이면 `ckExamOn_()`이 참이 되어 쿠키 문구를 `CHECKIN_EMOTION.examFortunes`(시험 응원)에서 뽑고 제목을 «시험 응원 포춘쿠키»로 바꾼다.

## 수행평가 카드 «기말고사 목표 점수» (v124)
`openPerfScore()` 결과 아래 `perfTargetHtml_()`(04). `config.js GRADE_TARGET[학년]`(perfWeight·examWeight·examMax·cuts)이 있는 학년만 보인다. 수행 반영 = Σscore/Σmax×perfWeight, 필요한 기말 점수 = (등급 하한 − 수행 반영)×examMax/examWeight를 0.1점 올림. 학기마다 비율·만점이 바뀌면 이 설정만 고친다.

## 학기말 성적·개별 피드백 (v136)
`openPerfScore()`가 받은 `exams`가 있으면 `perfSemesterHtml_()`(04)가 카드 맨 위에 학기말 합계·성취도·단원별 기말 점수 막대·«선생님이 보내는 공부 길잡이»를 그린다.
합계 = 수행 Σscore/Σmax×perfWeight + 지필 score/max×examWeight(각각 소수 둘째 자리 반올림 뒤 합), 성취도는 `GRADE_TARGET.cuts`(모자라면 `lowest`)를 반올림 전 합계로.
대시보드 성적관리 탭 «학기말 성적»(`dashRenderSemAdmin_`, 07)이 같은 계산으로 반별 표를 보여 주고 `setExamScoreShow`로 학생 공개를 켜고 끈다(공개 전엔 학생에게 `exams`가 빈 배열).
피드백은 `«💪 잘한 점: …»`처럼 «이모지 머리말: 본문» 줄들 — 머리말만 굵게. 데이터 만들기·올리기는 백엔드 docs/features.md.

## 체크인 대시보드 «오늘 한눈에» (v110·v111)
교사 «체크인 → 오늘·현황» 맨 위. 반마다 카드 한 장(`dashRenderCkSummaryTable_()`): 오늘 차시 칩(수업=초록 `.is-lesson`, 기본 감정=회색 `.is-default` — 클래스를 `lesson`/`default`로 쓰면 타임라인 `.lesson::before` 동그라미가 붙는다), 출처(전체 설정/반별 지정), 응답 n/총원 + 막대, 연속 저온도 버튼, «바꾸기».
- **응답 수·저온도는 `CK_ROWS`**(학년→오늘 응답, 학생당 최신 1건)에서 읽는다. `dashLoadCheckinAdmin()`이 `checkinAdmin` 결과를 반 필터 전에 담고 요약을 다시 그린다(`CK_SUM_SEQ`로 늦게 끝난 옛 렌더 버림). v112부터 `BAN_SIZE`에 총원이 있는 담당 반만 카드·알림·팝업·응답 상세에 나온다 (응답이 있어도 다른 선생님 반은 뺀다). 반 카드의 차시는 v118부터 백엔드 v102 `mode=checkinSettingsAdmin` 한 번으로 읽고(`ckLoadSettings_`), 재배포 전이면 3초 뒤 옛 방식(`checkinToday` 반별)으로 폴백한다. 오늘 응답은 `checkinAdmin`을 학년 없이 한 번 받아 나눈다(`ckAdminFetch_`).
- **`checkinToday`는 교사 `token`을 붙여야 한다**(v83 학생 로그인 게이트). 안 붙이면 `needLogin` 오류가 «설정 없음»으로 읽혀 모든 반이 «감정 체크인 (기본)»으로 보이던 사고가 v110 이전에 있었다 — 대시보드에서 `checkinToday`를 부르는 곳(`ckFetchTodayLessonId_`·`dashLoadCkSetCurrent`)은 항상 `&token=`.
- «바꾸기»(`ckEditFromCard_`)는 설정 폼만 채운다(개별 반 + 현재 차시). 저장은 기존 «적용»(`dashApplyCkSet`) 그대로.
- 연속 저온도 알림·팝업(`ckLowOpen_`, `perfModalOpen_` 재사용, 명단 복사·새로고침)은 교사 전용 읽기 값이라 학생 화면에 안 나온다. 긴 설명 3곳은 `details[data-fold]`로 접혀 있다(`dash_fold_ckDesc`·`ckLegend`·`ckSetDesc`).

## 학생 로그인 비밀번호 (v83)
목적은 **학생끼리 서로의 기록·성적에 못 들어가게** 하는 것(교사는 토큰으로 전부 본다). 서버 쪽은 `history26_backend` "학생 로그인 비밀번호".
- **첫 로그인**: 교사가 대시보드 "🔐 학생 계정"에서 정한 **공통 초기 비밀번호**로 들어오면 서버가 `mustChange`만 주고, 표지가 "새 비밀번호" 단계
  (`#pwChangeBox`, `startFirstPwChange_`/`submitFirstPwChange_`)로 바뀐다. 숫자 4~12자리로 바꿔야 세션을 받는다. 계정 행은 이때 생긴다(명단을 미리 안 넣음).
- **세션**: 30일, `localStorage` `h26_auth`. 비번 변경·교사 초기화 때 서버가 버전을 올려 다른 기기 세션이 끊긴다(`needLogin` 응답 → 로그인 화면).
  "책 덮기"(`exitToLogin`)가 세션도 지운다. 표지에 "함께 쓰는 기기라면 꼭 책 덮기" 안내.
- **잊었을 때**: 표지 "비밀번호를 잊었어요 · 초기화 요청하기" → `requestPasswordReset`(학번·이름만, 서버 `비번초기화요청` 시트). 교사가 대시보드에서
  "초기화"를 누르면 초기 비밀번호로 다시 들어와 새 비번을 정한다. 요청 표에 "적은 이름"과 "계정 이름"이 다르면 ⚠️ 표시(장난 요청 구분용).
- **포털 안 변경**: 머리글 "🔒 비밀번호"(`#pwDialog`). 미리보기·테스트 계정에선 막는다.
- **웹앱 연동**: 포털과 웹앱이 같은 출처라 `snippets/portal_auth.js` 한 파일이 Apps Script 호출에 세션을 자동으로 붙인다(GET은 `studentId`가 있을 때 `&session=`,
  POST는 JSON 본문에 `session`). 웹앱은 `<head>`에 이 파일을 부르는 한 줄만 넣는다(`docs/webapp-rules.md` 필수 요소 13).
  웹앱에선 주소의 `sid`와 세션 학번이 다르거나 세션이 없으면 화면을 덮고 그 자리에서 로그인하는 창(학번 고정, 이름·비밀번호; v89)을 띄운다. 첫 로그인(새 비밀번호 필요)만 포털로 안내(`?preview=1`은 제외). 포털은 `data-guard="off"`.
- **로그인 필수(LOGIN_REQUIRED)**: 서버 기본은 꺼짐 — 세션이 있으면 학번·이름 일치를 검사하고, 없으면 옛 방식(학번·이름만)도 통과. 대시보드에서 켜면
  세션 없는 요청이 막힌다. **웹앱에 연동 한 줄이 다 들어간 뒤에 켠다**(1학기 웹앱 등 연동이 없는 앱은 켜는 순간 제출이 막힌다).
- **교사 쪽**: 대시보드 "학생 화면 보기"(`previewAsStudent`)·미리보기 재조회는 `&token=`으로 통과. 로그인 화면 "🧪 학생 화면 테스트"는 이제 교사 토큰을 받아
  `issueTestSession`으로 99번 테스트 세션을 받는다(예전엔 아무나 99번으로 들어갈 수 있었다).
- 백엔드 재배포 전엔 `action=login`이 없어 로그인이 실패한다 — **포털 배포는 백엔드 "새 버전" 배포 뒤에** 한다.
- **교사 탭 화면(v106)**: `#panelAccounts`는 다른 탭처럼 `#dashView` 안의 `.dash-panel`이고, 본문은 `.dash-card`(제목 `.dash-card-title`·설명 `.dash-card-desc`) 4장(«초기화 요청»·«공통 초기 비밀번호»·«로그인 필수»·«전체 초기화») + 학생 계정 `cl-collapse` 표다. 카드 안 입력·버튼 줄은 `.filters` 말고 `.dash-inline`(`.filters`는 그 자체가 카드). 2026-10-25까지는 `#panelGrades` 뒤의 남는 `</div>`가 `#dashView`를 먼저 닫아 이 탭만 `body` 직속이었고 그래서 통일 레이어가 안 먹었다 — 패널을 새로 넣을 땐 `el.closest('#dashView')`로 한 번 확인한다.

## 성적조회
> **v159(2026-11-11)에 포털에서 지웠다**(효니: 안 쓰니 꺼도 된다). 학생 카드 `#gradeCard`·`js/03-grade-lookup.js`·대시보드 «나의 성적 확인하기 관리»(엑셀 업로드·열람 토글)가 없다. 백엔드의 `mode=grade`/`gradeStatus`·`uploadGradeExcel`/`setGradeDisplayStatus`는 그대로 남아 있다. 되살리려면 v158 커밋에서 가져온다. 아래는 지우기 전 설명이다.

별도 GAS 스크립트로 있던 "엑셀 성적표 → 학생 개인 조회"를 포털에 통합했다. v83부터 **성적용 비밀번호를 따로 받지 않는다**(효니 확정) —
`#gradeCard`의 "성적 확인하기"를 누르면 로그인 세션으로 바로 `mode=grade`를 부른다(`openGradeGate()`/`submitGradeLookup()`).
아래는 v54 당시 설명(옛 "계정" 시트 3중 매칭은 서버에 세션이 없을 때의 대체 경로로만 남아 있다). 매칭 실패 사유(학번/이름/
비밀번호 중 뭐가 틀렸는지)는 서버가 이미 통일된 메시지로만 반환하므로 프론트도 그대로 보여줄 뿐 원인을
구분하지 않는다(무차별 대입 단서 차단). 교사 대시보드 "🧮 성적관리" 탭(`panelGrades`)이 성적 엑셀 업로드
(`dashUploadGradeExcel()`)와 열람 상태 ON/OFF 토글(`dashSetGradeDisplayStatus()`)을 제공한다.
**학생별 비밀번호 관리 UI는 없음** — 효니가 "계정" 시트를 구글시트에서 직접 편집한다(핸드오프 확정
사항). ⚠️ 매칭키가 원본의 "반+번호"가 아니라 history26 5자리 학번이라, 업로드하는 성적 엑셀의 학번
열도 5자리 형식이어야 조회된다. 서버 쪽(`계정` 시트, `mode=grade`/`gradeStatus`,
`action=uploadGradeExcel`/`setGradeDisplayStatus`) 배포 상태는 `history26_backend` `docs/deploy-status.md` 참고.

## 개별 수업 웹앱은 이 저장소 밖에서 각자 따로 만들어진다
→ `docs/webapp-rules.md`로 옮겼다(옛 CLAUDE.md·hyonnie.md의 웹앱 규칙과 합침). 웹앱 제작·수정 전엔 그 파일과 `webapp-builder` 스킬을 읽는다.

## AI 작성 의심 경고
교사 대시보드 "학생 기록" 탭 상단 `#suspectBox`(`dashRenderSuspectBox_()`)가
백엔드가 행마다 채우는 `AI작성의심도`(중간/높음)를 학생별·활동별(최신 등급 행 기준)로 누적해
`SUSPECT_REPEAT_MIN`(2)회 이상 걸린 학생을 강조하고 1회는 접어 보여준다. 학생 표 `🔍×N` 칩과 행 단위
"🔍 확인 요청" 배지(상세 카드)는 같은 필드를 쓴다. 참고용 판정이며 학생 화면엔 절대 노출 금지. **v65 — 검토 표시**: 상세 카드의
"확인함(문제없음)/상담함" 버튼(`dashReviewSuspect()`)이 `action=reviewSuspect`로 게임활동_로그 23열 `의심검토`에 저장하고
`dashSuspectReview_(r)`가 읽는다(서버 성공 응답이 있어야만 화면 상태 변경 — 백엔드 v35 재배포 전엔 저장 실패 토스트). **⚠️ 검토
표시는 반복 횟수(`items.length`)에 영향을 주면 안 된다** — 효니 확정: 오탐도 횟수에 남겨 반복을 놓치지 않게 한다. 검토는 박스에서 "확인
필요"와 "확인 완료"를 나누고 칩에 ✓를 붙일 뿐이다.
**v78 — 표로 보기**: 박스 맨 아래 `📋 표로 보기`(`#suspectTableWrap`, `dashRenderSuspectTable_()`)가 박스와 같은 집계(학생×활동 최신 행, 중간/높음)를 시트처럼
한 줄에 한 기록으로 펼친다(학생·활동·의심도·근거·학생 서술·이탈·붙여넣기·평소 대비·검토). 열 제목 클릭으로 정렬, "검토 대기만" 체크, 글 칸 클릭으로 펼침, "상세 ↗"는
`dashJumpToStudent_`. 읽기 전용이라 `PREVIEW_MODE` 가드가 필요한 쓰기가 없다. 정렬·필터는 화면용일 뿐 반복 횟수·등급·검토 표시에 영향이 없고 신호 열은 의심도와
섞지 않는다. 신호 없는 옛 제출은 "—"이며 이탈·붙여넣기 정렬에서 항상 맨 아래. 백엔드 `의심도검토_원문` 시트(전수·원본 행 번호 포함)와 역할이 겹치되, 이 표는 학년·반 필터를 따른다.

## 평소 대비 (v72)
의심도가 "수준 높은 글"을 잡는 오탐을 가늠하도록, 백엔드(`ai_module` v9.5, 백엔드 v40)가 27열 `평소대비`에 같은 학생 이전 글 대비 글자 수·문어체 비율 메모를 채운다.
`dashBaselineNote_()`가 읽어 상세 카드(🔍 중간/높음 기록)에 `↗ 평소와 다름`/`≈ 평소 범위` 배지와 "평소 대비" 행, 경고 박스 칩 툴팁으로 보여준다. **⚠️ 의심도 등급·반복 횟수에는 안 섞는다**
(이탈·붙여넣기처럼 나란히만) — 횟수 규칙(검토해도 안 줄임)과 같은 이유로 "평소 범위"라고 칩을 빼지 않고 흐리게만 한다. 학생 화면 노출 금지. 백엔드 재배포 전엔 표시가 안 난다.

## 교차 확인 (v73)
같은 기록이 🔍 중간/높음이면서 이탈·붙여넣기 배지 기준도 넘으면 `dashCrossCheck_()`가 참이 되어 상세 카드 `👁 교차 확인` 배지, 박스 칩 👁, 박스 머리 합계, 학생 표 칩 `👁N`을 띄우고
박스에서 먼저 정렬한다. **⚠️ 표시·정렬 전용** — 등급·`items.length`(반복 횟수)·검토 표시·Gemini 프롬프트엔 안 섞는다(글 판정과 행동 신호를 분리한다는 확정 원칙). 정당한 이탈도 포함되므로 확정 근거로 쓰지 말 것.

## 작성 과정 신호 (v68)
AI 의심도(글 판정)와 별개로, 수업 웹앱이 최종 제출 때 `focusLeaveCount`(웹앱 안에서 화면을 벗어난
횟수)/`focusLeaveSec`/`pasteChars`를 보내면 백엔드가 게임활동_로그 24~26열에 쌓고 `teacherGet_`이 그대로 내려준다. 대시보드는
`dashFocusSignal_()`로 상세 카드에 집계만 표시한다(`FOCUS_LEAVE_WARN`/`FOCUS_PASTE_WARN` 넘을 때만 배지, 알림 없음). 학생에겐
돌아왔을 때 "이탈 기록은 선생님이 볼 수 있어요" 배너로 **숨기지 않고** 알린다. **⚠️ 이 값을 Gemini 프롬프트(의심도)에 섞지 않는다** —
두 신호를 따로 둬야 근거가 흐려지지 않는다. 참고 구현은 `snippets/focus_guard.js`(헤드리스 Chromium으로 이탈 카운트·**5초 미만
무시**·패들렛 링크 클릭 자동 면제(`allowHosts`)·`exempt()`·새로고침 유지·붙여넣기 합산 확인함). v74: 패들렛을 **버튼+`window.open`**으로 열거나 **iframe으로 박아 둔** 경우도 이탈로 안 센다(`window.open`을 감싸 허용 도메인이면 면제, 허용 도메인 iframe으로 포커스가 옮겨간 blur는 무시 — 다른 도메인 iframe은 그대로 센다). 이미 배포된 웹앱엔 소급 안 되니 파일을 다시 붙여넣어야 한다. 폰·다른 기기·분할 화면은 못 잡으므로 단독 증거로 쓰지 말 것. 백엔드 v37
배포 전엔 24~26열이 안 생겨 대시보드에 표시가 안 나온다(오류는 없음). 기존 웹앱엔 소급 적용 안 함.

## 글쓰기 임시저장 (v75)
태블릿에서 새로고침·실수로 닫음이 나도 쓰던 글이 안 날아가게 `snippets/draft_guard.js`가 화면의 `<textarea>`(와 `data-draft` 입력)를 localStorage에 0.4초 쉬었다 저장하고 다시 열면 비어 있는 같은 칸에 되돌려 넣는다.
쓰는 법은 `DraftGuard.start({ key: CONFIG.GAME_NAME, sid })` 1번 + 서버 제출 **성공 직후** `DraftGuard.clear()`. 키는 `draft_guard:앱키:학번:칸이름`이라 공용 태블릿에서 학생끼리 안 섞이고, 7일 지난 건 버린다.
**⚠️ ①`clear()`를 안 부르면 제출한 글이 다음에 열 때 또 복원된다 ②칸 이름은 id → name → `data-draft` → 문서 순번 순이라, 칸이 동적으로 바뀌는 앱은 칸에 id를 줘야 어긋나지 않는다 ③`?preview=1`에선 저장·복원 안 함 ④앱이 이미 채운 값은 덮어쓰지 않는다.**
**⑤ 같은 칸 이름은 페이지당 한 번만 복원한다**(앱이 값을 직접 비우고 칸을 다시 그려도 옛 글이 되살아나지 않게). **⑥ 라운드마다 비우는 칸·복원이 헷갈리는 칸엔 `data-no-draft`**. **⑦ 동적으로 만드는 칸은 `data-draft="의미있는이름"`을 줘서 순서가 바뀌어도 같은 칸에 복원**(us_declaration 사례). **⑧ 앱이 이미 자기 localStorage에 답을 저장하면 넣지 않는다**(`joseon-sarim`, `french_revolution`이 이 경우).
2026-10-07 적용: `imjin_1592`·`tax_regime`(인라인)·`joseon-bungdang`·`us_declaration`·`joseon-governance`(인라인)·`founding-of-joseon`(인라인), 각 레포 브랜치 `claude/vibrant-maxwell-orc4d7`. 나머지 기존 웹앱은 효니가 시킬 때만 소급한다. 인라인 앱은 스니펫을 고치면 그 복사본도 직접 다시 붙여야 한다.
`focus_guard.js`와 같이 새 웹앱 레포를 만들 때 그 시점의 최신 파일을 복사해 넣는다(기존 웹앱엔 소급 안 됨, 효니가 시킬 때만). 학생 화면엔 "쓰던 글을 다시 불러왔어요." 토스트만 뜬다.

## 어휘 풀이 (v71)
학생들이 낱말 뜻을 찾으러 웹앱을 벗어난다는 효니 관찰에서, 앱 안에서 바로 뜻을 보게 했다. `snippets/glossary.js`가 화면에 그려진
글자(DOM)에서 `GLOSSARY` 키를 찾아 `.term`으로 감싸고(MutationObserver로 화면이 다시 그려져도 유지) 누르면 뜻을 보여준다. 앱의 렌더링 코드를 안 고친다.
풀이 UI가 없는 앱은 하단 시트까지 이 파일이 만들고(`Glossary.start({ terms: GLOSSARY })`), 이미 UI가 있는 앱은 밑줄만 입힌다(`tag`/`sheet:false`/`style:false`/`skip`).
textarea·button·a·label·제목·`onclick`/tab 안은 건드리지 않고, addEventListener로 눌리는 span(진행 단계 칩 등)은 `skip` 선택자로 직접 뺀다. 같은 낱말은 한 문단에서 첫 번째만 긋는다.
**풀이 규칙**: ① 낱말 뜻만 쓴다(교과서에 없는 사실을 넣지 않는다) ② 풀이 속에 더 어려운 말을 쓰지 않는다 ③ 사실이 섞인 풀이(인지세법·청교도 등)는 교과서 대조 뒤 넣는다
④ 사료 원문·번역은 바꾸지 않고 낱말에만 풀이를 붙인다 ⑤ 화면엔 검증 표시를 쓰지 않는다. 활동이 학생에게 직접 풀어 쓰게 하는 한자어 개념어(정당성·피지배자)도 효니 결정으로 뜻풀이는 준다 —
단 활동의 답(근거가 어디서 나오는지)을 풀이에 쓰지 않는다. **기계 검사**: `snippets/hard_words.json`(어려운 낱말 목록, 앱을 만들 때마다 늘린다)에 있는 낱말이 앱 문장에 나오는데 `GLOSSARY`에 없으면
`snippets/vocab_check.mjs`가 실패한다. 목록이 아는 낱말만 잡으므로 새 앱은 사람이 먼저 읽고 낱말을 뽑아 목록에 추가할 것(스킬 ⑦). 버튼·제목 안 낱말은 밑줄이 안 그어지는데 검사는 구분 못 한다.
적용: `us_declaration`/`Joseon-Sarim`(공용 시트), `tax_regime`/`Joseon-Bungdang`(기존 UI 유지). 기존 앱에 소급하는 건 이 4개뿐이다.

## 교사↔학생 개인 메시지 (v62)
교사가 먼저 시작하는 1:1 스레드. 질문함(학생이 먼저 물음, 질문 1+답변
1 구조)과 **별개 시트**(백엔드 `개인메시지`)라 질문함·질문왕 배지 집계엔 영향이 없다. 학생 포털은
`STUDENT_DATA.messages`(`mode=student` 응답)로 `#qtabMessage` 탭·`renderMessages()`·도착 팝업
(`checkNewMessages_()`)을 그리고, 스레드가 비어 있으면 탭 버튼 자체가 숨는다(미리보기 모드도 같음).
**읽음 처리는 팝업이 아니라 탭을 여는 순간**(`switchQuickTab('message')` → `ackMessages_()`)이다.
교사 쪽은 `MESSAGES`(`mode=messagesAdmin`)를 질문함 탭의 학생별 묶음(`dashRenderQuestions()`, v123 — 질문과 한 타임라인)과
`dashMsgThreadHtml_()`(학생 상세 카드 안 위젯)가 그린다. 새 메시지는 두 곳 모두에서 시작할 수 있다(v123부터). "답장 대기"는 스레드의
마지막 메시지가 학생 것인지로 판정하고 질문함 탭 배지에 합산한다. 학생 답장은 교사가 먼저 보낸 스레드에만
서버가 허용한다. **⚠️ 백엔드 재배포 전엔 `messagesAdmin` 실패를 빈 목록으로 흡수하므로 대시보드는 정상이고
메시지 보내기만 실패한다** — 배포 상태는 `history26_backend` `docs/deploy-status.md` 참고. AI 작성 의심 경고(v61)와는
연결하지 않았다(경고는 표시만, 대화는 교사가 확인 뒤 이 스레드로).

## UI 통일 레이어 (v63)
`style.css` **맨 끝**의 "v63 UI 통일 레이어"가 버튼·탭·요약카드·필터·폼·표의 반응형을
한곳에서 덮어쓴다. 특이도가 같으면 나중 규칙이 이기는 구조라 **이 섹션을 파일 중간으로 옮기지 말 것.** 원칙:
버튼은 사각(`--radius-sm`)이고 알약(999px)은 배지·칩 전용, 주 버튼은 인디고(오커는 "달성" 강조에만), 입력창은
1.5px·`--input-bg`. 새 버튼을 만들 땐 `.btn`/`.btn-sm`/`.btn-ghost`를 쓰고, id·컨테이너로 따로 스타일하지 말 것
(그게 통일이 깨진 원인이었다). 탭 줄(`.tab-nav`/`.dash-tabs`)은 ≤1024px에서 가로 스크롤이며 `switchDashTab`/
`switchQuickTab`이 활성 탭을 스크롤 안으로 끌어온다 — **그리드 자식 안에 스크롤 컨테이너를 넣으면 `1fr` 열이 내용
폭만큼 늘어난다**(`.layout`을 `minmax(0,1fr)`로 고친 이유). 폰(≤640px)에서 학생 표는 "최근 활동" 열을 숨긴다.
새 화면을 추가한 뒤엔 `tests/webapp-testing/shot.js`로 폰 360·태블릿 820·PC 1280 세 폭을 찍어 확인할 것.

## 연표 접기 / 그 밖의 기록 카드 (v64)
`renderLessonCard()`가 `.lesson-toggle` 헤더 + `.lesson-body`로 나뉘고 접힘 상태는
`LESSON_OPEN[lessonId]`(없으면 완료=접힘·미완료=펼침)에 있다. 토글은 `#timeline`의 이벤트 위임 하나이므로 카드 마크업을 바꿀 땐
`.lesson-toggle`/`data-lid`를 지킬 것. "그 밖의 기록"은 `.ref-card`+`.ref-ico` 공통 카드다 — 성적조회 카드(`#gradeCard`)의
`gradeIntro`/`gradeForm`/`gradeResultWrap` id와 피드백 카드의 `#feedbackInboxList`/`fb-ask-btn`은 JS가 직접 참조한다.

## 학생 화면 미리보기 (v64)
**v70 — ①(읽기 전용 샘플 미리보기)은 없앴다.** 로그인 화면 "🧪 학생 화면 테스트"는 이제 그 반 99번 `미리보기 학생`(예: `20599`)으로 **진짜 로그인**하는 기록 테스트 모드(`TEST_WRITE_MODE`, 쓰기가 시트에 실제로 저장됨, `PREVIEW_MODE`는 안 켬)다. 남은 읽기 전용 미리보기는 ②뿐이다. 옛 설명: 두 종류다. ① 샘플(로그인 화면, 가짜 학번, `PREVIEW_REAL=false`) ② 실제 학생(`previewAsStudent()` —
대시보드 학생 카드의 "학생 화면 보기", 그 학생의 진짜 `mode=student` 응답을 읽기 전용 렌더링, `PREVIEW_REAL=true`). 쓰기는 전부 기존
`PREVIEW_MODE` 가드로 막힌다 — **새 쓰기/읽음 처리 코드를 추가할 땐 반드시 이 가드를 넣을 것**(안 그러면 교사가 미리보기만 해도 학생
데이터가 바뀐다). 활동 링크는 `withStudentParams()`가 `&preview=1`을 붙인다. `refreshStudentData()`는 샘플에서만 재조회를 건너뛴다.
(v168) 미리보기는 학생 기록과 공지를 동시에 받고(`previewLoad_`), 띄운 학생의 앞뒤 학생을 미리 받아 메모리(`PREVIEW_CACHE`, 지금·앞·뒤 3명, 60초)에 둔다.
공지는 반 단위로 `PREVIEW_ANN_CACHE`에 둔다. 대시보드로 돌아가거나 «나가기»를 누르면 `previewCacheClear_()`로 비운다 — 미리보기에 새 조회를 더할 때도 GET만, 캐시를 비우는 길은 이 둘을 지킨다.

## 나무 일러스트 (v64)
`tree.js`의 `treeSvg(stage, leaves, totalLessons)`(index.html에서 분리). 8단계 로직(진행률 새잎·개화·열매)은 유지,
10월엔 단풍 팔레트+낙엽(`treeSeason_()`, `?season=autumn|default`로 강제). 색은 `TREE_PALETTE`, 단계별 모양은 `TREE_STAGES`, 단계별
잘라낸 `viewBox`는 `TREE_TOP`. 무작위는 시드 고정이라 화면마다 안 바뀐다.
(v185) 11~2월은 겨울: `TREE_PALETTE.winter`(상록 청록 잎·빨간 겨울 열매, 꽃 없음), 위쪽 잎 덩어리에 눈 모자(`treeSnowCap_`), 눈 덮인 땅, `treeScene`이 눈송이(`.tree-snow`)와 옅은 겨울 하늘(`.tree-scene.is-winter`)을 더한다. 시험기간이면 저녁 하늘이 우선(겨울 하늘을 안 붙임). 동작 줄이기 설정이면 눈은 제자리에 멈춘다. `?season=winter`로 강제.
(v187) 12월 11~25일은 `treeScene`이 `xmasPixelScene(stage, ratio)`로 48x52 칸 픽셀 크리스마스 트리를 그린다: 밤하늘(`.tree-scene.is-xmas-sky`)·하늘 별·네모 픽셀 눈(`.tree-px-snow`, steps), 장식 공 = 진행률 × 단계별 상한 `[0,1,3,5,7,9,11,14]`(4단계~ 2x2 공), 2단계~ 별, 3단계~ 꼬마전구(`.tree-px-light`, steps(1) 깜빡). 작은 단계는 `XMAS_VIEW_H`로 viewBox를 밑동 기준으로 좁혀(비율 유지) 크게 보인다. 시험기간이면 밤하늘·하늘 별을 빼고 저녁 하늘·소품이 우선. 동작 줄이기면 전구는 켜진 채, 눈은 제자리. `?season=xmas`로 강제.

## 반별 공개 (v145)
커리큘럼 목록 항목의 반 칩(`clLessonBanRowHtml_`)을 누르면 `setLessonBanPublic`으로 그 반만 켜고 끈다. 서버가 돌려준 `public`·`publicBans`로 다시 그린다. 포털은 `mode=curriculum` 차시의 `bans`로 거른다(`filterLessonsForBan`, 담당 필터와 AND, 대시보드 미제출 집계도 이 함수를 써서 안 연 반은 안 센다). 재배포 전 옛 백엔드는 칩을 누르면 오류를 알린다.
칩은 학년 정보의 담당 반 기준이라 비어 있으면 상태 글자만 보인다. 포털 카드만 가리는 것이고 앱 주소를 직접 열면 막지 않는다.

## 모둠·팀 탭 (v145, v146에 문화사 팀 합침)
«👥 모둠·팀» 탭 위쪽에서 수업 모둠(`js/10-dash-groups.js`)과 문화사 발굴단(`js/09-dash-culture.js`)을 고른다. 옛 `?dash=culture`도 문화사로 간다. 반마다 성적관리 탭 성적 인원을 `mode=perfScoreAdmin`으로 세어 있으면 ✓와 «바로 미리보기», 없으면 붙여 넣기 칸을 펼친다. 미리보기·확정은 백엔드 `groupAssign`(`history26_backend/84_groups.gs`, 수능 던전 houseAssign과 같은 흐름). 붙여 넣은 성적표는 화면 메모리에만 두고 요청에 실어 보내며 저장하지 않는다. 글자는 점으로 가린다. 머리글로 번호 칸을 짐작하고, 점수 칸은 이름이 딱 합계류인 칸이 하나이거나 후보가 하나일 때만 짐작하며 나머지는 교사가 고른다(석차·응시자 수 제외). 칸이 밀린 공백 표는 멈춘다. 붙여 넣기는 번호 명단이 꼭 있어야 한다. 미리보기 뒤 접고 확정하면 지운다. 확정은 미리보기 요청을 그대로 보내 본 판이 저장된다. 번호 기본값은 발표자 뽑기와 같은 순서다. 모둠마다 남녀 수 차이는 1명 이하다(번호 21번부터 여학생, v147). 미리보기·«고치기»에서는 번호와 이름을 보여 주고, 학생 둘을 차례로 누르면 자리가 바뀌며 학생 다음 모둠 제목을 누르면 옮겨진다. 이름은 시트에 저장하지 않는다. 상·중·하와 평균은 접힌 칸에만, «칠판에 크게 보기»에는 모둠과 번호만 나온다.

v151: «② 확정한 모둠»의 «↩️ 확정 취소»(백엔드 `groupCancel`)로 그 반 확정을 지운다. 방금 취소한 판은 화면 메모리에 남아 «되돌리기»로 다시 확정한다(새로고침하면 사라짐).

## 커리큘럼 관리 폼 (v64)
3구역 카드(`.cl-section`) + `.cl-field` 라벨·필수/선택 태그. 입력창 id는 그대로이고 `clToggleMulti()`만
래퍼(`#clTypeField`/`#clUrlField`)를 토글한다.


## 화면 정리 (v105)
- **학생 «지금 할 활동» 카드**: `renderPortal()`이 `lessonDone` 정의 직후 `renderNextActivity_(lessons, doneIds, lessonDone)`를 부른다. 교육과정 순서(`lessons`, 이미 담당 트랙 필터링됨)에서 `lessonDone`이 거짓이고 첫 미완료 활동에 `lessonActivityUrl`이 있는 차시를 후보로 모아 **가장 최근(순서상 마지막) 후보**를 고른다(v119 — 전엔 첫 후보라 1학기 복습이 떠 있었다). 앞선 후보 수는 `#nextSub`에 «밀린 차시 N개 더 있어요 · 아래 연표에서 단원을 펼쳐 찾아요»로 보이고, 0이면 숨긴다(단위는 차시: 활동 2개짜리 차시도 1로 센다). 차시 완료 판정은 AND 조건 그대로(절대 규칙 10)이고 새 판정을 만들지 않는다. 링크는 module이면 `withStudentParams`(미리보기면 `&preview=1`), 아니면 `ensureUrlScheme_`. 첫 미완료 활동은 앞 활동이 끝난 상태라 순차 잠금에 걸리지 않는다. 읽기 전용이라 `PREVIEW_MODE` 분기 없음.
- **«그 밖의 기록» 머리글(v119)**: `#otherHead`는 `renderFeedbackInbox` 직후 `#feedbackInboxCard`(JS가 display만 바꿈)가 숨겨졌으면 `display:none`(v159에서 `#gradeCard`를 지워 카드가 하나만 남음).
- **교사 커리큘럼 관리 «제출 N건»(v120)**: `clLessonSubmitInfo_(l)`이 활동 id(활동목록JSON 또는 단일 id)를 모아 `ROWS.gameName`과 대조한다. URL이 있는 진행중 항목이 0건이면 `.cl-warn` «⚠ 제출 0건» — 웹앱 `GAME_NAME`과 커리큘럼 id가 다른 사고를 바로 보이게(아직 수업 전인 차시도 0건으로 뜨므로 툴팁에 안내, v121). `?token=` 기본 GET은 교사 구분 없이 전체 행이라 담당 반 밖 활동도 정상 집계된다.
- **행 번호 action의 신원 동봉(v122)**: 삭제·AI 검토·AI 수정·의심 검토·답변·체크인 문항 삭제는 `row` 외에 학번·게임명(`dashRowIdent_`) 또는 차시id를 보낸다. 백엔드 v104의 `rowMatches_`가 거절하면 토스트에 서버 메시지("그 사이 기록이 바뀌어…")가 뜨므로 새로고침 뒤 다시 한다.
- **접힘 기억**: `dashFoldInit_(el)` — `<details data-fold="이름">`을 localStorage `dash_fold_이름`('1'=펼침)에 맞추고 토글 때 저장한다. 기본 접힘. 다시 그려지는 박스(`#suspectBox`)는 그릴 때마다 호출한다. 새 접기 UI는 이 헬퍼를 쓴다.
- **교사 질문함**: v123에서 학생별 묶음으로 바뀌었다 — `dashQuestionGroups_()`가 질문(`QUESTIONS`)과 개인 메시지(`MESSAGES`)를 학번으로 모아 `<details class="dq-student">` 한 장에 시간순으로 그린다(시트는 그대로 둘). 대기 = 답 안 한 질문 + 마지막 메시지가 학생 것. 펼침은 학번별 `DQ_OPEN_STATE`, «답변 수정» 접기는 행 번호별 `DQ_EDIT_OPEN`. (v105의 `.dq-item`·`.dq-done`·`DQ_DONE_OPEN`은 없어졌다.)
- **탐구포인트 «최근 지급 5건»**: 백엔드가 지급을 `gameName='발표_<유형>'`(유형 없음은 `발표_기타`), 11열 수준(`성취수준`), 22열 점수(`탐구포인트(발표)`), `choiceSummary`=사유 행으로 쓴다(`grantPresentationPointPost_`). `mode=` 교사 기본 GET의 `ROWS`에서 그대로 읽으므로 새 요청이 없다. `switchDashTab('points')`가 매번 다시 그린다. (v144) 줄마다 «수정»으로 유형·수준(점수)을 고친다(`updatePresentationPoint`, 사유는 안 고침). 학생을 검색해 고르면 최근 5건 대신 그 학생의 지급 내역 전부가 보인다.
- **성적관리**(v188에 다시 짬): 맨 위 «2학년/3학년» 고르기(`GRADES_YEAR`, localStorage `dash_grades_year`, 처음엔 2학년) → «지금 할 일» 한 줄(`gradesRenderTodo_`: 미응시 N명·M건, 재확인 대기, 이상 있음(확인 전), 안 누름, 학기말 공개 상태 — 누르면 그 자리로) → 미응시자 카드(`perfMissingRender_`, `mode=perfMissing`을 현황과 같이 읽어 반별 표로 바로) → 접힌 묶음 «학기말 성적»(`#semFold`, 학생 표는 그 안 «학생 표 보기»를 누를 때만) · «점수 확인 현황»(`#perfFold`, «학생별 점수·조정»도 접힘) → «설명 보기» 하나. 데이터는 전 학년을 받고 화면만 학년으로 거른다(학기말 합계 계산·모둠 탭은 그대로). `dashLoadPerfStatus_()`는 불러오기만, 그리기는 `gradesRenderAll_()`. 점수 조정·확인 완료 뒤엔 `gradesSyncAfterEdit_()`가 할 일 숫자·학기말 합계를 맞춘다. 옛 `.perf-bansum` 칩(v105)과 미응시자 팝업(v175)은 v188에서 뺐다(`perfMissingOpen_`은 다시 읽고 카드로 가는 이름만 남음). 응답 = `r.response`가 비지 않음(재확인 대기 포함).

## 문화사 팀 탭 (v142)
- 대시보드 «👥 모둠·팀» 탭의 «🏺 문화사 발굴단»(`js/09-dash-culture.js`, v146에 합침) — 3학년 문화사 웹앱 `culture-dig`(유물 발굴·박물관 방탈출)의 팀 뽑기·결산. 수능 던전 기숙사와 별개 팀(붓·곡괭이·돋보기·나침반 발굴단).
- ① 팀 뽑기: 반 번호는 `config.js` `BAN_NUMS`(화면에서 고칠 수 있음, 50번까지), 지망은 `ROWS`의 `문화사_팀테스트` 기록 `choicesJson.ranking`. culture-dig `logic.js`의 `drawTeams`(인원 차이 ≤1, 1지망 수 최우선). «확정»하면 백엔드 `cultureTeamsSave`(시트 `문화사팀`, 이미 저장된 반은 확인 창 뒤 `overwrite:true`).
- ② 결산: `ROWS`의 `문화사_유물발굴`·`문화사_박물관방탈출` 학생별 마지막 제출 `choicesJson.score.score`(방탈출은 `escaped`도) → `teamResults`(평균 분모 = 출석자 전원, 미제출 0점) → 순위 포인트 40/30/20/10 + 전원 제출·전원 탈출 +5. 결석 번호 칩을 누르면 시트에 저장(누르기 직전에 최신 명단을 다시 읽음, 저장 중엔 잠김).
- 백엔드 재배포 전(옛 백엔드)에는 «백엔드에 문화사 팀 기능이 아직 없어요»가 뜬다. 계산 파일(`logic.js`)을 못 불러오면 «새로고침»이 다시 시도한다.

## 나의 역사책 연말정산 (v209)
`recap.html` + `recap.css` + `js/recap-core.js`(계산, node로 시험) · `js/recap-card.js`(canvas 그림) · `js/recap-sample.js`(미리보기용 지어낸 글) · `js/recap.js`(화면·저장). 포털 `index.html`과 `style.css`는 싣지 않는다.
읽기는 `mode=student`(본인 글)와 `mode=curriculum`(제목, 실패해도 열림). 저장은 기본 제출(`gameName` `역사책_연말정산`, G열 = 읽는 글, H열 = `{recap:{…}}`)이고 같은 내용은 같은 `clientId`라 한 행만 남는다. 고친 내용은 새 행으로 쌓이고 마지막 것을 쓴다.
큰길은 `cover` → `reel`(`C.reel`이 만든 장들, 저절로 넘어감·멈추기·움직임 줄인 기기에서는 안 넘어감) → `book`(비어 있으면 `C.autoPicks`가 세 문장을 싣고 바로 저장). 나머지 화면(`pick`·`title`·`pair`·`scene`·`changed`·`next`)은 책에서 들렀다 돌아온다. 글이 없으면 `reel` 대신 `scene` 한 가지만 묻는다. 자주 나온 낱말(`C.words`)은 형태소 분석 없이 조사만 떼므로, 엉뚱한 말이 보이면 `NOT_WORDS`에 넣는다. 맨 끝 장은 «재미로 보는 글 유형»(`C.typeOf`, v211): 낱말만 세고 저장하지 않는다. 한 유형으로 몰리면 `TYPES`의 `base`를 고친다. 장 사이는 `turn`이 책장처럼 넘긴다.
쓰던 글은 `localStorage` `h26_recap_<학번>`. 저장에 성공하거나 «책 덮기»를 하면 지운다. 서버 기록과 다를 때 무엇을 쓸지는 `choose`.
새 수업 활동은 자동으로 글 목록에 들어온다. 학생 글이 아닌 활동을 만들면 `SKIP_IDS`에, 새 양식 머리말 뒤가 고른 값이면 `DROP_LABELS`에 넣는다.

## 영현쌤 역사 수업 공략집 (v213, 모양 v214, 칸 고르기 v215)
`guide.html` + `guide.css` + `js/guide-data.js`(칸·양식·스테이지 목록, 교사 탭과 같이 씀) + `js/guide.js`(학생 화면) + `js/15-guide-admin.js`(대시보드 «공략집» 탭). 그림 `images/guide/`(gate 표지·map 지도·guide 길잡이), 제목 글꼴 `fonts/guide-title.woff2`(균명조에서 한글 2,350자만 남김. 화면이 정한 제목·수업 목록의 스테이지 이름에만, 학생 글에는 안 씀).
- 화면(v214 «문 너머 월드맵»): `gate`(표지·불러오는 중·오류) → `mapView`(`#book`) → `book_`(왼쪽 장소 그림+차례, 오른쪽 속지). 장소 자리는 `js/guide.js` `PLACE` 한 곳에 있다.
- 백엔드 `87_guidebook.gs`(v210, 시트 `수업공략집`): 학생 `guideMine`·`guideSave`(로그인 세션 필수), 공개 `guidebook`(승인 글의 학년·칸·닉네임·내용만), 교사 `guideAdmin`·`guideJudge`.
- 주소: 포털이 붙이는 `?sid=&name=`이면 쓰기+보기, 없으면 보기만. `#book`은 월드맵, `#book/stage` 등은 그 칸으로 바로 펼친다. `?preview=1`은 견본 글, 저장 없음.
- 칸 고르기(v215): 처음엔 2칸 이상(`need_`), 한 번 낸 뒤엔 1칸 이상, 최대 6칸. 두 칸을 다 쓴 뒤부터 «여기까지만 내기»로 앞 칸들만 낼 수 있다(남은 칸 글은 기기 초안에 남음).
- 상태: 기다림 → 실림 / 돌려줌. 학생이 고치면 기다림으로 내려가 공개에서 빠진다. 교사 화면은 판번호(`rev`)를 같이 보내 읽는 사이 바뀐 글은 싣지 않는다.
- 시즌 = 학년도(3월 시작). 새 학년에는 `STAGES`(수업 목록)를 바꾼다. 3-1~3-4는 쓰기 없음(`GuideData.canWrite`, 백엔드 `classOwnerOf_`).
- 커리큘럼 활동 id는 `역사수업_공략집`. 점검: `tests/webapp-testing/guide_check.js`.

## 역사 수업 돌아보기 설문 (v215)
`survey.html` 한 파일. 포털 로그인과 이어지지 않고 학생이 학번·이름을 직접 쓴다. 저장은 설문 전용 Apps Script(`?s=<배포 ID>`)의 `doPost` `{action:'past'|'submit'}`. 같은 학번은 한 줄에 덮어쓴다. 쓰던 답은 `sessionStorage` `history-survey-2026-2`.
