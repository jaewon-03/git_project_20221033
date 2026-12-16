/**
 * animals.js  새 파일
 * 역할: 동물 기르기: 먹이를 주면 짝을 찾아 새끼를 낳고, 새끼는 자라서 어른이 된다.
 * 먹이를 준 동물은 '기르는 동물'이 되어 멀리 가도 사라지지 않고 저장된다.
 * 사용처: item-use.js가 먹이를 줄 때 feedAnimal(), mobs.js가 매 프레임 updateAnimal()을 부르고, storage.js·travel.js가 저장하고 되돌린다.
 */
import * as THREE from 'three';                                    // 3D 라이브러리
import { CONFIG } from './config.js';                              // 설정값
import { state } from './state.js';                                // 게임 상태
import { mobs } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.
import { spawnMob } from './mob-spawning.js'; // 몹 만들기·없애기(mob-spawning.js)에서 가져옵니다.
import { getIdByKey } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js';              // 하트 대신 분홍 조각
import { spawnXpOrbs } from './survival.js';                       // 경험치
import { completeGoal } from './journal.js';                       // 모험 일지
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { showMessage } from './ui.js';                             // 안내 글

const FEED = { pig: ['apple', 'mushroom'], cow: ['wheat'], sheep: ['wheat'], chicken: ['seeds'] }; // 동물마다 좋아하는 먹이
let records = [];                                                  // 저장해 둔 동물 (다른 세계에 있을 때)
let isOut = false;                                                 // 동물이 세계에 나와 있는지

/** 분홍 조각을 띄운다. */
function showLove(mob, count = 5) {
  spawnColorParticles(mob.position.x - 0.5, mob.position.y + mob.height * 0.8, mob.position.z - 0.5, 0xff7aa8, count); // 머리 위
}

/**
 * 동물에게 먹이를 준다.
 * @param {object} mob - 바라보는 동물
 * @param {number|null} itemId - 손에 든 물건
 * @returns {boolean} 먹었으면 true (물건 하나를 씀)
 */
export function feedAnimal(mob, itemId) {
  const foods = FEED[mob.kind];                                    // 좋아하는 먹이
  if (!foods || itemId === null || !foods.some((key) => getIdByKey(key) === itemId)) return false; // 동물이 아니거나 안 좋아함
  if (!mob.isKept && mobs.filter((other) => other.isKept).length >= CONFIG.FARM_ANIMAL_LIMIT) { // 너무 많음
    showMessage(`기르는 동물은 ${CONFIG.FARM_ANIMAL_LIMIT}마리까지예요`);      // 상한을 알려 줌
    return false;                                                  // 아니라고 알려 줌
  }
  mob.isKept = true;                                               // 이제 기르는 동물
  mob.fleeUntil = 0;                                               // 마음을 놓음
  if (mob.growLeft > 0) {                                          // 새끼는 더 빨리 자람
    mob.growLeft *= CONFIG.BABY_FEED_RATIO;                                           // 남은 자랄 시간을 줄임
    showLove(mob, 3);                                              // 하트를 조금 띄움
    playEffect('eat');                                             // 먹는 소리
    return true;                                                   // 그렇다고 알려 줌
  }
  if (mob.loveTime > 0 || mob.restTime > 0) {                      // 지금은 안 먹음
    showMessage(mob.loveTime > 0 ? '이미 짝을 찾고 있어요' : `${mob.type.name}이(가) 쉬고 있어요`); // 왜 안 먹는지 알려 줌
    return false;                                                  // 아니라고 알려 줌
  }
  mob.loveTime = CONFIG.LOVE_SECONDS;                              // 짝을 찾기 시작
  showLove(mob, 8);                                                // 분홍 조각
  playEffect('eat');                                               // 냠
  showMessage(`${mob.type.name}이(가) 짝을 찾아요 · 한 마리 더 먹이면 새끼가 태어나요`); // 안내
  return true;                                                     // 먹음
}

/** 새끼 크기로 만든다. */
export function makeBaby(mob, seconds = CONFIG.BABY_GROW_SECONDS) {
  mob.growLeft = seconds;                                          // 자랄 때까지
  mob.isKept = true;                                               // 기르는 동물
  resizeBaby(mob);                                                 // 작게
}

/** 자란 만큼 몸 크기를 맞춘다. */
function resizeBaby(mob) {
  const size = 1 - 0.5 * Math.min(1, mob.growLeft / CONFIG.BABY_GROW_SECONDS); // 반에서 어른 크기까지
  mob.group.scale.setScalar(size);                                 // 보이는 크기
  mob.width = mob.type.width * size;                               // 부딪히는 크기
  mob.height = mob.type.height * size; // 실제 키도 같이 줄임
}

