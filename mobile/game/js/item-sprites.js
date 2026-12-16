/**
 * item-sprites.js
 * 역할: 물건마다 알맞은 픽셀 그림을 골라 만들어 두고, 인벤토리 칸에 그린다.
 * 사용처: inventory.js 등이 drawItemIcon(), item-models.js가 SPRITES를 쓴다.
 */

import { ITEM_TYPES, TIER_COLORS } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { SPRITE_SIZE, createSprite } from './sprite-canvas.js'; // 픽셀 그림판(sprite-canvas.js)에서 가져옵니다.
import { drawApple, drawArrow, drawBottle, drawBread, drawCutGem, drawDoorIcon, drawDust, drawEgg, drawFeather, drawFish, drawGateIcon, drawGem, drawIngot, drawLadderIcon, drawLeather, drawLump, drawMap, drawMeat, drawOrb, drawPowder, drawSeeds, drawStar, drawStick, drawString, drawWheat } from './goods-drawings.js'; // 재료·음식 그림(goods-drawings.js)에서 가져옵니다.
import { drawArmor, drawAxe, drawBoomerang, drawBow, drawBucket, drawCompass, drawHoe, drawLighter, drawPickaxe, drawRod, drawShield, drawShovel, drawStaff, drawSword, drawWings } from './tool-drawings.js'; // 도구 그림(tool-drawings.js)에서 가져옵니다.

const TOOL_DRAWERS = { sword: drawSword, pickaxe: drawPickaxe, axe: drawAxe, shovel: drawShovel, hoe: drawHoe }; // 도구 종류별 그리는 함수 괭이

const OTHER_DRAWERS = {                                                         // 이름 → 그림 함수
  bow: drawBow,                                                                 // 활
  stick: drawStick,                                                             // 막대기
  coal: () => drawLump([8, 8], [5.5, 5], ['#2c2c31', '#1a1a1d', '#5a5a64']).grid,     // 검은 덩어리
  ironIngot: drawIngot,                                                         // 철 주괴
  string: drawString,                                                           // 실
  feather: drawFeather,                                                         // 깃털
  arrow: drawArrow,                                                             // 화살
  rawMeat: () => drawMeat('#e0707a', '#b04a55', '#f6d8d8'),                     // 분홍 날고기
  cookedMeat: () => drawMeat('#8a4a28', '#5e3018', '#c98a55'),                  // 갈색 구운 고기
  apple: drawApple,                                                             // 사과
  diamond: drawGem,                                                             // 다이아몬드
  leather: drawLeather,                                                         // 가죽
  seeds: drawSeeds,                                                             // 밀 씨앗
  wheat: drawWheat,                                                             // 밀
  bread: drawBread,                                                             // 빵
  door: drawDoorIcon,                                                           // 나무 문
  ladder: drawLadderIcon,                                                       // 사다리
  goldIngot: () => drawIngot('#ffe884', '#f0c040', '#b98a24'),  // 금 주괴
  goldenApple: () => drawApple('#f2c53a', '#b98420', '#fff3b0'), // 황금 사과
  fenceGate: drawGateIcon,                                      // 울타리 문
  blastPowder: drawPowder,                                      // 불꽃 가루
  copperIngot: () => drawIngot('#f6b48c', '#d07a4a', '#8a4426'),  // 구리 주괴
  redDust: () => drawDust('#ff5a4a', '#d0201a', '#8a0c10'),       // 붉은 가루
  lapis: () => drawLump([8, 8], [5, 5], ['#2c50cc', '#16307e', '#7a9aff']).grid, // 청금석
  emerald: () => drawCutGem('#a8ffc6', '#2cc060', '#128042'),     // 에메랄드
  quartz: () => drawCutGem('#ffffff', '#ece2d8', '#c0a89c'),      // 석영
  goldNugget: () => drawLump([8, 9], [3.2, 2.8], ['#f0c040', '#b98a24', '#fff0a0']).grid, // 금 조각
  glowDust: () => drawDust('#fff2b0', '#ffd060', '#d89a30'),      // 빛 가루
  flameRod: () => {                                               // 화염 막대
    const { grid, line } = createSprite();                        // 빈 16×16 그림판
    line(4, 13, 12, 3, '#ffb030');                                // 밝은 주황 막대
    line(5, 13, 13, 3, '#e8701a');                                // 어두운 쪽
    line(5, 12, 11, 4, '#ffe890');                                // 가운데 밝은 줄
    return grid;                                                  // 완성된 그림
  },
  flamePowder: () => drawDust('#ffe27a', '#ff9a2a', '#d8501a'),   // 화염 가루
  voidPearl: () => drawOrb(['#2a7a72', '#0e3a3a', '#9affea']),      // 공허 구슬
  starEye: () => drawOrb(['#58e0c4', '#2a8a7c', '#e0fff8'], '#0c1830'), // 별의 눈
  alloyScrap: () => drawLump([8, 8], [5, 4], ['#6e564a', '#3a2822', '#a08474']).grid, // 고대 조각
  alloyIngot: () => drawIngot('#7a727e', '#4e4852', '#2a262e'),   // 흑강 주괴
  lighter: drawLighter,                                           // 점화석
  bucket: () => drawBucket(),                                     // 양동이
  waterBucket: () => drawBucket('#3a78d8'),                       // 물 양동이
  lavaBucket: () => drawBucket('#ff8a20'),                        // 용암 양동이
  voidFruit: () => drawApple('#a060e0', '#5a2a94', '#e8c8ff'),    // 공허 열매
  compass: drawCompass,                                           // 나침반
  rawFish: () => drawFish('#7aa6c8', '#466a8a', '#b8d8ec'),       // 날생선
  cookedFish: () => drawFish('#b8783e', '#7a4a22', '#e0a868'),    // 구운 생선
  fishingRod: drawRod,                                            // 낚싯대
  shield: drawShield,                                             // 방패
  bottle: () => drawBottle(),                                     // 빈 병
  starShard: drawStar,                                            // 별조각
  starStaff: drawStaff,                                           // 별 지팡이
  waveBoomerang: drawBoomerang,                                   // 부메랑
  treasureMap: drawMap,                                           // 유적 지도
  emberJelly: () => drawLump([8, 9], [5, 4.5], ['#ff8a20', '#b8400e', '#ffe27a']).grid, // 용암 젤리
};

