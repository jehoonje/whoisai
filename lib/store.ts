import type { Room } from "./types";

/**
 * 방 저장소. SUPABASE_URL과 SUPABASE_SECRET_KEY가 있으면 Supabase를,
 * 없으면 서버 메모리를 쓴다. 메모리는 서버가 여러 대면 공유되지 않으므로 개발용이다.
 */
const DAY = 24 * 60 * 60 * 1000;
type Row = { version: number; state: Room };

const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
const key = process.env.SUPABASE_SECRET_KEY;

const g = globalThis as unknown as { __rooms?: Map<string, string> };
const memory = (g.__rooms ??= new Map());

export const hasDb = !!(url && key);

export async function rest(path: string, init: RequestInit = {}) {
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: {
      apikey: key!,
      ...(key!.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}),
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  const body = await res.text();
  return body ? JSON.parse(body) : null;
}

const humans = (r: Room) => r.players.filter((p) => !p.isAI).length;
const columns = (r: Room, version: number) => ({
  id: r.id,
  version,
  state: r,
  start_at: r.startAt,
  humans: humans(r),
});

export async function getRoom(id: string): Promise<Row | null> {
  if (url && key) {
    const rows = await rest(`whoisai_rooms?id=eq.${encodeURIComponent(id)}&select=version,state`);
    return rows[0] ?? null;
  }
  const raw = memory.get(id);
  return raw ? JSON.parse(raw) : null;
}

export async function createRoom(room: Room) {
  const old = Date.now() - DAY; // 하루 한도를 세야 해서 24시간은 남긴다
  if (url && key) {
    await rest(`whoisai_rooms?start_at=lt.${old}`, { method: "DELETE" });
    await rest("whoisai_rooms", { method: "POST", body: JSON.stringify(columns(room, 1)) });
    return;
  }
  for (const [id, raw] of memory) if (JSON.parse(raw).state.startAt < old) memory.delete(id);
  memory.set(room.id, JSON.stringify({ version: 1, state: room }));
}

/** 끝났는데 아직 문장을 모으지 않은 방. 한 판은 길어야 18분이라 20분 지난 방만 본다. */
export async function unlearnedRooms(): Promise<string[]> {
  const ended = Date.now() - (Number(process.env.LEARN_AFTER_MS) || 20 * 60 * 1000);
  if (url && key) {
    const rows = await rest(`whoisai_rooms?start_at=lt.${ended}&state->>v=eq.2&state->>learned=is.null&select=id&order=start_at.asc&limit=5`);
    return rows.map((r: { id: string }) => r.id);
  }
  return [...memory.values()]
    .map((raw) => (JSON.parse(raw) as Row).state)
    .filter((r) => r.startAt < ended && r.v === 2 && !r.learned)
    .map((r) => r.id);
}

/** 최근 24시간 동안 만든 방이 limit개에 닿았는지 */
export async function reachedDaily(limit: number): Promise<boolean> {
  if (limit <= 0) return true;
  const since = Date.now() - DAY;
  if (url && key) return (await rest(`whoisai_rooms?start_at=gt.${since}&select=id&limit=${limit}`)).length >= limit;
  return [...memory.values()].filter((raw) => JSON.parse(raw).state.startAt > since).length >= limit;
}

export async function openRooms(after: number, maxHumans: number): Promise<string[]> {
  if (url && key) {
    const rows = await rest(`whoisai_rooms?start_at=gt.${after}&humans=lt.${maxHumans}&select=id&order=start_at.asc&limit=5`);
    return rows.map((r: { id: string }) => r.id);
  }
  return [...memory.values()]
    .map((raw) => (JSON.parse(raw) as Row).state)
    .filter((r) => r.startAt > after && humans(r) < maxHumans)
    .map((r) => r.id);
}

/** 읽은 뒤 바뀌지 않았을 때만 저장하고, 바뀌었으면 다시 읽어 재시도한다. change가 false면 저장하지 않는다. */
export async function updateRoom(id: string, change: (r: Room) => boolean): Promise<Room | null> {
  for (let i = 0; i < 8; i++) {
    const row = await getRoom(id);
    if (!row || !change(row.state)) return null;
    const next = row.version + 1;
    if (url && key) {
      const saved = await rest(`whoisai_rooms?id=eq.${encodeURIComponent(id)}&version=eq.${row.version}`, {
        method: "PATCH",
        body: JSON.stringify(columns(row.state, next)),
      });
      if (saved.length) return row.state;
    } else {
      const current = memory.get(id);
      if (current && JSON.parse(current).version === row.version) {
        memory.set(id, JSON.stringify({ version: next, state: row.state }));
        return row.state;
      }
    }
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 80));
  }
  throw new Error("방이 너무 바빠서 저장하지 못했습니다");
}
