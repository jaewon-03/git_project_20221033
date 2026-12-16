/**
 * dimensions.js
 * 역할: 세 세계(지상·지옥·공허의 섬)의 이름·하늘·빛과 지형을 정한다. 지상에 하나 있는 '별의 제단' 자리도 정한다.
 * 사용처: world.js(청크 만들기), sky.js(하늘·안개), travel.js(이동), structures.js(건물 자리)
 * NOTE: 실제 장르의 '문을 만들어 다른 세계로 간다'는 방식만 따르고, 이름·모양·색은 모두 직접 정했다.
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 현재 상태(state.js)에서 가져옵니다.
import { BLOCK_ID } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { createNoiseColumn, createIslandCaveColumn } from './caves.js'; // [NEW] 동굴 무늬(caves.js)에서 가져옵니다.
import { createNoise2D, hashToUnit, valueNoise3D, isInVein, getTerrainHeight, getGeneratedBlock } from './terrain.js'; // 지형 도구(terrain.js)에서 가져옵니다.

// 세계마다 다른 값: sky(하늘·안개 색), fog(안개 시작·끝 비율), ambient(은은한 빛), minLight(빛 없는 곳 밝기), hasSky(해·달·구름·날씨가 있는지)
export const DIMENSIONS = {
  over: { name: '지상 세계', icon: '🌳', hasSky: true, minLight: CONFIG.CAVE_MIN_LIGHT }, // 처음 시작하는 세계
  hell: { name: '지옥', icon: '🔥', hasSky: false, sky: 0x3a0d0a, fog: [0.2, 1], ambient: 1.25, minLight: 0.42 }, // 용암 바다와 붉은 바위
  void: { name: '공허의 섬', icon: '🌌', hasSky: false, sky: 0x0c0a1c, fog: [0.7, 1.5], ambient: 1.05, minLight: 0.3 }, // 별 속에 떠 있는 섬
};

/** 지금 세계의 정보 */
export function getDimension() {
  return DIMENSIONS[state.dimension];                           // 이름·색·빛
}

// ===== 지옥 =====
const hellBiomeNoise = createNoise2D(CONFIG.WORLD_SEED + 301);  // 지옥 땅 종류 무늬 (이끼·수렁)
const hellRockNoise = createNoise2D(CONFIG.WORLD_SEED + 302);   // 현무암 지대 무늬

/** 바위를 더 많게 하는 값: 바닥·천장·가운데 바위층에 가까울수록 커진다 */
function getHellEdge(y) {
  if (y > 37) return (y - 37) * 0.14;                           // [NEW] 천장 쪽
  if (y >= 5) return 0;                                         // [NEW] 위층 동굴 가운데
  if (y > CONFIG.HELL_CRUST_TOP) return (5 - y) * 0.16;         // [NEW] 용암 바다 바닥 쪽 (그 위는 넓은 용암 바다)
  const ceiling = CONFIG.HELL_CRUST_BOTTOM - 6;                 // [NEW] 깊은 동굴 천장이 시작되는 높이
  if (y > ceiling) return (y - ceiling) * 0.14;                 // [NEW] 깊은 동굴의 천장 쪽
  return Math.max(0, CONFIG.WORLD_BOTTOM_Y + 5 - y) * 0.16;     // [NEW] 세계 바닥 쪽
}

/**
 * 지옥의 기둥 하나에서 바위인 칸을 알려 주는 함수를 만든다. (아니면 빈 곳이나 용암)
 * 용암 바다가 있는 위층 동굴과, 그 밑 바위층 아래의 깊은 동굴 두 층으로 되어 있다.
 */
function createHellColumn(x, z) {
  const large = createNoiseColumn(x * 0.05, z * 0.05, { scaleY: 0.07, salt: 61 }); // [NEW] 큰 덩어리
  const small = createNoiseColumn(x * 0.13, z * 0.13, { scaleY: 0.15, salt: 67 }); // [NEW] 잔 무늬
  return (y) => {                                               // [NEW] 높이마다
    if (y <= CONFIG.WORLD_BOTTOM_Y || y >= CONFIG.HELL_ROOF_Y) return true; // [NEW] 맨 아래·맨 위는 기반암
    if (y <= CONFIG.HELL_CRUST_TOP && y >= CONFIG.HELL_CRUST_BOTTOM) return true; // [NEW] 용암 바다가 새지 않게 막는 바위층
    return large(y) * 0.75 + small(y) * 0.35 + getHellEdge(y) > CONFIG.HELL_DENSITY; // [NEW] 기준보다 크면 바위
  };
}

