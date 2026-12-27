import { randomBytes } from "node:crypto";
import { aiComments, aiLines, scriptedComments } from "./ai";
import { PERSONAS, TOPICS, names, pick, shuffle } from "./content";
import { createRoom, getRoom, openRooms, reachedDaily, updateRoom } from "./store";
import type { Ejection, Phase, Player, Room, RoomView } from "./types";

const speed = Number(process.env.GAME_SPEED) || 1; // 테스트할 때 시간을 빨리 돌리는 용도
const LOBBY = 20_000 / speed;
/** 대기 시간 중 자리가 하나씩 차는 시점(비율) */
const ARRIVALS = [0, 0.13, 0.22, 0.38, 0.45, 0.61, 0.74, 0.88];
const ROUNDS = 2;
/** 한 라운드의 순서와 길이(초) */
const STEPS: [Phase, number][] = [
  ["write", 120],
  ["guess", 120],
  ["reveal", 15],
  ["chat", 180],
  ["meeting", 90],
  ["eject", 10],
];
const CYCLE = (STEPS.reduce((sum, [, s]) => sum + s, 0) * 1000) / speed;
const PLAYERS = 8;
/** 모두 일찍 써도 댓글 단계는 이만큼은 이어진다 */
const MIN_WRITE = 60_000 / speed;
/** 마지막 댓글이 채워진 걸 볼 수 있게 잠깐 멈추는 시간 */
const BEAT = 2000 / speed;
const MAX_HUMANS = PLAYERS / 2;
/** 라운드마다 AI를 부르는 최대 횟수 (감별 댓글 1회는 별도) */
const AI_CALLS_PER_ROUND = 28;
const MAX_MESSAGES = 500;
const LOOKS = 10;
/** 24시간 동안 진짜 AI를 쓰는 판 수. 넘으면 준비된 댓글로 진행한다. */
const dailySetting = Number.parseInt(process.env.DAILY_AI_GAMES ?? "", 10);
const DAILY_AI_GAMES = Number.isNaN(dailySetting) ? 30 : dailySetting;

const id = (n = 6) => randomBytes(n).toString("base64url");

/** 라운드 안에서 한 단계가 끝나는 시각 */
function endOf(r: Room, round: number, phase: Phase) {
  let at = r.startAt + round * CYCLE;
  for (const [name, sec] of STEPS) {
    at += (sec * 1000) / speed;
    if (name === phase) break;
  }
  return at;
}

/** 시각만으로 지금 라운드와 단계를 계산한다. */
export function clock(r: Room, now: number): { phase: Phase; round: number; endsAt: number } {
  if (now < r.startAt || !r.sealed) return { phase: "lobby", round: 0, endsAt: r.startAt };
  const round = Math.floor((now - r.startAt) / CYCLE);
  if (round >= ROUNDS || (r.endAt && now >= r.endAt)) return { phase: "result", round: ROUNDS - 1, endsAt: 0 };
  const phase = STEPS.find(([name]) => now < endOf(r, round, name))?.[0] ?? "eject";
  return { phase, round, endsAt: endOf(r, round, phase) };
}

const isOut = (r: Room, playerId: string) => r.ejections.some((e) => e.target === playerId);

const human = (): Player => ({ id: id(), name: "", look: 0, x: 0, y: 0, isAI: false, token: id(18), votes: [], guesses: {} });

export async function join() {
  const me = human();
  for (const roomId of await openRooms(Date.now() + 1500, MAX_HUMANS)) {
    const ok = await updateRoom(roomId, (r) => {
      if (r.sealed || r.startAt < Date.now() + 500 || r.players.length >= MAX_HUMANS) return false;
      r.players.push(me);
      return true;
    });
    if (ok) return { room: roomId, token: me.token! };
  }
  const startAt = Date.now() + LOBBY;
  const room: Room = {
    id: id(9),
    topics: shuffle(TOPICS.map((_, i) => i)).slice(0, ROUNDS),
    startAt,
    sealed: false,
    players: [me],
    messages: [],
    comments: [],
    asked: 0,
    dealt: 0,
    ejections: [],
    nextAiAt: 0,
    aiCalls: 0,
    v: 2,
    paid: !(await reachedDaily(DAILY_AI_GAMES)),
  };
  await createRoom(room);
  return { room: room.id, token: me.token! };
}

