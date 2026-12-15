/**
 * lights.js  [NEW] 새 파일
 * 역할: 놓아 둔 횃불 둘레를 밝히는 빛. 가까운 횃불 몇 개에만 실제 빛(PointLight)을 켠다.
 * 사용처: main.js(매 프레임)
 * PERF: 빛 수가 바뀌면 그림 프로그램을 다시 만들어 멈칫하므로, 정한 수(CONFIG.TORCH_LIGHT_COUNT)를 처음부터 만들어 두고
 *       안 쓰는 빛은 세기만 0으로 둔다. 가까운 횃불 고르기는 0.25초마다만 한다.
 */

import * as THREE from 'three'; // [NEW] Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // [NEW] 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // [NEW] 게임 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // [NEW] 3D 무대(scene.js)에서 가져옵니다.
import { lightBlocks } from './world.js'; // [NEW] 세계 데이터(world.js)에서 가져옵니다. (횃불 좌표 목록)

const torchLights = [];                                       // [NEW] 미리 만든 빛 목록
for (let i = 0; i < CONFIG.TORCH_LIGHT_COUNT; i++) {           // [NEW] 정한 수만큼
  const light = new THREE.PointLight(0xffb55e, 0, CONFIG.TORCH_LIGHT_DISTANCE, 1); // [NEW] 따뜻한 주황 빛 (처음엔 꺼짐), 거리에 따라 약해짐
  scene.add(light);                                           // [NEW] 무대에 넣습니다.
  torchLights.push(light);                                    // [NEW] 목록에 넣습니다.
}
let chosenTorches = [];                                       // [NEW] 지금 빛을 켠 횃불 좌표들
let pickTimer = 0;                                            // [NEW] 다시 고르기까지 남은 시간

/** [NEW] 플레이어와 가까운 횃불을 정한 수만큼 고른다. */
function pickNearestTorches() {
  const list = [];                                            // [NEW] 후보
  const maxDistanceSq = 40 * 40;                              // [NEW] 40블록 안만
  lightBlocks.forEach((key) => {                              // [NEW] 횃불마다
    const [x, y, z] = key.split(',').map(Number);             // [NEW] "x,y,z" → 숫자
    const distanceSq = (x - state.position.x) ** 2 + (y - state.position.y) ** 2 + (z - state.position.z) ** 2; // [NEW] 거리 제곱
    if (distanceSq < maxDistanceSq) list.push({ x, y, z, distanceSq }); // [NEW] 가까우면 후보
  });
  list.sort((a, b) => a.distanceSq - b.distanceSq);           // [NEW] 가까운 순
  return list.slice(0, torchLights.length);                   // [NEW] 정한 수만큼
}

/**
 * [NEW] 횃불 빛을 옮기고 살짝 일렁이게 한다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateTorchLights(dt) {
  pickTimer -= dt;                                            // [NEW] 다시 고르기
  if (pickTimer <= 0) { pickTimer = 0.25; chosenTorches = pickNearestTorches(); } // [NEW] 0.25초마다
  const time = performance.now() / 1000;                      // [NEW] 일렁임용 시각
  torchLights.forEach((light, i) => {                         // [NEW] 빛마다
    const torch = chosenTorches[i];                           // [NEW] 맡은 횃불
    if (!torch) { light.intensity = 0; return; }              // [NEW] 없으면 끔
    light.position.set(torch.x + 0.5, torch.y + 0.75, torch.z + 0.5); // [NEW] 불꽃 자리
    light.intensity = CONFIG.TORCH_LIGHT_INTENSITY * (0.92 + Math.sin(time * 11 + i * 1.7) * 0.05 + Math.sin(time * 6.3 + i) * 0.03); // [NEW] 불꽃처럼 살짝 흔들림
  });
}
