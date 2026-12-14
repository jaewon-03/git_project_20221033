/**
 * debug.js
 * 역할: [NEW] F3을 누르면 왼쪽에 좌표·FPS·청크 수·시각 같은 정보를 보여 준다. (개발하며 확인하는 용도)
 * 사용처: main.js가 매 프레임 updateDebug(dt)를 부르고, input.js가 F3에서 toggleDebug()를 부른다.
 */

import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { debugInfo } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { renderer } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_TYPES } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { chunks, changedBlocks, getBlock, toChunkCoords } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { formatTimeOfDay } from './sky.js'; // 낮과 밤(sky.js)에서 가져옵니다.
import { zombies } from './zombies.js'; // 좀비(zombies.js)에서 가져옵니다.

const DIRECTIONS = ['북(-Z)', '서(-X)', '남(+Z)', '동(+X)']; // [NEW] 바라보는 방향 이름 (yaw 0이 -z 방향)
let frameCount = 0;     // [NEW] 이번 0.5초 동안 그린 프레임 수
let elapsed = 0;        // [NEW] 이번 0.5초 동안 흐른 시간
let fps = 0;            // [NEW] 마지막으로 잰 초당 프레임 수

/**
 * [NEW] 정보 화면을 켜고 끈다.
 */
export function toggleDebug() {
  state.showDebug = !state.showDebug;                         // [NEW] 상태를 뒤집고
  debugInfo.classList.toggle('is-hidden', !state.showDebug);  // [NEW] 보이거나 숨깁니다.
}

/**
 * [NEW] FPS를 재고, 켜져 있으면 0.5초마다 글을 바꾼다. (매 프레임 글을 바꾸면 느려지므로)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateDebug(dt) {
  frameCount += 1;                                            // [NEW] 프레임을 세고
  elapsed += dt;                                              // [NEW] 시간을 모읍니다.
  if (elapsed < 0.5) return;                                  // [NEW] 0.5초가 안 됐으면 끝
  fps = Math.round(frameCount / elapsed);                     // [NEW] 초당 프레임 수
  frameCount = 0;                                             // [NEW] 다시 셉니다.
  elapsed = 0;                                                // [NEW]
  if (!state.showDebug) return;                               // [NEW] 꺼져 있으면 글은 안 바꿉니다.
  const { x, y, z } = state.position;                         // [NEW] 발 위치
  const chunk = toChunkCoords(Math.floor(x), Math.floor(z));  // [NEW] 있는 청크
  const facing = DIRECTIONS[((Math.round(state.yaw / (Math.PI / 2)) % 4) + 4) % 4]; // [NEW] 90도 단위로 반올림한 방향
  const below = BLOCK_TYPES[getBlock(Math.floor(x), Math.floor(y - 0.1), Math.floor(z))].name; // [NEW] 발밑 블록 이름
  const target = state.target ? `${state.target.x}, ${state.target.y}, ${state.target.z} (${BLOCK_TYPES[getBlock(state.target.x, state.target.y, state.target.z)].name})` : '없음'; // [NEW] 조준한 블록
  const info = renderer.info.render;                          // [NEW] 그리기 통계
  debugInfo.textContent = [                                   // [NEW] 줄마다 정보
    `Voxel World · ${fps} FPS`,                               // [NEW]
    `위치 X ${x.toFixed(2)} / Y ${y.toFixed(2)} / Z ${z.toFixed(2)}`, // [NEW]
    `청크 ${chunk.cx}, ${chunk.cz} · 불러온 청크 ${chunks.size}개`,     // [NEW]
    `바라보는 방향 ${facing}`,                                 // [NEW]
    `발밑 ${below} · 조준 ${target}`,                          // [NEW]
    `시각 ${formatTimeOfDay(state.timeOfDay)} · 바꾼 블록 ${changedBlocks.size}개`, // [NEW]
    `좀비 ${zombies.filter((zombie) => zombie.group.visible).length}마리 · 삼각형 ${info.triangles.toLocaleString()}개`, // [NEW]
  ].join('\n');                                               // [NEW] 줄바꿈으로 잇습니다.
}
