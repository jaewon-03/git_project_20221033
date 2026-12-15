/**
 * sky.js
 * 역할: 낮과 밤을 돌린다. 하늘색·안개·빛 세기·해와 달·별·구름을 시각에 맞추고, 물속이면 화면을 파랗게 한다.
 * 사용처: main.js가 매 프레임 updateSky(dt)를 부른다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene, camera, skyLight, sunLight, FOG_NEAR, FOG_FAR } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { underwaterTint, timeIndicator } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { getWeatherDarkness, getLightningGlow, getWeatherIcon } from './weather.js';
import { isOpaque } from './blocks.js'; // [NEW] 블록 종류(blocks.js)에서 가져옵니다. (땅속인지 확인)
import { getBlock } from './world.js'; // [NEW] 세계 데이터(world.js)에서 가져옵니다.
import { getTerrainHeight } from './terrain.js'; // [NEW] 지형 높이(terrain.js)에서 가져옵니다. // 날씨(weather.js)에서 가져옵니다.

const SKY_DISTANCE = 170;                                   // 해·달·별을 카메라에서 이만큼 떨어진 곳에 둡니다. (안개 영향 없음)
const dayColor = new THREE.Color(CONFIG.DAY_SKY_COLOR);     // 낮 하늘색
const sunsetColor = new THREE.Color(CONFIG.SUNSET_SKY_COLOR); // 노을색
const nightColor = new THREE.Color(CONFIG.NIGHT_SKY_COLOR); // 밤 하늘색
const waterColor = new THREE.Color(0x1f4f8f);               // 물속 안개색
const skyColor = new THREE.Color();                         // 이번 프레임 하늘색 (계속 다시 씀)
const stormColor = new THREE.Color(0x5d6670);               // 비 올 때 섞는 잿빛
const flashColor = new THREE.Color(0xdfe6ff);               // 번개가 칠 때 섞는 흰빛
const stormMix = new THREE.Color();                         // 이번 프레임 잿빛 (계속 다시 씀)
const sunDirection = new THREE.Vector3();                   // 해가 있는 방향 (계속 다시 씀)
let caveLight = 1;                                          // [NEW] 하늘이 보이는 정도 (1 밖, 0 깊은 동굴). 천천히 바뀜
let caveTarget = 1;                                         // [NEW] 맞춰 갈 값
let caveCheckTimer = 0;                                     // [NEW] 다음 확인까지 시간 (PERF: 0.25초마다만 확인)
const CAVE_COLUMNS = [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]; // [NEW] 머리 위 하늘을 확인할 기둥 (가운데와 둘레 4곳)

/**
 * [NEW] 플레이어가 땅속(동굴)에 있는지 보고, 하늘이 보이는 정도(0~1)를 계산한다.
 * 머리 위 기둥 5곳이 블록으로 막혀 있고 원래 땅보다 깊을수록 어둡다. (집 안은 조금만 어둡게)
 */
function measureSkyOpenness() {
  const eyeY = Math.floor(state.position.y + CONFIG.EYE_HEIGHT); // [NEW] 눈 높이 칸
  let open = 0;                                             // [NEW] 하늘이 뚫린 기둥 수
  CAVE_COLUMNS.forEach(([dx, dz]) => {                      // [NEW] 기둥마다
    const x = Math.floor(state.position.x) + dx;            // [NEW] 기둥 x
    const z = Math.floor(state.position.z) + dz;            // [NEW] 기둥 z
    for (let y = eyeY + 1; y < CONFIG.WORLD_HEIGHT; y++) {  // [NEW] 위로 올라가며
      if (isOpaque(getBlock(x, y, z))) return;              // [NEW] 막혔으면 이 기둥은 어두움
    }
    open += 1;                                              // [NEW] 끝까지 뚫렸으면 하늘이 보임
  });
  const depth = getTerrainHeight(Math.floor(state.position.x), Math.floor(state.position.z)) - eyeY; // [NEW] 원래 땅보다 얼마나 깊은지
  const deepness = Math.min(1, Math.max(0.35, depth / 6));  // [NEW] 깊을수록 1 (지붕 밑은 0.35만큼만 어둡게)
  return 1 - (1 - open / CAVE_COLUMNS.length) * deepness;   // [NEW] 하늘이 보이는 정도
}

/**
 * 하늘에 붙는 물체 공통 재질 설정: 안개를 받지 않고, 깊이를 쓰지 않아 땅·건물 뒤로 숨는다.
 */
function createSkyMaterial(options) {
  return new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, transparent: true, ...options }); // 빛 계산 없이 색 그대로
}

