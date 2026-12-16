/**
 * state.js
 * 역할: 게임 중에 바뀌는 값(위치, 체력, 인벤토리 등)을 한곳에 모은다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.

export const state = { // 게임의 현재 상태를 한곳에 모음
  isPlaying: false,                       // 게임이 진행 중인지 (마우스가 잠겼는지)
  hasStarted: false,                      // 한 번이라도 시작했는지 (멈춤 화면 글을 '이어서 하기'로 바꾸려고)
  isPointerFallback: false,               // 마우스 잠금을 못 써서 잠금 없이 하는 중인지
  yaw: 0,                                 // 좌우로 돌아간 각도(라디안)
  pitch: 0,                               // 위아래로 숙인 각도(라디안)
  position: new THREE.Vector3(0, 0, 0),   // 플레이어 발 위치 (x 좌우, y 높이, z 앞뒤)
  spawnPoint: null,                       // 시작(되살아나는) 위치 { x, z } (처음 한 번 찾아 둔다)
  pressedKeys: new Set(),                 // 지금 눌려 있는 키 목록
  velocityY: 0,                           // 위아래 속도(블록/초). +면 올라가고 -면 떨어진다
  isOnGround: false,                      // 발이 땅에 닿아 있는지 (닿아 있어야 점프할 수 있다)
  isInWater: false,                       // 몸이 물에 잠겼는지
  isHeadInWater: false,                   // 눈높이가 물속인지 (화면을 파랗게)
  isSprinting: false,                     // 달리는 중인지
  lastWTapAt: -Infinity,                  // W를 마지막으로 누른 시각(초). 두 번 누름 확인용
  isDoubleTapSprint: false,               // W 두 번 눌러서 달리기를 켰는지
  fallStartY: 0,                          // 공중에 뜬 동안 가장 높았던 발 높이 (낙하 피해 계산)
  stepDistance: 0,                        // 마지막 발소리 뒤로 걸은 거리(블록)
  bobPhase: 0,                            // 걸을 때 화면 흔들림 진행 정도
  bobAmount: 0,                           // 화면 흔들림 세기 (걸으면 1, 서 있으면 0으로 부드럽게)
  timeOfDay: CONFIG.START_TIME,           // 하루 중 시각 (0~1)
  slots: [],                                                   // 인벤토리 36칸 (물건 묶음 또는 null)
  isInventoryOpen: false,                 // E 키 가방·만들기 창을 열었는지
  furnaceFuel: 0,                         // 화로에 남은 연료 (굽기 몇 번 더 할 수 있는지)
  selectedSlot: 0,                        // 고른 인벤토리 칸 번호 (0부터 시작, 화면에는 1번 칸)
  target: null,                           // 지금 조준한 블록 { x, y, z, normal } (없으면 null)
  targetMob: null,                        // 지금 조준한 몬스터·동물 (블록보다 가까울 때만, 없으면 null) 좀비만이 아니라 모두
  isBreakHeld: false,                     // 왼쪽 버튼을 누르고 있는지 (꾹 눌러 캐기)
  isPlaceHeld: false,                     // 오른쪽 버튼을 누르고 있는지 (꾹 눌러 계속 놓기)
  breaking: { key: '', progress: 0, soundTimer: 0 }, // 캐는 중인 블록 키("x,y,z")와 진행도(0~1)
  placeCooldown: 0,                       // 다음 블록을 놓을 수 있을 때까지 남은 시간(초)
  attackCooldown: 0,                      // 다음에 때릴 수 있을 때까지 남은 시간(초)
  resetAskedAt: -Infinity,                // R을 처음 누른 시각(초). 두 번째 누름이 이 시간 안이면 초기화한다
  health: CONFIG.MAX_HEALTH,              // 지금 체력
  regenAmount: 0,                         // 아직 체력에 더하지 못한 회복량 (1이 모이면 체력 +1)
  lastHurtAt: -Infinity,                  // 마지막으로 다친 시각(초)
  invincibleUntil: 0,                     // 이 시각(초)까지는 맞지 않는다
  isGameOver: false,                      // 체력이 0이 되어 게임이 끝났는지
  surviveTime: 0,                         // 이번 판에서 버틴 시간(초). 게임 오버 화면에 보여 준다
  hunger: CONFIG.MAX_HUNGER,              // 배고픔 (가득이면 배부름, 0이면 굶음)
  hungerTimer: 0,                         // 배고픔이 1 줄기까지 모은 시간
  starveTimer: 0,                         // 굶는 동안 다음 피해까지 시간
  regenSpent: 0,                          // 배고픔을 쓰기 전까지 회복한 체력
  isEating: false,                        // 음식을 먹는 중인지 (우클릭을 꾹)
  eatProgress: 0,                         // 먹은 정도 (0~1)
  isSleeping: false,                      // 침대에서 자는 중인지 (화면이 어두워짐)
  weather: 'clear',                       // 날씨: 'clear' 맑음, 'rain' 비(높은 곳은 눈), 'thunder' 천둥번개
  weatherTimer: 0,                        // 날씨가 바뀌기까지 남은 시간(초)
  rainLevel: 0,                           // 지금 비 세기 (0~1, 천천히 바뀜)
  isMusicOn: true,                        // 배경 음악을 켰는지 (B 키)
  isMuted: false,                         // 소리를 껐는지 (M 키)
  showDebug: false,                       // F3 정보 화면을 보이는지
  viewMode: 0,                            // 시점: 0 1인칭, 1 3인칭(뒤에서), 2 3인칭(앞에서) — F5 또는 V로 바꿈
  bowCharge: 0,                           // 활을 당긴 정도 (0~1, 우클릭을 꾹 누르는 동안 참)
  isDrawingBow: false,                    // 활을 당기는 중인지
  armor: [null, null, null, null],        // 입은 갑옷 4칸 (0 머리, 1 몸, 2 다리, 3 발). 칸마다 { id, count: 1, durability }
  air: CONFIG.MAX_AIR,                    // 남은 숨 (물속에서 줄고, 0이면 숨이 막혀 다침)
  airTimer: 0,                            // 숨이 막힌 동안 다음 피해까지 시간
  xp: 0,                                  // 모은 경험치 전체 (레벨은 여기서 계산)
  enchantSeed: 1,            // 마법부여 선택지를 정하는 번호 (마법을 걸 때마다 바뀜)
  shake: 0,                  // 폭발 때 화면이 흔들리는 정도 (금방 0으로)
  isOnLadder: false,                      // 사다리에 붙어 있는지 (타고 오름)
  landingDip: 0,                          // 착지할 때 화면이 살짝 내려앉는 정도 (부드럽게 돌아옴)
  hurtTilt: 0,                            // 맞을 때 화면이 살짝 기우는 정도 (부드럽게 돌아옴)
  dimension: 'over',                                            // 지금 있는 세계 ('over' 지상, 'hell' 지옥, 'void' 공허의 섬)
  isCreative: false,                                            // 크리에이티브 모드인지 (G 키)
  isFlying: false,                                              // 날고 있는지 (크리에이티브에서 Space 두 번)
  lastSpaceTapAt: -Infinity,                                    // Space를 마지막으로 누른 시각
  isGliding: false,                                             // 활공 날개로 미끄러지는 중인지
  isInLava: false,                                              // 몸이 용암에 닿았는지
  isHeadInLava: false,                                          // 눈이 용암에 잠겼는지
  burnTime: 0,                                                  // 몸에 붙은 불이 꺼질 때까지 남은 시간(초)
  portalTime: 0,                                                // 지옥문 안에 서 있던 시간(초)
  needsPortalExit: false,                                       // 방금 이동해서, 문 밖으로 한 번 나가야 다시 이동할 수 있는지
  isBossDefeated: false,                                        // 공허 용을 이겼는지
  isSafeLanding: false,                                         // 날다가 서바이벌로 바꿨으면 첫 착지는 다치지 않음
  isMantaDefeated: false,                                       // 공허 가오리를 이겼는지
  effects: {},                                                  // [NEW] 물약 효과와 남은 시간(초) { speed: 60 }
  isBlocking: false,                                            // [NEW] 방패로 막고 있는지
  pushX: 0,                                                     // [NEW] 보스에게 밀리는 빠르기 (좌우)
  pushZ: 0,                                                     // [NEW] 보스에게 밀리는 빠르기 (앞뒤)
  difficulty: 'normal',                                         // [NEW] 난이도 ('easy' 쉬움, 'normal' 보통, 'hard' 어려움)
  isJournalOpen: false,                                         // [NEW] 모험 일지를 열었는지 (J 키)
};
