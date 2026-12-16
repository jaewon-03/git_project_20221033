/**
 * debug.js
 * 역할: F3을 누르면 왼쪽에 좌표·FPS·청크 수·시각 같은 정보를 보여 준다. (개발하며 확인하는 용도)
 * 사용처: main.js가 매 프레임 updateDebug(dt)를 부르고, input.js가 F3에서 toggleDebug()를 부른다.
 */

import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { debugInfo } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { renderer } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_TYPES } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { chunks, changedBlocks, getBlock, toChunkCoords } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { formatTimeOfDay } from './sky.js'; // 낮과 밤(sky.js)에서 가져옵니다.
import { mobs } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.
import { drops } from './drops.js'; // 떨어진 물건(drops.js)에서 가져옵니다.
import { arrows } from './arrows.js'; // 화살(arrows.js)에서 가져옵니다.
import { getWorldLabel } from './travel.js'; // 세계 이름(travel.js)에서 가져옵니다.

const DIRECTIONS = ['북(-Z)', '서(-X)', '남(+Z)', '동(+X)']; // 바라보는 방향 이름 (yaw 0이 -z 방향)
let frameCount = 0;     // 이번 0.5초 동안 그린 프레임 수
let elapsed = 0;        // 이번 0.5초 동안 흐른 시간
let fps = 0;            // 마지막으로 잰 초당 프레임 수

/**
 * 정보 화면을 켜고 끈다.
 */
export function toggleDebug() {
  state.showDebug = !state.showDebug;                         // 상태를 뒤집고
  debugInfo.classList.toggle('is-hidden', !state.showDebug);  // 보이거나 숨깁니다.
}

/**
 * FPS를 재고, 켜져 있으면 0.5초마다 글을 바꾼다. (매 프레임 글을 바꾸면 느려지므로)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateDebug(dt) {
  frameCount += 1;                                            // 프레임을 세고
  elapsed += dt;                                              // 시간을 모읍니다.
  if (elapsed < 0.5) return;                                  // 0.5초가 안 됐으면 끝
  fps = Math.round(frameCount / elapsed);                     // 초당 프레임 수
  frameCount = 0;                                             // 다시 셉니다.
  elapsed = 0;                                                // 시간을 다시 셈
  if (!state.showDebug) return;                               // 꺼져 있으면 글은 안 바꿉니다.
  const { x, y, z } = state.position;                         // 발 위치
  const chunk = toChunkCoords(Math.floor(x), Math.floor(z));  // 있는 청크
  const facing = DIRECTIONS[((Math.round(state.yaw / (Math.PI / 2)) % 4) + 4) % 4]; // 90도 단위로 반올림한 방향
  const below = BLOCK_TYPES[getBlock(Math.floor(x), Math.floor(y - 0.1), Math.floor(z))].name; // 발밑 블록 이름
  const target = state.target ? `${state.target.x}, ${state.target.y}, ${state.target.z} (${BLOCK_TYPES[getBlock(state.target.x, state.target.y, state.target.z)].name})` : '없음'; // 조준한 블록
  const info = renderer.info.render;                          // 그리기 통계
  debugInfo.textContent = [                                   // 줄마다 정보
    `Voxel World · ${fps} FPS · ${getWorldLabel()} · ${state.isCreative ? '크리에이티브' : '서바이벌'}`, // 프레임 수·세계·모드
    `위치 X ${x.toFixed(2)} / Y ${y.toFixed(2)} / Z ${z.toFixed(2)}`, // 서 있는 자리
    `청크 ${chunk.cx}, ${chunk.cz} · 불러온 청크 ${chunks.size}개`,     // 청크와 불러온 수
    `바라보는 방향 ${facing} · ${['1인칭', '3인칭(뒤)', '3인칭(앞)'][state.viewMode]}`, // 지금 시점도
    `발밑 ${below} · 조준 ${target}`,                          // 발밑과 조준한 블록
    `시각 ${formatTimeOfDay(state.timeOfDay)} · 바꾼 블록 ${changedBlocks.size}개`, // 게임 속 시각과 바꾼 블록 수
    `몬스터 ${mobs.filter((mob) => mob.type.hostile).length} · 동물 ${mobs.filter((mob) => !mob.type.hostile).length} · 떨어진 물건 ${drops.length} · 화살 ${arrows.length}`, // 몹·물건 수
    `날씨 ${{ clear: '맑음', rain: '비', thunder: '천둥번개' }[state.weather]} (${Math.round(state.weatherTimer)}초 뒤 바뀜) · 배고픔 ${Math.ceil(state.hunger)} · 삼각형 ${info.triangles.toLocaleString()}개`, // 날씨·배고픔
  ].join('\n');                                               // 줄바꿈으로 잇습니다.
}