export const SPRITES = {};                                                             // 물건 번호 → 그림 (처음 한 번만 그림)

Object.entries(ITEM_TYPES).forEach(([id, type]) => {                            // 물건마다
  if (type.kind === 'egg') {                                      // 소환 알
    SPRITES[id] = drawEgg(type.eggColors);                        // 알 색으로 그림
    return;                                                       // 여기서 끝
  }
  if (type.kind === 'potion') {                                   // 물약은 물 색만 다름
    SPRITES[id] = drawBottle(type.liquid);                        // 물약 색으로 그림
    return;                                                       // 여기서 끝
  }
  if (type.glides) {                                              // 활공 날개
    SPRITES[id] = drawWings();                                    // 날개를 그림
    return;                                                       // 여기서 끝
  }
  if (type.kind === 'armor') {                                    // 갑옷은 칸 모양 + 등급 색
    SPRITES[id] = drawArmor(TIER_COLORS[type.tier], type.armorSlot); // 부위와 등급에 맞게 그림
    return;                                                       // 여기서 끝
  }
  SPRITES[id] = TOOL_DRAWERS[type.kind] ? TOOL_DRAWERS[type.kind](TIER_COLORS[type.colorTier ?? type.tier]) : OTHER_DRAWERS[type.key](); // 그림을 한 번 그려 둡니다.
});

/**
 * 인벤토리 칸에 물건 그림을 그린다.
 * @param {CanvasRenderingContext2D} ctx - 그림판 도구
 * @param {number} itemId - 물건 번호
 * @param {number} size - 그림판 크기(픽셀)
 */
export function drawItemIcon(ctx, itemId, size) {
  ctx.clearRect(0, 0, size, size);                                             // 비우고
  const pixel = size / SPRITE_SIZE;                                            // 그림 1칸의 화면 크기
  SPRITES[itemId].forEach((row, y) => row.forEach((color, x) => {              // 칸마다
    if (!color) return;                                                        // 투명이면 건너뜀
    ctx.fillStyle = color;                                                     // 그 색으로
    ctx.fillRect(Math.floor(x * pixel), Math.floor(y * pixel), Math.ceil(pixel), Math.ceil(pixel)); // 네모를 칠합니다.
  }));
}
