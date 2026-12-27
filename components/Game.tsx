"use client";

import { useState } from "react";

type Phase = "title" | "playing" | "result";

export default function Game() {
  const [phase, setPhase] = useState<Phase>("title");

  return (
    <main className="screen">
      {phase === "title" && (
        <>
          <h1>whoisai</h1>
          <button onClick={() => setPhase("playing")}>시작하기</button>
        </>
      )}

      {phase === "playing" && (
        <>
          {/* TODO: 게임 화면 */}
          <p>게임 화면</p>
          <button onClick={() => setPhase("result")}>끝내기</button>
        </>
      )}

      {phase === "result" && (
        <>
          {/* TODO: 결과 화면 */}
          <p>결과 화면</p>
          <button onClick={() => setPhase("title")}>처음으로</button>
        </>
      )}
    </main>
  );
}