/** 지옥 한 칸의 블록. isSolidAt(y)는 같은 기둥에서 바위인지 알려 주는 함수 */
function pickHellBlock(x, y, z, isSolidAt) {
  if (y === CONFIG.WORLD_BOTTOM_Y || y === CONFIG.HELL_ROOF_Y) return BLOCK_ID.bedrock; // [NEW] 뚫을 수 없는 바닥과 천장
  const lavaY = y > CONFIG.HELL_CRUST_BOTTOM ? CONFIG.HELL_LAVA_Y : CONFIG.HELL_DEEP_LAVA_Y; // [NEW] 이 층의 용암 높이 (위층은 바다, 깊은 층은 바닥 호수)
  const biome = hellBiomeNoise(x * 0.018, z * 0.018);           // 땅 종류 (-1~1)
  if (!isSolidAt(y)) {                                          // 빈 곳이면
    if (y <= lavaY) return BLOCK_ID.lava;                       // [NEW] 낮은 곳은 용암
    const isNearCeiling = y > lavaY + 9 && (isSolidAt(y + 1) || isSolidAt(y + 2)); // [NEW] 천장 바로 아래인지
    if (isNearCeiling && valueNoise3D(x * 0.27, y * 0.27, z * 0.27, 71) > 0.5) return BLOCK_ID.glowRock; // 매달린 빛나는 돌
    const canGrow = biome > 0.3 && y > lavaY + 1 && isSolidAt(y - 1); // [NEW] 불이끼 땅 바로 위
    if (canGrow && hashToUnit(x, y, z, 73) < 0.07) return BLOCK_ID.emberShroom; // 불버섯
    return BLOCK_ID.air;                                        // 빈칸
  }
  const isTop = !isSolidAt(y + 1);                              // 맨 윗면인지
  if (isTop && y <= lavaY + 1 && y >= lavaY - 1 && hashToUnit(x, y, z, 74) < 0.4) return BLOCK_ID.hotStone; // [NEW] 용암 가장자리의 뜨거운 돌
  if (biome < -0.38 && y > lavaY - 2 && (isTop || !isSolidAt(y + 2) || !isSolidAt(y + 3))) return BLOCK_ID.mireSand; // 수렁 모래 골짜기 (3칸 깊이)
  if (isTop && biome > 0.3 && y > lavaY) return BLOCK_ID.emberMoss; // [NEW] 불이끼 땅
  if (y <= CONFIG.ANCIENT_MAX_Y && !isTop && hashToUnit(x, y, z, 75) < CONFIG.ANCIENT_CHANCE) return BLOCK_ID.ancientOre; // 고대 광석
  if (isInVein(x, y, z, CONFIG.HELL_QUARTZ)) return BLOCK_ID.quartzOre; // 석영 광맥
  if (isInVein(x, y, z, CONFIG.HELL_GOLD)) return BLOCK_ID.hellGoldOre; // 지옥 금 광맥
  if (hellRockNoise(x * 0.022, z * 0.022) > 0.5) return BLOCK_ID.basalt; // 현무암 지대
  return BLOCK_ID.hellRock;                                     // 지옥암
}

// ===== 공허의 섬 =====
const voidNoise = createNoise2D(CONFIG.WORLD_SEED + 401);       // 섬 모양 무늬

/** 이 자리(x, z)의 섬 윗면·아랫면 높이. 섬이 없으면 null */
export function getVoidColumn(x, z) {
  const distance = Math.hypot(x, z);                            // 가운데에서 거리
  const coast = CONFIG.VOID_ISLAND_RADIUS + voidNoise(x * 0.04, z * 0.04) * 6; // 울퉁불퉁한 가운데 섬 가장자리
  if (distance < coast) {                                       // 가운데 섬
    const inside = 1 - (distance / coast) ** 2;                 // 안쪽일수록 1
    const top = CONFIG.VOID_SURFACE_Y + Math.round(voidNoise(x * 0.03 + 500, z * 0.03) * 1.6 * inside); // 완만한 땅
    return { top, bottom: Math.round(top - 2 - inside * CONFIG.VOID_ISLAND_DEPTH - Math.abs(voidNoise(x * 0.12, z * 0.12)) * 3 * (1 + inside)) }; // [NEW] 아래로 갈수록 뾰족
  }
  if (distance < CONFIG.VOID_OUTER_START) return null;          // 가운데 섬 둘레는 빈 하늘
  const shape = voidNoise(x * 0.024 + 900, z * 0.024);          // 바깥 섬 무늬
  if (shape < 0.42) return null;                                // 빈 하늘
  const inside = (shape - 0.42) / 0.58;                         // 안쪽일수록 1
  const top = CONFIG.VOID_SURFACE_Y + Math.round(voidNoise(x * 0.011, z * 0.011 + 300) * 6); // 섬마다 다른 높이
  return { top, bottom: Math.round(top - 1 - inside * CONFIG.VOID_OUTER_DEPTH) }; // [NEW] 얇은 가장자리
}

