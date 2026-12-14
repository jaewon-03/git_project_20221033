/**
 * items.js
 * 역할: [NEW] 블록이 아닌 물건(무기·도구: 돌 검, 활, 돌 곡괭이)의 종류·성능·픽셀 그림을 정하고,
 *       그림으로 인벤토리 아이콘과 손에 드는 입체 모양(픽셀마다 작은 상자)을 만든다.
 * 사용처: inventory.js(아이콘), hand.js·avatar.js(손에 든 모양), interaction.js(공격력·캐기 속도)
 * NOTE: 블록 번호(1~13)와 겹치지 않게 물건 번호는 100부터 쓴다. 그림은 직접 정한 색으로 코드가 점을 찍어 만든다.
 */

import * as THREE from 'three'; // [NEW] Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { BLOCK_TYPES } from './blocks.js'; // [NEW] 블록 종류(blocks.js)에서 가져옵니다.

export const FIRST_ITEM_ID = 100;   // [NEW] 물건 번호는 100부터 (100 미만은 블록)
const SPRITE_SIZE = 16;             // [NEW] 물건 그림 크기 (16×16 픽셀)

// [NEW] 물건 종류: kind(sword 검 / bow 활 / pickaxe 곡괭이), damage(때릴 때 좀비 체력 감소), mineSpeed(캐기 속도 배수)
export const ITEM_TYPES = {
  100: { key: 'stoneSword', name: '돌 검', kind: 'sword', damage: 10 },              // [NEW] 2번에 좀비를 쓰러뜨림
  101: { key: 'bow', name: '활', kind: 'bow', damage: 2 },                           // [NEW] 우클릭을 꾹 눌렀다 떼면 화살 (가까이 때리면 약함)
  102: { key: 'stonePickaxe', name: '돌 곡괭이', kind: 'pickaxe', damage: 4, mineSpeed: 3 }, // [NEW] 돌·벽돌·광석을 3배 빨리 캠
};
export const ITEM_ID = {};                                                       // [NEW] 이름 → 번호 (예: ITEM_ID.bow → 101)
Object.entries(ITEM_TYPES).forEach(([id, type]) => { ITEM_ID[type.key] = Number(id); }); // [NEW] 표를 채웁니다.

/** [NEW] 블록이 아닌 물건(무기·도구)인지 */
export function isTool(itemId) {
  return itemId >= FIRST_ITEM_ID;                                                // [NEW] 100 이상이면 물건
}

/** [NEW] 저장된 번호가 블록이나 물건으로 올바른지 (공기 0은 아님) */
export function isValidItemId(itemId) {
  return (itemId > 0 && itemId < BLOCK_TYPES.length) || ITEM_TYPES[itemId] !== undefined; // [NEW]
}

/** [NEW] 번호의 이름 (블록이면 블록 이름) */
export function getItemName(itemId) {
  return isTool(itemId) ? ITEM_TYPES[itemId].name : BLOCK_TYPES[itemId].name;    // [NEW]
}

/** [NEW] 한 칸에 몇 개까지 쌓이는지 (무기·도구는 1개) */
export function getStackLimit(itemId, blockStack) {
  return isTool(itemId) ? 1 : blockStack;                                        // [NEW]
}

// ----- [NEW] 픽셀 그림: 16×16 칸에 색을 찍어 만든다 -----
const COLORS = {                    // [NEW] 그림에 쓰는 색 (직접 정함)
  outline: '#2b2b30',               // [NEW] 테두리
  steelLight: '#d9dee5',            // [NEW] 밝은 돌날
  steelDark: '#8f97a3',             // [NEW] 어두운 돌날
  wood: '#8a5a2e',                  // [NEW] 나무 손잡이
  woodDark: '#5c3a1c',              // [NEW] 어두운 나무
  guard: '#c99a3c',                 // [NEW] 칼 손잡이 막이 (황동색)
  string: '#e8e4d8',                // [NEW] 활시위
};

/**
 * [NEW] 빈 16×16 그림(칸마다 색 또는 null)을 만들고, 점·선을 찍는 도구를 준다.
 * @returns {{grid: (string|null)[][], dot: function, line: function}}
 */
function createSprite() {
  const grid = Array.from({ length: SPRITE_SIZE }, () => Array(SPRITE_SIZE).fill(null)); // [NEW] 모두 투명
  const dot = (x, y, color) => {                                                // [NEW] 점 하나
    if (x >= 0 && x < SPRITE_SIZE && y >= 0 && y < SPRITE_SIZE) grid[y][x] = color; // [NEW] 그림 안이면 칠합니다.
  };
  const line = (x0, y0, x1, y1, color) => {                                     // [NEW] 두 점을 잇는 선
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));               // [NEW] 찍을 점 수
    for (let i = 0; i <= steps; i++) {                                          // [NEW] 점마다
      const t = steps === 0 ? 0 : i / steps;                                    // [NEW] 0~1 진행
      dot(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), color); // [NEW] 가장 가까운 칸에 찍습니다.
    }
  };
  return { grid, dot, line };                                                   // [NEW]
}

