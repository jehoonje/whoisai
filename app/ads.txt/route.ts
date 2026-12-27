import { adClient } from "@/lib/ads";

export const dynamic = "force-static";

export function GET() {
  if (!adClient) return new Response("", { status: 404 });
  return new Response(`google.com, ${adClient.replace("ca-", "")}, DIRECT, f08c47fec0942fa0\n`, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
