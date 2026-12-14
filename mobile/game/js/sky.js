/**
 * sky.js
 * 역할: [NEW] 낮과 밤을 돌린다. 하늘색·안개·빛 세기·해와 달·별·구름을 시각에 맞추고, 물속이면 화면을 파랗게 한다.
 * 사용처: main.js가 매 프레임 updateSky(dt)를 부른다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene, camera, skyLight, sunLight, FOG_NEAR, FOG_FAR } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { underwaterTint, timeIndicator } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.

const SKY_DISTANCE = 170;                                   // [NEW] 해·달·별을 카메라에서 이만큼 떨어진 곳에 둡니다. (안개 영향 없음)
const dayColor = new THREE.Color(CONFIG.DAY_SKY_COLOR);     // [NEW] 낮 하늘색
const sunsetColor = new THREE.Color(CONFIG.SUNSET_SKY_COLOR); // [NEW] 노을색
const nightColor = new THREE.Color(CONFIG.NIGHT_SKY_COLOR); // [NEW] 밤 하늘색
const waterColor = new THREE.Color(0x1f4f8f);               // [NEW] 물속 안개색
const skyColor = new THREE.Color();                         // [NEW] 이번 프레임 하늘색 (계속 다시 씀)
const sunDirection = new THREE.Vector3();                   // [NEW] 해가 있는 방향 (계속 다시 씀)

/**
 * [NEW] 하늘에 붙는 물체 공통 재질 설정: 안개를 받지 않고, 깊이를 쓰지 않아 땅·건물 뒤로 숨는다.
 */
function createSkyMaterial(options) {
  return new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, transparent: true, ...options }); // [NEW] 빛 계산 없이 색 그대로
}

/** [NEW] 작은 픽셀 그림판을 만들어 그림을 그린 뒤 텍스처로 돌려준다. */
function createPixelTexture(size, draw) {
  const canvas = document.createElement('canvas');          // [NEW] 그림판
  canvas.width = size;                                      // [NEW] 가로
  canvas.height = size;                                     // [NEW] 세로
  draw(canvas.getContext('2d'), size);                      // [NEW] 그림을 그립니다.
  const texture = new THREE.CanvasTexture(canvas);          // [NEW] 텍스처로 바꿉니다.
  texture.magFilter = THREE.NearestFilter;                  // [NEW] 픽셀을 또렷하게
  texture.minFilter = THREE.NearestFilter;                  // [NEW]
  texture.colorSpace = THREE.SRGBColorSpace;                // [NEW] 색이 원래대로 보이게
  return texture;                                           // [NEW]
}