/** 대기가 끝나면 빈자리를 AI로 채우고, 이름·외모·자리를 모두 섞는다. */
function seal(r: Room) {
  const total = PLAYERS;
  const personas = shuffle(PERSONAS);
  while (r.players.length < total) {
    r.players.push({
      ...human(),
      token: undefined,
      isAI: true,
      persona: personas[r.players.length % personas.length],
      talk: pick([0.3, 0.7, 1, 1, 1.6]),
    });
  }
  const labels = names(total);
  const looks = shuffle(Array.from({ length: LOOKS }, (_, i) => i));
  const spots = shuffle(Array.from({ length: 10 }, (_, i) => i));
  r.players = shuffle(r.players).map((p, i) => {
    const row = Math.floor(spots[i] / 5);
    const col = spots[i] % 5;
    return {
      ...p,
      name: labels[i],
      look: looks[i],
      x: Math.round(34 + col * 58 + row * 18 + Math.random() * 10),
      y: Math.round(142 + row * 46 + Math.random() * 16),
    };
  });
  r.sealed = true;
  r.nextAiAt = r.startAt + 1500 / speed;
}

/** 회의가 끝난 라운드의 표를 센다. AI는 최근 대화에서 이름이 자주 나온 쪽으로 기운다. */
function resolve(r: Room, round: number): Ejection {
  const end = endOf(r, round, "meeting");
  const alive = r.players.filter((p) => !isOut(r, p.id));
  const talk = r.messages.filter((m) => m.at > endOf(r, round, "chat") && m.at <= end);
  const votes = alive.flatMap((p) => {
    let to = p.votes[round] ?? null;
    if (p.isAI) {
      if (Math.random() < 0.2) to = "skip";
      else {
        const bag = alive
          .filter((o) => o.id !== p.id)
          .flatMap((o) => {
            const short = o.name.split(" ")[1];
            const heat = talk.filter((m) => m.by !== o.id && m.text.includes(short)).length;
            return Array<string>(1 + 2 * heat).fill(o.id);
          });
        to = pick(bag);
      }
    }
    return to ? [{ by: p.id, to }] : [];
  });
  const count = new Map<string, number>();
  for (const v of votes) count.set(v.to, (count.get(v.to) ?? 0) + 1);
  const [first, second] = [...count].sort((a, b) => b[1] - a[1]);
  const tied = !first || first[1] === second?.[1];
  return { target: tied || first[0] === "skip" ? null : first[0], votes };
}

const livingAI = (r: Room) => r.players.filter((p) => p.isAI && !isOut(r, p.id));

/** AI가 빠뜨린 댓글을 준비된 댓글로 채운다. */
function fillComments(r: Room, round: number) {
  const wrote = new Set(r.comments.filter((c) => c.round === round).map((c) => c.by));
  const missing = livingAI(r).filter((p) => !wrote.has(p.id));
  for (const l of scriptedComments(r, round, missing)) r.comments.push({ id: id(), round, at: Date.now(), ...l });
}

/** AI 댓글을 낸 시각을 흩뿌린다. 가장 늦은 AI는 최소 시간이 지난 뒤에 낸다. */
function spreadComments(r: Room, round: number) {
  const begin = r.startAt + round * CYCLE;
  const now = Date.now();
  const mine = shuffle(r.comments.filter((c) => c.round === round && r.players.some((p) => p.isAI && p.id === c.by)));
  mine.forEach((c, i) => {
    const sec = i === 0 ? 60 + Math.random() * 15 : 12 + Math.random() * 50;
    c.at = Math.max(now, begin + (sec * 1000) / speed);
  });
}

/** 댓글을 마감한다. */
function deal(r: Room) {
  fillComments(r, r.dealt++);
}

const living = (r: Room) => r.players.filter((p) => !isOut(r, p.id));
const majority = (r: Room) => Math.floor(living(r).length / 2) + 1;
const agreedNow = (r: Room, round: number) => living(r).filter((p) => p.skip === round && (p.skipAt ?? 0) <= Date.now());

/** 사람이 동의한 비율만큼 AI도 조금 늦게 따라 동의한다. 그래서 과반이 되려면 사람도 과반쯤 동의해야 한다. */
function followAgreement(r: Room, round: number) {
  const people = living(r).filter((p) => !p.isAI);
  const ais = livingAI(r);
  const target = Math.round((ais.length * people.filter((p) => p.skip === round).length) / Math.max(1, people.length));
  const waiting = shuffle(ais.filter((p) => p.skip !== round));
  for (let n = ais.length - waiting.length; n < target; n++) {
    const p = waiting.pop()!;
    p.skip = round;
    p.skipAt = Date.now() + (2000 + Math.random() * 10000) / speed;
  }
}