/** [NEW] 돌 검: 오른쪽 위로 뻗은 날, 가로 막이, 왼쪽 아래 손잡이 */
function drawSword() {
  const { grid, dot, line } = createSprite();                                   // [NEW] 빈 그림
  line(5, 9, 14, 0, COLORS.steelLight);                                         // [NEW] 날 가운데 (밝게)
  line(5, 10, 14, 1, COLORS.steelDark);                                         // [NEW] 날 아래쪽 (어둡게)
  line(6, 9, 15, 0, COLORS.steelDark);                                          // [NEW] 날 위쪽 모서리
  line(2, 8, 6, 12, COLORS.guard);                                              // [NEW] 손잡이 막이
  line(4, 11, 1, 14, COLORS.wood);                                              // [NEW] 손잡이
  dot(0, 15, COLORS.woodDark);                                                  // [NEW] 손잡이 끝
  dot(1, 15, COLORS.woodDark);                                                  // [NEW]
  return grid;                                                                  // [NEW]
}

/** [NEW] 활: 왼쪽 위에서 오른쪽 아래로 휜 나무 활대와 곧은 시위 */
function drawBow() {
  const { grid, dot, line } = createSprite();                                   // [NEW] 빈 그림
  line(3, 13, 13, 3, COLORS.string);                                            // [NEW] 시위 (곧은 선)
  for (let degree = 180; degree <= 270; degree += 3) {                          // [NEW] 4분의 1 원으로 활대를 그립니다.
    const angle = (degree * Math.PI) / 180;                                     // [NEW] 각도(라디안)
    const x = Math.round(14 + Math.cos(angle) * 11);                            // [NEW] 원 위의 x
    const y = Math.round(14 + Math.sin(angle) * 11);                            // [NEW] 원 위의 y
    dot(x, y, COLORS.wood);                                                     // [NEW] 활대
    dot(x + 1, y + 1, COLORS.woodDark);                                         // [NEW] 안쪽 그림자로 두께감
  }
  line(5, 6, 6, 5, COLORS.outline);                                             // [NEW] 가운데 손잡이(감은 끈)
  dot(3, 14, COLORS.woodDark);                                                  // [NEW] 아래 끝
  dot(14, 3, COLORS.woodDark);                                                  // [NEW] 위 끝
  return grid;                                                                  // [NEW]
}

/** [NEW] 돌 곡괭이: 왼쪽 아래에서 올라간 손잡이와 위쪽의 휜 돌 머리 */
function drawPickaxe() {
  const { grid, line } = createSprite();                                        // [NEW] 빈 그림
  line(1, 14, 10, 5, COLORS.wood);                                              // [NEW] 손잡이
  line(2, 14, 10, 6, COLORS.woodDark);                                          // [NEW] 손잡이 그림자
  line(4, 2, 8, 1, COLORS.steelLight);                                          // [NEW] 머리 왼쪽 (끝이 살짝 아래로)
  line(8, 1, 12, 3, COLORS.steelLight);                                         // [NEW] 머리 가운데
  line(12, 3, 14, 7, COLORS.steelLight);                                        // [NEW] 머리 오른쪽
  line(4, 3, 8, 2, COLORS.steelDark);                                           // [NEW] 머리 아래쪽 그림자
  line(8, 2, 11, 4, COLORS.steelDark);                                          // [NEW]
  line(13, 4, 13, 8, COLORS.steelDark);                                         // [NEW]
  line(3, 3, 3, 4, COLORS.steelDark);                                           // [NEW] 왼쪽 끝
  return grid;                                                                  // [NEW]
}

const SPRITES = { 100: drawSword(), 101: drawBow(), 102: drawPickaxe() };       // [NEW] 물건 번호 → 그림 (처음 한 번만 그림)

/**
 * [NEW] 인벤토리 칸에 물건 그림을 그린다.
 * @param {CanvasRenderingContext2D} ctx - 그림판 도구
 * @param {number} itemId - 물건 번호
 * @param {number} size - 그림판 크기(픽셀)
 */
export function drawItemIcon(ctx, itemId, size) {
  ctx.clearRect(0, 0, size, size);                                             // [NEW] 비우고
  const pixel = size / SPRITE_SIZE;                                            // [NEW] 그림 1칸의 화면 크기
  SPRITES[itemId].forEach((row, y) => row.forEach((color, x) => {              // [NEW] 칸마다
    if (!color) return;                                                        // [NEW] 투명이면 건너뜀
    ctx.fillStyle = color;                                                     // [NEW] 그 색으로
    ctx.fillRect(Math.floor(x * pixel), Math.floor(y * pixel), Math.ceil(pixel), Math.ceil(pixel)); // [NEW] 네모를 칠합니다.
  }));
}

