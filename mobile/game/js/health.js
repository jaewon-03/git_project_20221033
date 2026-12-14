/**
 * health.js
 * 역할: 체력바, 맞았을 때 처리, 게임 오버와 다시 시작을 맡는다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { healthBar, healthFill, healthText, damageFlash, gameOverScreen, gameOverDetail, gameOverReason } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { clock } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { moveBodyAlongAxis } from './physics.js'; // 물리(physics.js)에서 가져옵니다.
import { placePlayerAtSpawn } from './player.js'; // 플레이어(player.js)에서 가져옵니다.
import { reviveZombie, zombies } from './zombies.js'; // 좀비(zombies.js)에서 가져옵니다.
import { handleStartClick, setPlaying } from './input.js'; // 입력(input.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // [NEW] 소리(audio.js)에서 가져옵니다.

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
 * 좀비에게 맞았을 때: 무적 시간이 아니면 체력을 줄이고, 뒤로 밀려나고, 0이면 게임 오버.
 * @param {object} zombie - 때린 좀비 (밀려날 방향을 정한다)
 */
export function damagePlayer(zombie) {
  if (clock.elapsedTime < state.invincibleUntil) return;                       // 무적 시간이면 무시합니다.
  hurtPlayer(CONFIG.ZOMBIE_DAMAGE, zombie.position, '좀비에게 쓰러졌어요');     // [NEW] 공통 함수로 다칩니다.
  state.invincibleUntil = clock.elapsedTime + CONFIG.INVINCIBLE_SECONDS;       // 잠깐 무적이 됩니다.
}

/**
 * [NEW] 체력을 줄이고 붉게 번쩍인다. 때린 곳(from)이 있으면 반대쪽으로 밀려난다. 0이면 게임 오버.
 * @param {number} amount - 줄어들 체력
 * @param {THREE.Vector3|null} from - 때린 것의 위치 (떨어짐처럼 없으면 null)
 * @param {string} reason - 게임 오버 화면에 보여 줄 이유
 */
export function hurtPlayer(amount, from, reason) {
  if (state.isGameOver || amount <= 0) return;                                 // [NEW] 이미 끝났으면 무시합니다.
  state.health = Math.max(0, state.health - amount);                           // 체력을 줄입니다. (0 아래로는 안 내려감)
  state.lastHurtAt = clock.elapsedTime;                                        // [NEW] 다친 시각 (회복은 이때부터 조금 뒤에)
  state.regenAmount = 0;                                                       // [NEW] 모으던 회복량을 버립니다.
  updateHealthBar();                                                           // 체력바를 맞춥니다.
  playEffect('hurt');                                                          // [NEW] 아픈 소리
  damageFlash.classList.remove('is-hit');                                      // 붉은 번쩍임을 처음부터 다시 하려고 뺐다가
  void damageFlash.offsetWidth;                                                // (브라우저에 한 번 그리게 해서 애니메이션을 다시 켭니다)
  damageFlash.classList.add('is-hit');                                         // 다시 붙입니다.
  if (state.health === 0) { showGameOver(reason); return; }                    // 체력이 다 떨어지면 게임 오버입니다.
  if (!from) return;                                                           // [NEW] 때린 것이 없으면(떨어짐) 밀려나지 않습니다.
  const away = new THREE.Vector3(state.position.x - from.x, 0, state.position.z - from.z); // 때린 것 반대쪽 방향입니다.
  if (away.lengthSq() < 0.0001) away.set(0, 0, 1);                             // 완전히 겹쳤으면 아무 쪽으로나 밉니다.
  away.normalize().multiplyScalar(CONFIG.KNOCKBACK_DISTANCE);                  // 정한 거리만큼
  const body = { position: state.position, velocityY: state.velocityY, isOnGround: state.isOnGround, width: CONFIG.PLAYER_WIDTH, height: CONFIG.PLAYER_HEIGHT }; // 충돌 계산용 몸 정보입니다.
  moveBodyAlongAxis(body, 'x', away.x);                                        // 벽을 뚫지 않게 충돌을 확인하며 밀려납니다.
  moveBodyAlongAxis(body, 'z', away.z);                                        //
  state.velocityY = Math.max(state.velocityY, CONFIG.KNOCKBACK_HOP);          // 살짝 튀어 오릅니다.
}

/**
 * [NEW] 한동안 다치지 않으면 체력이 천천히 찬다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateHealth(dt) {
  if (!state.isPlaying || state.health >= CONFIG.MAX_HEALTH) return;          // [NEW] 멈췄거나 가득이면 끝
  if (clock.elapsedTime - state.lastHurtAt < CONFIG.REGEN_DELAY) return;       // [NEW] 다친 지 얼마 안 됐으면 기다립니다.
  state.regenAmount += CONFIG.REGEN_PER_SECOND * dt;                           // [NEW] 회복량을 모으고
  if (state.regenAmount < 1) return;                                           // [NEW] 1이 안 되면 다음 프레임에
  const gain = Math.floor(state.regenAmount);                                  // [NEW] 정수만큼
  state.regenAmount -= gain;                                                   // [NEW] 쓰고
  state.health = Math.min(CONFIG.MAX_HEALTH, state.health + gain);             // [NEW] 체력을 채웁니다.
  updateHealthBar();                                                           // [NEW] 체력바를 맞춥니다.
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
  gameOverReason.textContent = reason;                                         // [NEW] 끝난 이유를 보여 줍니다.
  gameOverDetail.textContent = `버틴 시간 ${formatSurviveTime(state.surviveTime)}`; // 이번 판 기록을 보여 줍니다.
  gameOverScreen.classList.remove('is-hidden');                                // 게임 오버 화면을 보입니다.
  setPlaying(false);                                                           // 게임을 멈춥니다.
  if (document.pointerLockElement) document.exitPointerLock();                 // 마우스 잠금을 풀어 화면을 누를 수 있게 합니다.
}

/**
 * 다시 시작: 체력을 채우고 시작 위치로 돌아가 좀비도 새로 풀어 놓는다. (쌓은 블록은 그대로)
 */
export function restartGame() {
  state.isGameOver = false;                                                    // 게임 오버를 풉니다.
  state.health = CONFIG.MAX_HEALTH;                                            // 체력을 가득 채웁니다.
  state.invincibleUntil = clock.elapsedTime + CONFIG.INVINCIBLE_SECONDS;       // 시작하자마자 맞지 않게 잠깐 무적
  state.surviveTime = 0;                                                       // 버틴 시간을 처음부터 셉니다.
  state.regenAmount = 0;                                                       // [NEW] 모으던 회복량도 비웁니다.
  updateHealthBar();                                                           // 체력바를 맞춥니다.
  gameOverScreen.classList.add('is-hidden');                                   // 게임 오버 화면을 숨깁니다.
  placePlayerAtSpawn();                                                        // 시작 위치로 돌아갑니다.
  zombies.forEach(reviveZombie);                                               // 좀비도 다시 멀리 놓습니다. [NEW] 쓰러진 좀비도 되살림
  handleStartClick();                                                          // 시작 화면을 누른 것처럼 게임을 이어 갑니다. (클릭이라 마우스 잠금도 됨)
}