/** 남아 있는 사람이 모두 할 일을 끝냈으면 시간을 기다리지 않는다. */
function everyoneDone(r: Room): boolean {
  const { phase, round } = clock(r, Date.now());
  const people = r.players.filter((p) => !p.isAI && !isOut(r, p.id));
  if (!people.length) return false;
  if (phase === "write") {
    const comments = r.comments.filter((c) => c.round === round);
    const now = Date.now();
    const begin = r.startAt + round * CYCLE;
    return now >= begin + MIN_WRITE && living(r).every((p) => comments.some((c) => c.by === p.id && c.at <= now - BEAT));
  }
  if (phase === "guess") return people.every((p) => p.guessDone === round);
  if (phase === "chat") return agreedNow(r, round).length >= majority(r);
  if (phase === "meeting") return people.every((p) => p.votes[round]);
  return false;
}

/** 시작 시각을 당겨서 지금 단계를 바로 끝낸다. */
function finishPhase(r: Room) {
  const now = Date.now();
  r.startAt -= clock(r, now).endsAt - now;
  r.messages = r.messages.filter((m) => m.at <= now);
}

/** 화면이 방을 읽을 때마다 불린다. 밀린 진행을 처리하고, AI가 말할 차례면 뒤에서 돌릴 일을 돌려준다. */
export async function advance(roomId: string): Promise<{ room: Room | null; job?: () => Promise<void> }> {
  let room = (await getRoom(roomId))?.state ?? null;
  if (!room) return { room };

  if (everyoneDone(room)) {
    room =
      (await updateRoom(roomId, (r) => {
        if (!everyoneDone(r)) return false;
        finishPhase(r);
        return true;
      })) ?? (await getRoom(roomId))?.state ?? null;
    if (!room) return { room };
  }

  const pending = (r: Room) => {
    const now = Date.now();
    if (!r.sealed) return now >= r.startAt;
    if (r.endAt) return false;
    return (
      (r.dealt < ROUNDS && now >= endOf(r, r.dealt, "write")) ||
      (r.ejections.length < ROUNDS && now >= endOf(r, r.ejections.length, "meeting"))
    );
  };
  if (pending(room)) {
    room =
      (await updateRoom(roomId, (r) => {
        if (!pending(r)) return false;
        if (!r.sealed) seal(r);
        while (pending(r)) {
          if (r.dealt === r.ejections.length) {
            deal(r);
            continue;
          }
          const round = r.ejections.length;
          r.ejections.push(resolve(r, round));
          if (r.players.every((p) => p.isAI || isOut(r, p.id))) r.endAt = endOf(r, round, "eject");
        }
        return true;
      })) ?? (await getRoom(roomId))?.state ?? null;
    if (!room) return { room };
  }

  const asking = (r: Room) => {
    const c = clock(r, Date.now());
    return c.phase === "write" && r.asked <= c.round;
  };
  if (asking(room)) {
    const claimed = await updateRoom(roomId, (r) => {
      if (!asking(r)) return false;
      r.asked = clock(r, Date.now()).round + 1;
      return true;
    });
    return claimed ? { room: claimed, job: () => comment(claimed) } : { room };
  }

  const due = (r: Room) => {
    const now = Date.now();
    const c = clock(r, now);
    const talking = c.phase === "chat" || c.phase === "meeting";
    return talking && now >= r.nextAiAt && now < c.endsAt - 3000 / speed && r.aiCalls < AI_CALLS_PER_ROUND * (c.round + 1);
  };
  if (!due(room)) return { room };
  const claimed = await updateRoom(roomId, (r) => {
    if (!due(r)) return false;
    r.aiCalls++;
    r.nextAiAt = Date.now() + (11000 + Math.random() * 4000) / speed;
    return true;
  });
  if (!claimed) return { room };
  return { room: claimed, job: () => speak(claimed) };
}

async function comment(snapshot: Room) {
  const round = snapshot.asked - 1;
  const lines = await aiComments(snapshot, round, livingAI(snapshot));
  await updateRoom(snapshot.id, (r) => {
    if (r.dealt > round) return false; // 이미 마감됐다
    for (const l of lines) {
      if (r.comments.some((c) => c.round === round && c.by === l.by)) continue;
      r.comments.push({ id: id(), round, at: 0, ...l });
    }
    fillComments(r, round);
    spreadComments(r, round);
    return true;
  });
}

