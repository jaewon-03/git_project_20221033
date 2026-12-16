/**
 * tool-drawings.js
 * 역할: 무기·도구·갑옷·장비 그림을 픽셀로 직접 그린다.
 * 사용처: item-sprites.js가 물건마다 한 번씩 부른다.
 */

import { COLORS, createSprite } from './sprite-canvas.js'; // 픽셀 그림판(sprite-canvas.js)에서 가져옵니다.

/** 검: 오른쪽 위로 뻗은 날, 가로 막이, 왼쪽 아래 손잡이 등급 색(p)을 받음 */
export function drawSword(p) {
  const { grid, dot, line } = createSprite();                                   // 빈 그림
  line(5, 9, 14, 0, p.light);                                                   // 날 가운데 (밝게) 등급 색
  line(5, 10, 14, 1, p.dark);                                                   // 날 아래쪽 (어둡게)
  line(6, 9, 15, 0, p.dark);                                                    // 날 위쪽 모서리
  line(2, 8, 6, 12, COLORS.guard);                                              // 손잡이 막이
  line(4, 11, 1, 14, COLORS.wood);                                              // 손잡이
  dot(0, 15, COLORS.woodDark);                                                  // 손잡이 끝
  dot(1, 15, COLORS.woodDark);                                                  // 자루 끝
  return grid;                                                                  // 완성된 그림
}

/** 활: 왼쪽 위에서 오른쪽 아래로 휜 나무 활대와 곧은 시위 */
export function drawBow() {
  const { grid, dot, line } = createSprite();                                   // 빈 그림
  line(3, 13, 13, 3, COLORS.string);                                            // 시위 (곧은 선)
  for (let degree = 180; degree <= 270; degree += 3) {                          // 4분의 1 원으로 활대를 그립니다.
    const angle = (degree * Math.PI) / 180;                                     // 각도(라디안)
    const x = Math.round(14 + Math.cos(angle) * 11);                            // 원 위의 x
    const y = Math.round(14 + Math.sin(angle) * 11);                            // 원 위의 y
    dot(x, y, COLORS.wood);                                                     // 활대
    dot(x + 1, y + 1, COLORS.woodDark);                                         // 안쪽 그림자로 두께감
  }
  line(5, 6, 6, 5, COLORS.outline);                                             // 가운데 손잡이(감은 끈)
  dot(3, 14, COLORS.woodDark);                                                  // 아래 끝
  dot(14, 3, COLORS.woodDark);                                                  // 위 끝
  return grid;                                                                  // 완성된 그림
}

/** 곡괭이: 왼쪽 아래에서 올라간 손잡이와 위쪽의 휜 머리 등급 색(p)을 받음 */
export function drawPickaxe(p) {
  const { grid, line } = createSprite();                                        // 빈 그림
  line(1, 14, 10, 5, COLORS.wood);                                              // 손잡이
  line(2, 14, 10, 6, COLORS.woodDark);                                          // 손잡이 그림자
  line(4, 2, 8, 1, p.light);                                          // 머리 왼쪽 (끝이 살짝 아래로)
  line(8, 1, 12, 3, p.light);                                         // 머리 가운데
  line(12, 3, 14, 7, p.light);                                        // 머리 오른쪽
  line(4, 3, 8, 2, p.dark);                                           // 머리 아래쪽 그림자
  line(8, 2, 11, 4, p.dark);                                          // 곡괭이 윗날의 어두운 쪽
  line(13, 4, 13, 8, p.dark);                                         // 아랫날의 어두운 쪽
  line(3, 3, 3, 4, p.dark);                                           // 왼쪽 끝
  return grid;                                                                  // 완성된 그림
}

