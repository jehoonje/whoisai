"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { RoomView } from "@/lib/types";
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
      root.classList.toggle("typing", vv.height < tallest - 140 && document.activeElement?.tagName === "INPUT");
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
      <p className="lead">이 방엔 AI가 섞여 있어요.<br />진짜 사람은 누구일까요?</p>
      <button className="primary" onClick={onStart} disabled={busy}>
        {busy ? "들어가는 중" : "입장하기"}
      </button>
      <ul className="rules">
        <li>글에 댓글을 하나씩 써요. 이름은 가려져요</li>
        <li>댓글마다 AI가 썼는지 사람이 썼는지 맞혀요</li>
        <li>회의에서 사람 같은 한 명을 내보내요. 나도 들키면 쫓겨나요</li>
      </ul>
      <p className="fine">
        만 18세 이상만 입장할 수 있어요. 대화는 AI 서비스로 전송되니 개인정보는 적지 마세요.{" "}
        <Link href="/guide">이용 안내</Link>
      </p>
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
      <h2>방에 모이는 중</h2>
      <p className="lead">{view && left > 0 ? `${left}초 뒤에 시작해요` : "곧 시작해요"}</p>
      <p className="fine">이름은 방에서 무작위로 정해져요.</p>
    </section>
  );
}

const LABEL = { write: "댓글 쓰기", guess: "댓글 감별", reveal: "감별 결과", chat: "수다 시간", meeting: "회의 시간", eject: "투표 결과" } as const;

