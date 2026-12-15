/**
 * config.js
 * 역할: 게임의 모든 설정 값(CONFIG)을 한곳에 모은다. 숫자를 바꾸고 싶으면 이 파일만 고친다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

export const CONFIG = {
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
  FALL_LIMIT_Y: -20,        // 이 높이보다 아래로 떨어지면 시작 위치로 돌려보낸다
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
  WORLD_HEIGHT: 48,         // 세계의 최대 높이(블록). 산 위에 쌓을 공간까지 생각한 값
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
  COAL_CHANCE: 0.014,       // 땅속 돌 한 칸이 석탄 광석일 확률
  IRON_CHANCE: 0.007,       // 땅속 돌 한 칸이 철 광석일 확률 (깊은 곳에만)
  IRON_MAX_Y: 9,            // 철 광석이 나오는 가장 높은 y
  DIAMOND_CHANCE: 0.004,    // 아주 깊은 땅속 돌 한 칸이 다이아몬드 광석일 확률
  DIAMOND_MAX_Y: 5,         // 다이아몬드 광석이 나오는 가장 높은 y
  CAVE_SCALE: 0.075,        // 동굴 무늬 크기 (작을수록 굴이 길고 완만함)
  CAVE_WIDTH: 0.11,         // 동굴 굵기 (클수록 굴이 넓고 많음)
  WATER_SPREAD_LIMIT: 32,   // 물가 블록을 부수면 물이 흘러드는 최대 칸 수
  WORLD_SEED: 20221033,     // 지형을 정하는 씨앗 숫자. 같은 숫자면 항상 같은 지형이 나온다

  // ----- 저장 -----
  STORAGE_KEY: 'voxelWorld:changedBlocks:v1', // 바꾼 블록을 저장할 localStorage 이름 (모양이 바뀌면 v2로 올린다)
  INVENTORY_STORAGE_KEY: 'voxelWorld:inventory:v1', // 인벤토리(칸별 블록·개수)를 저장할 이름
  SAVE_DELAY: 0.5,          // 블록을 바꾸고 몇 초 뒤에 저장할지. 연달아 바꿀 때 매번 저장하지 않고 한 번에 모아서 저장한다
  RESET_CONFIRM_SECONDS: 2, // R을 한 번 누르고 이 시간 안에 한 번 더 눌러야 초기화한다 (실수 방지)

  // ----- 인벤토리 -----
  CREATIVE_MODE: false,     // true면 블록이 줄지 않는다(무한). false면 부순 블록을 모아서 쓴다(서바이벌)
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
  STARVE_MIN_HEALTH: 10,    // 굶어서는 체력이 이 아래로 내려가지 않는다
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
  TORCH_LIGHT_LEVEL: 14,    // [NEW] 횃불 빛 세기 (0~15). 한 칸 갈 때마다 1씩 약해져 약 13칸까지 닿는다
  LIGHT_FALLOFF: 0.8,       // [NEW] 빛 단계 하나가 줄 때마다 밝기에 곱하는 값 (15단계면 1, 0단계면 0.8의 15제곱 ≈ 0.035)
  LIGHT_PADDING: 14,        // [NEW] 청크 빛을 계산할 때 둘레로 더 보는 칸 수 (횃불빛이 닿는 거리와 같아야 청크 경계에서 빛이 끊기지 않음)
  CAVE_MIN_LIGHT: 0.045,    // [NEW] 빛이 전혀 없는 곳의 최소 밝기 (0이면 완전히 깜깜, 벽이 겨우 보일 정도)
  ENTITY_LIGHT_SPEED: 6,    // [NEW] 몹·손이 밝은 곳 ↔ 어두운 곳으로 갈 때 밝기가 따라가는 빠르기
  LIGHT_UPDATES_PER_FRAME: 2, // [NEW] 빛이 바뀐 이웃 청크를 한 프레임에 몇 개까지 다시 그릴지 (PERF)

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
  CAVE_FOG_DARKNESS: 0.85,  // [NEW] 동굴 안에서 안개(먼 곳) 색이 어두워지는 정도 (1이면 까만 안개)

  // ----- 4단계: 남은 마크 야생 기능 (금·울타리·마법부여·터지는 몬스터·폭약) -----
  GOLD_CHANCE: 0.006,       // [NEW] 깊은 돌 한 칸이 금 광석일 확률
  GOLD_MAX_Y: 12,           // [NEW] 금 광석이 나오는 가장 높은 높이
  FENCE_HEIGHT: 1.7,        // [NEW] 울타리 충돌 높이. 점프 높이(1.6칸)보다 높아 뛰어넘을 수 없음
  GOLDEN_APPLE_HEAL: 40,    // [NEW] 황금 사과를 먹으면 바로 차는 체력
  ENCHANT_COSTS: [1, 2, 3], // [NEW] 마법부여 세 가지 선택지의 레벨 값 (실제로 줄어드는 레벨)
  ENCHANT_MIN_LEVELS: [1, 5, 10], // [NEW] 각 선택지를 고르려면 있어야 하는 레벨
  ENCHANT_SHARPNESS_DAMAGE: 3, // [NEW] 날카로움 한 단계마다 늘어나는 공격력
  ENCHANT_PROTECTION: 0.04, // [NEW] 보호 한 단계마다 덜 받는 피해 비율 (갑옷 조각마다 더함)
  ENCHANT_POWER: 0.25,      // [NEW] 힘 한 단계마다 세지는 화살 비율
  ENCHANT_FEATHER: 0.2,     // [NEW] 가벼운 착지 한 단계마다 줄어드는 떨어짐 피해 비율
  BOOMCAP_FUSE_SECONDS: 1.5, // [NEW] 폭탄 버섯이 가까이 와서 터질 때까지 걸리는 시간(초)
  BOOMCAP_TRIGGER_DISTANCE: 2.6, // [NEW] 이 거리 안에 들어오면 폭탄 버섯이 부풀기 시작함
  BOOMCAP_CANCEL_DISTANCE: 6, // [NEW] 이 거리 밖으로 도망가면 다시 쪼그라듦
  BOOMCAP_POWER: 3,         // [NEW] 폭탄 버섯 폭발 반지름(블록)
  BLAST_BLOCK_POWER: 3.6,   // [NEW] 폭약 블록 폭발 반지름(블록)
  BLAST_BLOCK_FUSE: 3,      // [NEW] 폭약에 불을 붙이고 터질 때까지 시간(초)
  EXPLOSION_MAX_DAMAGE: 60, // [NEW] 폭발 한가운데서 받는 피해 (멀수록 줄어듦, 갑옷이 막아 줌)
  EXPLOSION_DROP_CHANCE: 0.3, // [NEW] 폭발로 부서진 블록이 물건으로 떨어질 확률
  CAVE_SPAWN_TRIES: 4,      // [NEW] 어두운 동굴에서 몬스터 자리를 찾는 횟수 (빛 7단계 이하, 낮에도 나옴)
  CAVE_SPAWN_MIN: 12,       // [NEW] 동굴 몬스터가 나타나는 가장 가까운 거리(블록)
  CAVE_SPAWN_HEIGHT: 10,    // [NEW] 플레이어 위아래로 몇 칸까지 동굴 자리를 찾을지
  CAVE_HOSTILE_CAP: 6,      // [NEW] 동굴에 같이 있을 수 있는 몬스터 수
  SPAWN_MAX_LIGHT: 7,       // [NEW] 횃불빛이 이보다 밝은 곳에는 몬스터가 생기지 않음 (횃불로 지킬 수 있음)
  MOB_FOLLOW_HEIGHT: 9,     // [NEW] 위아래로 이보다 멀면 플레이어를 쫓지 않음 (땅 위에서 동굴 몬스터가 몰려드는 것 방지)
};
