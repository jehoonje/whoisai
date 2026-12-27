/** 320x240 도트 방과 캐릭터. 모두 사각형으로 직접 그린다. */
type Ctx = CanvasRenderingContext2D;
export const W = 320;
export const H = 240;

const box = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};

export function drawRoom(c: Ctx) {
  // 벽지
  box(c, "#a8d4cf", 0, 0, W, 112);
  for (let x = 0; x < W; x += 16) box(c, "#b5ddd8", x, 0, 8, 112);
  for (let y = 10; y < 104; y += 24)
    for (let x = 4; x < W; x += 32) {
      const ox = (y / 24) % 2 < 1 ? x : x + 16;
      box(c, "#e9f6f2", ox, y, 1, 3);
      box(c, "#e9f6f2", ox - 1, y + 1, 3, 1);
    }
  box(c, "#f4f7f2", 0, 106, W, 6);
  box(c, "#7fa9a6", 0, 112, W, 1);
  // 마루
  box(c, "#c98f5a", 0, 113, W, 127);
  for (let i = 0; i < 9; i++) {
    const y = 113 + i * 15;
    box(c, "#b47c4a", 0, y + 14, W, 1);
    for (let x = (i * 47) % 80; x < W; x += 80) box(c, "#b47c4a", x, y, 1, 14);
    box(c, "#d49c67", (i * 61) % 260, y + 4, 34, 1);
  }
  // 러그
  for (let y = -30; y <= 30; y++) {
    const w = Math.round(104 * Math.sqrt(1 - (y / 31) ** 2));
    box(c, Math.abs(y) > 26 ? "#f3f0ff" : "#8d7fd1", 160 - w, 186 + y, w * 2, 1);
    const inner = w - 8;
    if (Math.abs(y) <= 23 && Math.abs(y) > 20) box(c, "#f3f0ff", 160 - inner, 186 + y, inner * 2, 1);
  }
  // 창문
  box(c, "#5a4a63", 128, 18, 66, 56);
  box(c, "#f7f7fb", 130, 20, 62, 52);
  box(c, "#3d4f8f", 133, 23, 56, 46);
  box(c, "#5468ad", 133, 50, 56, 19);
  for (const [x, y] of [[140, 28], [152, 38], [170, 30], [183, 42], [146, 52]]) box(c, "#fff6c9", x, y, 1, 1);
  box(c, "#fff1ae", 174, 34, 8, 8);
  box(c, "#3d4f8f", 172, 33, 5, 6);
  for (const [x, h] of [[133, 9], [142, 14], [152, 7], [161, 12], [172, 9], [181, 15]]) {
    box(c, "#26305c", x, 69 - h, 8, h);
    box(c, "#ffd96b", x + 2, 72 - h, 2, 2);
  }
  box(c, "#f7f7fb", 159, 20, 3, 52);
  box(c, "#ef7d8e", 122, 14, 12, 64);
  box(c, "#d9667a", 125, 14, 2, 64);
  box(c, "#ef7d8e", 188, 14, 12, 64);
  box(c, "#d9667a", 193, 14, 2, 64);
  box(c, "#5a4a63", 118, 12, 86, 3);
  // 침대
  box(c, "#5a4a63", 6, 72, 88, 56);
  box(c, "#8c5a3c", 8, 74, 10, 52);
  box(c, "#fbfbff", 18, 92, 74, 12);
  box(c, "#6fb1e6", 40, 90, 52, 30);
  box(c, "#5a9ad0", 40, 116, 52, 6);
  for (let i = 0; i < 6; i++) box(c, "#d8ecfb", 44 + i * 8, 96 + (i % 2) * 10, 3, 3);
  box(c, "#ffe08a", 20, 84, 18, 11);
  box(c, "#e8c25c", 20, 93, 18, 2);
  box(c, "#8c5a3c", 18, 122, 74, 4);
  // 책상과 옛날 모니터
  box(c, "#5a4a63", 222, 84, 90, 44);
  box(c, "#e0a35f", 224, 86, 86, 6);
  box(c, "#b9783f", 224, 92, 22, 34);
  box(c, "#b9783f", 288, 92, 22, 34);
  box(c, "#7a4e2e", 246, 92, 42, 34);
  for (const x of [228, 292]) for (const y of [98, 110]) box(c, "#ffe08a", x + 5, y, 4, 2);
  box(c, "#5a4a63", 246, 48, 44, 38);
  box(c, "#e6e2d3", 248, 50, 40, 32);
  box(c, "#27324f", 252, 54, 32, 22);
  box(c, "#79e0b0", 255, 58, 14, 2);
  box(c, "#ffd96b", 255, 62, 20, 2);
  box(c, "#ff8fa3", 255, 66, 10, 2);
  box(c, "#c9c3ae", 258, 82, 20, 4);
  box(c, "#ff7a45", 296, 76, 8, 10);
  box(c, "#ffffff", 298, 78, 2, 3);
  // 선반
  box(c, "#8c5a3c", 24, 44, 60, 4);
  for (const [i, col] of ["#ef7d8e", "#ffd96b", "#6fb1e6", "#8d7fd1", "#79c08a"].entries())
    box(c, col, 28 + i * 6, 28 + (i % 3) * 2, 5, 16 - (i % 3) * 2);
  box(c, "#ffffff", 64, 34, 14, 10);
  box(c, "#ff9db0", 67, 37, 8, 5);
  // 화분
  box(c, "#d9663f", 206, 108, 14, 14);
  box(c, "#b84f2d", 206, 108, 14, 3);
  box(c, "#4d9a5c", 211, 86, 4, 22);
  box(c, "#5fb570", 203, 90, 9, 6);
  box(c, "#5fb570", 214, 84, 9, 6);
  box(c, "#5fb570", 206, 78, 9, 7);
}

