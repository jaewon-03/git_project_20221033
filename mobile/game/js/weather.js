/**
 * weather.js  새 파일
 * 역할: 날씨(맑음 → 비 → 천둥번개)를 시간에 따라 바꾸고, 빗줄기·눈송이·번개·빗소리를 만든다.
 *       높은 산(눈 덮인 곳)에서는 비 대신 눈이 내린다. 하늘을 어둡게 하는 정도는 sky.js가 가져다 쓴다.
 * 사용처: main.js(매 프레임), sky.js(하늘 어둡기·아이콘), mob-damage.js(비 오면 좀비가 안 탐), item-use.js(자고 나면 맑음)
 * PERF: 빗줄기는 정한 수(CONFIG.RAIN_DROP_COUNT)만 만들어 플레이어 둘레에서 계속 다시 씀. 비가 그치면 그리지 않는다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene, camera } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_ID } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { getTerrainHeight } from './terrain.js'; // 지형(terrain.js)에서 가져옵니다. (눈 덮인 곳인지)
import { lightningFlash } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { getAudioParts } from './synth.js'; // 소리 만들기(synth.js)에서 가져옵니다.

const DROP_COUNT = CONFIG.RAIN_DROP_COUNT;              // 빗줄기(눈송이) 수
const AREA = CONFIG.RAIN_AREA;                          // 플레이어 둘레 범위(블록)
const HIDDEN_Y = -1000;                                 // 안 쓰는 빗줄기를 숨겨 두는 높이
const dropX = new Float32Array(DROP_COUNT);             // 빗줄기마다 x
const dropY = new Float32Array(DROP_COUNT);             // 빗줄기마다 y
const dropZ = new Float32Array(DROP_COUNT);             // 빗줄기마다 z
const dropFloor = new Float32Array(DROP_COUNT);         // 빗줄기가 닿는 바닥 높이
const dropWait = new Float32Array(DROP_COUNT);          // 다시 내리기까지 쉬는 시간 (자리가 안 맞을 때)
const dropIsSnow = new Uint8Array(DROP_COUNT);          // 눈송이인지 (1) 빗줄기인지 (0)

// 빗줄기: 짧은 선 (꼭짓점 2개씩)
const rainPositions = new Float32Array(DROP_COUNT * 6);  // 선마다 두 점(x,y,z)
const rainGeometry = new THREE.BufferGeometry();          // 빈 모양을 만듭니다.
rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3)); // 꼭짓점 위치 자료를 붙입니다.
const rainMaterial = new THREE.LineBasicMaterial({ color: 0x9fb8dc, transparent: true, opacity: 0, depthWrite: false }); // 옅은 푸른 선
const rainLines = new THREE.LineSegments(rainGeometry, rainMaterial); // 빗줄기 선 묶음
rainLines.frustumCulled = false;                          // 늘 플레이어 둘레에 있으므로 화면 밖 검사를 끔
rainLines.renderOrder = 3;                                // 물·구름 다음에 그림
// 눈송이: 점
const snowPositions = new Float32Array(DROP_COUNT * 3);  // 점마다 x,y,z
const snowGeometry = new THREE.BufferGeometry();          // 빈 모양을 만듭니다.
snowGeometry.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3)); // 꼭짓점 위치 자료를 붙입니다.
const snowMaterial = new THREE.PointsMaterial({ color: 0xffffff, size: 0.13, transparent: true, opacity: 0, depthWrite: false }); // 흰 점
const snowPoints = new THREE.Points(snowGeometry, snowMaterial); // 눈송이 점 묶음
snowPoints.frustumCulled = false;                         // 화면 밖 검사를 끕니다.
snowPoints.renderOrder = 3;                               // 그리는 순서를 정합니다.
scene.add(rainLines, snowPoints);                         // 무대에 넣습니다.
dropY.fill(HIDDEN_Y);                                     // 처음엔 모두 숨김

let lightningTimer = 8;                                   // 다음 번개까지 남은 시간(초)
let lightningGlow = 0;                                    // 번개 빛 (1 → 0, 하늘을 밝힘)
let bolt = null;                                          // 번개 줄기 모양 (잠깐 보였다 사라짐)
let boltTime = 0;                                         // 번개 줄기가 남은 시간
let rainSound = null;                                     // 빗소리 { gain } (소리를 켠 뒤 만듦)
let shelterTimer = 0;                                     // 지붕 아래인지 다시 확인하기까지 시간
let isSheltered = false;                                  // 머리 위가 막혀 있는지 (빗소리를 작게)
state.weatherTimer = randomBetween(CONFIG.WEATHER_CLEAR_MIN, CONFIG.WEATHER_CLEAR_MAX); // 처음엔 한동안 맑음

/** min~max 사이 아무 수 */
function randomBetween(min, max) {
  return min + Math.random() * (max - min);                // 결과를 돌려줍니다.
}

