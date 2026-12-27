"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { RoomView } from "@/lib/types";
import Ad from "./Ad";
import Avatar from "./Avatar";
import Stage from "./Stage";

type Seat = { room: string; token: string };
const KEY = "whoisai-seat";

const saved = {
  get(): Seat | null {
    try {
      return JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    } catch {
      return null;
    }
  },
  set(s: Seat | null) {
    try {
      if (s) sessionStorage.setItem(KEY, JSON.stringify(s));
      else sessionStorage.removeItem(KEY);
    } catch {}
  },
};

/** 모바일 키보드가 올라오면 보이는 영역에 화면 높이를 맞춘다. */
function useVisibleHeight() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    let tallest = 0;
    const fit = () => {
      tallest = Math.max(tallest, vv.height);
      const root = document.documentElement;
      root.style.setProperty("--h", `${vv.height}px`);
      root.classList.toggle("typing", vv.height < tallest - 140 && /INPUT|TEXTAREA/.test(document.activeElement?.tagName ?? ""));
      window.scrollTo(0, 0);
    };
    const turn = () => {
      tallest = 0;
      fit();
    };
    fit();
    vv.addEventListener("resize", fit);
    screen.orientation?.addEventListener?.("change", turn);
    return () => {
      vv.removeEventListener("resize", fit);
      screen.orientation?.removeEventListener?.("change", turn);
    };
  }, []);
}

export default function Game() {
  const [seat, setSeat] = useState<Seat | null>(null);
  const [view, setView] = useState<RoomView | null>(null);
  const [notice, setNotice] = useState("");
  const [joining, setJoining] = useState(false);
  const newest = useRef(0);
  useVisibleHeight();

  const leave = useCallback((message = "") => {
    saved.set(null);
    newest.current = 0;
    setSeat(null);
    setView(null);
    setNotice(message);
  }, []);

  useEffect(() => setSeat(saved.get()), []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 2600);
    return () => clearTimeout(t);
  }, [notice]);

  const call = useCallback(
    async (s: Seat, extra: object = {}): Promise<boolean> => {
      try {
        const res = await fetch("/api/room", { method: "POST", body: JSON.stringify({ ...s, ...extra }) });
        const data = await res.json();
        if (saved.get() && saved.get()?.token !== s.token) return false;
        if (res.status === 404) {
          leave("방이 사라졌어요. 새로 시작해 주세요");
          return false;
        }
        if (!res.ok) throw new Error(data.error);
        if (data.now >= newest.current) {
          newest.current = data.now;
          setView(data);
        }
        if (data.error) setNotice(data.error);
        return !data.error;
      } catch {
        setNotice("연결이 불안정해요. 다시 시도하는 중");
        return false;
      }
    },
    [leave],
  );

  const done = view?.phase === "result";
  useEffect(() => {
    if (!seat || done) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const loop = async () => {
      await call(seat);
      if (!stop) timer = setTimeout(loop, 1000);
    };
    loop();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [seat, done, call]);

  const start = async () => {
    setJoining(true);
    try {
      const res = await fetch("/api/join", { method: "POST" });
      if (!res.ok) throw new Error();
      const s: Seat = await res.json();
      saved.set(s);
      newest.current = 0;
      setView(null);
      setSeat(s);
    } catch {
      setNotice("방에 들어가지 못했어요. 다시 눌러주세요");
    }
    setJoining(false);
  };

  return (
    <main className="window">
      {!seat ? (
        <Title onStart={start} busy={joining} />
      ) : !view || view.phase === "lobby" ? (
        <Lobby view={view} />
      ) : view.phase === "result" ? (
        <Result view={view} onAgain={start} onHome={() => leave()} busy={joining} onNotice={setNotice} />
      ) : (
        <Play view={view} send={(extra) => call(seat, extra)} onLeave={() => leave()} />
      )}
      <p className="notice" role="status" data-show={!!notice}>
        {notice}
      </p>
    </main>
  );
}

