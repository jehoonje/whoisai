"use client";

import { useEffect, useRef, useState } from "react";
import { H, W, drawPerson, drawRoom } from "@/lib/draw";
import type { RoomView } from "@/lib/types";

const SCALE = 4;
type P = RoomView["players"][number];

/** 모두 같은 규칙으로 서성인다. 사람만 다르게 움직이면 정체가 들통난다. */
function wander(p: P, t: number) {
  const s = [...p.id].reduce((a, c) => a + c.charCodeAt(0), 0);
  const x = Math.sin(t / 2600 + s) * 9;
  const moving = Math.abs(Math.cos(t / 2600 + s)) > 0.55;
  return { x: Math.round(p.x + x), y: Math.round(p.y + Math.sin(t / 3700 + s * 2) * 3), moving };
}

export default function Stage({ view, onPick }: { view: RoomView; onPick: (name: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(view);
  const [spots, setSpots] = useState<Record<string, { x: number; y: number }>>({});
  useEffect(() => {
    latest.current = view;
  }, [view]);

  useEffect(() => {
    const room = document.createElement("canvas");
    room.width = W;
    room.height = H;
    drawRoom(room.getContext("2d")!);
    const c = canvas.current!.getContext("2d")!;
    c.imageSmoothingEnabled = false;
    c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const tick = () => {
      const t = still ? 0 : performance.now();
      const at = latest.current.players
        .filter((p) => !p.out)
        .map((p) => ({ p, ...wander(p, t) }))
        .sort((a, b) => a.y - b.y);
      c.drawImage(room, 0, 0);
      for (const { p, x, y, moving } of at) drawPerson(c, p.look, x, y, moving && !still ? Math.floor(t / 220) % 2 : 0);
      setSpots(Object.fromEntries(at.map(({ p, x, y }) => [p.id, { x, y }])));
    };
    tick();
    const timer = setInterval(tick, 110);
    return () => clearInterval(timer);
  }, []);

  const recent = view.messages.filter((m) => view.now - m.at < 8000).slice(-2);
  const bubbles = recent.filter((m, i) => !recent.slice(i + 1).some((n) => n.by === m.by));

  return (
    <div className="stage">
      <canvas ref={canvas} width={W * SCALE} height={H * SCALE} aria-hidden />
      {view.players.map((p) => {
        const s = spots[p.id];
        if (!s || p.out) return null;
        return (
          <button
            key={p.id}
            className={p.id === view.me ? "tag mine" : "tag"}
            data-agreed={view.agreed.includes(p.id)}
            style={{ left: `${(s.x / W) * 100}%`, top: `${(s.y / H) * 100}%` }}
            onClick={() => p.id !== view.me && onPick(p.name)}
          >
            {p.id === view.me ? `나 ${p.name.split(" ")[1]}` : p.name.split(" ")[1]}
          </button>
        );
      })}
      {bubbles.map((m) => {
        const s = spots[m.by];
        if (!s) return null;
        return (
          <div
            key={m.id}
            className="bubble"
            style={{ left: `${Math.min(80, Math.max(20, (s.x / W) * 100))}%`, bottom: `${100 - ((s.y - 38) / H) * 100}%` }}
          >
            {m.text}
          </div>
        );
      })}
    </div>
  );
}
