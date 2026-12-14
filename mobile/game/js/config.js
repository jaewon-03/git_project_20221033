/**
 * config.js
 * 역할: 게임의 모든 설정 값(CONFIG)을 한곳에 모은다. 숫자를 바꾸고 싶으면 이 파일만 고친다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

export const CONFIG = {
  PLAYER_SPEED: 5,          // 초당 이동하는 블록 수 (걷는 느낌이 나도록 맞춘 값)
  MOUSE_SENSITIVITY: 0.0022, // 마우스 1픽셀당 돌아가는 각도(라디안). 크면 시야가 빨리 돈다
  EYE_HEIGHT: 1.6,          // 발바닥에서 눈까지 높이(블록). 사람 키 1.8블록 기준
  SKY_COLOR: 0x34426b,      // 하늘색. 좀비가 나오는 밤 분위기로 어두운 남색 (낮 하늘은 0x8ecbff)
  SKY_LIGHT_INTENSITY: 0.75, // 하늘에서 오는 은은한 빛 세기. 낮(0.9)보다 조금 어둡게
  MOON_LIGHT_INTENSITY: 0.7, // 달빛 세기. 너무 어두우면 블록이 안 보이므로 적당히
  CHUNK_SIZE: 16,           // 한 청크(땅 조각)의 가로·세로 블록 수
  WORLD_HEIGHT: 48,         // 세계의 최대 높이(블록). 산 위에 쌓을 공간까지 생각한 값
  RENDER_DISTANCE: 3,       // 내 주변 몇 청크까지 만들어 보여 줄지(청크 단위). 클수록 멀리 보이지만 느려진다
  UNLOAD_MARGIN: 1,         // 보이는 범위보다 이만큼 더 멀어져야 청크를 정리한다. (경계에서 생겼다 사라졌다 반복하지 않게)
  INVENTORY_BLOCKS: ['grass', 'wood', 'stone', 'brick'], // 인벤토리 칸 순서(숫자키 1~4). index.html의 칸 순서와 같아야 한다
  CHUNKS_PER_FRAME: 1,      // 한 프레임에 새로 만들 청크 수. 한꺼번에 만들면 화면이 멈칫하므로 나눠서 만든다
  MIN_TERRAIN_HEIGHT: 4,    // 가장 낮은 계곡 바닥 높이(블록)
  MAX_TERRAIN_HEIGHT: 24,   // 가장 높은 산꼭대기 높이(블록)
  TERRAIN_SCALE: 0.018,     // 지형 무늬 크기. 작을수록 산이 넓고 완만해진다
  MOUNTAIN_SHARPNESS: 1.6,  // 1보다 크면 계곡은 넓게, 산은 뾰족하게 만든다
  SNOW_HEIGHT: 15,          // 땅 높이가 이 값 이상이면 맨 위가 눈이다 (산꼭대기 약 8%)
  DIRT_DEPTH: 3,            // 맨 위 블록 아래로 흙이 몇 칸인지. 그보다 깊으면 돌이다
  WORLD_SEED: 20221033,     // 지형을 정하는 씨앗 숫자. 같은 숫자면 항상 같은 지형이 나온다
  GRAVITY: 20,              // 초당 아래로 빨라지는 정도(블록/초²). 실제 지구보다 조금 강하게 해서 경쾌하게
  JUMP_POWER: 8,            // 점프 시작 속도(블록/초). 높이 = 8² ÷ (2×20) = 1.6칸 → 1칸 벽은 넘고 2칸 벽은 못 넘음
  MAX_FALL_SPEED: 40,       // 떨어지는 최대 속도(블록/초). 너무 빨라지지 않게 막는다
  MOVE_STEP: 0.25,          // 한 번에 검사하며 움직이는 최대 거리(블록). 빨리 떨어져도 블록을 뚫지 않게 잘게 나눈다
  SPAWN_DROP: 3,            // 시작할 때 땅보다 몇 칸 위에서 떨어질지
  FALL_LIMIT_Y: -20,        // 이 높이보다 아래로 떨어지면 시작 위치로 돌려보낸다
  REACH_DISTANCE: 5,        // 블록을 조준·부수기·놓기 할 수 있는 최대 거리(블록). 팔 길이 느낌
  PLAYER_WIDTH: 0.6,        // 플레이어 몸 폭(블록). 내 몸과 겹치는 자리에는 블록을 놓지 않는다
  PLAYER_HEIGHT: 1.8,       // 플레이어 키(블록)
  MAX_DT: 0.1,              // 한 프레임 최대 시간(초). 탭을 오래 비웠다 돌아와도 순간이동하지 않게 막는다
  STORAGE_KEY: 'voxelWorld:changedBlocks:v1', // 바꾼 블록을 저장할 localStorage 이름 (모양이 바뀌면 v2로 올린다)
  SAVE_DELAY: 0.5,          // 블록을 바꾸고 몇 초 뒤에 저장할지. 연달아 바꿀 때 매번 저장하지 않고 한 번에 모아서 저장한다
  RESET_CONFIRM_SECONDS: 2, // R을 한 번 누르고 이 시간 안에 한 번 더 눌러야 초기화한다 (실수 방지)
  PARTICLE_COUNT: 14,       // 블록을 부술 때 튀는 조각 수
  PARTICLE_SIZE: 0.14,      // 조각 한 개의 크기(블록)
  PARTICLE_LIFETIME: 1,     // 조각이 사라지기까지 시간(초)
  PARTICLE_SPEED: 3,        // 조각이 튀어 나가는 빠르기(블록/초)
  MESSAGE_SECONDS: 2.2,     // 화면 위쪽 안내 글이 보이는 시간(초)
  ZOMBIE_COUNT: 5,          // 좀비 수
  ZOMBIE_SPEED: 1.5,        // 좀비 걷는 속도(블록/초). 플레이어(5)보다 느려서 도망칠 수 있다
  ZOMBIE_SPAWN_MIN: 14,     // 좀비가 나타나는 가장 가까운 거리(블록). 눈앞에 갑자기 생기지 않게
  ZOMBIE_SPAWN_MAX: 26,     // 좀비가 나타나는 가장 먼 거리(블록)
  ZOMBIE_DESPAWN_DISTANCE: 56, // 이보다 멀어진 좀비는 플레이어 근처로 다시 나타난다 (청크가 정리되는 거리쯤)
  ZOMBIE_STOP_DISTANCE: 0.5, // 플레이어와 이 거리(블록)까지 오면 더 다가오지 않는다 (몸이 겹치지 않게)
  MAX_HEALTH: 100,          // 최대 체력
  ZOMBIE_DAMAGE: 10,        // 좀비에게 한 번 맞을 때 줄어드는 체력 (10번 맞으면 쓰러짐)
  ZOMBIE_HIT_DISTANCE: 0.8, // 좀비가 이 거리(블록) 안에 오면 맞은 것으로 본다
  INVINCIBLE_SECONDS: 1,    // 맞은 뒤 이 시간(초) 동안은 다시 맞지 않는다 (한꺼번에 체력이 사라지지 않게)
  KNOCKBACK_DISTANCE: 0.9,  // 맞으면 좀비 반대쪽으로 밀려나는 거리(블록)
  KNOCKBACK_HOP: 4,         // 맞을 때 살짝 튀어 오르는 속도(블록/초)
  LOW_HEALTH_RATIO: 0.3,    // 체력이 이 비율 아래면 체력바가 깜빡이며 경고한다
};