// ----- 해: 네모난 밝은 해 + 은은한 빛무리 -----
const sunTexture = createPixelTexture(16, (ctx, size) => {   // [NEW] 해 그림 (가운데 밝고 바깥은 반투명)
  ctx.fillStyle = 'rgba(255, 236, 160, 0.35)';               // [NEW] 바깥 빛무리
  ctx.fillRect(0, 0, size, size);                            // [NEW]
  ctx.fillStyle = '#fff6c8';                                 // [NEW] 해 본체
  ctx.fillRect(4, 4, 8, 8);                                  // [NEW]
});
const sun = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), createSkyMaterial({ map: sunTexture })); // [NEW] 해 물체
// ----- 달: 회색 무늬가 있는 네모난 달 -----
const moonTexture = createPixelTexture(16, (ctx) => {        // [NEW] 달 그림
  ctx.fillStyle = '#e6ecf5';                                 // [NEW] 밝은 회색 바탕
  ctx.fillRect(4, 4, 8, 8);                                  // [NEW]
  ctx.fillStyle = '#b9c2cf';                                 // [NEW] 어두운 무늬(분화구)
  [[5, 5], [9, 6], [7, 9], [10, 10], [6, 11]].forEach(([x, y]) => ctx.fillRect(x, y, 1, 1)); // [NEW] 점 몇 개
});
const moon = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), createSkyMaterial({ map: moonTexture })); // [NEW] 달 물체
// ----- 별: 하늘 전체(공 모양)에 흩뿌린 점. 시간에 따라 하늘이 돌아도 밤하늘 어디에나 별이 있게 위아래 모두 채웁니다 -----
const starPositions = [];                                     // [NEW] 별 위치 목록입니다.
for (let i = 0; i < CONFIG.STAR_COUNT; i++) {                // [NEW] 정한 수만큼
  const angle = Math.random() * Math.PI * 2;                  // [NEW] 아무 방향
  const height = Math.random() * 2 - 1;                       // [NEW] 아래부터 위까지 (-1~1 높이). 고르게 퍼지게 높이를 고르게 뽑습니다.
  const ring = Math.sqrt(1 - height * height);                // [NEW] 그 높이에서의 둘레 반지름 (구 위의 점)
  starPositions.push(Math.cos(angle) * ring * SKY_DISTANCE, height * SKY_DISTANCE, Math.sin(angle) * ring * SKY_DISTANCE); // [NEW] 구 위 점
}
const starGeometry = new THREE.BufferGeometry();              // [NEW] 별 모양 묶음
starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3)); // [NEW] 위치를 넣습니다.
const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false })); // [NEW] 화면에서 2픽셀 점
// ----- 구름: 네모난 구름 무늬가 흘러가는 큰 판 -----
const CLOUD_SIZE = 360;                                       // [NEW] 구름 판 크기(블록)
const CLOUD_TILE = 120;                                       // [NEW] 구름 무늬 한 장이 덮는 크기(블록)
const cloudTexture = createPixelTexture(48, (ctx, size) => { // [NEW] 구름 무늬 (픽셀 덩어리)
  for (let y = 0; y < size; y++) {                           // [NEW] 세로 한 줄씩
    for (let x = 0; x < size; x++) {                         // [NEW] 가로 한 칸씩
      const wave = Math.sin(x * 0.35) + Math.sin(y * 0.29 + x * 0.12) + Math.sin((x + y) * 0.17); // [NEW] 겹친 물결로 덩어리 모양을 만듭니다.
      if (wave > 1.1) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 1, 1); } // [NEW] 값이 큰 곳만 흰 구름
    }
  }
});
cloudTexture.wrapS = THREE.RepeatWrapping;                    // [NEW] 가로로 반복
cloudTexture.wrapT = THREE.RepeatWrapping;                    // [NEW] 세로로 반복
cloudTexture.repeat.set(CLOUD_SIZE / CLOUD_TILE, CLOUD_SIZE / CLOUD_TILE); // [NEW] 판 위에 무늬를 여러 번 깝니다.
const cloudFade = createPixelTexture(64, (ctx, size) => {    // [NEW] 판 가장자리를 흐리게 하는 그림 (가운데 흰색 → 바깥 검정)
  const gradient = ctx.createRadialGradient(size / 2, size / 2, size * 0.2, size / 2, size / 2, size / 2); // [NEW] 동그란 그라데이션
  gradient.addColorStop(0, '#ffffff');                       // [NEW] 가운데는 다 보이고
  gradient.addColorStop(1, '#000000');                       // [NEW] 바깥은 안 보임
  ctx.fillStyle = gradient;                                  // [NEW]
  ctx.fillRect(0, 0, size, size);                            // [NEW]
});
cloudFade.magFilter = THREE.LinearFilter;                     // [NEW] 흐림은 부드럽게
const cloudMaterial = createSkyMaterial({ map: cloudTexture, alphaMap: cloudFade, opacity: 0.85, side: THREE.DoubleSide }); // [NEW] 구름 재질
const clouds = new THREE.Mesh(new THREE.PlaneGeometry(CLOUD_SIZE, CLOUD_SIZE), cloudMaterial); // [NEW] 구름 판
clouds.rotation.x = -Math.PI / 2;                             // [NEW] 바닥과 나란하게 눕힙니다.
[sun, moon, stars].forEach((object) => { object.renderOrder = -1; scene.add(object); }); // [NEW] 하늘 물체는 가장 먼저 그려서 땅 뒤로 숨게 합니다.
clouds.renderOrder = 2;                                       // [NEW] 구름은 물 다음에 그립니다. (반투명끼리 순서)
scene.add(clouds);                                            // [NEW] 무대에 넣습니다.

/** [NEW] 0~1 사이를 부드럽게 잇는 값 (가장자리에서 천천히 변함) */
function smoothStep(edge0, edge1, value) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0))); // [NEW] 0~1로 자르고
  return t * t * (3 - 2 * t);                                            // [NEW] 부드러운 곡선으로 바꿉니다.
}

/**
 * [NEW] 하루 중 시각을 "오전 6:00" 같은 글로 바꾼다. (0 = 자정)
 */
