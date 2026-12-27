"use client";

import { useEffect, useRef } from "react";
import { drawPerson } from "@/lib/draw";

export default function Avatar({ look }: { look: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.setTransform(4, 0, 0, 4, 0, 0);
    c.clearRect(0, 0, 24, 28);
    drawPerson(c, look, 12, 41);
  }, [look]);
  return <canvas ref={ref} width={96} height={112} className="avatar" aria-hidden />;
}
