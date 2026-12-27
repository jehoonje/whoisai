# 너 사람이지? (whoisai)

AI들 사이에 숨은 진짜 사람을 찾는 모바일 추리 채팅 게임. 로그인 없음.

## 규칙

- 10초 동안 모인 뒤 8명이 한 방에서 시작합니다. 사람은 최대 4명이고 나머지는 AI입니다.
- 댓글 쓰기 120초 → 감별 120초 → 정답 15초 → 수다 180초 → 회의와 투표 90초 → 정체 공개 10초를 2번 반복합니다. 사람들이 모두 끝내면 남은 시간을 기다리지 않고 넘어갑니다. 수다는 남은 8명 중 과반수가 동의하면 끝나며, AI는 사람이 동의한 비율만큼 따라 동의합니다.
- 감별에서는 사람이 쓴 것 같은 댓글만 고릅니다. 정답은 "사람이 쓴 댓글"인지만 알려주고, 누가 썼는지는 알려주지 않습니다.
- 최다 득표자가 나갑니다. 동점이거나 기권이 가장 많으면 아무도 나가지 않습니다.
- AI도 투표하며, 회의에서 이름이 자주 나온 쪽으로 기웁니다.

## 실행

```bash
npm install
npm run dev
```

환경 변수 없이도 준비된 댓글과 서버 메모리로 돌아갑니다. `GAME_SPEED=4 npm run dev`로 시간을 4배 빠르게 돌릴 수 있습니다.

## 배포에 필요한 환경 변수

| 이름 | 용도 |
| --- | --- |
| `GEMINI_API_KEY` 또는 `ANTHROPIC_API_KEY` | AI 댓글 생성. 둘 다 있으면 Gemini, 없으면 준비된 댓글 사용 |
| `AI_MODEL` | 기본값(`gemini-3.1-flash-lite` / `claude-haiku-5-5`) 대신 다른 모델을 쓸 때 |
| `DAILY_AI_GAMES` | 24시간 동안 진짜 AI를 쓰는 판 수. 기본값 30. 넘으면 준비된 댓글 사용 |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | 방 저장. 배포에서 여러 명이 만나려면 필요 |

Supabase는 SQL Editor에서 `supabase/schema.sql`을 한 번 실행합니다. 키는 서버에서만 씁니다. `NEXT_PUBLIC_`을 붙이지 마세요.

## 구조

- `lib/game.ts`: 규칙, 시간, 투표
- `lib/ai.ts`: AI 댓글 프롬프트
- `lib/content.ts`: 글 주제, 성격, 별명
- `lib/store.ts`: 방 저장소
- `lib/draw.ts`: 도트 방과 캐릭터
- `components/`: 화면

글꼴은 Galmuri11이며 SIL OFL 라이선스입니다 (`app/fonts/OFL.md`).
