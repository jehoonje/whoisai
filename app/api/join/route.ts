import { join } from "@/lib/game";

export async function POST() {
  try {
    return Response.json(await join());
  } catch (e) {
    console.error(e);
    return Response.json({ error: "방에 들어가지 못했어요" }, { status: 500 });
  }
}
