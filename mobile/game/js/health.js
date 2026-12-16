/**
 * health.js
 * 역할: 체력바, 맞았을 때 처리, 게임 오버와 다시 시작을 맡는다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { getRules } from './difficulty.js'; // 난이도 배율
import { healthBar, healthFill, healthText, damageFlash, gameOverScreen, gameOverDetail, gameOverReason, hungerBar, hungerFill, hungerText, showMessage } from './ui.js'; // 배고픔 막대·안내 글 // 화면 요소(ui.js)에서 가져옵니다.
import { clock } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { moveBodyAlongAxis } from './physics.js'; // 물리(physics.js)에서 가져옵니다.
import { placePlayerAtSpawn } from './player.js'; // 플레이어(player.js)에서 가져옵니다.
import { removeHostileMobs } from './mob-spawning.js'; // 몹 만들기·없애기(mob-spawning.js)에서 가져옵니다.
import { handleStartClick, setPlaying } from './input.js'; // 입력(input.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { applyArmor, dropEverythingOnDeath, clearInventoryAfterDeath } from './survival.js'; // 갑옷·죽음(survival.js)에서 가져옵니다.
import { blockAttack } from './shield.js'; // 방패로 막기
import { clearEffects } from './effects.js'; // 물약 효과
import { clearHazards } from './boss-moves.js'; // 보스의 바닥 공격

/**
 * 체력바 길이·숫자·경고 표시를 지금 체력에 맞춘다.
 */
export function updateHealthBar() {
  const ratio = state.health / CONFIG.MAX_HEALTH;                              // 남은 체력 비율 (0~1)입니다.
  healthFill.style.width = `${ratio * 100}%`;                                  // 비율만큼 빨간 막대를 채웁니다.
  healthText.textContent = String(state.health);                               // 숫자로도 보여 줍니다.
  healthBar.setAttribute('aria-valuenow', String(state.health));               // 화면 읽기 프로그램에도 알려 줍니다.
  healthBar.classList.toggle('is-low', ratio > 0 && ratio <= CONFIG.LOW_HEALTH_RATIO); // 얼마 안 남았으면 깜빡이며 경고합니다.
}

/**
 * 몬스터에게 맞았을 때: 무적 시간이 아니면 체력을 줄이고, 뒤로 밀려나고, 0이면 게임 오버. 좀비만이 아니라 모든 몬스터·화살
 * @param {number} amount - 줄어드는 체력
 * @param {THREE.Vector3} from - 때린 곳 (밀려날 방향을 정한다)
 * @param {string} reason - 게임 오버 화면에 보일 이유
 */
export function damagePlayer(amount, from, reason) {
  if (state.isCreative || clock.elapsedTime < state.invincibleUntil) return; // 크리에이티브이거나 방금 맞았으면 다치지 않습니다.
  amount = Math.max(1, Math.round(amount * getRules().hurt));                  // 난이도만큼 덜하거나 더 아픔
  if (blockAttack(amount, from)) {                                      // 방패로 막음
    state.invincibleUntil = clock.elapsedTime + CONFIG.INVINCIBLE_SECONDS * CONFIG.GUARD_INVINCIBLE_RATIO; // 잠깐 동안 다시 안 맞음
    return;                                                             // 여기서 끝
  }
  hurtPlayer(applyArmor(amount), from, reason);                                // 공통 함수로 다칩니다. 몬스터마다 다른 피해 갑옷만큼 줄여서
  state.invincibleUntil = clock.elapsedTime + CONFIG.INVINCIBLE_SECONDS;       // 잠깐 무적이 됩니다.
}

/**
 * 체력을 줄이고 붉게 번쩍인다. 때린 곳(from)이 있으면 반대쪽으로 밀려난다. 0이면 게임 오버.
 * @param {number} amount - 줄어들 체력
 * @param {THREE.Vector3|null} from - 때린 것의 위치 (떨어짐처럼 없으면 null)
 * @param {string} reason - 게임 오버 화면에 보여 줄 이유
 */