// 흑요석 기둥 목록 { x, z, radius, top } (원을 따라 높이가 서로 다름)
export const VOID_PILLARS = Array.from({ length: CONFIG.VOID_PILLARS }, (_, i) => {
  const angle = ((i + 0.5) / CONFIG.VOID_PILLARS) * Math.PI * 2; // 둘러선 각도
  return { x: Math.round(Math.cos(angle) * CONFIG.VOID_PILLAR_RADIUS), z: Math.round(Math.sin(angle) * CONFIG.VOID_PILLAR_RADIUS), radius: 2 + (i % 2) * 0.6, top: 27 + ((i * 5) % 8) * 1.5 | 0 }; // 자리·굵기·높이
});

/** 공허의 섬 기둥 하나의 정보: 섬 높이와 섬 속 동굴 */
function createVoidColumn(x, z) {
  const column = getVoidColumn(x, z);                           // [NEW] 섬 윗면·아랫면 (섬이 없으면 null)
  const isCave = column ? createIslandCaveColumn(x, z, column) : () => false; // [NEW] 섬 속의 빈 곳
  return { column, isCave };                                    // [NEW] 묶어서 돌려줌
}

/** 공허의 섬 한 칸의 블록 */
function pickVoidBlock(x, y, z, { column, isCave }) { // [NEW] 섬 높이와 섬 속 동굴을 함께 받음
  if (Math.abs(x) < 32 && Math.abs(z) < 32) {                   // 기둥이 있을 수 있는 곳
    for (const pillar of VOID_PILLARS) {                        // 기둥마다
      if (Math.hypot(x - pillar.x, z - pillar.z) > pillar.radius) continue; // 기둥 밖
      if (y <= pillar.top && column && y >= column.bottom) return BLOCK_ID.obsidian; // 기둥 몸
      if (y === pillar.top + 1 && x === pillar.x && z === pillar.z) return BLOCK_ID.healCrystal; // 꼭대기의 회복 수정
    }
  }
  if (!column || y > column.top + 1 || y < column.bottom) return BLOCK_ID.air; // 섬 밖
  if (y === column.top + 1) {                                   // 땅 바로 위
    const isOuter = Math.hypot(x, z) > CONFIG.VOID_OUTER_START; // 바깥 섬인지
    return hashToUnit(x, 0, z, 81) < (isOuter ? 0.05 : 0.004) ? BLOCK_ID.voidFlower : BLOCK_ID.air; // 공허꽃 (바깥 섬에 많음)
  }
  if (isCave(y)) {                                              // [NEW] 섬 속 동굴
    const isFloor = !isCave(y - 1);                             // [NEW] 바로 아래가 바닥인지
    return isFloor && hashToUnit(x, y, z, 82) < 0.06 ? BLOCK_ID.voidFlower : BLOCK_ID.air; // [NEW] 바닥에는 빛나는 공허꽃이 드문드문
  }
  return BLOCK_ID.voidStone;                                    // 공허석
}

/** 세계에 맞는 한 칸의 블록 (아직 불러오지 않은 청크를 물어볼 때) */
export function getDimensionBlock(x, y, z) {
  if (state.dimension === 'hell') return pickHellBlock(x, y, z, createHellColumn(x, z)); // [NEW] 지옥
  if (state.dimension === 'void') return pickVoidBlock(x, y, z, createVoidColumn(x, z)); // [NEW] 공허의 섬
  return getGeneratedBlock(x, y, z);                            // 지상
}

/** 지옥·공허의 섬 기둥 하나를 위아래로 채운다. (PERF: 바위 계산을 기둥마다 한 번만) */
export function fillDimensionColumn(x, z, write) {
  if (state.dimension === 'void') {                             // 공허의 섬
    const column = createVoidColumn(x, z);                      // [NEW] 섬 높이와 동굴 무늬는 한 번만
    for (let y = CONFIG.WORLD_BOTTOM_Y; y < CONFIG.WORLD_HEIGHT; y++) { // [NEW] 빈칸은 건너뜀
      const id = pickVoidBlock(x, y, z, column);                // 이 자리에 놓일 블록
      if (id !== BLOCK_ID.air) write(y, id);                    // 블록이 있으면 적음
    }
    return;                                                     // 끝
  }
  const bottom = CONFIG.WORLD_BOTTOM_Y;                         // [NEW] 세계 바닥
  const isRock = createHellColumn(x, z);                        // [NEW] 이 기둥의 바위 무늬
  const solid = Array.from({ length: CONFIG.WORLD_LAYERS + 3 }, (_, layer) => isRock(layer + bottom)); // [NEW] 바위인지 미리 계산
  const isSolidAt = (y) => y < bottom || solid[y - bottom];     // [NEW] 꺼내 쓰기
  for (let y = bottom; y < CONFIG.WORLD_HEIGHT; y++) write(y, pickHellBlock(x, y, z, isSolidAt)); // 한 칸씩
}

