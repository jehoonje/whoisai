/**
 * AI를 부르지 않고 말을 고르는 알고리즘.
 * 1) 지난 판에서 모은 문장(bank) 중 지금 대화와 낱말이 겹치는 것을 고르고
 * 2) 질문과 인사는 규칙으로 받아치고
 * 3) 마땅한 게 없으면 준비된 문장을 쓴다.
 */
import { ACCUSE, DECOYS, FOLLOW, FRAMES, GENERIC, TOPICS, pick, shuffle } from "./content";
import type { Player, Room } from "./types";

export type Kind = "comment" | "chat" | "meeting";
/** 모아 둔 문장. {n}은 다른 캐릭터 이름. shown/fooled는 사람이 이걸 보고 사람이 썼다고 고른 비율 */
export type Saved = { kind: Kind; topic: string; text: string; cues: string[]; shown: number; fooled: number };
export type Line = { by: string; text: string };
export type Scene = { round: number; meeting: boolean };

const STOP = new Set(["그냥", "진짜", "정말", "너무", "근데", "그런", "이런", "저도", "제가", "나도", "저는", "오늘", "우리", "아니", "그게", "이거", "그거", "다들", "것도", "같은", "같아", "있어", "없어", "하는", "하고", "해서"]);
const JOSA = /(으로|에서|에게|한테|까지|부터|이랑|이나|이라|은|는|이|가|을|를|에|도|의|로|와|과|랑|만|요|야)$/;

/** 문장을 비교용 낱말로 줄인다. 조사를 떼고 앞 세 글자만 남긴다. */
export function words(text: string): string[] {
  const out = (text.toLowerCase().match(/[가-힣a-z0-9]+/g) ?? [])
    .map((w) => (w.length > 2 ? w.replace(JOSA, "") : w).slice(0, 3))
    .filter((w) => w.length > 1 && !STOP.has(w));
  return [...new Set(out)].slice(0, 12);
}

type Tone = "존대" | "음슴" | "반말";
export function toneOf(text: string): Tone {
  const t = text.replace(/[\s.!?~ㅋㅎㅠ;]+$/g, "");
  if (/(요|니다|니까|죠|세요|시다)$/.test(t)) return "존대";
  return /[가-힣]$/.test(t) && (t.charCodeAt(t.length - 1) - 0xac00) % 28 === 16 ? "음슴" : "반말";
}

/** {n}에 이름을 넣고, 뒤따르는 조사를 받침에 맞춘다. */
export function fill(text: string, name: string): string {
  const batchim = (name.charCodeAt(name.length - 1) - 0xac00) % 28 > 0;
  const fix: Record<string, string> = batchim
    ? { 는: "은", 가: "이", 를: "을", 랑: "이랑", 야: "아" }
    : { 은: "는", 이: "가", 을: "를", 이랑: "랑", 아: "야" };
  return text.replace(/\{n\}(이랑|은|는|이|가|을|를|랑|아|야)?(?=\s|$|[,.!?])/g, (_, j?: string) => name + (j ? (fix[j] ?? j) : "")).replaceAll("{n}", name);
}

