/**
 * plants.js
 * 역할: 심어 둔 것이 시간이 지나면 자라게 한다. 묘목 → 나무, 밀 싹 → 다 자란 밀(4단계).
 * 사용처: main.js가 매 프레임 updatePlants(dt)를 부른다. 자라는 블록 목록(growingBlocks)은 world.js가 관리한다.
 * PERF: 1초에 한 번만 목록을 훑는다. 목록에는 사람이 심은 것만 들어 있어 짧다.
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { BLOCK_TYPES, BLOCK_ID, isReplaceable } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { growingBlocks, getBlock, setBlock, setBlocks, chunks, toChunkCoords } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { forEachTreeBlock } from './terrain.js'; // 나무 모양(terrain.js)에서 가져옵니다.

let tickTimer = 0; // 다음 확인까지 남은 시간(초)

/**
 * 묘목을 나무로 키운다. 기둥이 설 자리가 비어 있어야 하고, 잎은 빈칸에만 채운다.
 * @returns {boolean} 자랐으면 true
 */
function growTree(x, y, z) {
  const trunk = 4 + Math.floor(Math.random() * 2);              // 기둥 높이 4~5칸
  for (let dy = 1; dy <= trunk + 1; dy++) {                     // 묘목 위 칸들이
    if (!isReplaceable(getBlock(x, y + dy, z)) && getBlock(x, y + dy, z) !== BLOCK_ID.leaves) return false; // 막혀 있으면 아직 못 자람
  }
  if (y + trunk + 3 >= CONFIG.WORLD_HEIGHT) return false;       // 세계 꼭대기를 넘으면 안 됨
  const list = [];                                              // 바꿀 블록 목록
  const trunkCells = new Set();                                 // 기둥을 세운 칸 (잎이 기둥을 덮지 않게)
  forEachTreeBlock({ x, z, baseY: y, trunk }, (bx, by, bz, blockId) => { // 지형 나무와 같은 모양으로
    const cellKey = `${bx},${by},${bz}`;                        // 칸 이름
    if (blockId === BLOCK_ID.wood) {                            // 기둥은 꼭 세움
      trunkCells.add(cellKey);                                  // 기둥 칸을 기억하고
      list.push([bx, by, bz, blockId]);                         // 놓을 목록에 넣음
      return;                                                   // 여기서 끝
    }
    const current = getBlock(bx, by, bz);                       // 그 칸에 지금 있는 것
    if (!trunkCells.has(cellKey) && (current === BLOCK_ID.air || isReplaceable(current))) list.push([bx, by, bz, blockId]); // 잎은 기둥이 아닌 빈칸에만
  });
  if (y > 0 && getBlock(x, y - 1, z) === BLOCK_ID.grass) list.push([x, y - 1, z, BLOCK_ID.dirt]); // 나무 밑 잔디는 흙이 됨
  return setBlocks(list);                                       // 한꺼번에 바꿈 (청크는 한 번씩만 다시 그림)
}

/**
 * 자라는 블록을 1초에 한 번 확인해서 확률에 걸리면 한 단계 키운다. (매 프레임 부름)
 * @param {number} dt - 흐른 시간(초)
 */
export function updatePlants(dt) {
  if (!state.isPlaying) return;                                 // 멈춘 동안에는 자라지 않음
  tickTimer -= dt;                                              // 시간을 세고
  if (tickTimer > 0) return;                                    // 아직이면 끝
  tickTimer = 1;                                                // 1초마다
  [...growingBlocks].forEach((key) => {                         // 자라는 블록마다 (자라면서 목록이 바뀌므로 복사해서 돎)
    const [x, y, z] = key.split(',').map(Number);              // "x,y,z" → 숫자
    if (!chunks.has(toChunkCoords(x, z).key)) return;           // 멀어서 청크가 없으면 건너뜀 (돌아오면 다시 자람)
    const type = BLOCK_TYPES[getBlock(x, y, z)];                // 그 칸 블록
    if (!type.grows) {                                          // 이미 바뀌었으면 목록에서 뺌
      growingBlocks.delete(key);                                // 자라는 목록에서 뺌
      return;                                                   // 여기서 끝
    }
    if (type.grows === 'crop' && Math.random() < CONFIG.CROP_GROW_CHANCE) setBlock(x, y, z, BLOCK_ID[type.next]); // 밀은 다음 단계로
    if (type.grows === 'tree' && Math.random() < CONFIG.SAPLING_GROW_CHANCE) growTree(x, y, z); // 묘목은 나무로
  });
}