type Look = { hair: string; top: string; pants: string; skin: string; style: "short" | "bob" | "bun" | "cap" | "curly"; extra?: "glasses" | "scarf" | "stripe" };
export const LOOKS: Look[] = [
  { hair: "#3a2a2a", top: "#ef5b6c", pants: "#3f4f86", skin: "#ffd9b8", style: "short" },
  { hair: "#7a4527", top: "#ffd24d", pants: "#5c7a4a", skin: "#f3c39a", style: "bob", extra: "glasses" },
  { hair: "#20243a", top: "#5fb570", pants: "#4a4458", skin: "#ffd9b8", style: "cap" },
  { hair: "#c9622f", top: "#8d7fd1", pants: "#38507a", skin: "#ffe3cb", style: "bun" },
  { hair: "#2d2330", top: "#f7f7fb", pants: "#b5485a", skin: "#d9a074", style: "curly", extra: "stripe" },
  { hair: "#e3b34f", top: "#4a90d0", pants: "#6b4b39", skin: "#ffe3cb", style: "bob", extra: "scarf" },
  { hair: "#4b3a63", top: "#ff9a52", pants: "#36454f", skin: "#f3c39a", style: "short", extra: "glasses" },
  { hair: "#26303a", top: "#ff9db0", pants: "#7a6bb8", skin: "#ffd9b8", style: "bun", extra: "stripe" },
  { hair: "#8a5a3a", top: "#3fa7a0", pants: "#40384a", skin: "#d9a074", style: "cap", extra: "scarf" },
  { hair: "#5b2f3a", top: "#b8d96b", pants: "#2f5a78", skin: "#ffe3cb", style: "curly" },
];

/** (x, y)는 발이 닿는 점. step은 걷는 동작 0/1 */
export function drawPerson(c: Ctx, look: number, x: number, y: number, step = 0) {
  const L = LOOKS[look % LOOKS.length];
  const o = "#33263b";
  const p = (col: string, dx: number, dy: number, w: number, h: number) => box(c, col, x + dx, y + dy, w, h);
  p("rgba(40,20,50,.25)", -8, -1, 16, 3);
  // 다리
  p(o, -6, -8, 12, 8);
  p(L.pants, -5, -8, 4, 6 - step);
  p(L.pants, 1, -8, 4, 5 + step);
  p("#ffffff", -5, -2 - step, 4, 2);
  p("#ffffff", 1, -3 + step, 4, 2);
  // 몸
  p(o, -8, -17, 16, 10);
  p(L.top, -5, -16, 10, 8);
  p(L.top, -7, -16, 2, 5);
  p(L.top, 5, -16, 2, 5);
  p(L.skin, -7, -11, 2, 2);
  p(L.skin, 5, -11, 2, 2);
  if (L.extra === "stripe") for (const d of [-14, -11]) p("#e2566b", -5, d, 10, 1);
  // 머리
  p(o, -9, -34, 18, 18);
  p(o, -10, -31, 20, 12);
  p(L.skin, -8, -33, 16, 16);
  p(L.hair, -8, -33, 16, 6);
  p(L.hair, -9, -30, 3, 7);
  p(L.hair, 6, -30, 3, 7);
  if (L.style === "bob") { p(L.hair, -9, -30, 3, 13); p(L.hair, 6, -30, 3, 13); p(L.hair, -5, -28, 7, 2); }
  if (L.style === "bun") { p(o, -5, -39, 10, 6); p(L.hair, -4, -38, 8, 6); p(L.hair, 0, -28, 6, 2); }
  if (L.style === "curly") { for (const d of [-9, -4, 1, 6]) { p(o, d - 1, -37, 6, 4); p(L.hair, d, -36, 4, 5); } p(L.hair, -9, -25, 2, 4); p(L.hair, 7, -25, 2, 4); }
  if (L.style === "cap") { p(o, -9, -36, 18, 3); p(L.top, -8, -35, 16, 7); p("#ffffff", -2, -33, 4, 3); p(o, -9, -28, 20, 1); p(L.top, 2, -29, 9, 1); }
  if (L.style === "short") { p(L.hair, -6, -27, 3, 2); p(L.hair, 1, -27, 4, 1); }
  // 얼굴
  p(o, -5, -25, 2, 3);
  p(o, 3, -25, 2, 3);
  p("#ff9d9d", -7, -21, 2, 1);
  p("#ff9d9d", 5, -21, 2, 1);
  p(o, -1, -20, 2, 1);
  if (L.extra === "glasses") { for (const d of [-7, 1]) { p(o, d, -26, 6, 1); p(o, d, -21, 6, 1); p(o, d, -26, 1, 6); p(o, d + 5, -26, 1, 6); } p(o, -1, -24, 2, 1); }
  if (L.extra === "scarf") { p("#fff1d0", -6, -17, 12, 3); p("#fff1d0", 2, -15, 3, 5); }
}