/**
 * 날씨를 바꾼다. (확인용으로 window.game에서도 부를 수 있음)
 * @param {string} name - 'clear' | 'rain' | 'thunder'
 * @param {number} [seconds] - 이어지는 시간 (없으면 무작위)
 */
export function setWeather(name, seconds) {
  state.weather = name;                                    // 날씨
  const isClear = name === 'clear';                        // 맑음인지
  state.weatherTimer = seconds ?? (isClear ? randomBetween(CONFIG.WEATHER_CLEAR_MIN, CONFIG.WEATHER_CLEAR_MAX) : randomBetween(CONFIG.WEATHER_RAIN_MIN, CONFIG.WEATHER_RAIN_MAX)); // 이어지는 시간
  lightningTimer = randomBetween(3, 10);                   // 첫 번개는 조금 뒤에
}

/** 날씨를 바로 맑게 한다. (자고 일어났을 때) */
export function clearWeather() {
  setWeather('clear');                                     // 맑음으로 바꿉니다.
  state.rainLevel = 0;                                     // 비도 바로 그침
}

/** 비가 오고 있는지 (좀비가 햇빛에 타지 않음) */
export function isRaining() {
  return state.rainLevel > CONFIG.RAIN_VISIBLE_LEVEL && state.dimension === 'over';    // 비가 보일 만큼 오는지 (지상에서만)
}

/** 하늘을 어둡게 하는 정도 (0 맑음 ~ 0.6 천둥번개) */
export function getWeatherDarkness() {
  return state.rainLevel * (state.weather === 'thunder' ? CONFIG.THUNDER_DARKNESS : CONFIG.RAIN_DARKNESS); // 천둥이면 더 어둡게
}

/** 번개 빛 (0~1). 하늘이 순간 하얗게 밝아짐 */
export function getLightningGlow() {
  return lightningGlow;                                    // 결과를 돌려줍니다.
}

/** 시계 옆에 보일 날씨 그림 (없으면 빈 글자) */
export function getWeatherIcon() {
  if (state.rainLevel < CONFIG.RAIN_VISIBLE_LEVEL) return '';                    // 맑으면 없음
  if (state.weather === 'thunder') return '⛈️';            // 천둥번개
  return isSnowyColumn(state.position.x, state.position.z) ? '🌨️' : '🌧️'; // 높은 산이면 눈, 아니면 비
}

/** 그 자리가 눈 덮인 높은 곳인지 (비 대신 눈이 내림) */
function isSnowyColumn(x, z) {
  return getTerrainHeight(Math.floor(x), Math.floor(z)) >= CONFIG.SNOW_HEIGHT - 1; // 산꼭대기 근처
}

/** 그 기둥에서 비가 처음 닿는 높이 (위에서부터 처음 만나는 블록 윗면) */
function getRainFloor(x, z) {
  const bx = Math.floor(x);                                // 칸 x
  const bz = Math.floor(z);                                // 칸 z
  for (let y = CONFIG.WORLD_HEIGHT - 1; y >= CONFIG.WORLD_BOTTOM_Y; y--) { // [NEW] 위에서 아래로
    if (getBlock(bx, y, bz) !== BLOCK_ID.air) return y + 1; // 처음 만나는 블록 위
  }
  return CONFIG.WORLD_BOTTOM_Y;                            // [NEW] 아무것도 없으면 바닥
}

