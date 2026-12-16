/**
 * goods-drawings.js
 * 역할: 재료·음식·블록 물건 그림을 픽셀로 직접 그린다.
 * 사용처: item-sprites.js가 물건마다 한 번씩 부른다.
 */

import { COLORS, SPRITE_SIZE, createSprite } from './sprite-canvas.js'; // 픽셀 그림판(sprite-canvas.js)에서 가져옵니다.

/** 다이아몬드: 반짝이는 보석 */
export function drawGem() {
  const { grid, dot } = createSprite();                                         // 빈 16×16 그림판
  for (let y = 3; y <= 12; y++) {                                               // 줄마다
    const half = y <= 6 ? y - 1 : 12 - y + 1;                                   // 위는 넓어지고 아래는 뾰족하게
    for (let x = 8 - half; x <= 7 + half; x++) dot(x, y, y <= 6 ? '#9cf6ec' : '#3cc4b8'); // 윗면은 밝고 아래는 진하게
  }
  dot(6, 4, '#ffffff');                                                 // 반짝이는 점
  dot(7, 4, '#ffffff');                                                 // 흰 점 하나 더
  dot(5, 5, '#e8fffc');                                                 // 조금 흐린 점
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 밀 씨앗: 작은 노란 알갱이 여러 개 */
export function drawSeeds() {
  const { grid, dot } = createSprite();                                         // 빈 16×16 그림판
  [[5, 6], [9, 5], [7, 8], [11, 9], [4, 10], [8, 11], [10, 12], [6, 13]].forEach(([x, y]) => { // 알갱이 자리
    dot(x, y, '#d6c25a');                                               // 밝은 쪽과 그림자
    dot(x + 1, y, '#a8902e');                                           // 어두운 쪽
  });
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 밀 다발: 줄기 셋과 이삭 */
export function drawWheat() {
  const { grid, line } = createSprite();                                        // 빈 16×16 그림판
  [[4, 0], [7, 1], [10, 0]].forEach(([x, lean]) => {                            // 줄기마다
    line(x, 14, x + lean + 2, 6, '#b89a3a');                                    // 줄기
    line(x + lean + 2, 6, x + lean + 3, 1, '#e6c654');                          // 이삭
  });
  line(3, 11, 12, 11, '#8a6a22');                                               // 묶은 끈
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 빵: 갈색 덩어리와 칼집 */
export function drawBread() {
  const { grid, dot } = drawLump([8, 9], [6.5, 4], ['#c88a40', '#8e5a22', '#ecc27a']); // 빵 몸통
  [5, 8, 11].forEach((x) => {                                           // 칼집 자국
    dot(x, 7, '#f0d49a');                                               // 밝은 자국
    dot(x + 1, 8, '#f0d49a');                                           // 비스듬히 이어짐
  });
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 가죽: 넓적한 갈색 조각 */
export function drawLeather() {
  const { grid, dot } = drawLump([8, 8], [6, 5], ['#a8683a', '#6e3f1e', '#c88a5a']);  // 가죽 조각
  dot(4, 4, null);                                                      // 귀퉁이를 조금 파서 가죽 모양
  dot(12, 12, null);                                                    // 오른쪽 귀퉁이도
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 나무 문 아이콘: 판자 문과 위쪽 창 */
export function drawDoorIcon() {
  const { grid, line, dot } = createSprite();                                   // 빈 16×16 그림판
  for (let y = 1; y <= 14; y++) line(4, y, 11, y, y === 1 || y === 14 || y === 8 ? '#68461f' : '#a07440'); // 문짝
  for (let y = 3; y <= 6; y++) line(6, y, 9, y, '#c4e2ec');                     // 창
  dot(10, 10, '#3a3a40');                                                       // 손잡이
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 울타리 문: 양쪽 기둥과 가로대 두 줄 */
export function drawGateIcon() {
  const { grid, line } = createSprite();                        // 그림 도구
  [2, 3, 12, 13].forEach((x) => line(x, 3, x, 13, x % 2 ? '#8a6436' : '#b08652')); // 기둥 두 개
  [5, 6, 10, 11].forEach((y) => line(4, y, 11, y, y % 2 ? '#b08652' : '#8a6436')); // 가로대 두 줄
  line(7, 7, 7, 9, '#b08652');                                          // 가운데 이음
  line(8, 7, 8, 9, '#8a6436');                                          // 이음새 그림자
  return grid;                                                  // 완성된 그림
}

/** 불꽃 가루: 주황·노랑 알갱이 더미 */
export function drawPowder() {
  const { grid, dot } = createSprite();                         // 그림 도구
  for (let y = 8; y <= 13; y++) {                               // 아래로 갈수록 넓은 더미
    for (let x = 8 - (y - 7); x <= 7 + (y - 7); x++) dot(x, y, ['#e2622a', '#ffb13a', '#8a3a1c'][(x * 7 + y * 5) % 3]); // 세 가지 색 섞기
  }
  [[5, 4], [10, 5], [8, 2]].forEach(([x, y]) => dot(x, y, '#ffd86a')); // 튀는 불티
  return grid;                                                  // 완성된 그림
}

/** 사다리 아이콘: 양쪽 기둥과 가로대 */
export function drawLadderIcon() {
  const { grid, line } = createSprite();                                        // 빈 16×16 그림판
  line(4, 1, 4, 14, '#8a5e30');                                         // 양쪽 기둥
  line(11, 1, 11, 14, '#8a5e30');                                       // 오른쪽 기둥
  [3, 6, 9, 12].forEach((y) => line(5, y, 10, y, '#b07a44'));                   // 가로대
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 막대기 */
export function drawStick() {
  const { grid, line } = createSprite();                                        // 빈 16×16 그림판
  line(4, 12, 12, 4, COLORS.wood);                                              // 막대
  line(5, 12, 12, 5, COLORS.woodDark);                                          // 그림자
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 둥근 덩어리 (석탄·고기·사과에 씀): 가운데(cx,cy)에서 반지름 r 안을 칠하고 밝은 점을 찍는다 */
export function drawLump([cx, cy], [rx, ry], [main, shade, light]) {
  const { grid, dot, line } = createSprite();                                         // 빈 16×16 그림판
  for (let y = 0; y < SPRITE_SIZE; y++) {                                       // 칸마다
    for (let x = 0; x < SPRITE_SIZE; x++) {                                     // 하나씩 돌며
      const edge = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;                    // 타원 안쪽 정도 (1 이하가 안)
      if (edge <= 1) dot(x, y, edge > 0.6 && x + y > cx + cy ? shade : main);         // 오른쪽 아래 가장자리는 어둡게
    }
  }
  dot(Math.round(cx - rx / 2), Math.round(cy - ry / 2), light);                 // 반짝이는 점
  dot(Math.round(cx - rx / 2) + 1, Math.round(cy - ry / 2), light);             // 밝은 점 (반짝임)
  return { grid, dot, line };                                                         // 결과를 돌려줍니다.
}

/** 철 주괴: 납작한 사다리꼴 */
export function drawIngot(light = '#eef1f5', middle = '#c3c9d2', dark = '#8e96a1') {
  const { grid, line } = createSprite();                                        // 빈 16×16 그림판
  for (let y = 6; y <= 10; y++) line(4 - (y - 6), y, 12 - (y - 6) + 2, y, y < 8 ? light : middle); // 윗면은 밝고 옆면은 어둡게
  line(1, 11, 11, 11, dark);                                               // 바닥 그림자
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 실: 구불구불한 흰 줄 */
export function drawString() {
  const { grid, dot } = createSprite();                                         // 빈 16×16 그림판
  for (let x = 2; x < 14; x++) dot(x, Math.round(8 + Math.sin(x * 0.9) * 3), COLORS.string); // 물결 모양
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 깃털: 가운데 줄기와 양옆 깃 */
export function drawFeather() {
  const { grid, line } = createSprite();                                        // 빈 16×16 그림판
  for (let i = 0; i < 8; i++) {                                                 // 깃을 비스듬히 여러 줄
    line(5 + i, 11 - i, 4 + i, 8 - i, '#f4f4f4');                               // 왼쪽 깃
    line(5 + i, 11 - i, 8 + i, 12 - i, '#dcdcdc');                              // 오른쪽 깃 (조금 어둡게)
  }
  line(2, 14, 13, 3, '#b8b0a0');                                                // 가운데 줄기
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 화살: 막대·돌 촉·깃 */
export function drawArrow() {
  const { grid, dot, line } = createSprite();                                   // 빈 16×16 그림판
  line(3, 12, 12, 3, COLORS.wood);                                              // 화살대
  line(12, 1, 14, 3, '#9aa3ad');                                                // 촉
  line(11, 2, 13, 4, '#9aa3ad');                                                // 화살촉 (회색)
  dot(14, 1, '#6c6e73');                                                        // 촉 끝
  line(1, 12, 3, 14, '#f2f2f2');                                                // 깃
  line(2, 11, 4, 13, '#dcdcdc');                                                // 깃털 (흰색)
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 고기: 둥근 살코기와 하얀 기름 줄 (구우면 갈색) */
export function drawMeat(main, shade, fat) {
  const { grid, dot } = drawLump([8, 8], [6, 4.5], [main, shade, fat]);              // 살코기
  for (let x = 4; x <= 11; x++) dot(x, Math.round(7 + Math.sin(x) * 0.8), fat); // 기름 줄
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 사과: 빨간 공·꼭지·잎 */
export function drawApple(main = '#d0302a', shade = '#9a1e1a', light = '#ff8a7a') {
  const { grid, dot } = drawLump([8, 9.5], [5.5, 5], [main, shade, light]); // 빨간 몸
  dot(8, 3, COLORS.woodDark);                                           // 꼭지
  dot(8, 4, COLORS.woodDark);                                           // 꼭지 아래쪽
  dot(9, 3, '#4c9a2a');                                                 // 잎
  dot(10, 3, '#4c9a2a');                                                // 잎 오른쪽
  dot(10, 2, '#4c9a2a');                                                // 잎 끝
  return grid;                                                                  // 결과를 돌려줍니다.
}

// 종류(kind) → 그림 그리는 함수. 도구는 등급 색을 넘깁니다.
/** 소환 알: 바탕색 알에 점무늬 */
export function drawEgg([main, dots]) {
  const { grid, dot } = drawLump([8, 9], [4.6, 6], [main, main, '#ffffff']); // 알 모양
  [[6, 8], [9, 6], [10, 10], [7, 12], [5, 10], [9, 13]].forEach(([x, y]) => { // 점무늬
    dot(x, y, dots);                                                    // 무늬 왼쪽
    dot(x + 1, y, dots);                                                // 무늬 오른쪽
  });
  return grid;                                                  // 완성
}

/** 작은 가루 더미 (색 3가지) */
export function drawDust(a, b, c) {
  const { grid, dot } = createSprite();                         // 빈 그림
  [[7, 7], [5, 9], [8, 9], [10, 8], [4, 11], [6, 11], [9, 11], [11, 11], [7, 12], [5, 12], [10, 12], [8, 10], [6, 10]].forEach(([x, y], i) => { // 흩어진 알갱이
    dot(x, y, [a, b, c][i % 3]);                                        // 알갱이 왼쪽
    dot(x + 1, y, [b, c, a][i % 3]);                                    // 알갱이 오른쪽 (다른 색)
  });
  return grid;                                                  // 완성
}

/** 깎은 보석 (에메랄드·석영): 육각 모양 */
export function drawCutGem(light, main, dark) {
  const { grid, line, dot } = createSprite();                   // 빈 그림
  for (let y = 2; y <= 13; y++) {                                       // 가운데가 넓은 육각형
    const half = Math.min(4, y - 1, 14 - y);                            // 이 줄의 반너비
    line(8 - half, y, 7 + half, y, main);                               // 몸 색으로 채우고
    line(7 + half, y, 7 + half, y, dark);                               // 오른쪽은 어둡게
    line(8 - half, y, 8 - half, y, light);                              // 왼쪽은 밝게
  }
  line(6, 5, 6, 9, light);                                              // 반짝임
  dot(7, 4, '#ffffff');                                                 // 흰 점 하나 더
  return grid;                                                  // 완성
}

/** 둥근 구슬·눈 (눈이면 세로 눈동자) */
export function drawOrb(colors, pupil = null) {
  const { grid } = drawLump([8, 8], [5.2, 5.2], colors); // 동그라미
  if (pupil) {                                                          // 세로로 긴 눈동자
    for (let y = 5; y <= 10; y++) {                                     // 위에서 아래로
      grid[y][8] = pupil;                                               // 눈동자 한 줄
      if (y > 5 && y < 10) grid[y][7] = pupil;                          // 가운데는 두 칸 너비로
    }
  }
  return grid;                                           // 완성
}

/** 생선 (날생선은 푸른빛, 구우면 갈색) */
export function drawFish(main, shade, fin) {
  const { grid, dot, line } = drawLump([7, 8], [5, 3], [main, shade, fin]);   // 납작한 몸통
  for (let i = 0; i < 4; i++) line(12 + i, 7 - i, 12 + i, 9 + i, i === 3 ? shade : fin); // 부채꼴 꼬리
  dot(4, 7, '#16181c');                                          // 눈
  line(6, 4, 9, 5, fin);                                         // 등지느러미
  return grid;                                                   // 완성
}

/** 병 (물약이면 안에 색 있는 물이 참) */
export function drawBottle(liquid = null) {
  const { grid, dot, line } = createSprite();                    // 빈 그림
  line(6, 1, 9, 1, '#a8743e');                                          // 마개
  line(6, 2, 9, 2, '#8a5a2e');                                          // 마개 아래쪽 그림자
  line(6, 3, 6, 5, '#b8d4e0');                                          // 목
  line(9, 3, 9, 5, '#8fb0c0');                                          // 목 오른쪽 (어둡게)
  for (let y = 6; y <= 14; y++) {                                // 몸통
    const half = y === 6 || y === 14 ? 3 : 4;                    // 모서리는 좁게
    if (liquid && y > 7) line(8 - half, y, 7 + half, y, liquid); // 물약
    dot(8 - half, y, '#b8d4e0');                                        // 유리 벽
    dot(7 + half, y, '#8fb0c0');                                        // 오른쪽 벽 (어둡게)
  }
  line(5, 14, 10, 14, '#8fb0c0');                                // 바닥
  dot(6, 8, '#ffffff');                                                 // 반짝임
  dot(6, 9, '#ffffff');                                                 // 흰 점 하나 더
  return grid;                                                   // 완성
}

/** 별 모양 조각 */
export function drawStar() {
  const { grid, dot, line } = createSprite();                    // 빈 그림
  const HALVES = [0, 0, 1, 1, 6, 5, 4, 3, 3, 4, 4, 2];           // 줄마다 별의 반 폭
  HALVES.forEach((half, i) => line(8 - half, i + 2, 8 + half, i + 2, i < 6 ? '#ffe27a' : '#f0b83a')); // 위는 밝게
  line(6, 13, 10, 13, null);                                     // 아래 가운데를 비워 다리 두 개로
  dot(7, 6, '#fffbe0');                                                 // 반짝임
  dot(8, 6, '#fffbe0');                                                 // 오른쪽으로 하나 더
  dot(7, 7, '#fffbe0');                                                 // 아래로 하나 더
  return grid;                                                   // 완성
}

/** 지도 */
export function drawMap() {
  const { grid, dot, line } = createSprite();                    // 빈 그림
  for (let y = 2; y <= 13; y++) line(2, y, 13, y, y % 5 === 0 ? '#d8c08a' : '#ecd9a4'); // 종이
  line(2, 13, 13, 13, '#b89a5e');                                       // 종이 그림자
  line(13, 2, 13, 13, '#b89a5e');                                       // 오른쪽 그림자
  [[4, 11], [5, 10], [6, 9], [8, 8], [9, 6]].forEach(([x, y]) => dot(x, y, '#8a5a2e')); // 점선 길
  line(10, 3, 12, 5, '#d0302a');                                        // 보물 X
  line(12, 3, 10, 5, '#d0302a');                                        // 반대쪽 획
  return grid;                                                   // 완성
}