function Play({ view, send, onLeave }: { view: RoomView; send: (extra: object) => Promise<boolean>; onLeave: () => void }) {
  const [text, setText] = useState("");
  const [choice, setChoice] = useState<string | null>(null);
  const [voting, setVoting] = useState(false);
  const left = useLeft(view);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLOListElement>(null);
  const stick = useRef(true);
  const phase = view.phase as keyof typeof LABEL;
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
        <strong>{LABEL[phase]} <span>{view.round + 1}/{view.rounds}</span></strong>
        <time data-hurry={left <= 10}>{left > 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : `${left}초`}</time>
      </header>

      {phase === "chat" && <Stage view={view} onPick={mention} />}
      {phase === "chat" && (
        <article className="post">
          {!me.out && (
            <button className="next" disabled={view.mySkip} onClick={() => send({ skip: true })}>
              {view.mySkip ? "기다리는 중" : "회의로 가기"}
            </button>
          )}
          <b>{view.post.author}</b>
          <p>{view.post.text}</p>
          {view.comments.some((c) => c.human) && (
            <ul className="clues" aria-label="사람이 쓴 댓글">
              {view.comments.filter((c) => c.human).map((c) => (
                <li key={c.id}><mark data-kind="human">사람</mark> {c.text}</li>
              ))}
            </ul>
          )}
        </article>
      )}

      {phase === "meeting" && (
        <div className="ballot">
          <p className="ask">{me.out ? "구경하는 중이에요" : view.myVote ? "투표했어요. 결과를 기다려요" : "누가 진짜 사람일까요?"}</p>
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
                  <span>{p.id === view.me ? "나" : p.name}</span>
                  {p.out && <em>{p.out === "human" ? "사람" : "AI"}</em>}
                </button>
              );
            })}
          </div>
          {!me.out && !view.myVote && (
            <div className="cast">
              <button onClick={() => cast("skip")} disabled={voting}>기권</button>
              <button className="primary" onClick={() => choice && cast(choice)} disabled={!choice || voting}>
                {choice ? `${byId.get(choice)?.name} 내보내기` : "한 명을 고르세요"}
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
                placeholder={phase === "meeting" ? "누가 수상한지 말해보세요" : "댓글 달기"}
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

function Write({ view, out, send }: { view: RoomView; out: boolean; send: (extra: object) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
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
      {out ? (
        <p className="hint">쫓겨나서 댓글은 못 써요. 감별은 같이 할 수 있어요.</p>
      ) : view.myComment ? (
        <div className="sent">
          <p>{view.myComment}</p>
          <span>댓글을 냈어요. 다른 댓글을 기다려요</span>
        </div>
      ) : (
        <form className="draft" onSubmit={submit}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={80} placeholder="댓글 달기" aria-label="댓글" enterKeyHint="send" autoComplete="off" />
          <button className="primary" disabled={!text.trim() || busy}>댓글 내기</button>
          <p className="hint">이름 없이 섞여서 공개돼요. 사람이 쓴 댓글인 게 밝혀지면 회의에서 단서가 돼요.</p>
        </form>
      )}
    </div>
  );
}

function Quiz({ view, send }: { view: RoomView; send: (extra: object) => Promise<boolean> }) {
  const [mine, setMine] = useState<Record<string, boolean>>({});
  const open = view.phase === "reveal";
  const answerOf = (c: RoomView["comments"][number]) => (open ? c.guess : (mine[c.id] ?? c.guess));
  const quiz = view.comments.filter((c) => !c.mine);
  const right = quiz.filter((c) => c.guess !== null && c.guess === c.human).length;

  const answer = (id: string, human: boolean) => {
    const next = { ...mine, [id]: human };
    setMine(next);
    send({ guess: next });
  };

  return (
    <div className="scroll">
      <p className="ask">
        {open ? `${quiz.length}개 중 ${right}개 맞혔어요` : `누가 썼을까요? ${quiz.filter((c) => answerOf(c) !== null).length}/${quiz.length}`}
      </p>
      <ul className="quiz">
        {view.comments.map((c) => {
          const a = answerOf(c);
          return (
            <li key={c.id} data-result={open && !c.mine && a !== null ? (a === c.human ? "right" : "wrong") : undefined}>
              <p>
                {c.text}
                {open && !!c.fooled && <small>{c.fooled}명이 속았어요</small>}
              </p>
              {open ? (
                <div className="answer">
                  <mark data-kind={c.human ? "human" : "ai"}>{c.human ? "사람" : "AI"}</mark>
                  <small>{c.mine ? "내 댓글" : a === null ? "안 고름" : a === c.human ? "맞음" : "틀림"}</small>
                </div>
              ) : c.mine ? (
                <small>내 댓글</small>
              ) : (
                <div className="pair">
                  <button aria-pressed={a === false} onClick={() => answer(c.id, false)}>AI</button>
                  <button aria-pressed={a === true} onClick={() => answer(c.id, true)}>사람</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Ejected({ view }: { view: RoomView }) {
  const e = view.ejection;
  if (!e) return <div className="page" />;
  const byId = new Map(view.players.map((p) => [p.id, p]));
  const target = e.target ? byId.get(e.target) : null;
  const tally = new Map<string, string[]>();
  for (const v of e.votes) tally.set(v.to, [...(tally.get(v.to) ?? []), v.by]);
  const name = (id: string) => (id === view.me ? "나" : byId.get(id)?.name);
  return (
    <div className="page ejected">
      {target ? (
        <>
          <Avatar look={target.look} />
          <h2>
            {target.id === view.me ? "나" : target.name}
            <br />
            정체는 <mark data-kind={target.out}>{target.out === "human" ? "사람" : "AI"}</mark>
          </h2>
        </>
      ) : (
        <h2>아무도 나가지 않았어요</h2>
      )}
      <ul className="tally">
        {[...tally]
          .sort((a, b) => b[1].length - a[1].length)
          .map(([to, by]) => (
            <li key={to}>
              <b>{to === "skip" ? "기권" : name(to)} {by.length}표</b>
              <span>{by.map(name).join(", ")}</span>
            </li>
          ))}
      </ul>
    </div>
  );
}

function Result({ view, onAgain, onHome, busy, onNotice }: { view: RoomView; onAgain: () => void; onHome: () => void; busy: boolean; onNotice: (s: string) => void }) {
  const { humans, found, survived, right, guessed } = view.result!;
  const others = humans.length - 1;
  const title = survived ? "끝까지 안 들켰어요" : "사람인 걸 들켰어요";
  const detail = others === 0 ? "이번 방에 사람은 나 혼자였어요." : `나 말고 숨어 있던 사람 ${others}명 중 ${found.length}명에게 투표했어요.`;

  const share = async () => {
    const text = `너 사람이지? AI들 틈에서 ${survived ? "끝까지 살아남음" : "사람인 거 들킴"}${others ? `, 숨은 사람 ${others}명 중 ${found.length}명 찾음` : ""}${guessed ? `, 댓글 감별 ${right}/${guessed}` : ""}`;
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
        {guessed > 0 && <><br />댓글 감별은 {guessed}개 중 {right}개 맞혔어요.</>}
      </p>
      <div className="faces">
        {view.players.map((p) => {
          const human = humans.includes(p.id);
          return (
            <div key={p.id} className="face" data-human={human}>
              <Avatar look={p.look} />
              <span>{p.id === view.me ? "나" : p.name}</span>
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
    </section>
  );
}