/** 작은 픽셀 그림판을 만들어 그림을 그린 뒤 텍스처로 돌려준다. */
function createPixelTexture(size, draw) {
  const canvas = document.createElement('canvas');          // 그림판
  canvas.width = size;                                      // 가로
  canvas.height = size;                                     // 세로
  draw(canvas.getContext('2d'), size);                      // 그림을 그립니다.
  const texture = new THREE.CanvasTexture(canvas);          // 텍스처로 바꿉니다.
  texture.magFilter = THREE.NearestFilter;                  // 픽셀을 또렷하게
  texture.minFilter = THREE.NearestFilter;                  //
  texture.colorSpace = THREE.SRGBColorSpace;                // 색이 원래대로 보이게
  return texture;                                           //
}

// ----- 해: 네모난 밝은 해 + 은은한 빛무리 -----
const sunTexture = createPixelTexture(16, (ctx, size) => {   // 해 그림 (가운데 밝고 바깥은 반투명)
  ctx.fillStyle = 'rgba(255, 236, 160, 0.35)';               // 바깥 빛무리
  ctx.fillRect(0, 0, size, size);                            //
  ctx.fillStyle = '#fff6c8';                                 // 해 본체
  ctx.fillRect(4, 4, 8, 8);                                  //
});
const sun = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), createSkyMaterial({ map: sunTexture })); // 해 물체
// ----- 달: 회색 무늬가 있는 네모난 달 -----
const moonTexture = createPixelTexture(16, (ctx) => {        // 달 그림
  ctx.fillStyle = '#e6ecf5';                                 // 밝은 회색 바탕
  ctx.fillRect(4, 4, 8, 8);                                  //
  ctx.fillStyle = '#b9c2cf';                                 // 어두운 무늬(분화구)
  [[5, 5], [9, 6], [7, 9], [10, 10], [6, 11]].forEach(([x, y]) => ctx.fillRect(x, y, 1, 1)); // 점 몇 개
});
const moon = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), createSkyMaterial({ map: moonTexture })); // 달 물체
// ----- 별: 하늘 전체(공 모양)에 흩뿌린 점. 시간에 따라 하늘이 돌아도 밤하늘 어디에나 별이 있게 위아래 모두 채웁니다 -----
const starPositions = [];                                     // 별 위치 목록입니다.
for (let i = 0; i < CONFIG.STAR_COUNT; i++) {                // 정한 수만큼
  const angle = Math.random() * Math.PI * 2;                  // 아무 방향
  const height = Math.random() * 2 - 1;                       // 아래부터 위까지 (-1~1 높이). 고르게 퍼지게 높이를 고르게 뽑습니다.
  const ring = Math.sqrt(1 - height * height);                // 그 높이에서의 둘레 반지름 (구 위의 점)
  starPositions.push(Math.cos(angle) * ring * SKY_DISTANCE, height * SKY_DISTANCE, Math.sin(angle) * ring * SKY_DISTANCE); // 구 위 점
}
const starGeometry = new THREE.BufferGeometry();              // 별 모양 묶음
starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3)); // 위치를 넣습니다.
const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false })); // 화면에서 2픽셀 점
// ----- 구름: 네모난 구름 무늬가 흘러가는 큰 판 -----
const CLOUD_SIZE = 360;                                       // 구름 판 크기(블록)
const CLOUD_TILE = 120;                                       // 구름 무늬 한 장이 덮는 크기(블록)
const cloudTexture = createPixelTexture(48, (ctx, size) => { // 구름 무늬 (픽셀 덩어리)
  for (let y = 0; y < size; y++) {                           // 세로 한 줄씩
    for (let x = 0; x < size; x++) {                         // 가로 한 칸씩
      const wave = Math.sin(x * 0.35) + Math.sin(y * 0.29 + x * 0.12) + Math.sin((x + y) * 0.17); // 겹친 물결로 덩어리 모양을 만듭니다.
      if (wave > 1.1) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 1, 1); } // 값이 큰 곳만 흰 구름
    }
  }
});
cloudTexture.wrapS = THREE.RepeatWrapping;                    // 가로로 반복
cloudTexture.wrapT = THREE.RepeatWrapping;                    // 세로로 반복
cloudTexture.repeat.set(CLOUD_SIZE / CLOUD_TILE, CLOUD_SIZE / CLOUD_TILE); // 판 위에 무늬를 여러 번 깝니다.
const cloudFade = createPixelTexture(64, (ctx, size) => {    // 판 가장자리를 흐리게 하는 그림 (가운데 흰색 → 바깥 검정)
  const gradient = ctx.createRadialGradient(size / 2, size / 2, size * 0.2, size / 2, size / 2, size / 2); // 동그란 그라데이션
  gradient.addColorStop(0, '#ffffff');                       // 가운데는 다 보이고
  gradient.addColorStop(1, '#000000');                       // 바깥은 안 보임
  ctx.fillStyle = gradient;                                  //
  ctx.fillRect(0, 0, size, size);                            //
});
cloudFade.magFilter = THREE.LinearFilter;                     // 흐림은 부드럽게
const cloudMaterial = createSkyMaterial({ map: cloudTexture, alphaMap: cloudFade, opacity: 0.85, side: THREE.DoubleSide }); // 구름 재질
const clouds = new THREE.Mesh(new THREE.PlaneGeometry(CLOUD_SIZE, CLOUD_SIZE), cloudMaterial); // 구름 판
clouds.rotation.x = -Math.PI / 2;                             // 바닥과 나란하게 눕힙니다.
[sun, moon, stars].forEach((object) => { object.renderOrder = -1; scene.add(object); }); // 하늘 물체는 가장 먼저 그려서 땅 뒤로 숨게 합니다.
clouds.renderOrder = 2;                                       // 구름은 물 다음에 그립니다. (반투명끼리 순서)
scene.add(clouds);                                            // 무대에 넣습니다.