export function formatTimeOfDay(timeOfDay) {
  const minutes = Math.floor(timeOfDay * 24 * 60);           // [NEW] 자정부터 지난 분
  const hour = Math.floor(minutes / 60);                     // [NEW] 시 (0~23)
  const minute = String(minutes % 60).padStart(2, '0');      // [NEW] 분 (두 자리)
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}:${minute}`; // [NEW] 12시간 표기
}

/** [NEW] 지금이 밤인지 (해가 지평선 아래) */
export function isNight() {
  return Math.sin((state.timeOfDay - 0.25) * Math.PI * 2) < -0.05; // [NEW] 해 높이가 0보다 조금 낮으면 밤
}

/**
 * [NEW] 시간을 흐르게 하고 하늘·빛·안개를 맞춘다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateSky(dt) {
  if (state.isPlaying) state.timeOfDay = (state.timeOfDay + dt / CONFIG.DAY_LENGTH_SECONDS) % 1; // [NEW] 게임 중일 때만 시간이 흐릅니다.
  const angle = (state.timeOfDay - 0.25) * Math.PI * 2;      // [NEW] 해의 각도 (0.25 해 뜸 → 0, 정오 → 90도)
  sunDirection.set(Math.cos(angle), Math.sin(angle), 0.35).normalize(); // [NEW] 동쪽(+x)에서 떠서 서쪽으로 집니다. (살짝 남쪽으로 기울임)
  const sunHeight = sunDirection.y;                          // [NEW] 해 높이 (-1 ~ 1)
  const daylight = smoothStep(-0.18, 0.22, sunHeight);       // [NEW] 낮 정도 (밤 0 ~ 낮 1)
  const sunset = Math.max(0, 1 - Math.abs(sunHeight) / 0.28) * 0.75; // [NEW] 해가 지평선 근처일 때 노을 정도
  skyColor.copy(nightColor).lerp(dayColor, daylight).lerp(sunsetColor, sunset); // [NEW] 밤 → 낮 색을 섞고 노을을 더합니다.
  scene.background.copy(skyColor);                           // [NEW] 하늘색
  const eye = camera.position;                               // [NEW] 카메라 위치 (해·달·별·구름이 따라다님)
  underwaterTint.classList.toggle('is-active', state.isHeadInWater); // [NEW] 물속이면 화면을 파랗게 덮습니다.
  if (state.isHeadInWater) {                                    // [NEW] 물속이면
    scene.fog.color.copy(waterColor).multiplyScalar(0.4 + daylight * 0.6); // [NEW] 파란 안개 (밤에는 더 어둡게)
    scene.fog.near = 0.5;                                    // [NEW] 가까이부터
    scene.fog.far = 14;                                      // [NEW] 14칸 너머는 안 보입니다.
  } else {                                                   // [NEW] 물 밖이면
    scene.fog.color.copy(skyColor);                          // [NEW] 안개는 하늘색 (먼 땅이 하늘에 녹아듦)
    scene.fog.near = FOG_NEAR;                               // [NEW] 원래 안개 거리
    scene.fog.far = FOG_FAR;                                 // [NEW]
  }
  skyLight.intensity = CONFIG.NIGHT_AMBIENT + (CONFIG.DAY_AMBIENT - CONFIG.NIGHT_AMBIENT) * daylight; // [NEW] 은은한 빛 세기
  const lightDirection = sunHeight > -0.05 ? sunDirection : sunDirection.clone().negate(); // [NEW] 낮엔 해, 밤엔 반대편 달에서 빛이 옵니다.
  sunLight.position.copy(eye).addScaledVector(lightDirection, 100); // [NEW] 빛 위치
  sunLight.target.position.copy(eye);                        // [NEW] 카메라 쪽을 비춥니다.
  sunLight.intensity = sunHeight > -0.05 ? CONFIG.SUN_INTENSITY * Math.max(0.15, daylight) : CONFIG.MOON_INTENSITY; // [NEW] 해/달 빛 세기
  sunLight.color.set(sunHeight > -0.05 ? 0xfff1dc : 0xb8c8ff); // [NEW] 햇빛은 따뜻하게, 달빛은 푸르게
  sun.position.copy(eye).addScaledVector(sunDirection, SKY_DISTANCE); // [NEW] 해를 해 방향 먼 곳에
  sun.lookAt(eye);                                           // [NEW] 판이 카메라를 보게 합니다.
  moon.position.copy(eye).addScaledVector(sunDirection, -SKY_DISTANCE); // [NEW] 달은 해 반대편
  moon.lookAt(eye);                                          // [NEW]
  stars.position.copy(eye);                                  // [NEW] 별은 카메라를 따라다닙니다. (아무리 걸어도 멀리 있는 것처럼)
  stars.rotation.z = angle;                                  // [NEW] 시간에 따라 하늘이 천천히 돕니다.
  stars.material.opacity = 1 - smoothStep(-0.25, 0.05, sunHeight); // [NEW] 밤에만 보입니다.
  clouds.position.set(eye.x, CONFIG.CLOUD_HEIGHT, eye.z);    // [NEW] 구름 판은 머리 위를 따라다니고
  const wind = performance.now() / 1000 * CONFIG.CLOUD_SPEED; // [NEW] 바람에 흘러간 거리
  cloudTexture.offset.set((eye.x + wind) / CLOUD_TILE, -eye.z / CLOUD_TILE); // [NEW] 무늬는 세계에 고정된 채 바람에만 움직입니다.
  cloudMaterial.color.setScalar(0.14 + daylight * 0.86);     // [NEW] 밤에는 구름도 어둡게
  timeIndicator.textContent = `${isNight() ? '🌙' : '☀️'} ${formatTimeOfDay(state.timeOfDay)}`; // [NEW] 오른쪽 위 시계
}