/** 빗줄기 하나를 플레이어 둘레 위쪽에서 다시 내리게 한다. */
function respawnDrop(i, eye, startHigh) {
  const x = eye.x + (Math.random() * 2 - 1) * AREA;        // 둘레 아무 곳
  const z = eye.z + (Math.random() * 2 - 1) * AREA;        // 좌표를 정합니다.
  const floor = getRainFloor(x, z);                        // 닿을 바닥
  const top = eye.y + (startHigh ? 10 + Math.random() * 8 : (Math.random() * 2 - 0.6) * 12); // 처음엔 사이 아무 높이, 그다음은 위에서
  if (floor > eye.y + 16 || top <= floor) {                // 동굴 속처럼 위가 막혔으면
    dropY[i] = HIDDEN_Y;                                   // 숨기고
    dropWait[i] = 0.3 + Math.random() * 0.5;               // 잠시 뒤 다시 시도
    return;                                                // 여기서 끝냅니다.
  }
  dropX[i] = x;                                            // 자리
  dropZ[i] = z;                                            // 앞뒤 자리
  dropY[i] = top;                                          // 시작 높이
  dropFloor[i] = floor;                                    // 바닥
  dropIsSnow[i] = isSnowyColumn(x, z) ? 1 : 0;             // 높은 곳이면 눈송이
}

/** 빗줄기·눈송이를 움직이고 그림 자료를 고친다. */
function updateDrops(dt) {
  if (state.dimension !== 'over') {                        // 다른 세계에는 비가 안 옴
    rainLines.visible = false;                             // 비를 숨김
    snowPoints.visible = false;                            // 눈도 숨김
    dropY.fill(HIDDEN_Y);                                  // 빗방울을 모두 안 보이는 곳으로
    return;                                                // 여기서 끝
  }
  const eye = camera.position;                             // 카메라 (빗줄기가 따라다님)
  const isVisible = state.rainLevel > 0.01;                // 비가 오는지
  rainLines.visible = isVisible;                           // 그치면 그리지 않음 (PERF)
  snowPoints.visible = isVisible;                          // 그치면 눈송이도 그리지 않음
  if (!isVisible) {                                        // 다음에 다시 오면 처음부터
    dropY.fill(HIDDEN_Y);                                  // 빗방울을 모두 안 보이는 곳으로
    return;                                                // 여기서 끝
  }
  const activeCount = Math.floor(DROP_COUNT * Math.min(1, state.rainLevel * 1.3)); // 비가 약하면 일부만
  const wind = state.weather === 'thunder' ? 0.25 : 0.1;   // 천둥 칠 때는 바람에 더 기울어짐
  const time = performance.now() / 1000;                   // 눈송이 흔들림용 시각
  for (let i = 0; i < DROP_COUNT; i++) {                   // 빗줄기마다
    if (i >= activeCount) { dropY[i] = HIDDEN_Y; } else if (dropY[i] === HIDDEN_Y) { // 안 쓰는 것은 숨기고, 숨은 것은
      dropWait[i] -= dt;                                   // 쉬었다가
      if (dropWait[i] <= 0) respawnDrop(i, eye, false);    // 다시 내립니다.
    } else {                                               // 내리는 중이면
      const speed = dropIsSnow[i] ? CONFIG.SNOW_SPEED : CONFIG.RAIN_SPEED; // 눈은 천천히
      dropY[i] -= speed * dt;                              // 떨어지고
      if (dropIsSnow[i]) dropX[i] += Math.sin(time * 1.3 + i) * dt * 0.4; // 눈은 살랑살랑
      const isFar = Math.abs(dropX[i] - eye.x) > AREA || Math.abs(dropZ[i] - eye.z) > AREA; // 멀어졌는지 (플레이어가 움직임)
      if (dropY[i] < dropFloor[i] || isFar) respawnDrop(i, eye, !isFar); // 바닥에 닿거나 멀어지면 다시
    }
    const y = dropY[i];                                    // 지금 높이
    const rainY = dropIsSnow[i] ? HIDDEN_Y : y;            // 빗줄기 그림 (눈이면 숨김)
    const snowY = dropIsSnow[i] ? y : HIDDEN_Y;            // 눈송이 그림 (비면 숨김)
    rainPositions.set([dropX[i], rainY, dropZ[i], dropX[i] - wind, rainY + 0.65, dropZ[i]], i * 6); // 선 두 점 (위쪽이 바람에 기울어짐)
    snowPositions.set([dropX[i], snowY, dropZ[i]], i * 3); // 점
  }
  rainGeometry.attributes.position.needsUpdate = true;     // 바뀐 위치를 화면에 알림
  snowGeometry.attributes.position.needsUpdate = true;     // 바뀐 자료를 화면에 알립니다.
  rainMaterial.opacity = 0.5 * state.rainLevel;            // 비가 셀수록 진하게
  snowMaterial.opacity = 0.9 * state.rainLevel;            // 투명도를 맞춥니다.
}