async function speak(snapshot: Room) {
  const c = clock(snapshot, Date.now());
  const lines = await aiLines(snapshot, { round: c.round, meeting: c.phase === "meeting" });
  await updateRoom(snapshot.id, (r) => {
    const now = clock(r, Date.now());
    if (now.phase !== c.phase || now.round !== c.round) return false; // 그새 다음 단계로 넘어갔다
    // 가끔은 AI가 먼저 동의해서, 처음 누른 쪽이 꼭 사람은 아니게 한다
    const eager = r.players.find((p) => p.id === lines[0]?.by);
    if (now.phase === "chat" && eager && Math.random() < 0.1 && livingAI(r).filter((p) => p.skip === now.round).length < 2) {
      eager.skip = now.round;
      eager.skipAt = Date.now() + 3000 / speed;
    }
    // 읽을 틈이 있게 앞말과 4.5초 이상 띄운다. 첫 마디는 최소 1.5초만 기다린다.
    let last = Math.max(0, ...r.messages.map((m) => m.at));
    for (const l of lines) {
      if (r.messages.some((m) => m.by === l.by && m.text === l.text)) continue;
      const gap = 4500 + Math.random() * 2500 + l.text.length * 50;
      const at = Math.max(Date.now() + (1500 + Math.random() * 1500) / speed, last + gap / speed);
      last = at;
      r.nextAiAt = Math.max(r.nextAiAt, at + 1500 / speed);
      if (at < now.endsAt) r.messages.push({ id: id(), by: l.by, text: l.text, at, round: now.round, phase: now.phase });
    }
    return true;
  });
}

const seat = (r: Room, token: string) => (token ? r.players.find((p) => p.token === token) : undefined);

export function view(r: Room, token: string): RoomView | null {
  const me = seat(r, token);
  if (!me) return null;
  const now = Date.now();
  const { phase, round, endsAt } = clock(r, now);
  const people = new Set(r.players.filter((p) => !p.isAI).map((p) => p.id));
  const post = TOPICS[r.topics[round]];
  return {
    phase,
    round,
    rounds: ROUNDS,
    now,
    endsAt,
    me: me.id,
    seats: Math.max(r.players.length, ARRIVALS.filter((a) => now >= r.startAt - LOBBY * (1 - a)).length),
    post: { author: post.author, text: post.text },
    // 대기 중에는 목록을 숨긴다. 보이면 먼저 들어온 쪽이 사람인 게 드러난다.
    players:
      phase === "lobby"
        ? []
        : r.players.map(({ id, name, look, x, y, isAI }) => ({
            id, name, look, x, y,
            out: isOut(r, id) ? (isAI ? "ai" : "human") : null,
          })),
    messages: r.messages
      .filter((m) => m.at <= now)
      .sort((a, b) => a.at - b.at)
      .map(({ id, by, text, at }) => ({ id, by, text, at })),
    myVote: me.votes[round] ?? null,
    agreed: phase === "chat" ? agreedNow(r, round).map((p) => p.id) : [],
    agreeNeed: majority(r),
    myGuessDone: me.guessDone === round,
    myComment: r.comments.find((c) => c.round === round && c.by === me.id)?.text ?? null,
    wrote: r.comments.filter((c) => c.round === round && c.at <= now).length,
    comments:
      phase === "lobby" || phase === "write"
        ? []
        : r.comments
            .filter((c) => c.round === round)
            .sort((a, b) => (a.id < b.id ? -1 : 1))
            .map((c) => {
              const human = people.has(c.by);
              return {
                id: c.id,
                text: c.text,
                mine: c.by === me.id,
                guess: me.guesses[c.id] ?? null,
                ...(phase !== "guess" && {
                  human,
                  fooled: r.players.filter((p) => c.id in p.guesses && p.guesses[c.id] !== human).length,
                }),
              };
            }),
    ...(phase === "eject" && { ejection: r.ejections[round] }),
    ...(phase === "result" && {
      result: {
        humans: [...people],
        found: [...new Set(me.votes.filter((v): v is string => !!v && people.has(v)))],
        survived: !isOut(r, me.id),
        quiz: {
          humans: r.comments.filter((c) => people.has(c.by) && c.by !== me.id).length,
          found: r.comments.filter((c) => me.guesses[c.id] && people.has(c.by)).length,
          wrong: r.comments.filter((c) => me.guesses[c.id] && !people.has(c.by)).length,
        },
      },
    }),
  };
}