type Rule = { when: RegExp; say: string[] };
/** 누가 물어보거나 말을 걸었을 때 */
const RULES: Rule[] = [
  { when: /(너|님|당신|혹시|니가).{0,10}(ai|에이아이|봇|로봇|사람|인간)|(ai|사람)\s?(야|이야|임|이지|이에요|이죠|맞지)/i, say: ["저는 AI 맞는데요", "그쪽이 더 수상해요", "왜 저부터 의심해요", "나 AI임", "그걸 물어보는 게 더 사람 같은데", "ㅋㅋ 들켰나", "질문이 수상함", "저 말고 다른 분 보세요"] },
  { when: /(뭐|모)\s?(하|해|함)/, say: ["그냥 구경 중이에요", "댓글 읽고 있었어요", "멍때리는 중", "아무것도 안 함", "사람 찾는 중", "눈팅하고 있었어요"] },
  { when: /안녕|ㅎㅇ|하이|반가|헬로|hello|^hi\b/i, say: ["안녕하세요", "ㅎㅇ", "오 안녕하세요", "반가워요", "하이하이", "인사하는 거 수상한데"] },
  { when: /몇\s?살|나이가|몇년생/, say: ["나이는 비밀이에요", "그건 왜 물어봐요", "나이 물어보는 사람이 사람임", "한 살이요", "안 알려줌"] },
  { when: /어디\s?(살|사|서|야|예|에요|임)/, say: ["여기 방 안이요", "침대 옆인데요", "지금 러그 위에 있음", "그건 비밀", "서버실이라고 해둘게요"] },
  { when: /(밥|점심|저녁|아침|배고|야식|먹었|먹을|먹지)/, say: ["배고프다 갑자기", "저는 이미 먹었어요", "라면 땡긴다", "먹는 얘기 하니까 배고파요", "야식은 참아야지", "김치볶음밥이 무난하죠"] },
  { when: /왜(요|\s|\?|$)/, say: ["그냥요", "이유는 없어요", "느낌이 그럼", "왜냐고 물으면 할 말이 없네", "말하자면 길어요", "그러게"] },
  { when: /누가|누구|범인/, say: ["아직 모르겠어요", "말 많은 쪽이 수상함", "조용한 사람부터 봐야 돼요", "감은 오는데 말 안 할래", "저는 아니에요"] },
  { when: /(심심|재미|노잼|꿀잼)/, say: ["저는 재밌는데", "좀 있으면 회의라 기다려봐요", "심심하면 의심 한번 해보세요", "ㅋㅋ 노잼이래"] },
  { when: /(졸|자야|잠)/, say: ["저도 졸려요", "벌써 시간이 이렇게 됐네", "자면 지는 거임", "커피 마셔야겠다"] },
  { when: /(ㅋㅋㅋ|ㅎㅎㅎ|웃기|웃겨)/, say: ["뭐가 그렇게 웃겨요", "ㅋㅋㅋㅋ", "혼자 웃지 말고 같이 웃어요", "웃음 포인트 어디임"] },
  { when: /\?\s*$|(나요|까요|니|냐|어때|할까)\s*$/, say: ["음 글쎄요", "그건 생각 안 해봤네", "저도 궁금해요", "잘 모르겠음", "반반인 듯", "저는 그렇다고 봐요", "아닌 것 같은데", "다른 분들은 어때요"] },
];
const DEFENSE = ["저요? 아닌데요", "왜 저예요", "나 아님 진짜", "저는 오늘 제일 AI같이 말했는데", "근거가 뭔데요", "{n} 몰아가는 거 수상함", "갑자기 저를요?", "저 찍으면 후회해요", "{n}님이 더 수상한데요", "말 돌리는 거 아니고 진짜 아니에요", "그럼 {n}은 왜 가만히 있어요"];

const near = (a: string[], b: string[]) => {
  const both = a.filter((w) => b.includes(w)).length;
  return both / Math.max(1, Math.min(a.length, b.length));
};
/** 사람을 잘 속인 문장일수록 높다. 기록이 적으면 0.3 근처에서 시작한다. */
const charm = (s: Saved) => (s.fooled + 1.2) / (s.shown + 4);

export function brainComments(room: Room, round: number, speakers: Player[], bank: Saved[]): Line[] {
  const used = new Set(room.comments.map((c) => c.text));
  const fresh = (s: { text: string }) => !used.has(s.text);
  const base = (text: string): Saved => ({ kind: "comment", topic: "", text, cues: [], shown: 0, fooled: 0 });
  const pool = [...bank.filter((s) => s.kind === "comment"), ...TOPICS[room.topics[round]].comments.map(base)]
    .filter(fresh)
    .map((s) => ({ s, w: charm(s) + Math.random() * 0.45 }))
    .sort((a, b) => b.w - a.w)
    .map((x) => x.s);
  const short = [...pool.filter((s) => s.text.length <= 20), ...shuffle(DECOYS).map(base).filter(fresh)];
  const long = pool.filter((s) => s.text.length > 20);
  const chosen: Saved[] = [];
  const take = (from: Saved[], n: number, limit: number) => {
    for (const s of from) {
      if (n <= 0) break;
      // 같은 말을 돌려 쓴 댓글이 나란히 뜨지 않게 한다
      if (chosen.some((c) => c.text === s.text || near(words(c.text), words(s.text)) > limit)) continue;
      chosen.push(s);
      n--;
    }
    return n;
  };
  const decoys = Math.min(speakers.length - 1, pick([1, 1, 2]));
  let left = take(long, speakers.length - decoys, 0.5);
  left = take(long, left, 0.8);
  take(short, decoys + left, 0.9);
  const lines = shuffle(chosen);
  return shuffle(speakers).flatMap((p, i) => (lines[i] ? [{ by: p.id, text: lines[i].text }] : []));
}

const shortName = (p: Player) => p.name.split(" ")[1];