// [NEW] 물건 입체 모양 재질: 꼭짓점마다 색을 넣으므로 하나를 모든 물건이 같이 씁니다.
export const toolMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
const geometryCache = new Map();    // [NEW] 물건 번호 → 입체 모양 (한 번 만들면 다시 씀)
const PIXEL_FACES = [               // [NEW] 픽셀 상자의 6면: 방향과 꼭짓점 4개 (0~1)
  { dir: [0, 0, 1], shade: 1.0, corners: [[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]] },   // [NEW] 앞
  { dir: [0, 0, -1], shade: 0.75, corners: [[1, 0, 0], [0, 0, 0], [1, 1, 0], [0, 1, 0]] }, // [NEW] 뒤
  { dir: [-1, 0, 0], shade: 0.8, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 0], [0, 1, 1]] },  // [NEW] 왼쪽
  { dir: [1, 0, 0], shade: 0.8, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 1], [1, 1, 0]] },   // [NEW] 오른쪽
  { dir: [0, 1, 0], shade: 0.95, corners: [[0, 1, 1], [1, 1, 1], [0, 1, 0], [1, 1, 0]] },  // [NEW] 위
  { dir: [0, -1, 0], shade: 0.6, corners: [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1]] },  // [NEW] 아래
];

/**
 * [NEW] 물건 그림을 두께 있는 입체로 만든다. 색이 있는 픽셀마다 작은 상자를 놓고, 옆 픽셀과 맞닿은 옆면은 뺀다.
 * 크기는 가로·세로 1, 두께 1/16이고 가운데가 원점이다.
 * PERF: 픽셀 상자를 물체 하나로 합쳐서 그리기 한 번에 끝난다. 물건마다 한 번만 만든다.
 * @param {number} itemId - 물건 번호
 * @returns {THREE.BufferGeometry} 입체 모양
 */
export function buildItemGeometry(itemId) {
  if (geometryCache.has(itemId)) return geometryCache.get(itemId);            // [NEW] 이미 만들었으면 그대로
  const grid = SPRITES[itemId];                                                // [NEW] 그림
  const positions = []; const normals = []; const colors = []; const indices = []; // [NEW] 꼭짓점 목록들
  const unit = 1 / SPRITE_SIZE;                                                // [NEW] 픽셀 한 칸 크기
  const color = new THREE.Color();                                             // [NEW] 색 계산용 (계속 다시 씀)
  const isFilled = (x, y) => x >= 0 && x < SPRITE_SIZE && y >= 0 && y < SPRITE_SIZE && grid[y][x] !== null; // [NEW] 색이 있는 칸인지
  grid.forEach((row, y) => row.forEach((hex, x) => {                           // [NEW] 칸마다
    if (!hex) return;                                                          // [NEW] 투명이면 건너뜀
    color.set(hex).convertSRGBToLinear();                                      // [NEW] 화면 색 → 계산용 색
    PIXEL_FACES.forEach((face) => {                                            // [NEW] 6면 중
      if (face.dir[0] !== 0 && isFilled(x + face.dir[0], y)) return;           // [NEW] 옆 픽셀과 붙은 면은 안 보이므로 뺍니다.
      if (face.dir[1] !== 0 && isFilled(x, y - face.dir[1])) return;           // [NEW] (그림은 y가 아래로 커서 위아래를 뒤집어 봅니다)
      const first = positions.length / 3;                                      // [NEW] 이번 면 첫 꼭짓점 번호
      face.corners.forEach(([cx, cy, cz]) => {                                 // [NEW] 꼭짓점 4개
        positions.push((x + cx) * unit - 0.5, (SPRITE_SIZE - 1 - y + cy) * unit - 0.5, (cz - 0.5) * unit); // [NEW] 가운데가 원점, 위가 +y
        normals.push(face.dir[0], face.dir[1], face.dir[2]);                   // [NEW] 면 방향
        colors.push(color.r * face.shade, color.g * face.shade, color.b * face.shade); // [NEW] 면마다 밝기를 달리해 입체감
      });
      indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3); // [NEW] 삼각형 2개
    });
  }));
  const geometry = new THREE.BufferGeometry();                                 // [NEW] 빈 모양
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); // [NEW] 위치
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); // [NEW] 방향
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));  // [NEW] 색
  geometry.setIndex(indices);                                                  // [NEW] 삼각형 순서
  geometryCache.set(itemId, geometry);                                         // [NEW] 기억해 두고
  return geometry;                                                             // [NEW] 돌려줍니다.
}
