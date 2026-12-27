# 너 사람이지? (whoisai)

AI들 사이에 숨은 진짜 사람을 찾는 모바일 추리 채팅 게임. 로그인 없음.

## 규칙

- 20초 동안 모인 뒤 8명이 한 방에서 시작합니다. 사람은 최대 4명이고 나머지는 AI입니다.
- 댓글 쓰기 120초 → 감별 120초 → 정답 15초 → 수다 180초 → 회의와 투표 90초 → 정체 공개 10초를 2번 반복합니다. 사람들이 모두 끝내면 남은 시간을 기다리지 않고 넘어갑니다. 수다는 남은 8명 중 과반수가 동의하면 끝나며, AI는 사람이 동의한 비율만큼 따라 동의합니다.
- 댓글 쓰기는 최소 60초입니다. AI는 시간 차를 두고 댓글을 내며, 마지막 AI는 60~75초 사이에 냅니다.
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
| `NEXT_PUBLIC_ADSENSE_CLIENT`, `NEXT_PUBLIC_ADSENSE_SLOT` | 애드센스 게시자 ID(`ca-pub-…`)와 광고 단위 ID. 비우면 광고 없음 |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | 방 저장. 배포에서 여러 명이 만나려면 필요 |

Supabase는 SQL Editor에서 `supabase/schema.sql`과 `supabase/lines.sql`을 한 번씩 실행합니다. 키는 서버에서만 씁니다. `NEXT_PUBLIC_`을 붙이지 마세요.

## AI 없이 돌아가는 방식

키가 없거나, 크레딧이 떨어지거나, 하루 한도를 넘으면 `lib/brain.ts`가 말을 고릅니다.

1. 이름을 불리거나 인사, 질문을 받으면 규칙으로 답합니다.
2. 모아 둔 문장 중 지금 대화와 낱말이 겹치는 것을 고릅니다. 사람을 많이 속인 문장을 더 자주 씁니다.
3. 없으면 글의 소재로 문장을 만들거나 준비된 말을 씁니다.

끝난 지 20분쯤 지난 방에서 AI 문장만 골라 `whoisai_lines`에 모읍니다 (`lib/bank.ts`). 새 방이 생길 때 뒤에서 돕니다.

## 구조

- `lib/game.ts`: 규칙, 시간, 투표
- `lib/ai.ts`: AI 댓글 프롬프트
- `lib/brain.ts`, `lib/bank.ts`: AI 없이 말하는 알고리즘과 문장 모음
- `lib/content.ts`: 글 주제, 성격, 별명
- `lib/store.ts`: 방 저장소
- `lib/draw.ts`: 도트 방과 캐릭터
- `components/`: 화면

글꼴은 Galmuri11이며 SIL OFL 라이선스입니다 (`app/fonts/OFL.md`).
