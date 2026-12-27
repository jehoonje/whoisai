import { createHash } from "node:crypto";
import { type Saved, harvest, words } from "./brain";
import { TOPICS } from "./content";
import { hasDb, rest, unlearnedRooms, updateRoom } from "./store";
import type { Room } from "./types";

/** 글을 고치면 열쇠도 바뀌어서, 옛 글에 달린 문장이 새 글에 붙지 않는다. */
export const topicKey = (i: number) => createHash("sha1").update(TOPICS[i].text).digest("hex").slice(0, 10);

const g = globalThis as unknown as { __bank?: Map<string, Saved> };
const memory = (g.__bank ??= new Map());
const FIELDS = "select=kind,topic,text,cues,shown,fooled";

async function save(list: Saved[]) {
  if (!list.length) return;
  if (hasDb) return void (await rest("rpc/whoisai_learn", { method: "POST", body: JSON.stringify({ items: list }) }));
  for (const s of list) {
    const k = `${s.kind}|${s.topic}|${s.text}`;
    const old = memory.get(k);
    memory.set(k, old ? { ...s, shown: old.shown + s.shown, fooled: old.fooled + s.fooled } : s);
  }
}

/** 이 글에 달렸던 댓글 */
export async function savedComments(room: Room, round: number): Promise<Saved[]> {
  const topic = topicKey(room.topics[round]);
  if (!hasDb) return [...memory.values()].filter((s) => s.kind === "comment" && s.topic === topic);
  return rest(`whoisai_lines?kind=eq.comment&topic=eq.${topic}&${FIELDS}&order=last_seen.desc&limit=300`);
}

/** 이 글에서 나온 수다와, 다른 글이라도 지금 대화와 낱말이 겹치는 수다. 회의 때는 회의 문장. */
export async function savedLines(room: Room, round: number, meeting: boolean): Promise<Saved[]> {
  const topic = topicKey(room.topics[round]);
  const cues = words([...room.messages].sort((a, b) => a.at - b.at).slice(-4).map((m) => m.text).join(" "));
  // 다른 글에서 온 문장은 topic을 비워서 덜 믿는다
  const rank = (list: Saved[]) => list.map((s) => (s.topic === topic ? s : { ...s, topic: "" }));
  if (!hasDb) {
    return rank([...memory.values()].filter((s) => (meeting ? s.kind === "meeting" : s.kind === "chat" && (s.topic === topic || s.cues.some((c: string) => cues.includes(c))))));
  }
  if (meeting) return rest(`whoisai_lines?kind=eq.meeting&${FIELDS}&order=last_seen.desc&limit=200`);
  const same = rest(`whoisai_lines?kind=eq.chat&topic=eq.${topic}&${FIELDS}&order=last_seen.desc&limit=250`);
  const similar = cues.length
    ? rest(`whoisai_lines?kind=eq.chat&topic=neq.${topic}&cues=ov.${encodeURIComponent(`{${cues.join(",")}}`)}&${FIELDS}&order=last_seen.desc&limit=150`)
    : [];
  return rank([...(await same), ...(await similar)]);
}

/** 끝난 방에서 문장을 모은다. 새 방이 생길 때 뒤에서 돌고, 방마다 한 번만 한다. */
export async function learn() {
  for (const id of await unlearnedRooms()) {
    const room = await updateRoom(id, (r) => {
      if (r.learned) return false;
      r.learned = true;
      return true;
    });
    if (room) await save(harvest(room, topicKey));
  }
}