/** 번개 줄기를 만든다. (하늘에서 땅까지 지그재그 선) */
function createBolt() {
  const angle = Math.random() * Math.PI * 2;               // 아무 방향
  const distance = 25 + Math.random() * 35;                // 25~60블록 떨어진 곳
  let x = state.position.x + Math.sin(angle) * distance;   // 땅에 떨어지는 곳
  let z = state.position.z + Math.cos(angle) * distance;   // 좌표를 정합니다.
  const ground = getRainFloor(x, z);                       // 그곳 땅 높이
  const points = [];                                       // 선 꼭짓점
  let y = ground + 60;                                     // 하늘 높은 곳부터
  while (y > ground) {                                     // 땅까지 내려오며
    const nextY = Math.max(ground, y - 3 - Math.random() * 4); // 조금씩 아래로
    const nextX = x + (Math.random() - 0.5) * 3;           // 옆으로 꺾임
    const nextZ = z + (Math.random() - 0.5) * 3;           // 좌표를 정합니다.
    points.push(x, y, z, nextX, nextY, nextZ);             // 한 토막
    x = nextX;                                             // 다음 토막 시작
    y = nextY;                                             // 높이
    z = nextZ;                                             // 앞뒤
  }
  const geometry = new THREE.BufferGeometry();             // 모양
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); // 꼭짓점 위치 자료를 붙입니다.
  const line = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0xf4f7ff, fog: false })); // 밝은 흰 선 (안개에 안 묻힘)
  scene.add(line);                                         // 무대에 넣습니다.
  return { line, distance };                               // 결과를 돌려줍니다.
}

/** 번개 줄기를 치운다. (모양·재질 dispose) */
function removeBolt() {
  if (!bolt) return;                                       // 없으면 끝
  scene.remove(bolt.line);                                 // 무대에서 빼고
  bolt.line.geometry.dispose();                            // 메모리 정리
  bolt.line.material.dispose();                            // 다 쓴 메모리를 풀어 줍니다.
  bolt = null;                                             // 비웁니다.
}

/** 천둥번개: 가끔 번쩍이고, 거리만큼 늦게 우르릉 소리가 난다. */
function updateLightning(dt) {
  lightningGlow = Math.max(0, lightningGlow - dt * 3);     // 번개 빛은 금방 사라짐
  boltTime -= dt;                                          // 번개 줄기 남은 시간
  if (boltTime <= 0) removeBolt();                         // 시간이 지나면 치움
  if (state.weather !== 'thunder' || state.rainLevel < 0.6 || state.dimension !== 'over') return; // 천둥번개 날씨가 아니면 (다른 세계도) 끝
  lightningTimer -= dt;                                    // 다음 번개까지
  if (lightningTimer > 0) return;                          // 조건이 맞지 않으면 끝냅니다.
  lightningTimer = randomBetween(6, 18);                   // 다음 번개는 6~18초 뒤
  removeBolt();                                            // 남은 줄기가 있으면 치우고
  bolt = createBolt();                                     // 새 줄기
  boltTime = CONFIG.BOLT_SECONDS;                                         // 0.25초만 보임
  lightningGlow = 1;                                       // 하늘이 번쩍
  lightningFlash.classList.remove('is-flashing');          // 화면 번쩍임을 처음부터
  void lightningFlash.offsetWidth;                         // (다시 그리게 해서 애니메이션을 다시 켬)
  lightningFlash.classList.add('is-flashing');             // 모양(클래스)을 켭니다.
  const delay = bolt.distance / 60;                        // 멀수록 소리가 늦게 옴 (빛보다 소리가 느림)
  const volume = 1 - bolt.distance / 90;                   // 멀수록 작게
  setTimeout(() => playEffect('thunder', volume), delay * 1000); // 우르릉
}

