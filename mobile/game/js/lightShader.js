/**
 * lightShader.js  [NEW] 새 파일
 * 역할: 재질(그림 프로그램)에 '칸마다 빛'을 넣는다. 땅은 꼭짓점마다 하늘빛·횃불빛 값을 받고,
 *       몹·캐릭터·손은 서 있는 칸의 빛 값 하나를 받아 동굴에서는 어둡고 횃불 옆에서는 주황빛이 된다.
 * 사용처: mesher.js(땅·물), mobs.js(몹), avatar.js·hand.js·items.js(캐릭터·손·든 물건), lighting.js(값 바꾸기)
 * NOTE: 다른 js를 import 하지 않는다. (mesher.js ↔ world.js 서로 부르기에 끼어도 순서 문제가 없게)
 */

import * as THREE from 'three'; // [NEW] Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // [NEW] 설정 값(config.js)에서 가져옵니다.

// [NEW] 모든 재질이 같이 쓰는 값입니다. (값을 바꾸면 모든 그림에 바로 적용)
export const sharedLightUniforms = {
  uTorchColor: { value: new THREE.Color(1.0, 0.78, 0.5) }, // [NEW] 횃불 빛 색 (따뜻한 주황)
  uTorchFlicker: { value: 1 },                             // [NEW] 횃불 일렁임 (lights.js가 매 프레임 바꿈)
  uMinLight: { value: CONFIG.CAVE_MIN_LIGHT },             // [NEW] 빛이 전혀 없는 곳의 최소 밝기
};

// [NEW] 빛을 섞는 한 줄: 해·하늘에 비친 색 × 하늘빛과, 횃불빛 × 블록 색 중 밝은 쪽을 씁니다. (둘을 더하면 낮에 너무 밝아짐)
const MIX_LINE = 'outgoingLight = max(outgoingLight * max(lightLevel.x, uMinLight), diffuseColor.rgb * lightLevel.y * uTorchColor * uTorchFlicker);';
const UNIFORM_LINES = 'uniform vec3 uTorchColor;\nuniform float uTorchFlicker;\nuniform float uMinLight;'; // [NEW] 조각 그림 프로그램에 넣을 공통 값 선언

/**
 * [NEW] 땅·물 재질에 꼭짓점 빛(light 속성: x 하늘빛, y 횃불빛, 0~1)을 쓰게 한다.
 * @param {THREE.Material} material - 땅 또는 물 재질
 */
export function useVertexLight(material) {
  material.onBeforeCompile = (shader) => {                                        // [NEW] 그림 프로그램을 만들기 직전에 끼어들어
    Object.assign(shader.uniforms, sharedLightUniforms);                          // [NEW] 공통 값을 연결하고
    shader.vertexShader = shader.vertexShader                                     // [NEW] 꼭짓점 프로그램에
      .replace('#include <common>', '#include <common>\nattribute vec2 light;\nvarying vec2 vLight;') // [NEW] 빛 속성과 넘길 값 선언
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLight = light;'); // [NEW] 꼭짓점 빛을 조각으로 넘김
    shader.fragmentShader = shader.fragmentShader                                 // [NEW] 조각(픽셀) 프로그램에
      .replace('#include <common>', `#include <common>\nvarying vec2 vLight;\n${UNIFORM_LINES}`) // [NEW] 받은 빛과 공통 값 선언
      .replace('#include <opaque_fragment>', `vec2 lightLevel = vLight;\n${MIX_LINE}\n#include <opaque_fragment>`); // [NEW] 마지막 색을 정하기 직전에 빛을 섞음
  };
  material.customProgramCacheKey = () => 'vertexLight';                           // [NEW] 보통 재질과 다른 프로그램이라고 알림
}

/**
 * [NEW] 몹·캐릭터·손 재질에 하나의 빛 값(uniform)을 쓰게 한다. 값은 lighting.js가 서 있는 칸의 빛으로 바꾼다.
 * @param {THREE.Material} material - 재질 (MeshLambertMaterial)
 * @param {{value: THREE.Vector2}} lightUniform - 빛 값 (x 하늘빛, y 횃불빛, 0~1)
 */
export function useEntityLight(material, lightUniform) {
  material.onBeforeCompile = (shader) => {                                        // [NEW] 그림 프로그램을 만들기 직전에
    Object.assign(shader.uniforms, sharedLightUniforms);                          // [NEW] 공통 값과
    shader.uniforms.uEntityLight = lightUniform;                                  // [NEW] 이 재질의 빛 값을 연결하고
    shader.fragmentShader = shader.fragmentShader                                 // [NEW] 조각 프로그램에
      .replace('#include <common>', `#include <common>\nuniform vec2 uEntityLight;\n${UNIFORM_LINES}`) // [NEW] 값 선언
      .replace('#include <opaque_fragment>', `vec2 lightLevel = uEntityLight;\n${MIX_LINE}\n#include <opaque_fragment>`); // [NEW] 같은 방식으로 빛을 섞음
  };
  material.customProgramCacheKey = () => 'entityLight';                           // [NEW] 프로그램 구분 이름
}

/** [NEW] 새 빛 값 하나를 만든다. (처음엔 밝은 바깥) */
export function createLightUniform() {
  return { value: new THREE.Vector2(1, 0) };                                      // [NEW] 하늘빛 1, 횃불빛 0
}

// [NEW] 플레이어 자리의 빛 값: 3인칭 캐릭터·1인칭 손·든 물건·떨어진 물건이 같이 씁니다. (가까이 있으니 같은 빛으로 봄)
export const playerLight = createLightUniform();
