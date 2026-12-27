export type Phase = "lobby" | "write" | "guess" | "reveal" | "chat" | "meeting" | "eject" | "result";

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
  /** 수다를 그만하고 회의로 넘어가자고 누른 라운드 */
  skip?: number;
  /** AI가 동의 표시를 하는 시각. 바로 따라 누르면 티가 나서 늦춘다 */
  skipAt?: number;
  /** 라운드별 투표. 플레이어 id 또는 "skip" */
  votes: (string | null)[];
  /** 댓글 감별. 댓글 id -> 사람이 썼다고 보면 true */
  guesses: Record<string, boolean>;
  /** 감별을 끝냈다고 누른 라운드 */
  guessDone?: number;
};

/** 감별용 댓글. id가 무작위라 id순으로 보여주면 쓴 순서가 드러나지 않는다. */
export type Comment = {
  id: string;
  round: number;
  by: string;
  text: string;
  /** 낸 것으로 보이는 시각. AI는 미리 써두고 이때 낸 척한다 */
  at: number;
};

export type Message = { id: string; by: string; text: string; at: number; round?: number; phase?: Phase };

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
  comments: Comment[];
  /** AI 댓글을 부탁한 라운드 수, 댓글을 마감한 라운드 수 */
  asked: number;
  dealt: number;
  ejections: Ejection[];
  nextAiAt: number;
  aiCalls: number;
  /** 하루 한도를 넘긴 방이면 false. AI를 부르지 않고 준비된 댓글만 쓴다. */
  paid: boolean;
  /** 방 구조 버전. 2부터 끝난 뒤 문장을 모을 수 있다 */
  v?: number;
  learned?: boolean;
};

/** 브라우저가 받는 정보 */
export type RoomView = {
  phase: Phase;
  round: number;
  rounds: number;
  now: number;
  endsAt: number;
  me: string;
  /** 대기 중에 채워진 자리 수. 사람과 AI를 구분하지 않는다 */
  seats: number;
  post: { author: string; text: string };
  /** out: 나간 사람만 정체가 채워진다 */
  players: { id: string; name: string; look: number; x: number; y: number; out: "human" | "ai" | null }[];
  messages: Message[];
  myVote: string | null;
  /** 회의로 넘어가자고 동의한 플레이어와 필요한 인원 */
  agreed: string[];
  agreeNeed: number;
  myGuessDone: boolean;
  myComment: string | null;
  /** 지금까지 댓글을 낸 인원. 누가 냈는지는 알려주지 않는다 */
  wrote: number;
  /** 감별 단계부터 채워진다. human과 fooled는 정답 공개 뒤에만 온다. 누가 썼는지는 끝까지 보내지 않는다. */
  comments: { id: string; text: string; mine: boolean; guess: boolean | null; human?: boolean; fooled?: number }[];
  ejection?: Ejection;
  result?: { humans: string[]; found: string[]; survived: boolean; quiz: { found: number; humans: number; wrong: number } };
};
