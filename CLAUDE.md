# CLAUDE.md — habit-quest

> 슬롯 상태: 사용 중 — habit-quest · 2026-10-27
> 희망 레포 이름: habit-quest
>
> claude.ai/code 클라우드는 GitHub 레포를 만들지 못한다. 그래서 빈 private 레포(슬롯)를 미리 만들어 두고,
> 웹 세션이 하나를 잡아 새 프로젝트로 쓴다. 공통 규칙은 `.claude/rules/공통.md`.

## 목적

하루를 시간 계층(L0 고정 → L1 필수 → L2 이벤트 → L3 희망)으로 쌓고, 습관 하나를 66일 퀘스트로 정착시키는 모바일 우선 PWA.
설계·규칙 요약은 `README.md`, 알림 모듈과의 계약은 `INTERFACE.md`.

## 작업 규칙

- 저장하는 사실은 하루 기록뿐이고 XP·콤보·실드는 `src/domain/progress.ts`가 매번 계산한다. 규칙을 바꾸면 `src/domain/rules.ts`, `progress.ts`, 테스트를 함께 고친다.
- 골드·상자는 `src/domain/economy.ts`, 스킬 보유·응시는 `src/domain/skills.ts`가 같은 방식으로 기록(퀘스트 기록·시험 기록·구매)에서 계산한다.
- 몬스터: 점수·조건은 `src/domain/monster.ts`(하루 기록에서 계산), 진화 성좌는 `src/monster/`(그래프 `graph.ts`, 찍기 규칙 `play.ts`). 저장은 `Monster`의 개체·찍은 별 key뿐. `src/monster/data.json`은 `python3 scripts/monster-data.py <habit-quest-art 폴더>`로 md 정본에서 만든다. 그림은 `src/monster/art.ts` 한 곳(앱에서 고른 그림·zip은 그 기기에만 저장, 고를 때마다 추가, 여러 장이면 개체마다 돌아가며. `public/monster-art/pack.bin`은 잠근 그림 묶음이고 열쇠는 저장소에 두지 않는다 — `src/monster/pack.ts`).
- 화면(2026-12-28~)은 오늘·모음·설정 셋, `src/screens/simple/` + `src/simple.css`(흰 바탕·남색·노랑 하나·할 일 목록만 유리). 질문 2~3개로 추천 루틴(`src/domain/fields.ts`, 답 키는 settings.field)을 고르면 할 일=SideQuest, 다 누르면 습관 DayLog(basic)를 남겨 연속·선물 계산은 그대로. 예전 탭 화면 파일은 남아 있지만 열지 않는다. 화면 글자에 게임 용어(알·몬스터·퀘스트) 쓰지 않는다.
- 초보용 플랜 프리셋은 `src/domain/presets-*.ts`, 근거·출처는 `docs/presets.md`. 운동 기본 세션은 챕터 상한 안이어야 한다 (`presets.test.ts`).
- IndexedDB 스키마(`src/db/schema.ts`)는 서비스워커가 원시 API로 읽는다. 스토어를 바꾸면 버전을 올리고 `src/notify/idb-read.ts`도 확인한다.
- 하루 경계는 04:00 (`DAY_START_HOUR`, `src/notify/dates.ts`의 `DAY_BOUNDARY`와 같아야 한다).
- 안드로이드 앱(APK)은 Capacitor(`android/`, `capacitor.config.ts`), 만드는 법 `docs/android.md`. APK·서명 키·그림 열쇠는 저장소에 넣지 않는다.
- `main`에 push하면 GitHub Pages로 배포된다 (`.github/workflows/deploy.yml`). 검증: `npm test`, `npm run build`.