/** 도끼: 손잡이 위쪽 왼편에 넓은 날 */
export function drawAxe(p) {
  const { grid, dot, line } = createSprite();                                   // 빈 그림
  line(2, 14, 11, 5, COLORS.wood);                                              // 손잡이
  line(3, 14, 11, 6, COLORS.woodDark);                                          // 손잡이 그림자
  for (let y = 1; y <= 6; y++) line(y === 1 || y === 6 ? 7 : 6, y, 10, y, p.light); // 넓은 날 (위아래 모서리는 조금 좁게)
  line(6, 2, 6, 5, p.dark);                                                     // 날 끝 그림자
  line(10, 1, 12, 3, p.dark);                                                   // 뒤쪽 머리
  dot(11, 4, p.dark);                                                           // 어두운 점 하나
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 삽: 손잡이 끝에 마름모 날 */
export function drawShovel(p) {
  const { grid, dot, line } = createSprite();                                   // 빈 그림
  line(1, 14, 9, 6, COLORS.wood);                                               // 손잡이
  line(2, 14, 9, 7, COLORS.woodDark);                                           // 손잡이 그림자
  for (let y = 0; y < 8; y++) {                                                 // 날 부분
    for (let x = 8; x < 16; x++) {                                              // 하나씩 돌며
      const far = Math.abs(x - 12) + Math.abs(y - 3);                           // 날 가운데(12,3)에서 떨어진 정도
      if (far <= 2) dot(x, y, p.light);                                         // 가운데는 밝게
      else if (far === 3) dot(x, y, p.dark);                                    // 가장자리는 어둡게
    }
  }
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 괭이: 손잡이 끝에 짧게 꺾인 날 */
export function drawHoe(p) {
  const { grid, line } = createSprite();                                        // 빈 16×16 그림판
  line(1, 14, 11, 4, COLORS.wood);                                              // 손잡이
  line(2, 14, 11, 5, COLORS.woodDark);                                          // 손잡이 그림자
  line(8, 2, 12, 2, p.light);                                                   // 날 윗줄
  line(8, 3, 12, 3, p.dark);                                                    // 날 아랫줄
  line(12, 2, 13, 4, p.dark);                                                   // 손잡이와 이어지는 부분
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 갑옷 4종: 칸 번호(0 투구, 1 갑옷, 2 바지, 3 신발)마다 모양을 정해 등급 색으로 칠한다 */
export function drawArmor(p, slot) {
  const { grid, dot } = createSprite();                                         // 빈 16×16 그림판
  const shapes = [                                                              // 줄마다 [y, 시작 x, 끝 x] 모양
    [[3, 4, 11], [4, 3, 12], [5, 3, 12], [6, 3, 5], [6, 10, 12], [7, 3, 5], [7, 10, 12], [8, 3, 4], [8, 11, 12]], // 투구 (얼굴 구멍)
    [[2, 2, 5], [2, 10, 13], [3, 1, 14], [4, 1, 14], [5, 1, 14], [6, 3, 12], [7, 3, 12], [8, 3, 12], [9, 3, 12], [10, 3, 12], [11, 3, 12], [12, 4, 11]], // 갑옷 (어깨와 몸통)
    [[2, 3, 12], [3, 3, 12], [4, 3, 12], [5, 3, 7], [5, 8, 12], [6, 3, 6], [6, 9, 12], [7, 3, 6], [7, 9, 12], [8, 3, 6], [8, 9, 12], [9, 3, 6], [9, 9, 12], [10, 3, 6], [10, 9, 12], [11, 3, 6], [11, 9, 12]], // 바지 (두 다리)
    [[7, 2, 5], [7, 10, 13], [8, 2, 5], [8, 10, 13], [9, 2, 5], [9, 10, 13], [10, 1, 6], [10, 9, 14], [11, 1, 6], [11, 9, 14]], // 신발 (두 짝)
  ];
  shapes[slot].forEach(([y, x0, x1]) => {                                       // 줄마다
    for (let x = x0; x <= x1; x++) dot(x, y, x === x0 || x === x1 ? p.dark : p.light); // 가장자리는 어둡게, 안쪽은 밝게
  });
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 양동이 (안에 담긴 것 색, 없으면 빈 양동이) */
export function drawBucket(inside = null) {
  const { grid, line } = createSprite();                        // 빈 그림
  for (let y = 5; y <= 13; y++) {                                       // 아래가 좁은 통
    const inset = Math.floor((y - 5) / 3);                              // 내려갈수록 좁아짐
    line(3 + inset, y, 12 - inset, y, '#c3c9d2');                       // 밝은 쇠
    line(11 - inset, y, 12 - inset, y, '#8e96a1');                      // 오른쪽은 어둡게
  }
  line(4, 5, 11, 5, inside || '#5a6068');                               // 담긴 것
  line(4, 6, 11, 6, inside || '#6c737c');                               // 조금 어두운 아랫줄
  line(4, 3, 4, 4, '#8e96a1');                                          // 손잡이
  line(11, 3, 11, 4, '#8e96a1');                                        // 오른쪽 손잡이
  line(5, 2, 10, 2, '#8e96a1');                                         // 손잡이 위쪽
  return grid;                                                  // 완성
}

/** 점화석: 쇠고리와 부싯돌 */
export function drawLighter() {
  const { grid, line } = createSprite();                        // 빈 그림
  line(3, 3, 7, 3, '#c3c9d2');                                          // 쇠고리
  line(2, 4, 2, 8, '#c3c9d2');                                          // 왼쪽 고리
  line(3, 9, 7, 9, '#8e96a1');                                          // 아래쪽 고리
  line(8, 4, 8, 5, '#8e96a1');                                          // 고리 끝
  for (let y = 8; y <= 13; y++) line(9 - (y > 10 ? 1 : 0), y, 13 - Math.floor((y - 8) / 2), y, y % 2 ? '#3a3a42' : '#54545e'); // 부싯돌
  line(9, 5, 10, 4, '#ffb13a');                                         // 불꽃
  line(11, 6, 12, 5, '#ffe27a');                                        // 더 밝은 불꽃
  return grid;                                                  // 완성
}

/** 나침반: 쇠 테두리와 붉은 바늘 */
export function drawCompass() {
  const { grid, line, dot } = createSprite();                   // 빈 그림
  for (let y = 2; y <= 13; y++) {                                       // 둥근 판
    for (let x = 2; x <= 13; x++) {                                     // 한 칸씩
      const distance = Math.hypot(x - 7.5, y - 7.5);                           // 가운데까지 거리
      if (distance < 6) dot(x, y, distance > 4.6 ? '#c3c9d2' : '#2b3038');            // 테두리는 밝게, 안은 어둡게
    }
  }
  line(8, 8, 10, 4, '#ff4a3a');                                         // 바늘
  line(7, 8, 5, 11, '#e8e4d8');                                         // 바늘 반대쪽
  return grid;                                                  // 완성
}

/** 활공 날개: 양쪽으로 펼친 날개 */
export function drawWings() {
  const { grid, line } = createSprite();                        // 빈 그림
  for (let i = 0; i < 6; i++) {                                         // 좌우 날개
    line(7 - i, 3 + Math.floor(i / 2), 7 - i, 12 - i, i % 2 ? '#b8a8e8' : '#8f7ccc'); // 왼쪽 날개 줄
    line(8 + i, 3 + Math.floor(i / 2), 8 + i, 12 - i, i % 2 ? '#b8a8e8' : '#8f7ccc'); // 오른쪽 날개 줄
  }
  line(7, 2, 8, 2, '#6a58a8');                                  // 가운데 이음매
  return grid;                                                  // 완성
}

/** 낚싯대 */
export function drawRod() {
  const { grid, dot, line } = createSprite();                    // 빈 그림
  line(1, 14, 12, 3, COLORS.wood);                               // 대
  line(2, 14, 12, 4, COLORS.woodDark);                           // 그림자
  line(13, 3, 13, 11, COLORS.string);                            // 줄
  dot(13, 12, '#e0483a');                                               // 찌
  dot(13, 13, '#f4f4f0');                                               // 찌 아래쪽 흰색
  dot(4, 11, '#c3c9d2');                                                // 줄 감개
  dot(5, 11, '#8e96a1');                                                // 감개 어두운 쪽
  return grid;                                                   // 완성
}

/** 방패 (나무판에 철 테두리) */
export function drawShield() {
  const { grid, dot, line } = createSprite();                    // 빈 그림
  for (let y = 1; y <= 14; y++) {                                // 위에서 아래로
    const half = y < 9 ? 5 : 5 - Math.floor((y - 8) * 0.8);      // 아래로 갈수록 좁아지는 폭의 반
    line(8 - half, y, 7 + half, y, y % 4 === 0 ? '#8a5a2e' : '#a8743e'); // 나무판
    dot(8 - half, y, '#8e96a1');                                        // 양옆 테두리
    dot(7 + half, y, '#c3c9d2');                                        // 오른쪽 테두리
  }
  line(3, 1, 12, 1, '#c3c9d2');                                  // 위 테두리
  line(7, 3, 7, 11, '#d9683a');                                         // 세로 무늬
  line(8, 3, 8, 11, '#b8502a');                                         // 어두운 무늬
  line(5, 6, 10, 6, '#d9683a');                                  // 가로 무늬
  return grid;                                                   // 완성
}

/** 별 지팡이 (끝에 빛나는 구슬) */
export function drawStaff() {
  const { grid, dot, line } = createSprite();                    // 빈 그림
  line(1, 14, 9, 6, '#4a3a78');                                         // 자루
  line(2, 14, 10, 6, '#2e2452');                                        // 자루 그림자
  for (let y = -2; y <= 2; y++) {                                       // 구슬
    for (let x = -2; x <= 2; x++) {                                     // 한 칸씩
      if (Math.abs(x) + Math.abs(y) < 4) dot(11 + x, 4 + y, x + y < 0 ? '#e0c8ff' : '#9a6bff'); // 네 귀퉁이를 뺀 둥근 구슬 (왼쪽 위가 밝음)
    }
  }
  dot(8, 4, '#ffe27a');                                                 // 구슬을 잡은 금 발톱
  dot(11, 7, '#ffe27a');                                                // 아래쪽 발톱
  dot(9, 2, '#ffe27a');                                                 // 위쪽 발톱
  dot(13, 6, '#ffe27a');                                                // 오른쪽 발톱
  return grid;                                                   // 완성
}

/** 부메랑 (가오리 지느러미 모양) */
export function drawBoomerang() {
  const { grid, dot, line } = createSprite();                    // 빈 그림
  for (let i = 0; i < 4; i++) {                                         // 꺾인 두 날개
    line(2 + i, 12 - i, 3 + i, 2, '#3b3670');                           // 세로 날개
    line(3 + i, 2 + i, 13, 3 + i, '#2c2856');                           // 가로 날개
  }
  line(2, 12, 2, 2, '#5af0d0');                                         // 빛나는 날 끝
  line(2, 2, 13, 2, '#5af0d0');                                         // 위쪽 날 끝
  dot(4, 4, '#9affea');                                                 // 가운데 무늬
  dot(5, 5, '#9affea');                                                 // 무늬 한 점 더
  return grid;                                                   // 완성
}