export function hurtPlayer(amount, from, reason) {
  if (state.isGameOver || state.isCreative || amount <= 0) return; // 게임 오버·크리에이티브이거나 다칠 것이 없으면 끝
  state.health = Math.max(0, state.health - amount);                           // 체력을 줄입니다. (0 아래로는 안 내려감)
  state.lastHurtAt = clock.elapsedTime;                                        // 다친 시각 (회복은 이때부터 조금 뒤에)
  state.regenAmount = 0;                                                       // 모으던 회복량을 버립니다.
  updateHealthBar();                                                           // 체력바를 맞춥니다.
  playEffect('hurt');                                                          // 아픈 소리
  state.hurtTilt = from ? Math.sign((state.position.x - from.x) * Math.cos(state.yaw) - (state.position.z - from.z) * Math.sin(state.yaw)) || 1 : (Math.random() < 0.5 ? -1 : 1); // 맞은 쪽으로 화면이 살짝 기욺 (view.js가 부드럽게 되돌림)
  damageFlash.classList.remove('is-hit');                                      // 붉은 번쩍임을 처음부터 다시 하려고 뺐다가
  void damageFlash.offsetWidth;                                                // (브라우저에 한 번 그리게 해서 애니메이션을 다시 켭니다)
  damageFlash.classList.add('is-hit');                                         // 다시 붙입니다.
  if (state.health === 0) {                                             // 체력이 다 떨어지면 게임 오버입니다.
    showGameOver(reason);                                               // 게임 오버 화면을 띄움
    return;                                                             // 여기서 끝
  }
  if (!from) return;                                                           // 때린 것이 없으면(떨어짐) 밀려나지 않습니다.
  const away = new THREE.Vector3(state.position.x - from.x, 0, state.position.z - from.z); // 때린 것 반대쪽 방향입니다.
  if (away.lengthSq() < 0.0001) away.set(0, 0, 1);                             // 완전히 겹쳤으면 아무 쪽으로나 밉니다.
  away.normalize().multiplyScalar(CONFIG.KNOCKBACK_DISTANCE);                  // 정한 거리만큼
  const body = { position: state.position, velocityY: state.velocityY, isOnGround: state.isOnGround, width: CONFIG.PLAYER_WIDTH, height: CONFIG.PLAYER_HEIGHT }; // 충돌 계산용 몸 정보입니다.
  moveBodyAlongAxis(body, 'x', away.x);                                        // 벽을 뚫지 않게 충돌을 확인하며 밀려납니다.
  moveBodyAlongAxis(body, 'z', away.z);                                        // 앞뒤로도 밀림
  state.velocityY = Math.max(state.velocityY, CONFIG.KNOCKBACK_HOP);          // 살짝 튀어 오릅니다.
}

/**
 * 한동안 다치지 않으면 체력이 천천히 찬다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateHealth(dt) {
  if (!state.isPlaying) return;                                                // 멈췄으면 끝
  if (state.isCreative) return;                                  // 크리에이티브는 배고프지 않고 늘 건강함
  updateHunger(dt);                                              // 배고픔
  if (state.health >= CONFIG.MAX_HEALTH) return;                               // 가득이면 끝
  if (state.hunger < CONFIG.REGEN_MIN_HUNGER) return;                          // 배가 고프면 체력이 차지 않습니다.
  if (clock.elapsedTime - state.lastHurtAt < CONFIG.REGEN_DELAY) return;       // 다친 지 얼마 안 됐으면 기다립니다.
  state.regenAmount += CONFIG.REGEN_PER_SECOND * getRules().regen * dt; // 난이도 ·                           // 회복량을 모으고
  if (state.regenAmount < 1) return;                                           // 1이 안 되면 다음 프레임에
  const gain = Math.floor(state.regenAmount);                                  // 정수만큼
  state.regenAmount -= gain;                                                   // 쓰고
  state.health = Math.min(CONFIG.MAX_HEALTH, state.health + gain);             // 체력을 채웁니다.
  state.regenSpent += gain;                                                    // 회복한 만큼 모아서
  if (state.regenSpent >= CONFIG.REGEN_HUNGER_COST) {                   // 정한 만큼 차면 배고픔이 1 줍니다.
    state.regenSpent -= CONFIG.REGEN_HUNGER_COST;                       // 쓴 만큼 빼고
    changeHunger(-1);                                                   // 배고픔을 하나 줄임
  }
  updateHealthBar();                                                           // 체력바를 맞춥니다.
}

/** 체력을 바로 채운다. (황금 사과) */
export function healPlayer(amount) {
  state.health = Math.min(CONFIG.MAX_HEALTH, state.health + amount);              // 최대 체력까지만
  updateHealthBar();                                                              // 막대를 바꿉니다.
}
/** 배고픔 막대를 지금 값에 맞춘다. */
export function updateHungerBar() {
  const ratio = state.hunger / CONFIG.MAX_HUNGER;                              // 배부른 비율 (0~1)
  hungerFill.style.width = `${ratio * 100}%`;                                  // 그만큼 막대를 채웁니다.
  hungerText.textContent = String(Math.ceil(state.hunger));                    // 숫자
  hungerBar.setAttribute('aria-valuenow', String(Math.ceil(state.hunger)));    // 화면 읽기 프로그램에도
  hungerBar.classList.toggle('is-low', state.hunger <= CONFIG.SPRINT_MIN_HUNGER);                     // 많이 고프면 깜빡임
}

/**
 * 배고픔을 더하거나 뺀다. (먹으면 +, 시간이 지나면 -)
 * @param {number} amount - 바뀌는 양
 */
export function changeHunger(amount) {
  state.hunger = Math.max(0, Math.min(CONFIG.MAX_HUNGER, state.hunger + amount)); // 0~최대 사이로
  updateHungerBar();                                                           // 막대를 맞춥니다.
}

/**
 * 시간이 지나면 배가 고파진다. 걷거나 달리면 더 빨리. 0이 되면 체력이 조금씩 준다.
 * @param {number} dt - 흐른 시간(초)
 */