/** 짝 찾기·새끼 낳기·자라기 (mobs.js가 동물마다 부름) */
export function updateAnimal(mob, dt) {
  if (mob.growLeft > 0) {                                          // 조금씩 자람
    mob.growLeft = Math.max(0, mob.growLeft - dt);                 // 남은 시간을 줄임 (0 아래로는 안 감)
    resizeBaby(mob);                                               // 자란 만큼 몸을 키움
  }
  if (mob.restTime > 0) mob.restTime -= dt;                        // 쉬는 시간
  if (!(mob.loveTime > 0)) return;                                 // 짝을 찾는 중이 아님
  mob.loveTime -= dt;                                              // 시간이 감
  if (Math.random() < dt * 2) showLove(mob, 1);                    // 가끔 분홍 조각
  const mate = findMate(mob);                                      // 짝
  if (!mate || mob.position.distanceTo(mate.position) > mob.width + 0.7) return; // 없거나 아직 멂
  [mob, mate].forEach((parent) => {                                // 둘 다 쉼
    parent.loveTime = 0;                                           // 짝 찾기를 끝냄
    parent.restTime = CONFIG.BREED_REST_SECONDS;                   // 한동안 다시 짝짓지 않음
    showLove(parent, 6);                                           // 하트를 많이 띄움
  });
  const { x, y, z } = mob.position;                                // 태어날 자리
  makeBaby(spawnMob(mob.kind, (x + mate.position.x) / 2, y, (z + mate.position.z) / 2)); // 새끼
  spawnXpOrbs(4, x, y + 0.6, z);                                   // 경험치
  completeGoal('breed');                                           // 첫 새끼
  playEffect(mob.type.sounds.idle);                                // 울음
  showMessage(`🐣 ${mob.type.name} 새끼가 태어났어요!`);             // 안내
}

/** 짝이 될 동물을 찾는다. */
function findMate(mob) {
  return mobs.find((other) => other !== mob && other.kind === mob.kind && other.loveTime > 0 && other.dyingTime < 0 && other.position.distanceTo(mob.position) < CONFIG.MATE_SEARCH_DISTANCE); // 같은 종류, 가까이
}

/** 동물이 걸어갈 방향: 짝에게, 또는 먹이를 든 사람에게 (없으면 null) */
export function getAnimalGoal(mob, heldId, distance) {
  const mate = mob.loveTime > 0 ? findMate(mob) : null;            // 짝
  if (mate) return new THREE.Vector3(mate.position.x - mob.position.x, 0, mate.position.z - mob.position.z).normalize(); // 짝 쪽으로
  const isTempted = distance < CONFIG.FEED_FOLLOW_DISTANCE && heldId !== null && (FEED[mob.kind] || []).some((key) => getIdByKey(key) === heldId); // 좋아하는 먹이를 들고 있음
  if (!isTempted) return null;                                     // 마음대로
  const way = new THREE.Vector3(state.position.x - mob.position.x, 0, state.position.z - mob.position.z); // 사람 쪽
  return way.length() > 1.8 ? way.normalize() : new THREE.Vector3(); // 가까우면 멈춰 섬
}

/** 나와 있는 기르는 동물을 글로 적는다. */
function snapshot() {
  const round = (value) => Math.round(value * 100) / 100;          // 소수 둘째 자리까지
  return mobs.filter((mob) => mob.isKept && mob.dyingTime < 0).map((mob) => [mob.kind, round(mob.position.x), round(mob.position.y), round(mob.position.z), Math.round(mob.growLeft || 0), Math.round(mob.restTime || 0)]); // 종류·자리·자랄 시간·쉬는 시간
}

/** 다른 세계로 가기 전에 동물을 기억한다. */
export function rememberAnimals() {
  if (!isOut) return;                                              // 나와 있지 않음
  records = snapshot();                                            // 적어 둠
  isOut = false;                                                   // 이제 없음
}

/** 지상에 돌아오면 기억한 동물을 다시 세운다. */
export function returnAnimals() {
  if (isOut || state.dimension !== 'over') return;                 // 이미 있거나 다른 세계
  isOut = true;                                                    // 나옴
  records.forEach(([kind, x, y, z, growLeft, restTime]) => {       // 한 마리씩
    const mob = spawnMob(kind, x, y, z);                           // 세우기
    mob.isKept = true;                                             // 기르는 동물
    mob.restTime = restTime;                                       // 쉬는 시간
    if (growLeft > 0) makeBaby(mob, growLeft);                     // 새끼였으면 새끼로
  });
}

/** 기르는 동물을 모두 잊는다. (세계를 처음으로 되돌릴 때) */
export function forgetAnimals() {
  mobs.forEach((mob) => { mob.isKept = false; });                  // 남아 있는 동물은 보통 동물로
  records = [];                                                    // 기록 지움
}

/** 저장한다. */
export function saveAnimals() {
  const list = isOut ? snapshot() : records;                       // 지금 목록
  try {                                                            // 저장이 막혀도 게임은 계속
    if (list.length === 0) localStorage.removeItem(CONFIG.ANIMALS_STORAGE_KEY); // 없으면 지움
    else localStorage.setItem(CONFIG.ANIMALS_STORAGE_KEY, JSON.stringify(list)); // 글자로 저장
  } catch (error) {                                                // 실패하면
    console.warn('기르는 동물을 저장하지 못했어요:', error);       // 이유만
  }
}

/** 저장된 동물을 읽는다. 이상한 값은 버린다. */
export function loadAnimals() {
  try {                                                            // 망가진 값이면 catch로
    const saved = JSON.parse(localStorage.getItem(CONFIG.ANIMALS_STORAGE_KEY) || '[]'); // 없으면 빈 목록
    if (!Array.isArray(saved)) return;                             // 목록이 아님
    records = saved.filter((item) => Array.isArray(item) && Object.hasOwn(FEED, item[0]) && item.length === 6 && item.slice(1).every(Number.isFinite)).slice(0, CONFIG.FARM_ANIMAL_LIMIT); // 맞는 것만
  } catch (error) {                                                // 실패하면
    console.warn('기르는 동물을 불러오지 못했어요:', error);       // 이유만
  }
}