/** 지금까지 드러난 것만 보고 수상한 정도를 매긴다. 정체(isAI)는 보지 않는다. */
function suspicion(room: Room, scene: Scene, alive: Player[], clues: string[]): Map<string, number> {
  const said = (p: Player) => room.messages.filter((m) => m.by === p.id).map((m) => m.text);
  const tones = clues.map(toneOf);
  const clueWords = clues.flatMap(words);
  const clueEnd = clues.map((c) => /[.!]$/.test(c));
  return new Map(
    alive.map((p) => {
      const lines = said(p);
      const all = lines.join(" ");
      let s = Math.random() * 1.2;
      if (!lines.length) s += 0.5; // 너무 조용해도 수상하다
      s += tones.length ? (lines.filter((l) => tones.includes(toneOf(l))).length / Math.max(1, lines.length)) * 0.8 : 0;
      s += near(words(all), clueWords) * 0.8;
      s += clueEnd.length && lines.some((l) => clueEnd.includes(/[.!]$/.test(l)) && /[.!]$/.test(l)) ? 0.6 : 0;
      s += Math.min(1.2, room.messages.filter((m) => m.by !== p.id && m.text.includes(shortName(p))).length * 0.25);
      return [p.id, s];
    }),
  );
}

export function brainLines(room: Room, scene: Scene, speakers: Player[], alive: Player[], clues: string[], bank: Saved[]): Line[] {
  const history = [...room.messages].sort((a, b) => a.at - b.at).map((m) => ({ by: m.by, text: m.text }));
  const used = new Set(history.map((m) => m.text));
  const topic = TOPICS[room.topics[scene.round]];
  const heat = scene.meeting ? suspicion(room, scene, alive, clues) : null;
  const answered = new Set<string>();
  const out: Line[] = [];

  for (const p of speakers) {
    const me = shortName(p);
    const mine = room.comments.findLast((c) => c.by === p.id && c.round <= scene.round)?.text;
    const tone = mine ? toneOf(mine) : null;
    const suits = (t: string) => (tone === null || toneOf(t) === tone ? 1 : 0);
    const best = (list: string[]) => shuffle(list.filter((t) => !used.has(t))).sort((a, b) => suits(b) - suits(a))[0];
    const recent = history.slice(-8);
    const lastMine = recent.findLastIndex((m) => m.by === p.id);
    const calling = recent.slice(lastMine + 1).findLast((m) => m.by !== p.id && m.text.includes(me));
    const last = history.findLast((m) => m.by !== p.id);
    const others = alive.filter((o) => o.id !== p.id);
    let text: string | undefined;

    if (scene.meeting) {
      const accuser = calling && others.find((o) => o.id === calling.by);
      if (accuser && Math.random() < 0.8) text = best(DEFENSE.map((t) => fill(t, shortName(accuser))));
      else {
        const target = [...others].sort((a, b) => heat!.get(b.id)! - heat!.get(a.id)!)[Math.random() < 0.7 ? 0 : 1] ?? others[0];
        const saved = bank.filter((s) => s.kind === "meeting").sort((a, b) => charm(b) + Math.random() - charm(a) - Math.random()).slice(0, 25).map((s) => s.text);
        const lines = saved.length >= 8 && Math.random() < 0.7 ? saved : ACCUSE;
        text = best(lines.map((t) => fill(t, shortName(target)))) ?? best(ACCUSE.map((t) => fill(t, shortName(target))));
      }
    } else {
      // 이름을 불렸으면 거의 항상, 아니면 가끔 규칙으로 받아친다
      const ruleFor = (t: string) => RULES.find((r) => r.when.test(t));
      // 최근 말 가운데 아직 아무도 받아주지 않은 인사나 질문
      const open = recent.findLast((m, i) => {
        if (RULES.some((r) => r.say.includes(m.text))) return false; // 규칙으로 한 대답에 또 규칙으로 답하지 않는다
        const rule = m.by !== p.id && !answered.has(m.text) && ruleFor(m.text);
        return rule && !recent.slice(i + 1).some((x) => rule.say.includes(x.text));
      });
      const heard = calling ?? open;
      const rule = heard && ruleFor(heard.text);
      if (heard && rule && Math.random() < (calling ? 0.95 : 0.75)) {
        text = best(rule.say);
        answered.add(heard.text);
      }
      if (!text) {
        const now = words(last?.text ?? "");
        const before = words(history.slice(-4).map((m) => m.text).join(" "));
        const ranked = bank
          .filter((s) => s.kind === "chat" && !s.text.includes("{n}") && !used.has(s.text))
          .map((s) => {
            const hit = s.cues.filter((c) => now.includes(c)).length * 2 + s.cues.filter((c) => before.includes(c)).length;
            const echo = near(words(s.text), before) > 0.7 ? -2 : 0;
            return { s, w: hit + (s.topic ? 1.5 : 0) + suits(s.text) * 0.8 + charm(s) + echo + Math.random() * 1.2 };
          })
          .sort((a, b) => b.w - a.w);
        // 이 글에서 나온 말이거나, 지금 대화와 낱말이 겹칠 때만 쓴다
        if (ranked[0] && ranked[0].w >= 2.6) text = ranked[0].s.text;
      }
      if (!text) {
        const talk = history.slice(-5).map((m) => m.text).join(" ");
        const fresh = topic.keys.filter((k) => !talk.includes(k));
        const usedFrames = FRAMES.filter((f) => !history.some((m) => topic.keys.some((k) => m.text === fill(f, k))));
        const made = fresh.length ? usedFrames.map((f) => fill(f, pick(fresh))) : [];
        const dice = Math.random();
        const order = dice < 0.3 ? [topic.chat, made, FOLLOW] : dice < 0.65 ? [made, topic.chat, FOLLOW] : dice < 0.9 ? [FOLLOW, made, GENERIC] : [GENERIC, FOLLOW, made];
        // 부름을 받았는데 규칙에 없는 말이면 앞말에 얹어서 답한다
        for (const list of calling ? [FOLLOW, ...order] : order) text ??= best(list);
      }
    }
    if (!text) continue;
    used.add(text);
    history.push({ by: p.id, text });
    out.push({ by: p.id, text });
  }
  return out;
}

