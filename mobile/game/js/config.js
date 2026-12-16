/**
 * config.js
 * 역할: 게임의 모든 설정 값(CONFIG)을 한곳에 모은다. 숫자를 바꾸고 싶으면 이 파일만 고친다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import { DETAIL_CONFIG } from './config-details.js'; // 몹·보스·무기의 세부 값(config-details.js)에서 가져옵니다.

// [NEW] 세계의 위아래 끝. 땅 높이는 4~24이고, 그 아래로 64칸까지 더 파 내려갈 수 있다
const WORLD_TOP = 48;        // [NEW] 꼭대기 높이(블록)
const WORLD_BOTTOM = -64;    // [NEW] 맨 아래 높이(블록)

export const CONFIG = { // 모든 설정값 (값은 여기서만 바꿈)
  // ----- 플레이어 움직임 -----
  PLAYER_SPEED: 5,          // 초당 이동하는 블록 수 (걷는 느낌이 나도록 맞춘 값)
  SPRINT_MULTIPLIER: 1.45,  // 달리기(Shift 또는 W 두 번)할 때 속도 배수
  SWIM_SPEED_MULTIPLIER: 0.55, // 물속에서 걷는 속도 배수 (물이 막아서 느려짐)
  DOUBLE_TAP_SECONDS: 0.3,  // W를 이 시간(초) 안에 두 번 누르면 달리기
  MOUSE_SENSITIVITY: 0.0022, // 마우스 1픽셀당 돌아가는 각도(라디안). 크면 시야가 빨리 돈다
  EYE_HEIGHT: 1.6,          // 발바닥에서 눈까지 높이(블록). 사람 키 1.8블록 기준
  FOV: 75,                  // 기본 시야각(도)
  BOW_ZOOM_FOV: 62,         // 활을 끝까지 당겼을 때 시야각(도). 좁아지면 멀리 조준하기 쉽다
  THIRD_PERSON_DISTANCE: 4, // 3인칭일 때 카메라가 캐릭터에서 떨어진 거리(블록). 벽에 막히면 더 가까이 온다
  SPRINT_FOV: 84,           // 달릴 때 시야각(도). 넓어지면 빨라진 느낌이 난다
  HEAD_BOB: 0.055,          // 걸을 때 화면이 위아래로 흔들리는 크기(블록)
  STEP_DISTANCE: 1.7,       // 이만큼(블록) 걸을 때마다 발소리가 난다
  GRAVITY: 20,              // 초당 아래로 빨라지는 정도(블록/초²). 실제 지구보다 조금 강하게 해서 경쾌하게
  JUMP_POWER: 8,            // 점프 시작 속도(블록/초). 높이 = 8² ÷ (2×20) = 1.6칸 → 1칸 벽은 넘고 2칸 벽은 못 넘음
  MAX_FALL_SPEED: 40,       // 떨어지는 최대 속도(블록/초). 너무 빨라지지 않게 막는다
  MOVE_STEP: 0.25,          // 한 번에 검사하며 움직이는 최대 거리(블록). 빨리 떨어져도 블록을 뚫지 않게 잘게 나눈다
  WATER_GRAVITY_RATIO: 0.25, // 물속 중력 비율 (천천히 가라앉음)
  WATER_MAX_SINK: 2.5,      // 물속에서 가라앉는 최대 속도(블록/초)
  SWIM_UP_SPEED: 3.2,       // 물속에서 스페이스를 누르면 떠오르는 속도(블록/초)
  SPAWN_DROP: 3,            // 시작할 때 땅보다 몇 칸 위에서 떨어질지
  FALL_LIMIT_Y: WORLD_BOTTOM - 20, // [NEW] 이 높이보다 아래로 떨어지면 시작 위치로 돌려보낸다 (세계 바닥보다 더 아래)
  REACH_DISTANCE: 5,        // 블록을 조준·부수기·놓기 할 수 있는 최대 거리(블록). 팔 길이 느낌
  ATTACK_REACH: 3.5,        // 좀비를 때릴 수 있는 최대 거리(블록)
  PLAYER_WIDTH: 0.6,        // 플레이어 몸 폭(블록). 내 몸과 겹치는 자리에는 블록을 놓지 않는다
  PLAYER_HEIGHT: 1.8,       // 플레이어 키(블록)
  MAX_DT: 0.1,              // 한 프레임 최대 시간(초). 탭을 오래 비웠다 돌아와도 순간이동하지 않게 막는다

  // ----- 낮과 밤·하늘 -----
  DAY_LENGTH_SECONDS: 360,  // 하루(낮+밤) 길이(초). 6분이면 낮 3분·밤 3분쯤
  START_TIME: 0.3,          // 시작 시각 (0 자정, 0.25 해 뜸, 0.5 정오, 0.75 해 짐). 0.8로 바꾸면 밤에 시작
  DAY_SKY_COLOR: 0x8ecbff,  // 낮 하늘색
  SUNSET_SKY_COLOR: 0xf2a066, // 해 뜨고 질 때 노을색
  NIGHT_SKY_COLOR: 0x0e1730, // 밤 하늘색 (좀비가 나오는 어두운 남색)
  DAY_AMBIENT: 0.95,        // 낮에 하늘에서 오는 은은한 빛 세기
  NIGHT_AMBIENT: 0.38,      // 밤 은은한 빛 세기 (너무 어두우면 블록이 안 보여서 적당히)
  SUN_INTENSITY: 0.9,       // 햇빛 세기
  MOON_INTENSITY: 0.3,      // 달빛 세기
  CLOUD_HEIGHT: 54,         // 구름 높이(블록). 세계 높이보다 위라서 건물과 겹치지 않는다
  CLOUD_SPEED: 1.2,         // 구름이 흘러가는 속도(블록/초)
  STAR_COUNT: 1400,         // 하늘 전체 별 수 (지평선 위로는 절반쯤 보임)

  // ----- 세계 -----
  CHUNK_SIZE: 16,           // 한 청크(땅 조각)의 가로·세로 블록 수
  WORLD_HEIGHT: WORLD_TOP,  // [NEW] 세계의 꼭대기 높이(블록). 산 위에 쌓을 공간까지 생각한 값
  WORLD_BOTTOM_Y: WORLD_BOTTOM, // [NEW] 세계의 맨 아래 높이. 여기는 부술 수 없는 기반암이다
  WORLD_LAYERS: WORLD_TOP - WORLD_BOTTOM, // [NEW] 바닥부터 꼭대기까지 층 수
  RENDER_DISTANCE: 4,       // 내 주변 몇 청크까지 보여 줄지. 3 → 4로 늘려 멀리까지 보이게 했다 (64블록)
  UNLOAD_MARGIN: 1,         // 보이는 범위보다 이만큼 더 멀어져야 청크를 정리한다. (경계에서 생겼다 사라졌다 반복하지 않게)
  CHUNKS_PER_FRAME: 1,      // 한 프레임에 새로 만들 청크 수. 한꺼번에 만들면 화면이 멈칫하므로 나눠서 만든다
  MIN_TERRAIN_HEIGHT: 4,    // 가장 낮은 계곡 바닥 높이(블록)
  MAX_TERRAIN_HEIGHT: 24,   // 가장 높은 산꼭대기 높이(블록)
  TERRAIN_SCALE: 0.018,     // 지형 무늬 크기. 작을수록 산이 넓고 완만해진다
  MOUNTAIN_SHARPNESS: 1.6,  // 1보다 크면 계곡은 넓게, 산은 뾰족하게 만든다
  SNOW_HEIGHT: 15,          // 땅 높이가 이 값 이상이면 맨 위가 눈이다 (산꼭대기 약 8%)
  DIRT_DEPTH: 3,            // 맨 위 블록 아래로 흙이 몇 칸인지. 그보다 깊으면 돌이다
  SEA_LEVEL: 7,             // 바다(호수) 높이. 땅이 이보다 낮으면 물이 차고, 물가는 모래가 된다
  TREE_CELL: 6,             // 나무 배치 격자 크기(블록). 한 칸에 나무가 최대 1그루라 너무 붙지 않는다
  TREE_CHANCE: 0.6,         // 한 격자 칸에 나무가 날 확률 (숲 무늬에 따라 더 줄어든다)
  TREE_MIN_TRUNK: 4,        // 나무 기둥 최소 높이(블록)
  TREE_MAX_TRUNK: 6,        // 나무 기둥 최대 높이(블록)
  ORE_CELL: 4,              // 광맥을 놓는 격자 크기(블록). 이 칸마다 광석 종류별로 광맥이 하나 생길 수 있다
  ORE_VEINS: [              // 광석 종류: key 블록, minY·maxY 높이, salt 무늬 번호, chance 격자 한 칸에 날 확률, radius 크기. 앞에 있는 것이 먼저
    { key: 'diamondOre', minY: -63, maxY: -16, salt: 200, chance: 0.07, radius: 0.95 }, // [NEW] 다이아몬드: 아주 깊은 곳에 작게
    { key: 'goldOre', minY: -63, maxY: 6, salt: 210, chance: 0.075, radius: 1.05 }, // [NEW] 금: 깊은 곳
    { key: 'redOre', minY: -63, maxY: -10, salt: 220, chance: 0.13, radius: 1.15 }, // [NEW] 붉은 수정: 깊은 곳에 빛나는 무리
    { key: 'lapisOre', minY: -50, maxY: 12, salt: 230, chance: 0.07, radius: 1.05 }, // [NEW] 청금석: 드묾
    { key: 'ironOre', minY: -45, maxY: 24, salt: 240, chance: 0.17, radius: 1.15 }, // [NEW] 철: 흔함
    { key: 'copperOre', minY: -20, maxY: 24, salt: 250, chance: 0.17, radius: 1.35 }, // [NEW] 구리: 얕은 곳에 큰 무리
    { key: 'coalOre', minY: -20, maxY: 24, salt: 260, chance: 0.24, radius: 1.4 }, // [NEW] 석탄: 얕은 곳에 가장 흔함
  ],
  EMERALD_CHANCE: 0.006,    // 눈 덮인 높은 산속 돌 한 칸이 에메랄드 광석일 확률 (산에서만 나옴)
  CAVE_SCALE: 0.075,        // 동굴 무늬 크기 (작을수록 굴이 길고 완만함)
  CAVE_WIDTH: 0.11,         // 동굴 굵기 (클수록 굴이 넓고 많음)
  CAVE_LAVA_Y: -54,         // [NEW] 지상 세계 동굴에서 이 높이 아래 빈 곳은 용암이 고인다
  CAVE_FLATNESS: 1.6,       // [NEW] 굴이 위아래로 납작한 정도 (클수록 옆으로 긴 굴)
  DEEP_CAVE_WIDTH: 0.14,    // [NEW] 0보다 깊은 곳의 굴 굵기
  CAVERN_SCALE: 0.035,      // [NEW] 큰 동굴 무늬 크기 (작을수록 방이 큼)
  CAVERN_FLATNESS: 1.8,     // [NEW] 큰 동굴이 납작한 정도
  CAVERN_ROUGHNESS: 0.22,   // [NEW] 큰 동굴 벽이 울퉁불퉁한 정도
  CAVERN_LIMIT: 0.3,        // [NEW] 큰 동굴 기준값 (작을수록 동굴이 넓고 많음)
  CAVERN_TOP_Y: -6,         // [NEW] 큰 동굴이 생기는 가장 높은 높이
  CAVERN_FADE: 8,           // [NEW] 큰 동굴 천장이 닫히는 두께(블록)
  DEEP_STONE_Y: -8,         // [NEW] 이 높이부터 아래는 모두 깊은돌 (0부터 여기까지는 돌과 섞임)
  BEDROCK_LAYERS: 4,        // [NEW] 바닥 기반암이 울퉁불퉁하게 섞이는 층 수
  LAYER_VIEW_CHUNKS: 2,     // [NEW] 이 안의 청크는 땅 위와 깊은 땅속을 모두 그린다
  LAYER_VIEW_MARGIN: 10,    // [NEW] 두 층의 경계에서 이만큼 벗어나면 먼 청크의 반대쪽 층을 숨긴다(블록)
  WATER_SPREAD_LIMIT: 32,   // 물가 블록을 부수면 물이 흘러드는 최대 칸 수
  WORLD_SEED: 20221033,     // 지형을 정하는 씨앗 숫자. 같은 숫자면 항상 같은 지형이 나온다

  // ----- 저장 -----
  STORAGE_KEY: 'voxelWorld:changedBlocks:v1', // 바꾼 블록을 저장할 localStorage 이름 (모양이 바뀌면 v2로 올린다)
  INVENTORY_STORAGE_KEY: 'voxelWorld:inventory:v1', // 인벤토리(칸별 블록·개수)를 저장할 이름
  SAVE_DELAY: 0.5,          // 블록을 바꾸고 몇 초 뒤에 저장할지. 연달아 바꿀 때 매번 저장하지 않고 한 번에 모아서 저장한다
  RESET_CONFIRM_SECONDS: 2, // R을 한 번 누르고 이 시간 안에 한 번 더 눌러야 초기화한다 (실수 방지)

  // ----- 인벤토리 -----
  // (크리에이티브 모드는 게임 안에서 G 키로 바꾼다. 지금 값은 state.isCreative)
  HOTBAR_SIZE: 9,           // 아래 칸 수 (숫자키 1~9)
  STACK_SIZE: 64,           // 한 칸에 담을 수 있는 최대 개수
  START_ITEMS: [['grass', 16], ['wood', 16], ['stone', 32], ['brick', 32], ['planks', 32], ['glass', 16]], // 처음 가진 블록 (1~4번은 잔디·나무·돌·벽돌)
  START_TOOLS: ['stoneSword', 'bow', 'stonePickaxe'], // 처음 가진 무기·도구 (7~9번 칸: 돌 검·활·돌 곡괭이)
  START_EXTRAS: [['arrow', 24], ['torch', 8], ['apple', 3]], // 처음 가진 화살·횃불·사과 (가방 칸에 들어감)
  INVENTORY_SIZE: 36,       // 전체 칸 수 (아래 9칸 + 가방 27칸). E 키로 가방을 연다
  STATION_DISTANCE: 4,      // 작업대·화로가 이 거리(블록) 안에 있어야 그 제작법을 쓸 수 있다
  DROP_PICKUP_DISTANCE: 1.6, // 떨어진 물건이 이 거리(블록) 안이면 주워진다
  DROP_MAGNET_DISTANCE: 3,  // 이 거리 안이면 떨어진 물건이 나에게 끌려온다
  DROP_LIFETIME: 300,       // 떨어진 물건이 사라지기까지 시간(초)
  DROP_LIMIT: 80,           // 세계에 떨어져 있을 수 있는 물건 수 (넘으면 오래된 것부터 지움)
  GRASS_CHANCE: 0.14,       // 잔디 위에 풀이 날 확률
  FLOWER_CHANCE: 0.09,      // 꽃밭에서 꽃이 필 확률
  MUSHROOM_CHANCE: 0.05,    // 나무 그늘 아래 버섯이 날 확률
  PLACE_REPEAT_SECONDS: 0.25, // 우클릭을 꾹 누르고 있으면 이 간격(초)으로 계속 놓는다

  // ----- 효과 -----
  PARTICLE_COUNT: 14,       // 블록을 부술 때 튀는 조각 수
  PARTICLE_SIZE: 0.14,      // 조각 한 개의 크기(블록)
  PARTICLE_LIFETIME: 1,     // 조각이 사라지기까지 시간(초)
  PARTICLE_SPEED: 3,        // 조각이 튀어 나가는 빠르기(블록/초)
  MESSAGE_SECONDS: 2.2,     // 화면 위쪽 안내 글이 보이는 시간(초)
  SOUND_VOLUME: 0.45,       // 효과음 전체 크기 (0~1). M 키로 끄고 켠다

  // ----- 3인칭 캐릭터 (직접 정한 색: 주황 점퍼·회색 바지·갈색 머리) -----
  AVATAR_COLORS: {
    skin: 0xd9a27a,         // 피부
    hair: 0x4a2f1f,         // 머리카락
    jacket: 0xd9683a,       // 주황 점퍼 (1인칭 소매도 같은 색)
    jacketDark: 0xa84d2a,   // 점퍼 지퍼·주머니 선
    pants: 0x3e4250,        // 회색 바지
    shoes: 0x23232a,        // 신발
  },

  // ----- 좀비 (몬스터 공통 값 포함) ----- 다른 몬스터·동물은 mobs.js의 MOB_TYPES
  ZOMBIE_SPEED: 1.5,        // 좀비 걷는 속도(블록/초). 플레이어(5)보다 느려서 도망칠 수 있다
  MOB_DESPAWN_DISTANCE: 56, // 이보다 멀어진 몬스터·동물은 사라진다 (청크가 정리되는 거리쯤) 좀비만이 아니라 모두
  ZOMBIE_STOP_DISTANCE: 0.7, // 플레이어와 이 거리(블록)까지 오면 더 다가오지 않는다 (0.5 → 0.7: 좀비 얼굴이 카메라를 가리지 않게, 때리는 거리 0.8보다는 짧게)
  ZOMBIE_HEALTH: 20,        // 좀비 체력
  PLAYER_ATTACK_DAMAGE: 5,  // 맨손(또는 블록을 든 손)으로 때릴 때 줄어드는 좀비 체력 (4번 때리면 쓰러짐). 무기는 items.js의 damage
  BOW_FULL_CHARGE_SECONDS: 1, // 활을 끝까지 당기는 데 걸리는 시간(초)
  BOW_MIN_CHARGE: 0.15,     // 이만큼(0~1)도 안 당기고 떼면 화살이 나가지 않는다
  ARROW_MAX_SPEED: 34,      // 끝까지 당겼을 때 화살 속도(블록/초)
  ARROW_MIN_SPEED: 10,      // 조금만 당겼을 때 화살 속도(블록/초)
  ARROW_GRAVITY: 14,        // 화살에 걸리는 중력(블록/초²). 멀리 쏘면 포물선으로 떨어진다
  ARROW_MAX_DAMAGE: 12,     // 끝까지 당긴 화살의 공격력 (좀비 체력 20 → 2발)
  ARROW_STUCK_SECONDS: 8,   // 블록에 박힌 화살이 남아 있는 시간(초)
  ARROW_LIMIT: 24,          // 세계에 동시에 있을 수 있는 화살 수 (넘으면 오래된 것부터 지움)
  ATTACK_COOLDOWN: 0.35,    // 때린 뒤 다시 때릴 수 있을 때까지 시간(초)
  MOB_KNOCKBACK_SPEED: 7,  // 맞은 몬스터·동물이 밀려나는 빠르기(블록/초) 모두
  MOB_SOUND_SECONDS: 8,    // 몬스터·동물이 평균 몇 초마다 소리를 내는지 모두
  MOB_HEAR_DISTANCE: 22,   // 몬스터·동물 소리가 들리는 거리(블록) 모두

  // ----- 체력 -----
  MAX_HEALTH: 100,          // 최대 체력
  ZOMBIE_DAMAGE: 10,        // 좀비에게 한 번 맞을 때 줄어드는 체력 (10번 맞으면 쓰러짐)
  ZOMBIE_HIT_DISTANCE: 0.8, // 좀비가 이 거리(블록) 안에 오면 맞은 것으로 본다
  INVINCIBLE_SECONDS: 1,    // 맞은 뒤 이 시간(초) 동안은 다시 맞지 않는다 (한꺼번에 체력이 사라지지 않게)
  KNOCKBACK_DISTANCE: 0.9,  // 맞으면 좀비 반대쪽으로 밀려나는 거리(블록)
  KNOCKBACK_HOP: 4,         // 맞을 때 살짝 튀어 오르는 속도(블록/초)
  LOW_HEALTH_RATIO: 0.3,    // 체력이 이 비율 아래면 체력바가 깜빡이며 경고한다
  FALL_DAMAGE_START: 3.5,   // 이 높이(블록)보다 높이서 떨어지면 다친다
  FALL_DAMAGE_PER_BLOCK: 6, // 그 높이를 넘은 1칸마다 줄어드는 체력
  REGEN_DELAY: 6,           // 마지막으로 다친 뒤 이 시간(초)이 지나면 체력이 천천히 찬다
  REGEN_PER_SECOND: 2,      // 1초에 차는 체력
  REGEN_MIN_HUNGER: 12,     // 배고픔이 이 값 이상일 때만 체력이 찬다
  REGEN_HUNGER_COST: 12,    // 체력이 이만큼 찰 때마다 배고픔이 1 준다

  // ----- 배고픔 -----
  MAX_HUNGER: 20,           // 배고픔 최대값 (가득 차 있으면 배부름)
  HUNGER_SECONDS: 30,       // 걸을 때 이 시간(초)마다 배고픔이 1 준다 (서 있으면 2배 천천히, 달리면 3배 빨리)
  STARVE_SECONDS: 4,        // 배고픔이 0이면 이 시간마다 체력이 준다
  STARVE_DAMAGE: 5,         // 굶을 때 한 번에 줄어드는 체력
  EAT_SECONDS: 1.2,         // 음식을 먹는 데 걸리는 시간(초). 우클릭을 꾹 누르고 있어야 한다

  // ----- 몬스터·동물 (모습과 이름은 직접 만든 것) -----
  HOSTILE_CAP_NIGHT: 9,     // 밤에 주변에 있을 수 있는 몬스터 수
  HOSTILE_CAP_DAY: 2,       // 낮에 있을 수 있는 몬스터 수 (거미만 낮에도 나옴)
  ANIMAL_CAP: 8,            // 주변에 있을 수 있는 동물 수
  MOB_SPAWN_MIN: 18,        // 몬스터·동물이 나타나는 가장 가까운 거리(블록)
  MOB_SPAWN_MAX: 34,        // 가장 먼 거리(블록)
  MOB_SPAWN_SECONDS: 1.5,   // 이 시간(초)마다 하나씩 나타날 수 있다
  MOB_FOLLOW_DISTANCE: 24,  // 몬스터가 플레이어를 알아채는 거리(블록)
  SUN_BURN_DAMAGE: 4,       // 햇빛을 받은 좀비·해골이 1초마다 잃는 체력
  SKELETON_SHOOT_SECONDS: 2.4, // 해골 궁수가 화살을 쏘는 간격(초)
  SKELETON_ARROW_DAMAGE: 8, // 해골 화살 공격력
  SLEEP_SAFE_DISTANCE: 8,   // 이 거리 안에 몬스터가 있으면 잠들 수 없다
  WAKE_TIME: 0.26,          // 자고 일어나는 시각 (0.25 해 뜸 바로 뒤)

  // ----- 칸마다 빛 (lighting.js) -----
  TORCH_LIGHT_LEVEL: 14,    // 횃불 빛 세기 (0~15). 한 칸 갈 때마다 1씩 약해져 약 13칸까지 닿는다
  LIGHT_FALLOFF: 0.8,       // 빛 단계 하나가 줄 때마다 밝기에 곱하는 값 (15단계면 1, 0단계면 0.8의 15제곱 ≈ 0.035)
  LIGHT_PADDING: 14,        // 청크 빛을 계산할 때 둘레로 더 보는 칸 수 (횃불빛이 닿는 거리와 같아야 청크 경계에서 빛이 끊기지 않음)
  CAVE_MIN_LIGHT: 0.045,    // 빛이 전혀 없는 곳의 최소 밝기 (0이면 완전히 깜깜, 벽이 겨우 보일 정도)
  ENTITY_LIGHT_SPEED: 6,    // 몹·손이 밝은 곳 ↔ 어두운 곳으로 갈 때 밝기가 따라가는 빠르기
  LIGHT_UPDATES_PER_FRAME: 2, // 빛이 바뀐 이웃 청크를 한 프레임에 몇 개까지 다시 그릴지 (PERF)

  // ----- 날씨 -----
  WEATHER_CLEAR_MIN: 120,   // 맑은 날씨가 이어지는 가장 짧은 시간(초)
  WEATHER_CLEAR_MAX: 300,   // 가장 긴 시간(초)
  WEATHER_RAIN_MIN: 60,     // 비가 이어지는 가장 짧은 시간(초)
  WEATHER_RAIN_MAX: 150,    // 가장 긴 시간(초)
  THUNDER_CHANCE: 0.35,     // 비가 올 때 천둥번개가 칠 확률
  RAIN_DROP_COUNT: 900,     // 빗줄기 수 (PERF: 많으면 느려진다)
  RAIN_AREA: 26,            // 빗줄기가 내리는 범위(플레이어 둘레, 블록)
  RAIN_SPEED: 20,           // 빗줄기 떨어지는 빠르기(블록/초)
  SNOW_SPEED: 2.2,          // 눈송이 떨어지는 빠르기(블록/초)

  // ----- 배경 음악 (직접 만든 소리, 파일 없음) -----
  MUSIC_VOLUME: 0.32,       // 음악 크기 (0~1). B 키로 끄고 켠다
  MUSIC_GAP_MIN: 25,        // 곡과 곡 사이 조용한 시간 최소(초)
  MUSIC_GAP_MAX: 60,        // 최대(초)
  SETTINGS_STORAGE_KEY: 'voxelWorld:settings:v1', // 소리·음악 켜고 끈 설정을 저장할 이름

  // ----- 3단계: 마크 야생에 있던 것 (상자·숨·갑옷·경험치·농사·사다리) -----
  CHEST_STORAGE_KEY: 'voxelWorld:chests:v1', // 상자 안 물건을 저장할 이름
  CHEST_SIZE: 27,           // 상자 한 개의 칸 수
  MAX_AIR: 10,              // 물속에서 참을 수 있는 숨 (방울 10개)
  AIR_LOSS_SECONDS: 1.5,    // 숨 방울 하나가 줄어드는 시간(초) → 약 15초 버팀
  AIR_REFILL_SPEED: 6,      // 물 밖에서 숨이 차는 속도(방울/초)
  DROWN_DAMAGE: 8,          // 숨이 다 떨어지면 1초마다 줄어드는 체력
  ARMOR_REDUCTION: 0.04,    // 갑옷 점수 1마다 줄어드는 피해 비율 (20점이면 80% 덜 아픔)
  XP_ORB_MAGNET: 4,         // 경험치 구슬이 끌려오기 시작하는 거리(블록)
  XP_ORB_LIMIT: 60,         // 세계에 동시에 있을 수 있는 경험치 구슬 수 (PERF)
  DROP_PICKUP_DELAY: 1.2,   // Q로 버리거나 죽어서 떨어진 물건을 다시 주울 수 있을 때까지 시간(초)
  THROW_SPEED: 5,           // Q로 던지는 세기(블록/초)
  CROP_GROW_CHANCE: 0.03,   // 밀이 1초에 한 단계 자랄 확률 (약 30초마다 한 단계)
  SAPLING_GROW_CHANCE: 0.012, // 묘목이 1초에 나무가 될 확률 (약 1분 반)
  LADDER_CLIMB_SPEED: 3,    // 사다리를 오르는 속도(블록/초)
  LADDER_SLIDE_SPEED: 1.6,  // 사다리에서 천천히 미끄러져 내려오는 최대 속도(블록/초)
  CAVE_FOG_DARKNESS: 0.85,  // 동굴 안에서 안개(먼 곳) 색이 어두워지는 정도 (1이면 까만 안개)

  // ----- 4단계: 남은 마크 야생 기능 (금·울타리·마법부여·터지는 몬스터·폭약) -----
  FENCE_HEIGHT: 1.7,        // 울타리 충돌 높이. 점프 높이(1.6칸)보다 높아 뛰어넘을 수 없음
  GOLDEN_APPLE_HEAL: 40,    // 황금 사과를 먹으면 바로 차는 체력
  ENCHANT_COSTS: [1, 2, 3], // 마법부여 세 가지 선택지의 레벨 값 (실제로 줄어드는 레벨)
  ENCHANT_MIN_LEVELS: [1, 5, 10], // 각 선택지를 고르려면 있어야 하는 레벨
  ENCHANT_SHARPNESS_DAMAGE: 3, // 날카로움 한 단계마다 늘어나는 공격력
  ENCHANT_PROTECTION: 0.04, // 보호 한 단계마다 덜 받는 피해 비율 (갑옷 조각마다 더함)
  ENCHANT_POWER: 0.25,      // 힘 한 단계마다 세지는 화살 비율
  ENCHANT_FEATHER: 0.2,     // 가벼운 착지 한 단계마다 줄어드는 떨어짐 피해 비율
  BOOMCAP_FUSE_SECONDS: 1.5, // 폭탄 버섯이 가까이 와서 터질 때까지 걸리는 시간(초)
  BOOMCAP_TRIGGER_DISTANCE: 2.6, // 이 거리 안에 들어오면 폭탄 버섯이 부풀기 시작함
  BOOMCAP_CANCEL_DISTANCE: 6, // 이 거리 밖으로 도망가면 다시 쪼그라듦
  BOOMCAP_POWER: 3,         // 폭탄 버섯 폭발 반지름(블록)
  BLAST_BLOCK_POWER: 3.6,   // 폭약 블록 폭발 반지름(블록)
  BLAST_BLOCK_FUSE: 3,      // 폭약에 불을 붙이고 터질 때까지 시간(초)
  EXPLOSION_MAX_DAMAGE: 60, // 폭발 한가운데서 받는 피해 (멀수록 줄어듦, 갑옷이 막아 줌)
  EXPLOSION_DROP_CHANCE: 0.3, // 폭발로 부서진 블록이 물건으로 떨어질 확률
  CAVE_SPAWN_TRIES: 4,      // 어두운 동굴에서 몬스터 자리를 찾는 횟수 (빛 7단계 이하, 낮에도 나옴)
  CAVE_SPAWN_MIN: 12,       // 동굴 몬스터가 나타나는 가장 가까운 거리(블록)
  CAVE_SPAWN_HEIGHT: 10,    // 플레이어 위아래로 몇 칸까지 동굴 자리를 찾을지
  CAVE_HOSTILE_CAP: 6,      // 동굴에 같이 있을 수 있는 몬스터 수
  SPAWN_MAX_LIGHT: 7,       // 횃불빛이 이보다 밝은 곳에는 몬스터가 생기지 않음 (횃불로 지킬 수 있음)
  MOB_FOLLOW_HEIGHT: 9,     // 위아래로 이보다 멀면 플레이어를 쫓지 않음 (땅 위에서 동굴 몬스터가 몰려드는 것 방지)
  // ----- 5단계: 크리에이티브 모드 -----
  FLY_SPEED: 11,            // 나는 속도(블록/초)
  FLY_SPRINT: 2,            // 달리기(W 두 번)로 날 때 속도 배수
  FLY_VERTICAL_SPEED: 8,    // 날 때 위(Space)·아래(Shift)로 움직이는 속도(블록/초)
  CREATIVE_BREAK_SECONDS: 0.22, // 크리에이티브에서 좌클릭을 누르고 있을 때 블록을 부수는 간격(초)

  // ----- 5단계: 다른 세계 (지옥·공허의 섬) -----
  PLAYER_STORAGE_KEY: 'voxelWorld:player:v1', // 내 위치·세계·체력·모드를 저장할 이름
  AUTO_SAVE_SECONDS: 10,    // 위치를 이 시간(초)마다 저장한다
  HELL_SCALE: 8,            // 지옥 1칸 = 지상 8칸 (지옥으로 다니면 멀리 빨리 갈 수 있음)
  PORTAL_LAVA_GAP: 4,       // 새 지옥문을 세울 때 용암과 떨어질 칸 수
  PORTAL_BUILD_REACH: 20,   // 새 문을 세울 자리를 찾는 거리
  HELL_LAVA_Y: 7,           // 지옥 용암 바다 높이
  HELL_CRUST_TOP: 0,        // [NEW] 용암 바다 밑바닥 바위층의 위쪽 높이
  HELL_CRUST_BOTTOM: -8,    // [NEW] 바위층의 아래쪽 높이. 이 밑으로 깊은 지옥 동굴이 펼쳐진다
  HELL_DEEP_LAVA_Y: -54,    // [NEW] 깊은 지옥 동굴 바닥의 용암 높이
  HELL_ROOF_Y: 47,          // 지옥 천장(기반암) 높이
  HELL_DENSITY: 0.1,        // 클수록 지옥이 더 넓게 비어 있음
  HELL_QUARTZ: { salt: 320, chance: 0.16, radius: 1.25 }, // 석영 광맥: 무늬 번호·확률·크기
  HELL_GOLD: { salt: 330, chance: 0.1, radius: 1.05 }, // 지옥 금 광맥: 무늬 번호·확률·크기
  ANCIENT_CHANCE: 0.0009,   // 깊은 지옥암 한 칸이 고대 광석일 확률
  ANCIENT_MAX_Y: 14,        // 고대 광석이 나오는 가장 높은 높이
  VOID_ISLAND_RADIUS: 46,   // 공허의 섬 가운데 섬 반지름
  VOID_SURFACE_Y: 18,       // 가운데 섬 땅 높이
  VOID_ISLAND_DEPTH: 48,    // [NEW] 가운데 섬이 가장 두꺼운 곳의 두께(블록)
  VOID_OUTER_DEPTH: 34,     // [NEW] 바깥 작은 섬의 가장 두꺼운 두께(블록)
  VOID_CAVE_ROOF: 6,        // [NEW] 섬 속 동굴 위에 남기는 두께
  VOID_CAVE_FLOOR: 3,       // [NEW] 섬 속 동굴 아래에 남기는 두께
  VOID_OUTER_START: 80,     // 이 거리부터 작은 바깥 섬들이 나옴
  VOID_PILLARS: 8,          // 흑요석 기둥 수
  VOID_PILLAR_RADIUS: 27,   // 기둥이 둘러선 원의 반지름
  VOID_ARRIVE_X: 40,        // 공허의 섬에 도착하는 자리 x (z는 0)
  ALTAR_MIN_DISTANCE: 60,   // 별의 제단까지 가장 가까운 거리(블록)
  ALTAR_FILLED: 5,          // 별의 제단 틀 12개 가운데 처음부터 눈이 박힌 수
  PORTAL_SECONDS: 2.5,      // 지옥문 안에 이 시간(초) 서 있으면 이동한다
  PORTAL_MAX_SIZE: 12,      // 지옥문 안쪽 가장 큰 가로·세로
  PORTAL_SEARCH: 24,        // 도착한 곳에서 이미 있는 지옥문을 찾는 거리 (지옥 기준, 지상은 4배)
  LAVA_DAMAGE: 16,          // 용암에 닿으면 0.5초마다 줄어드는 체력
  BURN_DAMAGE: 5,           // 몸에 불이 붙으면 1초마다 줄어드는 체력
  BURN_SECONDS: 6,          // 용암에서 나온 뒤 불이 붙어 있는 시간(초)
  HOT_STONE_DAMAGE: 5,      // 뜨거운 돌 위에 서 있으면 0.5초마다 줄어드는 체력
  MIRE_SLOW: 0.45,          // 수렁 모래 위에서 걷는 속도 배수
  PEARL_SPEED: 22,          // 공허 구슬을 던지는 속도(블록/초)
  PEARL_DAMAGE: 10,         // 공허 구슬로 이동하면 줄어드는 체력
  GLIDE_FALL: 1.8,          // 활공 날개로 내려오는 속도(블록/초)
  GLIDE_SPEED: 13,          // 활공할 때 앞으로 가는 속도(블록/초)
  HELL_MOB_CAP: 10,         // 지옥에 같이 있을 수 있는 몬스터 수
  VOID_MOB_CAP: 7,          // 공허의 섬에 같이 있을 수 있는 그림자 방랑자 수
  BOSS_HEALTH: 380,         // 공허 용(보스) 체력
  MANTA_HEALTH: 280,        // 공허 가오리(바깥 섬 보스) 체력
  BOSS_NOTICE_SECONDS: 7,   // 크리에이티브에서 보스를 만났을 때 안내를 보여 주는 시간(초)
  BOSS_LEAVE_DISTANCE: 90,  // 이보다 멀어지면 떠돌이 보스가 사라짐
  BOSS_HEAL: 6,             // 회복 수정 하나가 1초에 채워 주는 보스 체력
  BOSS_XP: 400,             // 보스를 쓰러뜨리면 나오는 경험치

  // ----- 6단계: 보스 공략 (boss.js, boss-moves.js) -----
  DRAGON_AIR_DAMAGE: 0.6,        // 용이 날고 있을 때 받는 피해 배율 (잘 안 통함)
  DRAGON_REST_DAMAGE: 1.5,       // 용이 땅에 앉았을 때 받는 피해 배율 (이때가 기회)
  DRAGON_BREATH_REACH: 13,       // 별빛 숨결이 닿는 거리(블록)
  DRAGON_BREATH_DAMAGE: 8,       // 숨결에 맞을 때 피해
  DRAGON_GUST_REACH: 10,         // 날개 돌풍이 닿는 거리
  POOL_SECONDS: 7,               // 숨결이 남긴 별불 웅덩이가 남아 있는 시간
  POOL_DAMAGE: 6,                // 별불 웅덩이를 밟으면 다치는 양 (0.5초마다)
  MANTA_ORBS: 3,                 // 가오리를 지키는 보호 구슬 수
  MANTA_GUARD_DAMAGE: 0.1,       // 구슬이 남아 있을 때 받는 피해 배율 (거의 안 통함)
  MANTA_OPEN_DAMAGE: 0.7,        // 구슬이 없을 때 배율
  MANTA_STUN_DAMAGE: 1.5,        // 지쳐서 땅에 떨어졌을 때 배율
  MANTA_STUN_SECONDS: 5.5,       // 지쳐 있는 시간
  MANTA_DASH_SPEED: 27,          // 돌진 속도
  STAR_RAIN_DAMAGE: 12,          // 별비에 맞을 때 피해
  STAR_RAIN_DELAY: 1.2,          // 바닥 표시가 뜬 뒤 별이 떨어질 때까지(초)

  // ----- 6단계: 마을·지하 유적 (structures.js, villagers.js) -----
  VILLAGE_CELL: 150,             // 이 칸마다 마을이 하나쯤 있음
  VILLAGE_CHANCE: 0.7,           // 마을이 있을 확률 (시작한 칸은 꼭 있음)
  VILLAGE_RADIUS: 18,            // 마을 반지름 (나무를 심지 않는 범위)
  DUNGEON_CELL: 44,              // 이 칸마다 지하 유적이 하나쯤 있음
  DUNGEON_CHANCE: 0.55,          // 지하 유적이 있을 확률
  DUNGEON_MIN_Y: -40,            // [NEW] 지하 유적이 생기는 가장 깊은 높이
  SPAWNER_DISTANCE: 14,          // 이 안에 들어오면 소환석이 움직임
  SPAWNER_SECONDS: 5,            // 소환 간격(초)
  SPAWNER_CAP: 4,                // 유적 안에 한꺼번에 있는 몬스터 수

  // ----- 6단계: 낚시·번식·물약·방패 -----
  FISH_WAIT_MIN: 4,              // 물고기가 물 때까지 가장 짧은 시간(초)
  FISH_WAIT_MAX: 13,             // 가장 긴 시간
  FISH_BITE_SECONDS: 1.3,        // 물었을 때 당길 수 있는 시간
  FISH_LINE_LENGTH: 22,          // 줄이 끊어지는 거리
  LOVE_SECONDS: 25,              // 먹이를 먹은 뒤 짝을 찾는 시간
  BREED_REST_SECONDS: 120,       // 새끼를 낳은 뒤 쉬는 시간
  BABY_GROW_SECONDS: 180,        // 새끼가 어른이 되는 시간
  FARM_ANIMAL_LIMIT: 24,         // 기르는 동물 수 한도
  ANIMALS_STORAGE_KEY: 'voxelWorld:animals:v1', // 기르는 동물 저장 이름
  SPEED_POTION: 1.4,             // 빠름 물약의 속도 배율
  STRENGTH_POTION: 8,            // 힘 물약이 더해 주는 공격력
  HEAL_POTION: 50,               // 회복 물약이 채워 주는 체력
  SHIELD_SLOW: 0.45,             // 막고 있을 때 걷는 속도 배율
  SHIELD_ANGLE: 0.2,             // 앞을 얼마나 넓게 막는지 (방향의 닮은 정도, 작을수록 넓음)

  // ----- 6단계: 보상 무기·유성·모험 일지 -----
  STAFF_DAMAGE: 18,              // 별 지팡이 피해
  STAFF_SPLASH: 2.6,             // 별 지팡이가 퍼지는 범위
  STAFF_COOLDOWN: 0.75,          // 별 지팡이 다시 쏠 때까지(초)
  BOOMERANG_DAMAGE: 13,          // 부메랑 피해 (갈 때 한 번, 올 때 한 번)
  BOOMERANG_REACH: 15,           // 부메랑이 날아가는 거리
  STAR_SWORD_DAMAGE: 8,          // 별빛 검이 부르는 별의 피해
  METEOR_CHANCE: 0.7,            // 밤마다 유성이 떨어질 확률
  METEOR_MIN: 22,                // 유성이 떨어지는 가장 가까운 거리
  METEOR_MAX: 44,                // 가장 먼 거리
  METEOR_FALL_SECONDS: 3.4,      // 하늘에서 땅까지 걸리는 시간
  METEOR_BEACON_SECONDS: 240,    // 떨어진 자리를 알려 주는 시간
  DIFFICULTY: {                  // 난이도별 배율 (보통이 1)
    easy: { name: '쉬움', hurt: 0.5, hit: 1.4, mobs: 0.6, rest: 1.5, dashes: 2, hunger: 0.7, regen: 1.6, starveFloor: 50, xp: 1, note: '덜 아프고 몬스터가 적어요 · 보스가 오래 지쳐 있어요' }, // 처음 하는 사람
    normal: { name: '보통', hurt: 1, hit: 1, mobs: 1, rest: 1, dashes: 3, hunger: 1, regen: 1, starveFloor: 10, xp: 1, note: '기본 난이도예요' }, // 기본
    hard: { name: '어려움', hurt: 1.5, hit: 0.75, mobs: 1.5, rest: 0.75, dashes: 4, hunger: 1.3, regen: 0.8, starveFloor: 0, xp: 1.5, note: '더 아프고 몬스터가 많아요 · 대신 몬스터 경험치 1.5배' }, // hurt 맞는 피해, hit 때리는 피해, mobs 몬스터 수, rest 보스가 지친 시간, dashes 가오리 돌진 횟수
  },                             // hunger 배고파지는 빠르기, regen 회복, starveFloor 굶어도 남는 체력, xp 몬스터 경험치
  JOURNAL_STORAGE_KEY: 'voxelWorld:journal:v1', // 모험 일지 저장 이름

  // ----- 세부 값 -----
  ...DETAIL_CONFIG,         // 몹·보스·무기·날씨의 거리·시간·빠르기 (config-details.js)
};
