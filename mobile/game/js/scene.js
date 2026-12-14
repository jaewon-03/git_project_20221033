/**
 * scene.js
 * 역할: 3D 무대(scene)·카메라·그림 도구(renderer)·빛·시계를 준비한다. (하늘색과 빛 세기는 sky.js가 시간에 맞춰 바꾼다)
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { container } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.

export const scene = new THREE.Scene();                         // 3D 물체를 모아 두는 무대입니다.
scene.background = new THREE.Color(CONFIG.DAY_SKY_COLOR);       // [NEW] 처음 하늘색 (매 프레임 sky.js가 시간에 맞게 바꿉니다)
export const FOG_FAR = CONFIG.RENDER_DISTANCE * CONFIG.CHUNK_SIZE; // 안개가 완전히 짙어지는 거리 = 보이는 청크 끝입니다.
export const FOG_NEAR = FOG_FAR * 0.55;                         // [NEW] 안개가 시작되는 거리입니다.
scene.fog = new THREE.Fog(CONFIG.DAY_SKY_COLOR, FOG_NEAR, FOG_FAR); // 멀리 있는 땅을 하늘색으로 흐리게 해서 청크가 생기는 끝부분을 자연스럽게 숨깁니다.

// 원근 카메라: 시야각, 화면 비율, 가까운/먼 그리기 한계
export const camera = new THREE.PerspectiveCamera(CONFIG.FOV, window.innerWidth / window.innerHeight, 0.05, 1000); // [NEW] 시야각은 CONFIG에서, 손에 든 블록이 잘리지 않게 가까운 한계를 0.05로
camera.rotation.order = 'YXZ'; // NOTE: 좌우(Y)를 먼저, 위아래(X)를 나중에 돌려야 시야가 비스듬히 기울지 않는다
scene.add(camera);             // [NEW] 카메라도 무대에 넣습니다. (카메라에 붙인 '손에 든 블록'이 그려지게)

export const renderer = new THREE.WebGLRenderer({ antialias: true });  // 그림을 그려 주는 도구입니다. 계단 현상을 줄입니다.
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));   // 고해상도 화면 대응 (2배까지만: 너무 크면 느려짐)
renderer.setSize(window.innerWidth, window.innerHeight);       // 창 크기만큼 그립니다.
container.appendChild(renderer.domElement);                     // 그림판(canvas)을 화면에 붙입니다.

// 빛: 하늘·땅에서 오는 은은한 빛 + 해(밤에는 달)처럼 한 방향에서 오는 빛
export const skyLight = new THREE.HemisphereLight(0xdde8ff, 0x4a5a3a, CONFIG.DAY_AMBIENT); // [NEW] 위는 하늘빛, 아래는 풀빛 반사광 (세기는 sky.js가 시간에 맞춰 바꿈)
scene.add(skyLight);                                                 // 무대에 넣습니다.
export const sunLight = new THREE.DirectionalLight(0xffffff, CONFIG.SUN_INTENSITY); // [NEW] 해(밤에는 달) 빛입니다. 방향·세기는 sky.js가 바꿈
sunLight.position.set(50, 100, 30);                                  // 처음엔 오른쪽 위에서 비춥니다.
scene.add(sunLight);                                                 // 무대에 넣습니다.
scene.add(sunLight.target);                                          // [NEW] 빛이 향하는 점도 무대에 넣어야 방향을 옮길 수 있습니다.

export const clock = new THREE.Clock(); // 프레임 사이 시간을 재는 시계입니다.
