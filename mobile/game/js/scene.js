/**
 * scene.js
 * 역할: 3D 무대(scene)·카메라·그림 도구(renderer)·빛·시계를 준비한다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { container } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.

export const scene = new THREE.Scene();                         // 3D 물체를 모아 두는 무대입니다.
scene.background = new THREE.Color(CONFIG.SKY_COLOR);    // 무대 배경을 하늘색으로 칠합니다.
export const FOG_FAR = CONFIG.RENDER_DISTANCE * CONFIG.CHUNK_SIZE; // 안개가 완전히 짙어지는 거리 = 보이는 청크 끝입니다.
scene.fog = new THREE.Fog(CONFIG.SKY_COLOR, FOG_FAR * 0.45, FOG_FAR); // 멀리 있는 땅을 하늘색으로 흐리게 해서 청크가 생기는 끝부분을 자연스럽게 숨깁니다.

// 원근 카메라: 시야각 75도, 화면 비율, 가까운/먼 그리기 한계
export const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.rotation.order = 'YXZ'; // NOTE: 좌우(Y)를 먼저, 위아래(X)를 나중에 돌려야 시야가 비스듬히 기울지 않는다

export const renderer = new THREE.WebGLRenderer({ antialias: true });  // 그림을 그려 주는 도구입니다. 계단 현상을 줄입니다.
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));   // 고해상도 화면 대응 (2배까지만: 너무 크면 느려짐)
renderer.setSize(window.innerWidth, window.innerHeight);       // 창 크기만큼 그립니다.
container.appendChild(renderer.domElement);                     // 그림판(canvas)을 화면에 붙입니다.

// 빛: 하늘·땅에서 오는 은은한 빛 + 달처럼 한 방향에서 오는 빛 (밤 분위기)
export const skyLight = new THREE.HemisphereLight(0xc4d0ff, 0x3a4636, CONFIG.SKY_LIGHT_INTENSITY); // 위는 푸르스름한 밤빛, 아래는 어두운 풀빛 반사광입니다.
scene.add(skyLight);                                                 // 무대에 넣습니다.
export const sunLight = new THREE.DirectionalLight(0xdfe6ff, CONFIG.MOON_LIGHT_INTENSITY); // 살짝 푸른 달빛입니다. (이름은 한 방향 빛이라 그대로 둠)
sunLight.position.set(50, 100, 30);                                  // 오른쪽 위에서 비춥니다.
scene.add(sunLight);                                                 // 무대에 넣습니다.

export const clock = new THREE.Clock(); // 프레임 사이 시간을 재는 시계입니다.
