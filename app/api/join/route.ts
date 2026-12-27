import { after } from "next/server";
import { learn } from "@/lib/bank";
import { join } from "@/lib/game";

export const maxDuration = 30;

export async function POST() {
  try {
    const seat = await join();
    after(() => learn().catch((e) => console.error("문장 모으기 실패:", e)));
    return Response.json(seat);
  } catch (e) {
    console.error(e);
    return Response.json({ error: "방에 들어가지 못했어요" }, { status: 500 });
  }
}