/** 0~1 사이를 부드럽게 잇는 값 (가장자리에서 천천히 변함) */
function smoothStep(edge0, edge1, value) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0))); // 0~1로 자르고
  return t * t * (3 - 2 * t);                                            // 부드러운 곡선으로 바꿉니다.
}

/**
 * 하루 중 시각을 "오전 6:00" 같은 글로 바꾼다. (0 = 자정)
 */
export function formatTimeOfDay(timeOfDay) {
  const minutes = Math.floor(timeOfDay * 24 * 60);           // 자정부터 지난 분
  const hour = Math.floor(minutes / 60);                     // 시 (0~23)
  const minute = String(minutes % 60).padStart(2, '0');      // 분 (두 자리)
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}:${minute}`; // 12시간 표기
}

/** 지금이 밤인지 (해가 지평선 아래) */
export function isNight() {
  return Math.sin((state.timeOfDay - 0.25) * Math.PI * 2) < -0.05; // 해 높이가 0보다 조금 낮으면 밤
}

/**
 * 시간을 흐르게 하고 하늘·빛·안개를 맞춘다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateSky(dt) {
  if (state.isPlaying) state.timeOfDay = (state.timeOfDay + dt / CONFIG.DAY_LENGTH_SECONDS) % 1; // 게임 중일 때만 시간이 흐릅니다.
  const angle = (state.timeOfDay - 0.25) * Math.PI * 2;      // 해의 각도 (0.25 해 뜸 → 0, 정오 → 90도)
  sunDirection.set(Math.cos(angle), Math.sin(angle), 0.35).normalize(); // 동쪽(+x)에서 떠서 서쪽으로 집니다. (살짝 남쪽으로 기울임)
  const sunHeight = sunDirection.y;                          // 해 높이 (-1 ~ 1)
  const daylight = smoothStep(-0.18, 0.22, sunHeight);       // 낮 정도 (밤 0 ~ 낮 1)
  const sunset = Math.max(0, 1 - Math.abs(sunHeight) / 0.28) * 0.75; // 해가 지평선 근처일 때 노을 정도
  skyColor.copy(nightColor).lerp(dayColor, daylight).lerp(sunsetColor, sunset); // 밤 → 낮 색을 섞고 노을을 더합니다.
  const darkness = getWeatherDarkness();                     // 비·천둥으로 어두운 정도 (0~0.6)
  skyColor.lerp(stormMix.copy(stormColor).multiplyScalar(0.25 + daylight * 0.75), state.rainLevel * 0.7).multiplyScalar(1 - darkness * 0.5); // 비가 오면 잿빛으로 어둡게
  skyColor.lerp(flashColor, getLightningGlow() * 0.8);       // 번개가 치면 순간 하얗게
  scene.background.copy(skyColor);                           // 하늘색
  const eye = camera.position;                               // 카메라 위치 (해·달·별·구름이 따라다님)
  underwaterTint.classList.toggle('is-active', state.isHeadInWater); // 물속이면 화면을 파랗게 덮습니다.
  if (state.isHeadInWater) {                                    // 물속이면
    scene.fog.color.copy(waterColor).multiplyScalar(0.4 + daylight * 0.6); // 파란 안개 (밤에는 더 어둡게)
    scene.fog.near = 0.5;                                    // 가까이부터
    scene.fog.far = 14;                                      // 14칸 너머는 안 보입니다.
  } else {                                                   // 물 밖이면
    scene.fog.color.copy(skyColor).multiplyScalar(0.12 + 0.88 * caveLight); // 안개는 하늘색 (먼 땅이 하늘에 녹아듦) [NEW] 동굴 안에서는 어두운 안개
    scene.fog.near = FOG_NEAR * (1 - state.rainLevel * 0.6); // 원래 안개 거리 비가 오면 가까이부터 뿌옇게
    scene.fog.far = FOG_FAR * (1 - state.rainLevel * 0.3);   // 안개 끝도 가까이
  }
  caveCheckTimer -= dt;                                      // [NEW] 동굴 확인 간격
  if (caveCheckTimer <= 0) { caveCheckTimer = 0.25; caveTarget = measureSkyOpenness(); } // [NEW] 0.25초마다 하늘이 보이는지 확인
  caveLight += (caveTarget - caveLight) * Math.min(1, dt * 1.5); // [NEW] 눈이 적응하듯 천천히 어두워지고 밝아짐
  const caveDim = 1 - CONFIG.CAVE_DARKNESS * (1 - caveLight); // [NEW] 동굴이면 해·하늘 빛을 줄이는 배수 (횃불 빛은 그대로라 횃불이 중요해짐)
  skyLight.intensity = ((CONFIG.NIGHT_AMBIENT + (CONFIG.DAY_AMBIENT - CONFIG.NIGHT_AMBIENT) * daylight) * (1 - darkness * 0.45) + getLightningGlow() * 0.8) * caveDim; // 은은한 빛 세기 비가 오면 어둡게, 번개는 밝게 [NEW] 동굴이면 어둡게
  const lightDirection = sunHeight > -0.05 ? sunDirection : sunDirection.clone().negate(); // 낮엔 해, 밤엔 반대편 달에서 빛이 옵니다.
  sunLight.position.copy(eye).addScaledVector(lightDirection, 100); // 빛 위치
  sunLight.target.position.copy(eye);                        // 카메라 쪽을 비춥니다.
  sunLight.intensity = (sunHeight > -0.05 ? CONFIG.SUN_INTENSITY * Math.max(0.15, daylight) : CONFIG.MOON_INTENSITY) * (1 - darkness * 1.2) * caveDim * caveDim; // 해/달 빛 세기 구름에 가려 약해짐 [NEW] 동굴에서는 햇빛이 더 많이 줄어듦
  sunLight.color.set(sunHeight > -0.05 ? 0xfff1dc : 0xb8c8ff); // 햇빛은 따뜻하게, 달빛은 푸르게
  sun.position.copy(eye).addScaledVector(sunDirection, SKY_DISTANCE); // 해를 해 방향 먼 곳에
  sun.lookAt(eye);                                           // 판이 카메라를 보게 합니다.
  moon.position.copy(eye).addScaledVector(sunDirection, -SKY_DISTANCE); // 달은 해 반대편
  moon.lookAt(eye);                                          //
  stars.position.copy(eye);                                  // 별은 카메라를 따라다닙니다. (아무리 걸어도 멀리 있는 것처럼)
  stars.rotation.z = angle;                                  // 시간에 따라 하늘이 천천히 돕니다.
  stars.material.opacity = (1 - smoothStep(-0.25, 0.05, sunHeight)) * (1 - state.rainLevel); // 밤에만 보입니다. 비 오면 구름에 가림
  sun.material.opacity = 1 - state.rainLevel * 0.9;          // 비 오면 해·달도 흐리게
  moon.material.opacity = 1 - state.rainLevel * 0.9;         // 투명도를 맞춥니다.
  clouds.position.set(eye.x, CONFIG.CLOUD_HEIGHT, eye.z);    // 구름 판은 머리 위를 따라다니고
  const wind = performance.now() / 1000 * CONFIG.CLOUD_SPEED; // 바람에 흘러간 거리
  cloudTexture.offset.set((eye.x + wind) / CLOUD_TILE, -eye.z / CLOUD_TILE); // 무늬는 세계에 고정된 채 바람에만 움직입니다.
  cloudMaterial.color.setScalar((0.14 + daylight * 0.86) * (1 - darkness * 0.9)); // 밤에는 구름도 어둡게 비구름은 잿빛
  cloudMaterial.opacity = 0.85 + state.rainLevel * 0.13;     // 비가 오면 구름이 짙게
  timeIndicator.textContent = `${getWeatherIcon() || (isNight() ? '🌙' : '☀️')} ${formatTimeOfDay(state.timeOfDay)}`; // 오른쪽 위 시계 비·눈·천둥이면 날씨 그림
}