/** 빗소리: 잡음을 계속 돌리며 비 세기에 맞춰 크기를 바꾼다. */
function updateRainSound(dt) {
  const audio = getAudioParts();                           // 소리 도구 (처음 클릭 전에는 없음)
  if (!audio) return;                                      // 조건이 맞지 않으면 끝냅니다.
  if (!rainSound) {                                        // 처음이면 만듭니다.
    const source = audio.context.createBufferSource();     // 잡음 재생기
    source.buffer = audio.noise;                           // 잡음 재료
    source.loop = true;                                    // 계속 돌림
    const filter = audio.context.createBiquadFilter();     // 거르개
    filter.type = 'lowpass';                               // 낮은 쪽만 → '쏴아'
    filter.frequency.value = 1600;                         // 소리 높이(진동수)
    const gain = audio.context.createGain();               // 크기
    gain.gain.value = 0;                                   // 처음엔 조용히
    source.connect(filter).connect(gain).connect(audio.master); // 잡음 → 거르개 → 크기 → 전체 소리
    source.start();                                        // 소리를 냅니다.
    rainSound = { gain, filter };                          // 기억
  }
  shelterTimer -= dt;                                      // 가끔만 지붕 확인 (PERF)
  if (shelterTimer <= 0) {                                 // 이 경우에만
    shelterTimer = 0.5;                                    // 타이머를 다시 맞춥니다.
    isSheltered = getRainFloor(state.position.x, state.position.z) > state.position.y + CONFIG.PLAYER_HEIGHT; // 머리 위가 막혔는지
  }
  const target = state.isPlaying && state.dimension === 'over' ? state.rainLevel * (isSheltered ? 0.07 : 0.2) : 0; // 지붕 아래면 작게, 다른 세계면 안 들림
  rainSound.gain.gain.setTargetAtTime(target, rainSound.gain.context.currentTime, 0.3); // 부드럽게 바꿈
  rainSound.filter.frequency.setTargetAtTime(isSheltered ? 600 : 1600, rainSound.filter.context.currentTime, 0.3); // 지붕 아래면 먹먹하게
}

/**
 * 날씨를 진행한다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateWeather(dt) {
  if (state.isPlaying) {                                   // 게임 중일 때만 시간이 흐름
    state.weatherTimer -= dt;                              // 날씨가 바뀌기까지
    if (state.weatherTimer <= 0) {                         // 때가 되면
      if (state.weather === 'clear') setWeather(Math.random() < CONFIG.THUNDER_CHANCE ? 'thunder' : 'rain'); // 맑음 → 비 또는 천둥번개
      else setWeather('clear');                            // 비 → 맑음
    }
    const target = state.weather === 'clear' ? 0 : 1;      // 비 세기 목표
    const step = dt / CONFIG.WEATHER_FADE_SECONDS;                                   // 6초에 걸쳐 바뀜
    state.rainLevel += Math.max(-step, Math.min(step, target - state.rainLevel)); // 목표 쪽으로 조금씩
    updateLightning(dt);                                   // 번개
  }
  updateDrops(state.isPlaying ? dt : 0);                   // 빗줄기 (멈춤이면 그대로 둠)
  updateRainSound(dt);                                     // 빗소리
}