/** 게임 글에 나오는 흔한 낱말 */
const COMMON = new Set(TOPICS.flatMap((t) => [t.text, ...t.comments, ...t.chat, ...t.keys]).flatMap((t) => t.split(/\n/).flatMap(words)));
const RISKY = /https?:|www\.|@|\d{5,}|\d{2,4}[-\s.]\d{3,4}/i;

/** 끝난 방에서 AI가 한 말만 골라 다음 판에 쓸 문장으로 바꾼다. 사람이 쓴 문장은 담지 않는다. */
export function harvest(room: Room, topicKey: (i: number) => string): Saved[] {
  const isAI = new Set(room.players.filter((p) => p.isAI).map((p) => p.id));
  const people = room.players.filter((p) => !p.isAI);
  const typed = [...room.messages, ...room.comments].filter((m) => !isAI.has(m.by)).map((m) => m.text);
  // 사람 글을 길게 따라 한 문장도 버린다
  const parrots = (t: string) => typed.some((h) => Array.from({ length: Math.max(0, h.length - 11) }, (_, i) => h.slice(i, i + 12)).some((part) => t.includes(part)));
  const ok = (t: string) => t.length > 1 && !RISKY.test(t) && !parrots(t);
  // 사람만 쓴 낱말은 이름이나 동네일 수 있어서 남기지 않는다
  const spoken = new Set([...room.messages, ...room.comments].filter((m) => isAI.has(m.by) && ok(m.text)).flatMap((m) => words(m.text)));
  const safe = (list: string[]) => list.filter((w) => COMMON.has(w) || spoken.has(w));
  const saved: Saved[] = [];

  for (const c of room.comments) {
    if (!isAI.has(c.by) || !ok(c.text)) continue;
    saved.push({
      kind: "comment", topic: topicKey(room.topics[c.round]), text: c.text, cues: [],
      shown: people.filter((p) => c.id in p.guesses).length,
      fooled: people.filter((p) => p.guesses[c.id]).length,
    });
  }

  const names = room.players.map((p) => ({ full: p.name, short: shortName(p) }));
  const messages = [...room.messages].sort((a, b) => a.at - b.at);
  messages.forEach((m, i) => {
    if (!isAI.has(m.by) || !ok(m.text)) return;
    const meeting = m.phase === "meeting";
    let text = m.text;
    const found = new Set<string>();
    for (const n of names) {
      const before = text;
      text = text.replaceAll(n.full, "{n}").replace(new RegExp(`${n.short}(?=님|씨)`, "g"), "{n}");
      if (meeting) text = text.replaceAll(n.short, "{n}");
      if (text !== before) found.add(n.short);
    }
    if (found.size > 1 || (meeting && !found.size)) return; // 이름이 둘 이상이면 다시 쓰기 어렵다
    const votes = people.filter((p) => p.votes[m.round ?? -1]);
    saved.push({
      kind: meeting ? "meeting" : "chat", topic: meeting ? "" : topicKey(room.topics[m.round ?? 0]), text,
      cues: safe(words(messages.slice(Math.max(0, i - 2), i).map((x) => x.text).join(" "))),
      shown: votes.length, fooled: votes.filter((p) => p.votes[m.round ?? -1] === m.by).length,
    });
  });
  return saved;
}