function Title({ onStart, busy }: { onStart: () => void; busy: boolean }) {
  return (
    <section className="page">
      <div className="lineup">
        {[3, 0, 5, 2, 4].map((l) => (
          <Avatar key={l} look={l} />
        ))}
      </div>
      <h1>너 사람이지?</h1>
      <p className="lead">AI들 틈에 숨은 <mark data-kind="human">진짜 사람</mark>을 찾으세요.<br />나도 사람인 걸 들키면 탈락!</p>
      <button className="primary" onClick={onStart} disabled={busy}>
        {busy ? "들어가는 중" : "입장하기"}
      </button>
      <ul className="rules">
        <li><b>1</b> 이름을 가리고 AI인 척 댓글을 써요</li>
        <li><b>2</b> 사람이 쓴 것 같은 댓글만 골라요</li>
        <li><b>3</b> 수다를 떨며 그 말투의 주인을 찾아요</li>
        <li><b>4</b> 투표로 사람을 내보내요</li>
      </ul>
      <p className="fine">
        만 18세 이상만 입장할 수 있어요. 대화는 AI 서비스로 전송되니 개인정보는 적지 마세요.{" "}
        <Link href="/guide">이용 안내</Link>
      </p>
      <Ad />
    </section>
  );
}

function useLeft(view: RoomView | null) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!view) return;
    const end = performance.now() + view.endsAt - view.now;
    const tick = () => setLeft(Math.max(0, Math.ceil((end - performance.now()) / 1000)));
    tick();
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, [view]);
  return left;
}

function Lobby({ view }: { view: RoomView | null }) {
  const left = useLeft(view);
  return (
    <section className="page">
      <div className="lineup waiting">
        {[1, 6, 8].map((l) => (
          <Avatar key={l} look={l} />
        ))}
      </div>
      <h2>
        당신은 <mark data-kind="human">사람</mark>입니다
      </h2>
      <ul className="mission">
        <li><b>찾기</b> AI인 척 숨어 있는 다른 사람을 찾으세요</li>
        <li><b>숨기</b> 내가 사람인 걸 들키지 마세요</li>
      </ul>
      <div className="gather" role="status">
        <Slots total={8} on={view?.seats ?? 0} />
        {!view ? "방을 찾는 중이에요" : left > 0 ? `자리가 채워지는 중 ${view.seats}/8` : "곧 시작해요"}
      </div>
      {view && left > 0 && <p className="lead">{left}초 뒤에 시작해요</p>}
      <p className="fine">사람이 적으면 빈자리는 AI가 채워요. 사람이 몇 명인지는 끝나야 알 수 있어요.</p>
    </section>
  );
}

const STEPS = [
  { name: "댓글", phases: ["write"] },
  { name: "감별", phases: ["guess", "reveal"] },
  { name: "수다", phases: ["chat"] },
  { name: "회의", phases: ["meeting", "eject"] },
];

const TODO = {
  write: "AI가 쓴 것처럼 댓글을 쓰세요",
  guess: "사람이 쓴 것 같은 댓글만 고르세요",
  reveal: "사람이 쓴 댓글의 말투를 기억하세요",
  chat: "떠들며 사람 같은 캐릭터 찾기",
  meeting: "사람 같은 한 명에게 투표하세요",
  eject: "투표로 사람을 내보냈을까요?",
} as const;

