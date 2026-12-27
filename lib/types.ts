export type Phase = "lobby" | "chat" | "meeting" | "eject" | "result";

/** 서버에만 있는 플레이어 정보. isAI와 token은 절대 그대로 내려보내지 않는다. */
export type Player = {
  id: string;
  name: string;
  look: number;
  x: number;
  y: number;
  isAI: boolean;
  token?: string;
  persona?: string;
  talk?: number;
  lastAt?: number;
  /** 라운드별 투표. 플레이어 id 또는 "skip" */
  votes: (string | null)[];
};

export type Message = { id: string; by: string; text: string; at: number };

/** 회의 한 번의 결과. target이 null이면 아무도 나가지 않았다. */
export type Ejection = { target: string | null; votes: { by: string; to: string }[] };

export type Room = {
  id: string;
  topics: number[];
  startAt: number;
  /** 사람이 모두 나가면 남은 라운드를 건너뛰고 이때 끝난다 */
  endAt?: number;
  sealed: boolean;
  players: Player[];
  messages: Message[];
  ejections: Ejection[];
  nextAiAt: number;
  aiCalls: number;
};

/** 브라우저가 받는 정보 */
export type RoomView = {
  phase: Phase;
  round: number;
  rounds: number;
  now: number;
  endsAt: number;
  me: string;
  post: { author: string; text: string };
  /** out: 나간 사람만 정체가 채워진다 */
  players: { id: string; name: string; look: number; x: number; y: number; out: "human" | "ai" | null }[];
  messages: Message[];
  myVote: string | null;
  ejection?: Ejection;
  result?: { humans: string[]; found: string[]; survived: boolean };
};
