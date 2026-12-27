"use client";

import { useEffect, useRef } from "react";
import { adClient, adSlot } from "@/lib/ads";

/** 시작 화면과 결과 화면에만 둔다. 게임 중에는 잘못 누르기 쉬워 넣지 않는다. */
export default function Ad() {
  const ref = useRef<HTMLModElement>(null);
  useEffect(() => {
    if (!ref.current || ref.current.dataset.adsbygoogleStatus || ref.current.dataset.asked) return;
    ref.current.dataset.asked = "1";
    try {
      const w = window as unknown as { adsbygoogle?: object[] };
      (w.adsbygoogle ??= []).push({});
    } catch (e) {
      console.warn("광고를 불러오지 못했어요", e);
    }
  }, []);
  if (!adClient || !adSlot) return null;
  return (
    <aside className="ad" aria-label="광고">
      <small>광고</small>
      <ins ref={ref} className="adsbygoogle" style={{ display: "block" }} data-ad-client={adClient} data-ad-slot={adSlot} data-ad-format="horizontal" data-full-width-responsive="false" />
    </aside>
  );
}