// ===== 별의 제단 (지상 세계에 하나) =====
let altar = null;                                               // 한 번 찾으면 기억

/** 별의 제단 자리 { x, y, z }. 물가·눈 산이 아닌 평평한 땅을 고른다. 세계 씨앗이 같으면 늘 같은 자리 */
export function getAltar() {
  if (altar) return altar;                                      // 이미 찾음
  let best = null;                                              // 가장 평평한 자리
  const start = hashToUnit(1, 2, 3, 91) * Math.PI * 2;          // 시작 각도
  for (let i = 0; i < 60; i++) {                                // 나선으로 돌며
    const distance = CONFIG.ALTAR_MIN_DISTANCE + i * 0.7;       // 점점 멀리
    const x = Math.round(Math.cos(start + i * 2.4) * distance); // 후보 x
    const z = Math.round(Math.sin(start + i * 2.4) * distance); // 후보 z
    const heights = [[0, 0], [5, 5], [-5, 5], [5, -5], [-5, -5], [5, 0], [-5, 0], [0, 5], [0, -5]].map(([dx, dz]) => getTerrainHeight(x + dx, z + dz)); // 둘레 높이
    const low = Math.min(...heights);                           // 가장 낮은·높은 곳
    const high = Math.max(...heights);                          // 가장 높은 곳
    const score = (high - low) + (low <= CONFIG.SEA_LEVEL + 1 ? 20 : 0) + (high >= CONFIG.SNOW_HEIGHT ? 10 : 0); // 작을수록 좋음
    if (!best || score < best.score) best = { x, z, y: heights[0], score }; // 더 좋은 자리
  }
  altar = best;                                                 // 기억
  return altar;                                                 // 결과
}

// 별의 틀 12칸 자리 (가운데 3×3 문을 둘러싼 네 변)
export const ALTAR_FRAMES = [-1, 0, 1].flatMap((i) => [[i, -2], [i, 2], [-2, i], [2, i]]);

/** 제단을 이루는 블록을 하나씩 알려 준다. visit(x, y, z, 블록 번호) */
export function forEachAltarBlock(visit) {
  const { x, y, z } = getAltar();                               // 가운데
  const order = ALTAR_FRAMES.map((_, i) => i).sort((first, second) => hashToUnit(first, 0, 0, 92) - hashToUnit(second, 0, 0, 92)); // 눈이 박힌 틀을 고르는 순서
  for (let dx = -5; dx <= 5; dx++) {                            // 11×11 마당
    for (let dz = -5; dz <= 5; dz++) {                          // 앞뒤로
      const isPit = Math.abs(dx) <= 1 && Math.abs(dz) <= 1;     // 가운데 3×3 (아래에 용암)
      for (let dy = -4; dy < 0; dy++) visit(x + dx, y + dy, z + dz, BLOCK_ID.stone); // 받침 돌
      visit(x + dx, y, z + dz, isPit ? BLOCK_ID.lava : hashToUnit(dx, 0, dz, 93) < 0.25 ? BLOCK_ID.stone : BLOCK_ID.voidBrick); // 바닥
      for (let dy = 1; dy <= 8; dy++) visit(x + dx, y + dy, z + dz, BLOCK_ID.air); // 위는 비움
    }
  }
  [[-4, -4], [4, -4], [-4, 4], [4, 4]].forEach(([dx, dz]) => {  // 네 모서리 기둥
    for (let dy = 1; dy <= 4; dy++) visit(x + dx, y + dy, z + dz, BLOCK_ID.voidBrick); // 기둥
    visit(x + dx, y + 5, z + dz, BLOCK_ID.crystalLamp);         // 꼭대기 등
  });
  ALTAR_FRAMES.forEach(([dx, dz], i) => visit(x + dx, y + 1, z + dz, order.indexOf(i) < CONFIG.ALTAR_FILLED ? BLOCK_ID.starFrameFilled : BLOCK_ID.starFrame)); // 별의 틀
}