function updateHunger(dt) {
  const isMoving = state.bobAmount > 0.3;                                      // 걷는 중인지 (걸음 흔들림으로 판단)
  const pace = state.isSprinting ? CONFIG.SPRINT_HUNGER_PACE : isMoving ? 1 : CONFIG.IDLE_HUNGER_PACE;                     // 달리면 3배, 서 있으면 절반
  state.hungerTimer += dt * pace * getRules().hunger; // 난이도 ·                                              // 시간을 모으고
  if (state.hungerTimer >= CONFIG.HUNGER_SECONDS) {                            // 정한 시간이 차면
    state.hungerTimer -= CONFIG.HUNGER_SECONDS;                                // 한 번 쓴 시간만큼 빼고
    changeHunger(-1);                                                          // 배고픔 1 감소
    if (state.hunger === CONFIG.SPRINT_MIN_HUNGER) showMessage('배가 고파요. 음식을 먹어요 (우클릭 꾹)'); // 한 번 알려 줍니다.
  }
  if (state.hunger > 0) {                                               // 아직 배고픔이 남았으면 끝
    state.starveTimer = 0;                                              // 굶은 시간을 지움
    return;                                                             // 여기서 끝
  }
  state.starveTimer += dt;                                                     // 굶는 시간
  if (state.starveTimer < CONFIG.STARVE_SECONDS) return;                       // 아직이면 기다림
  state.starveTimer = 0;                                                       // 굶는 타이머를 처음으로
  const damage = Math.min(CONFIG.STARVE_DAMAGE, state.health - getRules().starveFloor); // 난이도 · 정한 체력 아래로는 안 내려감
  if (damage > 0) hurtPlayer(damage, null, '굶주려 쓰러졌어요');                 // 체력이 줄어듭니다.
}

/**
 * 버틴 시간(초)을 "1분 23초" 같은 글로 바꾼다.
 */
export function formatSurviveTime(seconds) {
  const minutes = Math.floor(seconds / 60);                                    // 분
  const rest = Math.floor(seconds % 60);                                       // 남은 초
  return minutes > 0 ? `${minutes}분 ${rest}초` : `${rest}초`;                 // 1분이 안 되면 초만
}

/**
 * 게임 오버: 게임을 멈추고 안내 화면을 띄운다.
 */
export function showGameOver(reason = '좀비에게 쓰러졌어요') {
  state.isGameOver = true;                                                     // 끝났다고 기억합니다. (setPlaying보다 먼저: 시작 화면 대신 게임 오버 화면)
  dropEverythingOnDeath();                                                     // 가진 물건과 경험치 일부를 쓰러진 자리에 떨어뜨립니다.
  gameOverReason.textContent = reason;                                         // 끝난 이유를 보여 줍니다.
  gameOverDetail.textContent = `버틴 시간 ${formatSurviveTime(state.surviveTime)} · 가진 물건은 쓰러진 자리에 떨어졌어요`; // 이번 판 기록을 보여 줍니다. 물건 안내
  gameOverScreen.classList.remove('is-hidden');                                // 게임 오버 화면을 보입니다.
  setPlaying(false);                                                           // 게임을 멈춥니다.
  if (document.pointerLockElement) document.exitPointerLock();                 // 마우스 잠금을 풀어 화면을 누를 수 있게 합니다.
}

/**
 * 다시 시작: 체력을 채우고 시작 위치로 돌아가 좀비도 새로 풀어 놓는다. (쌓은 블록은 그대로) 가방은 빈 채로 (마크처럼 물건은 쓰러진 자리에)
 */
export function restartGame() {
  state.isGameOver = false;                                                    // 게임 오버를 풉니다.
  state.health = CONFIG.MAX_HEALTH;                                            // 체력을 가득 채웁니다.
  state.invincibleUntil = clock.elapsedTime + CONFIG.INVINCIBLE_SECONDS;       // 시작하자마자 맞지 않게 잠깐 무적
  state.surviveTime = 0;                                                       // 버틴 시간을 처음부터 셉니다.
  state.regenAmount = 0;                                                       // 모으던 회복량도 비웁니다.
  state.hunger = CONFIG.MAX_HUNGER;                                            // 배고픔도 가득 채웁니다.
  state.hungerTimer = 0;                                                       // 배고픔 타이머도 처음으로
  clearInventoryAfterDeath();                                                  // 가방·갑옷·경험치를 비웁니다. (물건은 쓰러진 자리에)
  updateHealthBar();                                                           // 체력바를 맞춥니다.
  updateHungerBar();                                                           // 배고픔 막대도
  gameOverScreen.classList.add('is-hidden');                                   // 게임 오버 화면을 숨깁니다.
  placePlayerAtSpawn();                                         // 시작 위치로 돌아가고
  state.burnTime = 0;                                           // 몸에 붙은 불도 끔
  clearEffects();                                                // 물약 효과도 사라짐
  clearHazards();                                                // 보스의 바닥 공격도
  state.pushX = 0;                                                      // 밀리던 힘도
  state.pushZ = 0;                                                      // 앞뒤로 미는 힘도 없앰
  removeHostileMobs();                                                         // 주변 몬스터를 모두 치웁니다. (다시 시작하자마자 맞지 않게)
  handleStartClick();                                                          // 시작 화면을 누른 것처럼 게임을 이어 갑니다. (클릭이라 마우스 잠금도 됨)
}
