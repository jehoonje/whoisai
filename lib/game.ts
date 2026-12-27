import { randomBytes } from "node:crypto";
import { aiLines } from "./ai";
import { PERSONAS, TOPICS, names, pick, shuffle } from "./content";
import { createRoom, getRoom, openRooms, updateRoom } from "./store";
import type { Ejection, Phase, Player, Room, RoomView } from "./types";

const speed = Number(process.env.GAME_SPEED) || 1; // 테스트할 때 시간을 빨리 돌리는 용도
const LOBBY = 10_000 / speed;
const CHAT = 50_000 / speed;
const MEETING = 35_000 / speed;
const EJECT = 7_000 / speed;
const CYCLE = CHAT + MEETING + EJECT;
const ROUNDS = 3;
const MAX_HUMANS = 5;
const MAX_AI_CALLS = 30;
const MAX_MESSAGES = 300;
const LOOKS = 10;

const id = (n = 6) => randomBytes(n).toString("base64url");

/** 시각만으로 지금 라운드와 단계를 계산한다. */
export function clock(r: Room, now: number): { phase: Phase; round: number; endsAt: number } {
  if (now < r.startAt || !r.sealed) return { phase: "lobby", round: 0, endsAt: r.startAt };
  const round = Math.floor((now - r.startAt) / CYCLE);
  if (round >= ROUNDS || (r.endAt && now >= r.endAt)) return { phase: "result", round: ROUNDS - 1, endsAt: 0 };
  const begin = r.startAt + round * CYCLE;
  if (now < begin + CHAT) return { phase: "chat", round, endsAt: begin + CHAT };
  if (now < begin + CHAT + MEETING) return { phase: "meeting", round, endsAt: begin + CHAT + MEETING };
  return { phase: "eject", round, endsAt: begin + CYCLE };
}

const meetingEnd = (r: Room, round: number) => r.startAt + round * CYCLE + CHAT + MEETING;
const isOut = (r: Room, playerId: string) => r.ejections.some((e) => e.target === playerId);

const human = (): Player => ({ id: id(), name: "", look: 0, x: 0, y: 0, isAI: false, token: id(18), votes: [] });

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
    ejections: [],
    nextAiAt: 0,
    aiCalls: 0,
  };
  await createRoom(room);
  return { room: room.id, token: me.token! };
}

/** 대기가 끝나면 빈자리를 AI로 채우고, 이름·외모·자리를 모두 섞는다. */
function seal(r: Room) {
  // 사람이 4~5명이면 정확히 반반. 그보다 적으면 8명이 되도록 AI로 채운다.
  const total = Math.max(8, r.players.length * 2);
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
  const end = meetingEnd(r, round);
  const alive = r.players.filter((p) => !isOut(r, p.id));
  const talk = r.messages.filter((m) => m.at > end - MEETING && m.at <= end);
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

/** 화면이 방을 읽을 때마다 불린다. 밀린 진행을 처리하고, AI가 말할 차례면 뒤에서 돌릴 일을 돌려준다. */
export async function advance(roomId: string): Promise<{ room: Room | null; job?: () => Promise<void> }> {
  let room = (await getRoom(roomId))?.state ?? null;
  if (!room) return { room };

  const pending = (r: Room) => {
    const now = Date.now();
    if (!r.sealed) return now >= r.startAt;
    return !r.endAt && r.ejections.length < ROUNDS && now >= meetingEnd(r, r.ejections.length);
  };
  if (pending(room)) {
    room =
      (await updateRoom(roomId, (r) => {
        if (!pending(r)) return false;
        if (!r.sealed) seal(r);
        while (pending(r)) {
          r.ejections.push(resolve(r, r.ejections.length));
          if (r.players.every((p) => p.isAI || isOut(r, p.id))) r.endAt = meetingEnd(r, r.ejections.length - 1) + EJECT;
        }
        return true;
      })) ?? (await getRoom(roomId))?.state ?? null;
    if (!room) return { room };
  }

  const due = (r: Room) => {
    const now = Date.now();
    const c = clock(r, now);
    const talking = c.phase === "chat" || c.phase === "meeting";
    return talking && now >= r.nextAiAt && now < c.endsAt - 3000 / speed && r.aiCalls < MAX_AI_CALLS;
  };
  if (!due(room)) return { room };
  const claimed = await updateRoom(roomId, (r) => {
    if (!due(r)) return false;
    r.aiCalls++;
    r.nextAiAt = Date.now() + (6500 + Math.random() * 4000) / speed;
    return true;
  });
  if (!claimed) return { room };
  return { room: claimed, job: () => speak(claimed) };
}

async function speak(snapshot: Room) {
  const c = clock(snapshot, Date.now());
  const lines = await aiLines(snapshot, { round: c.round, meeting: c.phase === "meeting" });
  await updateRoom(snapshot.id, (r) => {
    let at = Date.now();
    for (const l of lines) {
      at += (900 + Math.random() * 1800 + l.text.length * 70) / speed; // 타자 치는 시간
      if (at < c.endsAt) r.messages.push({ id: id(), by: l.by, text: l.text, at });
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
    post: { author: post.author, text: post.text },
    // 대기 중에는 목록을 숨긴다. 보이면 먼저 들어온 쪽이 사람인 게 드러난다.
    players:
      phase === "lobby"
        ? []
        : r.players.map(({ id, name, look, x, y, isAI }) => ({
            id, name, look, x, y,
            out: isOut(r, id) ? (isAI ? "ai" : "human") : null,
          })),
    messages: r.messages.filter((m) => m.at <= now).sort((a, b) => a.at - b.at),
    myVote: me.votes[round] ?? null,
    ...(phase === "eject" && { ejection: r.ejections[round] }),
    ...(phase === "result" && {
      result: {
        humans: [...people],
        found: [...new Set(me.votes.filter((v): v is string => !!v && people.has(v)))],
        survived: !isOut(r, me.id),
      },
    }),
  };
}

const BLOCKED = /https?:|www\.|\.com|\.kr|\d{2,4}[-\s.]?\d{3,4}[-\s.]?\d{4}|[시씨]+[0-9\s]*[발빨벌]|ㅅㅂ|ㅆㅂ|병신|ㅂㅅ|좆|개새끼|느금|섹스|자살/i;

export async function say(roomId: string, token: string, raw: unknown): Promise<string | null> {
  const text = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, 80) : "";
  if (!text) return "내용을 입력해 주세요";
  if (BLOCKED.test(text)) return "욕설, 링크, 전화번호는 보낼 수 없어요";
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
    r.messages.push({ id: id(), by: me.id, text, at: now });
    // 말을 걸었는데 한참 조용하면 어색하니 AI 차례를 당긴다
    if (!r.messages.some((m) => m.at > now)) r.nextAiAt = Math.min(r.nextAiAt, now + 1200);
    return true;
  });
  return error;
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