const BLOCKED = /https?:|www\.|\.com|\.kr|\d{2,4}[-\s.]?\d{3,4}[-\s.]?\d{4}|[시씨]+[0-9\s]*[발빨벌]|ㅅㅂ|ㅆㅂ|병신|ㅂㅅ|좆|개새끼|느금|섹스|자살/i;

const tidy = (raw: unknown, max = 80) => (typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, max) : "");
const problem = (text: string) =>
  !text ? "내용을 입력해 주세요" : BLOCKED.test(text) ? "욕설, 링크, 전화번호는 보낼 수 없어요" : null;

/** 감별용 댓글 제출 */
export async function write(roomId: string, token: string, raw: unknown): Promise<string | null> {
  const text = tidy(raw, 150);
  if (problem(text)) return problem(text);
  let error: string | null = "댓글 시간이 끝났어요";
  await updateRoom(roomId, (r) => {
    const me = seat(r, token);
    const { phase, round } = clock(r, Date.now());
    if (!me || isOut(r, me.id) || phase !== "write" || r.dealt > round) return false;
    if (r.comments.some((c) => c.round === round && c.by === me.id)) return false;
    r.comments.push({ id: id(), round, by: me.id, text, at: Date.now() });
    error = null;
    return true;
  });
  return error;
}

/** 감별 답안. 마감 전까지 몇 번이든 통째로 바꿀 수 있다. */
export async function guess(roomId: string, token: string, raw: unknown, done: boolean): Promise<string | null> {
  if (!raw || typeof raw !== "object") return "잘못된 요청";
  const answers = raw as Record<string, unknown>;
  let error: string | null = "감별 시간이 끝났어요";
  await updateRoom(roomId, (r) => {
    const me = seat(r, token);
    const { phase, round } = clock(r, Date.now());
    if (me?.guessDone === round) error = null; // 제출 뒤에 늦게 도착한 선택은 조용히 버린다
    if (!me || phase !== "guess" || me.guessDone === round) return false;
    for (const c of r.comments) {
      const a = Object.hasOwn(answers, c.id) ? answers[c.id] : undefined;
      if (c.round === round && c.by !== me.id && typeof a === "boolean") me.guesses[c.id] = a;
    }
    if (done) me.guessDone = round;
    error = null;
    return true;
  });
  return error;
}

export async function say(roomId: string, token: string, raw: unknown): Promise<string | null> {
  const text = tidy(raw);
  if (problem(text)) return problem(text);
  let error: string | null = "지금은 말할 수 없어요";
  await updateRoom(roomId, (r) => {
    const me = seat(r, token);
    const now = Date.now();
    const { phase } = clock(r, now);
    if (!me || isOut(r, me.id) || (phase !== "chat" && phase !== "meeting") || r.messages.length >= MAX_MESSAGES) return false;
    if (now - (me.lastAt ?? 0) < 1200) {
      error = "조금만 천천히 보내주세요";
      return false;
    }
    error = null;
    me.lastAt = now;
    r.messages.push({ id: id(), by: me.id, text, at: now, round: clock(r, now).round, phase });
    // 말을 걸었는데 한참 조용하면 어색하니 AI 차례를 당긴다
    if (!r.messages.some((m) => m.at > now)) r.nextAiAt = Math.min(r.nextAiAt, now + 1200);
    return true;
  });
  return error;
}

/** 수다를 끝내고 회의로 넘어가기 */
export async function skip(roomId: string, token: string): Promise<string | null> {
  await updateRoom(roomId, (r) => {
    const me = seat(r, token);
    const { phase, round } = clock(r, Date.now());
    if (!me || isOut(r, me.id) || phase !== "chat" || me.skip === round) return false;
    me.skip = round;
    followAgreement(r, round);
    return true;
  });
  return null;
}

export async function vote(roomId: string, token: string, to: unknown): Promise<string | null> {
  let error: string | null = "지금은 투표할 수 없어요";
  await updateRoom(roomId, (r) => {
    const me = seat(r, token);
    const { phase, round } = clock(r, Date.now());
    if (!me || isOut(r, me.id) || phase !== "meeting" || me.votes[round]) return false;
    const valid = to === "skip" || r.players.some((p) => p.id === to && p !== me && !isOut(r, p.id));
    if (!valid) return false;
    while (me.votes.length < round) me.votes.push(null);
    me.votes[round] = to as string;
    error = null;
    return true;
  });
  return error;
}
