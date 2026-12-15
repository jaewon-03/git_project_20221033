/**
 * lights.js
 * 역할: 횃불빛을 살짝 일렁이게 한다. (불꽃이 흔들리는 느낌)
 * 사용처: main.js(매 프레임)
 * NOTE: 예전에는 가까운 횃불 몇 개에만 실제 빛(PointLight)을 켰지만, 이제 lighting.js가 칸마다 횃불빛을 계산하므로 // [NEW]
 *       횃불을 아무리 많이 놓아도 모두 밝고 느려지지 않는다. 여기서는 모든 재질이 같이 쓰는 밝기 값 하나만 바꾼다. // [NEW]
 */

import { sharedLightUniforms } from './lightShader.js'; // [NEW] 모든 재질이 같이 쓰는 빛 값(lightShader.js)에서 가져옵니다.

let flameTime = 0; // [NEW] 불꽃이 흔들린 시간(초)

/**
 * 횃불빛 세기를 조금씩 흔든다. 두 가지 빠르기의 물결을 섞어 규칙적으로 보이지 않게 한다.
 * @param {number} dt - 흐른 시간(초)
 */
export function updateTorchLights(dt) {
  flameTime += dt;                                                         // [NEW] 시간을 모읍니다.
  const wave = Math.sin(flameTime * 11) * 0.04 + Math.sin(flameTime * 6.3 + 1) * 0.03; // [NEW] 빠른 물결 + 느린 물결
  sharedLightUniforms.uTorchFlicker.value = 0.96 + wave;                   // [NEW] 0.89~1.03 사이에서 일렁임
}
