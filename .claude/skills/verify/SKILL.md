---
name: verify
description: history26 포털을 바꾼 뒤 커밋·PR 전에 «실제로 돌려 보는» 검증. 바꾼 곳에 맞는 시험 파일 → 가짜 응답 화면(mock_check) → PR 본문에 검증 도장. "검증해줘", "verify", "확인하고 PR", index.html·js·style.css·config.js를 고친 뒤 커밋 전에 쓴다. 문서만 바꿨으면 1·2단계는 건너뛴다.
---

# history26 verify (2026-12-19)

본보기는 책장 레포의 verify. 규칙은 `AGENTS.md`, 깨졌던 곳은 `REVIEW.md`가 맡고, 여기서는 돌려 본다. 고치는 곳은 늘 worktree. `<out>`은 스크래치 폴더.

## 0. 준비 (PC마다 한 번 확인)
화면 시험은 Playwright가 필요하다. 설치하지 말고 이미 있는 것을 쓴다. «playwright 모듈을 못 찾음»이 뜨면 npx 캐시에서 찾아 알려 준다(Git Bash).
```
export PW_MODULE="$(cygpath -m "$(ls -d "$LOCALAPPDATA"/npm-cache/_npx/*/node_modules/playwright | head -1)")"
```

## 1. 바꾼 곳에 맞는 시험
`node tests/webapp-testing/<파일> <out>`. 끝 코드 0이어야 한다.

| 바꾼 곳 | 파일 |
|---|---|
| 성적관리 탭 | `grades_check.js` `perf_show_check.js` |
| 수행평가 점수·근거 화면 | `perf_why_check.js` `perf_evidence_title_check.js` `perf_show_check.js` |
| 독서 탭 | `reading_check.js` `reading_score_csv_check.js` |
| 문화사 | `culture_check.js` `culture_mihyun_check.js` |
| 도움 요청 | `help_check.js`, 수업 웹앱 단추까지면 `help_apps_check.js` |
| 저장 다시 시도 | `post_retry_check.js`, `node --test snippets/submit_retry.test.mjs` |
| 로그인·공용 js·`style.css` | 위 전부 |

`mock_check.js`·`reading_check.js`·`help_check.js`는 같은 포트대를 쓰니 한 번에 하나씩 돌린다.

## 2. 가짜 응답 화면 (화면이 바뀌면)
```
node tests/webapp-testing/mock_check.js <out> all
```
- 학생 화면과 교사 대시보드를 폰·태블릿·PC로 찍는다. POST는 전부 가짜라 시트에 안 쓴다. 커리큘럼만 진짜를 읽는다.
- 요약의 `errs`가 모두 «없음»이고 `over`가 0 이하인지 본다. 그림은 직접 연다.

## 3. 검증에서 하지 않는 것
- 진짜 시트에 쓰기. 미리보기가 아닌 학생 화면에서 제출하지 않는다.
- 학생 이름·점수가 보이는 진짜 대시보드 캡처.

## 4. 배포 앞
- 고친 js·css의 `index.html` `?v=`를 올렸나. `config.js?v=`는 HTML 네 개가 같은 번호인가.
- 새 `vNN`이 `CHANGELOG.md`에 이미 쓰인 번호가 아닌가.
- 병합 뒤 배포 주소를 열 때는 `?v=`가 새 번호인지 먼저 본다(10분 캐시).

## 5. 검증 도장 (PR 본문 맨 아래, 늘)
```
검증: 시험 <파일> N/N … · mock_check all 오류 0 · 못 한 것: 교사 토큰 화면, 실제 저장
```
아무것도 안 했으면 `검증: 없음(이유)`.

## 돌려 본 메모
- 2026-12-19 (CHAN, 앱 코드 안 바뀜, 0절 준비 뒤): 1절 표의 시험이 모두 끝 코드 0(grades 34/34 · perf_show 38/38 · perf_why 29/29 · perf_evidence_title 32/32 · culture 36/36 · culture_mihyun 11/11 · post_retry 12/12 · reading·reading_score_csv·help·help_apps·submit_retry 통과) · mock_check all 오류 없음.
- `PW_MODULE` 없이 돌리면 이 PC에서는 시험 여섯과 mock_check가 시작도 못 한다. 시험 실패로 착각하지 않는다.
