import type { Metadata } from "next";
import Game from "@/components/Game";
import { adClient } from "@/lib/ads";

export const metadata: Metadata = adClient ? { other: { "google-adsense-account": adClient } } : {};

export default function Home() {
  return (
    <>
      {adClient && (
        <script async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adClient}`} crossOrigin="anonymous" />
      )}
      <Game />
    </>
  );
}