function Play({ view, send, onLeave }: { view: RoomView; send: (extra: object) => Promise<boolean>; onLeave: () => void }) {
  const [text, setText] = useState("");
  const [choice, setChoice] = useState<string | null>(null);
  const [voting, setVoting] = useState(false);
  const left = useLeft(view);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLOListElement>(null);
  const stick = useRef(true);
  const phase = view.phase as keyof typeof TODO;
  const byId = new Map(view.players.map((p) => [p.id, p]));
  const me = byId.get(view.me)!;

  useEffect(() => setChoice(null), [view.round]);
  useEffect(() => {
    if (stick.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [view.messages.length, phase]);

  const mention = (name: string) => {
    if (me.out) return;
    setText((t) => `${t}${t && !t.endsWith(" ") ? " " : ""}${name.split(" ")[1]} `.slice(0, 80));
    input.current?.focus();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    stick.current = true;
    setText("");
    if (!(await send({ say: t }))) setText((now) => now || t);
  };

  const cast = async (to: string) => {
    setVoting(true);
    await send({ vote: to });
    setVoting(false);
  };

  return (
    <section className={`play ${phase}`}>
      <header className="bar">
        <button className="quit" onClick={onLeave}>나가기</button>
        <div className="steps">
          <ol>
            {STEPS.map((s) => (
              <li key={s.name} aria-current={s.phases.includes(phase) ? "step" : undefined}>{s.name}</li>
            ))}
          </ol>
          <span>{view.rounds}라운드 중 {view.round + 1}</span>
        </div>
        <time data-hurry={left <= 10}>{left > 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : `${left}초`}</time>
      </header>

      <p className="todo">
        <mark data-kind={phase === "write" ? "ai" : "human"}>{phase === "write" ? "안 들키기" : "사람 찾기"}</mark>
        <span>{me.out && phase !== "reveal" && phase !== "eject" ? "들켜서 탈락했어요. 구경하는 중이에요" : TODO[phase]}</span>
      </p>

      {(phase === "chat" || phase === "meeting") && !me.out && <Tip key={phase} phase={phase} />}

      {phase === "chat" && <Stage view={view} onPick={mention} />}
      {phase === "chat" && (
        <article className="post">
          {!me.out && (
            <button className="next" disabled={view.agreed.includes(view.me)} onClick={() => send({ skip: true })}>
              {view.agreed.includes(view.me) ? "동의했어요" : "투표하러 가기"}
              <small>동의 {view.agreed.length}/{view.agreeNeed}</small>
            </button>
          )}
          {!view.comments.some((c) => c.human) && <b>수다 시간</b>}
          {view.comments.some((c) => c.human) && (
            <ul className="clues" aria-label="사람이 쓴 댓글">
              {view.comments.filter((c) => c.human).map((c) => (
                <li key={c.id}><mark data-kind="human">사람</mark> {c.text}</li>
              ))}
            </ul>
          )}
          <Original post={view.post} />
        </article>
      )}

      {phase === "meeting" && (
        <div className="ballot">
          {!me.out && view.myVote && <p className="ask">투표했어요. 결과를 기다려요</p>}
          <div className="faces">
            {view.players.map((p) => {
              const off = !!p.out || p.id === view.me || !!me.out || !!view.myVote;
              return (
                <button
                  key={p.id}
                  className="face"
                  disabled={off}
                  aria-pressed={(view.myVote ?? choice) === p.id}
                  data-out={!!p.out}
                  onClick={() => setChoice(p.id)}
                >
                  <Avatar look={p.look} />
                  <span>{p.id === view.me ? `나 (${p.name})` : p.name}</span>
                  {p.out && <em>{p.out === "human" ? "사람" : "AI"}</em>}
                </button>
              );
            })}
          </div>
          {!me.out && !view.myVote && (
            <div className="cast">
              <button onClick={() => cast("skip")} disabled={voting}>기권</button>
              <button className="primary" onClick={() => choice && cast(choice)} disabled={!choice || voting}>
                {choice ? `${byId.get(choice)?.name}, 너 사람이지?` : "한 명을 고르세요"}
              </button>
            </div>
          )}
        </div>
      )}

      {phase === "write" ? (
        <Write key={view.round} view={view} out={!!me.out} send={send} />
      ) : phase === "guess" || phase === "reveal" ? (
        <Quiz key={view.round} view={view} send={send} />
      ) : phase === "eject" ? (
        <Ejected view={view} />
      ) : (
        <>
          <ol
            className="log"
            ref={log}
            onScroll={(e) => {
              const el = e.currentTarget;
              stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
            }}
          >
            {view.messages.length === 0 && <li className="empty">먼저 한마디 남겨보세요</li>}
            {view.messages.map((m) => (
              <li key={m.id} className={m.by === view.me ? "mine" : ""}>
                <button onClick={() => m.by !== view.me && mention(byId.get(m.by)!.name)}>
                  {m.by === view.me ? `나 (${me.name})` : byId.get(m.by)?.name}
                </button>
                <p>{m.text}</p>
              </li>
            ))}
          </ol>
          {me.out ? (
            <p className="ghost">쫓겨나서 이제 구경만 할 수 있어요</p>
          ) : (
            <form className="composer" onSubmit={submit}>
              <input
                ref={input}
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={80}
                placeholder={phase === "meeting" ? "누가 수상한지 말해보세요" : "한마디 하기"}
                aria-label="메시지"
                enterKeyHint="send"
                autoComplete="off"
              />
              <button className="primary" onPointerDown={(e) => e.preventDefault()}>보내기</button>
            </form>
          )}
        </>
      )}
    </section>
  );
}

/** 접어둔 원래 글 */
function Original({ post }: { post: RoomView["post"] }) {
  return (
    <details className="original">
      <summary>{post.author}님의 글 보기</summary>
      <p>{post.text}</p>
    </details>
  );
}

function Slots({ total, on }: { total: number; on: number }) {
  return (
    <span className="slots" aria-hidden>
      {Array.from({ length: total }, (_, i) => <i key={i} data-on={i < on} />)}
    </span>
  );
}

function Write({ view, out, send }: { view: RoomView; out: boolean; send: (extra: object) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const alive = view.players.filter((p) => !p.out).length;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    await send({ write: text });
    setBusy(false);
  };
  return (
    <div className="scroll">
      <article className="post big">
        <b>{view.post.author}</b>
        <p>{view.post.text}</p>
      </article>
      <div className="wrote" role="status">
        <Slots total={alive} on={view.wrote} />
        {alive}명 중 {view.wrote}명이 썼어요
      </div>
      {out ? (
        <p className="hint">쫓겨나서 댓글은 못 써요. 감별은 같이 할 수 있어요.</p>
      ) : view.myComment ? (
        <div className="sent">
          <p>{view.myComment}</p>
          <span>댓글을 냈어요. 다 쓰면 다음으로 넘어가요</span>
        </div>
      ) : (
        <form className="draft" onSubmit={submit}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={150} rows={4} placeholder="AI가 쓴 것 같은 댓글 달기" aria-label="댓글" autoComplete="off" />
          <small>{text.length}/150</small>
          <button className="primary" disabled={!text.trim() || busy}>댓글 내기</button>
          <div className="hint">
            <b>AI처럼 쓰는 법</b>
            <ul>
              <li>글 내용을 요약해서 되돌려주기</li>
              <li>안 해본 걸 상상해서 묘사하기</li>
              <li>칭찬이나 응원으로 끝내기</li>
            </ul>
          </div>
        </form>
      )}
    </div>
  );
}

function Quiz({ view, send }: { view: RoomView; send: (extra: object) => Promise<boolean> }) {
  const quiz = view.comments.filter((c) => !c.mine);
  const [picked, setPicked] = useState<string[]>(() => quiz.filter((c) => c.guess).map((c) => c.id));
  const [busy, setBusy] = useState(false);
  const locked = view.myGuessDone;
  const answers = (ids: string[]) => Object.fromEntries(quiz.map((c) => [c.id, ids.includes(c.id)]));

  if (view.phase === "reveal") {
    const people = quiz.filter((c) => c.human);
    const found = people.filter((c) => c.guess).length;
    const wrong = quiz.filter((c) => c.guess && !c.human).length;
    return (
      <div className="scroll">
        <p className="ask">
          {people.length ? `사람 댓글 ${people.length}개 중 ${found}개 찾음` : "사람 댓글은 내 것뿐이었어요"}
          {wrong > 0 && ` / AI에 속음 ${wrong}개`}
        </p>
        <ul className="quiz">
          {[...view.comments]
            .sort((x, y) => Number(y.human) - Number(x.human))
            .map((c) => {
              const note = c.mine ? "내 댓글" : c.human ? (c.guess ? "찾음" : "놓침") : c.guess ? "속음" : "";
              return (
                <li key={c.id} data-result={note === "찾음" ? "right" : note === "속음" || note === "놓침" ? "wrong" : undefined}>
                  <p>
                    {c.text}
                    {!!c.fooled && <small>{c.human ? `${c.fooled}명이 AI인 줄 알았어요` : `${c.fooled}명이 사람인 줄 알았어요`}</small>}
                  </p>
                  <div className="answer">
                    <small>{note}</small>
                    <mark data-kind={c.human ? "human" : "ai"}>{c.human ? "사람" : "AI"}</mark>
                  </div>
                </li>
              );
            })}
        </ul>
      </div>
    );
  }

  const toggle = (id: string) => {
    const next = picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id];
    setPicked(next);
    send({ guess: answers(next) });
  };
  const finish = async () => {
    setBusy(true);
    await send({ guess: answers(picked), guessDone: true });
    setBusy(false);
  };

  return (
    <>
      <div className="scroll">
        <Original post={view.post} />
        <ul className="picks">
          {view.comments.map((c) => (
            <li key={c.id}>
              <button aria-pressed={picked.includes(c.id)} disabled={c.mine || locked} onClick={() => toggle(c.id)}>
                <span>{c.text}</span>
                <small>{c.mine ? "내 댓글" : picked.includes(c.id) ? "사람" : ""}</small>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="finish">
        <button className="primary" onClick={finish} disabled={locked || busy}>
          {locked ? "다른 사람을 기다리는 중" : picked.length ? `이 ${picked.length}개가 사람이에요` : "사람 댓글이 없는 것 같아요"}
        </button>
      </div>
    </>
  );
}

const TIPS = {
  chat: {
    title: "수다 시간이에요",
    lines: ["다 같이 떠들면서 사람 같은 캐릭터를 찾으세요.", "방금 밝혀진 사람 댓글과 말투가 비슷하면 수상해요.", "그다음 회의에서 투표로 한 명을 내보내요. 과반수가 동의하면 일찍 열려요."],
    ok: "수다 떨러 가기",
  },
  meeting: {
    title: "회의 시간이에요",
    lines: ["누가 사람 같은지 얘기하고 한 명에게 투표하세요.", "표를 가장 많이 받은 캐릭터가 쫓겨나고 정체가 밝혀져요.", "AI들도 투표해요. 내가 뽑히면 탈락이에요."],
    ok: "투표하러 가기",
  },
} as const;

/** 처음 들어온 단계를 설명한다. 한 번 본 설명은 다시 띄우지 않는다. */
function Tip({ phase }: { phase: keyof typeof TIPS }) {
  const key = `whoisai-tip-${phase}`;
  const [open, setOpen] = useState(() => {
    try {
      return !localStorage.getItem(key);
    } catch {
      return true;
    }
  });
  if (!open) return null;
  const tip = TIPS[phase];
  const close = () => {
    try {
      localStorage.setItem(key, "1");
    } catch {}
    setOpen(false);
  };
  return (
    <div className="tip" role="dialog" aria-modal="true" aria-label={tip.title}>
      <div>
        <h2>{tip.title}</h2>
        <ol>
          {tip.lines.map((l, i) => (
            <li key={l}><b>{i + 1}</b>{l}</li>
          ))}
        </ol>
        <button className="primary" autoFocus onClick={close}>{tip.ok}</button>
      </div>
    </div>
  );
}

function Ejected({ view }: { view: RoomView }) {
  const left = useLeft(view);
  const e = view.ejection;
  if (!e) return <div className="page" />;
  const byId = new Map(view.players.map((p) => [p.id, p]));
  const target = e.target ? byId.get(e.target) : null;
  const name = (id: string) => (id === view.me ? "나" : (byId.get(id)?.name ?? ""));
  const tally = new Map<string, string[]>();
  for (const v of e.votes) tally.set(v.to, [...(tally.get(v.to) ?? []), v.by]);
  const rows = [...tally].sort((a, b) => b[1].length - a[1].length);
  const most = rows[0]?.[1].length ?? 0;
  const top = rows.filter(([, by]) => by.length === most);
  const mine = target?.id === view.me;
  const kind = !target ? "none" : target.out === "human" ? "human" : "ai";

  const myself = byId.get(view.me)!;
  const myPick = e.votes.find((v) => v.by === view.me)?.to;
  const picked = !myPick ? "투표 안 함" : myPick === "skip" ? "기권" : (byId.get(myPick)?.name ?? "");

  return (
    <div className="scroll">
      <div className="myself">
        <Avatar look={myself.look} />
        <p>
          나는 <b>{myself.name}</b>
          <small>{myself.out && !mine ? "이미 탈락했어요" : `내가 찍은 캐릭터: ${picked}`}</small>
        </p>
      </div>
      <div className="verdict" data-kind={kind}>
        {target ? (
          <>
            <Avatar look={target.look} />
            <h2>{mine ? "내가 쫓겨났어요" : `${target.name} 쫓겨남`}</h2>
            <p className="stamp">{kind === "human" ? "사람이었다!" : "AI였다"}</p>
            <p>{mine ? "사람인 걸 들켰어요. 이제 구경만 할 수 있어요" : kind === "human" ? "숨어 있던 사람을 찾았어요" : "잘못 짚었어요. 사람은 아직 숨어 있어요"}</p>
          </>
        ) : (
          <>
            <p className="stamp">탈락자 없음</p>
            <h2>{top.length > 1 ? "표가 똑같이 갈렸어요" : top.length ? "기권이 제일 많았어요" : "아무도 투표하지 않았어요"}</h2>
            <p>사람은 아직 이 안에 숨어 있어요</p>
          </>
        )}
      </div>
      <ul className="tally">
        {rows.map(([to, by]) => (
          <li key={to} data-top={by.length === most} data-me={to === view.me}>
            {byId.has(to) ? <Avatar look={byId.get(to)!.look} /> : <i />}
            <div>
              <b>
                {to === "skip" ? "기권" : to === view.me ? `나 (${myself.name})` : name(to)}
                {to === myPick && <em>내 투표</em>}
              </b>
              <span className="meter" style={{ width: `${(by.length / most) * 100}%` }} />
              {to === view.me && <small>{by.map(name).join(", ")}에게 의심받았어요</small>}
            </div>
            <strong>{by.length}표</strong>
          </li>
        ))}
      </ul>
      <p className="hint next-up">{left}초 뒤 {view.round + 1 < view.rounds ? "다음으로 넘어가요" : "최종 결과가 나와요"}</p>
    </div>
  );
}

function Result({ view, onAgain, onHome, busy, onNotice }: { view: RoomView; onAgain: () => void; onHome: () => void; busy: boolean; onNotice: (s: string) => void }) {
  const { humans, found, survived, quiz } = view.result!;
  const others = humans.length - 1;
  const title = survived ? "끝까지 안 들켰어요" : "사람인 걸 들켰어요";
  const detail = others === 0 ? "이번 방에 사람은 나 혼자였어요." : `나 말고 숨어 있던 사람 ${others}명 중 ${found.length}명에게 투표했어요.`;

  const share = async () => {
    const text = `너 사람이지? AI들 틈에서 ${survived ? "끝까지 살아남음" : "사람인 거 들킴"}${others ? `, 숨은 사람 ${others}명 중 ${found.length}명 찾음` : ""}${quiz.wrong ? `, AI 댓글 ${quiz.wrong}개에 속음` : ""}`;
    const url = location.origin;
    if (navigator.share) {
      await navigator.share({ text, url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      onNotice("결과를 복사했어요");
    } catch {
      onNotice("복사하지 못했어요");
    }
  };

  return (
    <section className="page result">
      <h2>{title}</h2>
      <p className="lead">
        {detail}
        {quiz.humans > 0 && <><br />사람 댓글은 {quiz.humans}개 중 {quiz.found}개 찾았어요.</>}
      </p>
      <div className="faces">
        {view.players.map((p) => {
          const human = humans.includes(p.id);
          return (
            <div key={p.id} className="face" data-human={human}>
              <Avatar look={p.look} />
              <span>{p.id === view.me ? `나 (${p.name})` : p.name}</span>
              <em>{human ? "사람" : "AI"}</em>
            </div>
          );
        })}
      </div>
      <button className="primary" onClick={onAgain} disabled={busy}>{busy ? "들어가는 중" : "한 판 더"}</button>
      <div className="more">
        <button onClick={share}>결과 공유</button>
        <button onClick={onHome}>처음으로</button>
      </div>
      <Ad />
    </section>
  );
}
