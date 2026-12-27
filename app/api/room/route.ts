import { after } from "next/server";
import { advance, guess, say, skip, view, vote, write } from "@/lib/game";

export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const { room, token, say: text, vote: to, write: comment, guess: answers, skip: done, guessDone } = await req.json();
    if (typeof room !== "string" || typeof token !== "string") return Response.json({ error: "잘못된 요청" }, { status: 400 });

    let error: string | null = null;
    if (text !== undefined) error = await say(room, token, text);
    if (to !== undefined) error = await vote(room, token, to);

    if (comment !== undefined) error = await write(room, token, comment);
    if (answers !== undefined) error = await guess(room, token, answers, guessDone === true);

    if (done === true) error = await skip(room, token);

    const { room: state, job } = await advance(room);
    if (job) after(job);
    const v = state && view(state, token);
    if (!v) return Response.json({ error: "방을 찾을 수 없어요" }, { status: 404 });
    return Response.json({ ...v, error });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "잠시 연결이 불안정해요" }, { status: 500 });
  }
}
