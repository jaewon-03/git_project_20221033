/**
 * main.js
 * 역할: 게임의 시작점. 3D 화면 준비, 입력 처리, 메인 루프(입력 → 갱신 → 그리기)를 담당한다.
 * 사용처: index.html 에서 <script type="module" src="main.js"> 로 불러온다.
 * 의존: Three.js 0.170.0 (index.html의 importmap이 CDN 주소를 알려 준다)
 * NOTE: ES 모듈이라 파일을 더블클릭해서 열면 동작하지 않는다. VS Code Live Server로 연다.
 */

// ===== 1. 라이브러리 불러오기 =====
import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.

// ===== 2. 설정 (값은 여기서만 바꾼다) =====
const CONFIG = {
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
  MAX_HEALTH: 100,          // [NEW] 최대 체력
  ZOMBIE_DAMAGE: 10,        // [NEW] 좀비에게 한 번 맞을 때 줄어드는 체력 (10번 맞으면 쓰러짐)
  ZOMBIE_HIT_DISTANCE: 0.8, // [NEW] 좀비가 이 거리(블록) 안에 오면 맞은 것으로 본다
  INVINCIBLE_SECONDS: 1,    // [NEW] 맞은 뒤 이 시간(초) 동안은 다시 맞지 않는다 (한꺼번에 체력이 사라지지 않게)
  KNOCKBACK_DISTANCE: 0.9,  // [NEW] 맞으면 좀비 반대쪽으로 밀려나는 거리(블록)
  KNOCKBACK_HOP: 4,         // [NEW] 맞을 때 살짝 튀어 오르는 속도(블록/초)
  LOW_HEALTH_RATIO: 0.3,    // [NEW] 체력이 이 비율 아래면 체력바가 깜빡이며 경고한다
};

// ===== 3. 게임 상태 (바뀌는 값은 여기에 모은다) =====
const state = {
  isPlaying: false,                       // 게임이 진행 중인지 (마우스가 잠겼는지)
  isPointerFallback: false,               // 마우스 잠금을 못 써서 잠금 없이 하는 중인지
  yaw: 0,                                 // 좌우로 돌아간 각도(라디안)
  pitch: 0,                               // 위아래로 숙인 각도(라디안)
  position: new THREE.Vector3(0, 0, 0),   // 플레이어 발 위치 (x 좌우, y 높이, z 앞뒤)
  pressedKeys: new Set(),                 // 지금 눌려 있는 키 목록
  velocityY: 0,                           // 위아래 속도(블록/초). +면 올라가고 -면 떨어진다
  isOnGround: false,                      // 발이 땅에 닿아 있는지 (닿아 있어야 점프할 수 있다)
  selectedBlock: 'grass',                 // 우클릭으로 놓을 블록 종류 (숫자키 1~4로 고른다)
  selectedSlot: 0,                        // 고른 인벤토리 칸 번호 (0부터 시작, 화면에는 1번 칸)
  target: null,                           // 지금 조준한 블록 { x, y, z, normal } (없으면 null)
  resetAskedAt: -Infinity,                // R을 처음 누른 시각(초). 두 번째 누름이 이 시간 안이면 초기화한다
  health: CONFIG.MAX_HEALTH,              // [NEW] 지금 체력
  invincibleUntil: 0,                     // [NEW] 이 시각(초)까지는 맞지 않는다
  isGameOver: false,                      // [NEW] 체력이 0이 되어 게임이 끝났는지
  surviveTime: 0,                         // [NEW] 이번 판에서 버틴 시간(초). 게임 오버 화면에 보여 준다
};

// ===== 4. 화면 준비 =====
const container = document.getElementById('game-container'); // 3D 화면을 넣을 상자입니다.
const startScreen = document.getElementById('start-screen');   // 시작 안내 화면입니다.
const healthBar = document.getElementById('health-bar');       // [NEW] 왼쪽 위 체력바 전체입니다. (HTML id와 철자를 맞춤)
const healthFill = document.getElementById('health-fill');     // [NEW] 체력만큼 채워지는 빨간 막대입니다.
const healthText = document.getElementById('health-text');     // [NEW] 체력 숫자입니다.
const damageFlash = document.getElementById('damage-flash');   // [NEW] 맞을 때 화면 가장자리가 붉게 번쩍이는 판입니다.
const gameOverScreen = document.getElementById('game-over-screen'); // [NEW] 게임 오버 안내 화면입니다.
const gameOverDetail = document.getElementById('game-over-detail'); // [NEW] 버틴 시간을 보여 주는 글입니다.
const inventoryBar = document.getElementById('inventory-bar'); // 아래쪽 인벤토리 줄입니다. (HTML id와 철자를 맞춤)
const inventorySlots = inventoryBar.querySelectorAll('.inventory-slot'); // 인벤토리 칸 4개입니다.
const gameMessage = document.getElementById('game-message');    // 화면 위쪽에 잠깐 뜨는 안내 글입니다.
let messageTimer = null;                                       // 안내 글을 숨기는 타이머 번호입니다. (새 글이 오면 취소)

/**
 * 화면 위쪽에 안내 글을 잠깐 보여 준다.
 * @param {string} text - 보여 줄 글
 */
function showMessage(text) {
  gameMessage.textContent = text;                              // 글을 바꾸고
  gameMessage.classList.add('is-showing');                     // 보이게 합니다.
  clearTimeout(messageTimer);                                  // 앞 글의 숨기기 예약은 취소합니다.
  messageTimer = setTimeout(() => gameMessage.classList.remove('is-showing'), CONFIG.MESSAGE_SECONDS * 1000); // 정한 시간 뒤에 숨깁니다.
}
const selectedBlockName = document.getElementById('selected-block-name'); // 고른 블록 이름을 잠깐 보여 주는 글자입니다.

const scene = new THREE.Scene();                         // 3D 물체를 모아 두는 무대입니다.
scene.background = new THREE.Color(CONFIG.SKY_COLOR);    // 무대 배경을 하늘색으로 칠합니다.
const FOG_FAR = CONFIG.RENDER_DISTANCE * CONFIG.CHUNK_SIZE; // 안개가 완전히 짙어지는 거리 = 보이는 청크 끝입니다.
scene.fog = new THREE.Fog(CONFIG.SKY_COLOR, FOG_FAR * 0.45, FOG_FAR); // 멀리 있는 땅을 하늘색으로 흐리게 해서 청크가 생기는 끝부분을 자연스럽게 숨깁니다.

// 원근 카메라: 시야각 75도, 화면 비율, 가까운/먼 그리기 한계
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.rotation.order = 'YXZ'; // NOTE: 좌우(Y)를 먼저, 위아래(X)를 나중에 돌려야 시야가 비스듬히 기울지 않는다

const renderer = new THREE.WebGLRenderer({ antialias: true });  // 그림을 그려 주는 도구입니다. 계단 현상을 줄입니다.
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));   // 고해상도 화면 대응 (2배까지만: 너무 크면 느려짐)
renderer.setSize(window.innerWidth, window.innerHeight);       // 창 크기만큼 그립니다.
container.appendChild(renderer.domElement);                     // 그림판(canvas)을 화면에 붙입니다.

// 빛: 하늘·땅에서 오는 은은한 빛 + 달처럼 한 방향에서 오는 빛 (밤 분위기)
const skyLight = new THREE.HemisphereLight(0xc4d0ff, 0x3a4636, CONFIG.SKY_LIGHT_INTENSITY); // 위는 푸르스름한 밤빛, 아래는 어두운 풀빛 반사광입니다.
scene.add(skyLight);                                                 // 무대에 넣습니다.
const sunLight = new THREE.DirectionalLight(0xdfe6ff, CONFIG.MOON_LIGHT_INTENSITY); // 살짝 푸른 달빛입니다. (이름은 한 방향 빛이라 그대로 둠)
sunLight.position.set(50, 100, 30);                                  // 오른쪽 위에서 비춥니다.
scene.add(sunLight);                                                 // 무대에 넣습니다.

// ===== 5. 블록 종류 =====
// 블록 번호(배열 위치)와 이름·색입니다. 0번은 빈칸(공기)입니다.
// 숫자로 저장하면 메모리를 적게 쓰므로(Uint8Array) 세계 안에서는 번호로, 사람이 볼 때는 이름(key)으로 씁니다.
const BLOCK_TYPES = [
  { key: 'air' },                                                      // 0: 빈칸
  { key: 'grass', color: 0x5fa83a, faces: { top: 'grass-top', side: 'grass-side', bottom: 'dirt' } }, // 1: 잔디
  { key: 'dirt',  color: 0x8b5a2b, faces: { top: 'dirt', side: 'dirt', bottom: 'dirt' } },             // 2: 흙
  { key: 'stone', color: 0x8a8a8a, faces: { top: 'stone', side: 'stone', bottom: 'stone' } },          // 3: 돌
  { key: 'wood',  color: 0x7a5530, faces: { top: 'wood-top', side: 'wood-side', bottom: 'wood-top' } }, // 4: 나무 (위아래는 나이테, 옆은 나무껍질)
  { key: 'brick', color: 0xa84834, faces: { top: 'brick', side: 'brick', bottom: 'brick' } },          // 5: 벽돌
  { key: 'snow',  color: 0xeef4fa, faces: { top: 'snow', side: 'snow-side', bottom: 'dirt' } },         // 6: 눈 (산꼭대기 맨 위)
];
const BLOCK_ID = {};                                                   // 이름으로 번호를 찾는 표입니다. 예: BLOCK_ID.grass → 1
BLOCK_TYPES.forEach((type, id) => { BLOCK_ID[type.key] = id; });     // 표를 채웁니다.

// 텍스처 칸(아틀라스 한 칸)마다 기본 색입니다. 그림(assets/textures/이름.png)을 못 불러오면 이 색으로 보입니다.
const TEXTURE_TILES = [
  { name: 'grass-top',  fallbackColor: '#5fa83a' }, // 잔디 윗면
  { name: 'grass-side', fallbackColor: '#7d5a36' }, // 잔디 옆면 (흙색)
  { name: 'dirt',       fallbackColor: '#8b5a2b' }, // 흙
  { name: 'stone',      fallbackColor: '#8a8a8a' }, // 돌
  { name: 'wood-side',  fallbackColor: '#7a5530' }, // 나무 옆면
  { name: 'wood-top',   fallbackColor: '#b08856' }, // 나무 윗면(나이테)
  { name: 'brick',      fallbackColor: '#a84834' }, // 벽돌
  { name: 'snow',       fallbackColor: '#eef4fa' }, // 눈 윗면
  { name: 'snow-side',  fallbackColor: '#c9d4dc' }, // 눈 옆면(위는 눈, 아래는 흙)
];
const TILE_INDEX = {};                                                  // 칸 이름 → 몇 번째 칸인지
TEXTURE_TILES.forEach((tile, index) => { TILE_INDEX[tile.name] = index; }); // 표를 채웁니다.
const TILE_SIZE_PX = 16;                                                // 텍스처 한 칸 크기(픽셀)

// ===== 6. 지형 노이즈 (심플렉스 노이즈) =====
// 노이즈: 가까운 곳끼리는 비슷하고 먼 곳은 달라지는 "자연스러운 무작위" 값(-1~1)입니다. 산과 계곡 높이에 씁니다.

/**
 * 씨앗 숫자로 항상 같은 순서의 무작위 수(0~1)를 만드는 함수를 돌려준다. (mulberry32 방식)
 * @param {number} seed - 씨앗 숫자
 * @returns {function(): number} 부를 때마다 0 이상 1 미만의 수를 주는 함수
 */
function createRandom(seed) {
  let value = seed >>> 0;                                // 32비트 양의 정수로 바꿉니다.
  return function random() {
    value = (value + 0x6d2b79f5) >>> 0;                  // 값을 한 걸음 옮깁니다.
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);        // 비트를 섞습니다.
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);   // 한 번 더 섞습니다.
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;            // 0~1 사이로 바꿔 돌려줍니다.
  };
}

/**
 * 2D 심플렉스 노이즈 함수를 만든다. 씨앗이 같으면 같은 지형이 나온다.
 * @param {number} seed - 씨앗 숫자
 * @returns {function(number, number): number} (x, y)를 넣으면 -1~1 값을 주는 함수
 */
function createNoise2D(seed) {
  const random = createRandom(seed);                     // 섞을 때 쓸 무작위 함수입니다.
  const shuffled = new Uint8Array(256);                  // 0~255를 섞어 둘 표입니다.
  for (let i = 0; i < 256; i++) shuffled[i] = i;         // 0, 1, 2, … 255를 넣습니다.
  for (let i = 255; i > 0; i--) {                        // 뒤에서부터 하나씩 무작위 자리와 바꿉니다. (피셔-예이츠 섞기)
    const j = Math.floor(random() * (i + 1));            // 바꿀 자리입니다.
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; // 두 값을 바꿉니다.
  }
  const perm = new Uint8Array(512);                      // 범위를 넘지 않게 두 번 이어 붙인 표입니다.
  for (let i = 0; i < 512; i++) perm[i] = shuffled[i & 255]; // 표를 채웁니다.
  const GRADIENTS = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]; // 꼭짓점마다 고를 기울기 8가지입니다.
  const SKEW = 0.5 * (Math.sqrt(3) - 1);                 // 정사각형 격자를 삼각형 격자로 비트는 값입니다.
  const UNSKEW = (3 - Math.sqrt(3)) / 6;                 // 다시 되돌리는 값입니다.

  /** 삼각형 꼭짓점 하나가 이 점에 주는 영향(값)을 구한다. */
  function getCornerValue(gradientIndex, dx, dy) {
    const falloff = 0.5 - dx * dx - dy * dy;             // 꼭짓점에서 멀수록 작아지고, 일정 거리 밖이면 0 이하입니다.
    if (falloff <= 0) return 0;                          // 너무 멀면 영향이 없습니다.
    const gradient = GRADIENTS[gradientIndex % 8];       // 이 꼭짓점의 기울기입니다.
    return falloff ** 4 * (gradient[0] * dx + gradient[1] * dy); // 거리 감쇠 × 기울기 방향 값입니다.
  }

  return function noise2D(x, y) {
    const skew = (x + y) * SKEW;                         // 비튼 좌표로 바꿉니다.
    const cellX = Math.floor(x + skew);                  // 이 점이 들어 있는 칸의 x 번호입니다.
    const cellY = Math.floor(y + skew);                  // 칸의 y 번호입니다.
    const unskew = (cellX + cellY) * UNSKEW;             // 칸의 시작점을 원래 좌표로 되돌릴 값입니다.
    const dx0 = x - (cellX - unskew);                    // 첫 꼭짓점에서 이 점까지 x 거리입니다.
    const dy0 = y - (cellY - unskew);                    // 첫 꼭짓점에서 이 점까지 y 거리입니다.
    const stepX = dx0 > dy0 ? 1 : 0;                     // 칸 안의 두 삼각형 중 어느 쪽인지 정합니다.
    const stepY = dx0 > dy0 ? 0 : 1;                     // (위 삼각형이면 y 먼저)
    const dx1 = dx0 - stepX + UNSKEW;                    // 둘째 꼭짓점까지 x 거리입니다.
    const dy1 = dy0 - stepY + UNSKEW;                    // 둘째 꼭짓점까지 y 거리입니다.
    const dx2 = dx0 - 1 + 2 * UNSKEW;                    // 셋째 꼭짓점까지 x 거리입니다.
    const dy2 = dy0 - 1 + 2 * UNSKEW;                    // 셋째 꼭짓점까지 y 거리입니다.
    const ix = cellX & 255;                              // 표 범위(0~255)로 자릅니다.
    const iy = cellY & 255;                              // 표 범위로 자릅니다.
    const total =
      getCornerValue(perm[ix + perm[iy]], dx0, dy0) +                    // 첫 꼭짓점 영향
      getCornerValue(perm[ix + stepX + perm[iy + stepY]], dx1, dy1) +    // 둘째 꼭짓점 영향
      getCornerValue(perm[ix + 1 + perm[iy + 1]], dx2, dy2);             // 셋째 꼭짓점 영향
    return 70 * total;                                   // 대략 -1~1 범위가 되도록 키웁니다.
  };
}

const terrainNoise = createNoise2D(CONFIG.WORLD_SEED);  // 이 세계의 지형 노이즈입니다.

/**
 * (x, z) 위치의 땅 높이(맨 위 블록의 y)를 구한다.
 * 큰 무늬 + 중간 무늬 + 작은 무늬를 겹쳐(옥타브) 산·언덕·울퉁불퉁함을 함께 만든다.
 * @param {number} x - 월드 x 좌표(블록)
 * @param {number} z - 월드 z 좌표(블록)
 * @returns {number} 땅 높이(정수)
 */
function getTerrainHeight(x, z) {
  const scale = CONFIG.TERRAIN_SCALE;                                  // 기본 무늬 크기입니다.
  const large = terrainNoise(x * scale, z * scale);                    // 큰 산맥 모양입니다.
  const medium = terrainNoise(x * scale * 2.3, z * scale * 2.3) * 0.5; // 중간 크기 언덕입니다. (영향 절반)
  const small = terrainNoise(x * scale * 5.1, z * scale * 5.1) * 0.2;  // 작은 울퉁불퉁함입니다. (영향 작게)
  const combined = (large + medium + small) / 1.7;                     // 합친 값을 대략 -1~1로 맞춥니다.
  const normalized = Math.min(1, Math.max(0, (combined + 1) / 2));     // 0~1 범위로 바꿉니다.
  const shaped = normalized ** CONFIG.MOUNTAIN_SHARPNESS;              // 제곱해서 계곡은 넓고 산은 뾰족하게 만듭니다.
  const range = CONFIG.MAX_TERRAIN_HEIGHT - CONFIG.MIN_TERRAIN_HEIGHT; // 높이 차이입니다.
  return Math.floor(CONFIG.MIN_TERRAIN_HEIGHT + shaped * range);       // 실제 블록 높이로 바꿉니다.
}

/**
 * 노이즈 규칙대로 (x, y, z)에 원래 있어야 할 블록 번호를 구한다. (사람이 바꾸기 전 모습)
 * @returns {number} 블록 번호
 */
function getGeneratedBlock(x, y, z) {
  const height = getTerrainHeight(x, z);              // 이 기둥의 땅 높이입니다.
  if (y > height) return BLOCK_ID.air;                // 땅보다 위는 공기입니다.
  if (y === height) return height >= CONFIG.SNOW_HEIGHT ? BLOCK_ID.snow : BLOCK_ID.grass; // 맨 위는 높은 산이면 눈, 아니면 잔디입니다.
  if (y > height - 1 - CONFIG.DIRT_DEPTH) return BLOCK_ID.dirt; // 그 아래 몇 칸은 흙입니다.
  return BLOCK_ID.stone;                              // 더 깊은 땅속은 돌입니다.
}

// ===== 7. 세계(청크) 데이터 =====
// 블록 수천 개를 하나씩 물체로 만들면 매우 느리므로, 16×16 기둥 묶음(청크)마다 숫자 배열에 담습니다.
const chunks = new Map(); // 청크 키("cx,cz") → 청크 정보 { cx, cz, blocks, mesh }
// 사람이 바꾼 블록만 따로 기억합니다. 청크를 정리했다가 다시 만들어도 설치·파괴한 블록이 남게 하려고요.
const changedBlocks = new Map(); // 블록 좌표 키("x,y,z") → 블록 번호

/**
 * 블록 좌표를 "x,y,z" 문자열 키로 만든다.
 */
function toBlockKey(x, y, z) {
  return `${x},${y},${z}`; // 예: "10,5,-3"
}

/**
 * 월드 좌표를 청크 번호와 청크 안 좌표로 바꾼다. (좌표 변환은 이 함수 하나로만 한다)
 * @param {number} x - 월드 x(정수)
 * @param {number} z - 월드 z(정수)
 * @returns {{cx:number, cz:number, localX:number, localZ:number, key:string}}
 */
function toChunkCoords(x, z) {
  const size = CONFIG.CHUNK_SIZE;                     // 청크 크기입니다.
  const cx = Math.floor(x / size);                    // 몇 번째 청크인지 (음수 좌표도 맞게 floor 사용)
  const cz = Math.floor(z / size);                    // z 방향 청크 번호입니다.
  const localX = x - cx * size;                       // 청크 안에서의 x (0~15)
  const localZ = z - cz * size;                       // 청크 안에서의 z (0~15)
  return { cx, cz, localX, localZ, key: `${cx},${cz}` }; // 청크 키는 "cx,cz" 문자열입니다.
}

/**
 * 청크 배열 안에서 (localX, y, localZ) 블록이 몇 번째 칸인지 구한다.
 */
function getBlockIndex(localX, y, localZ) {
  const size = CONFIG.CHUNK_SIZE;                     // 청크 크기입니다.
  return localX + localZ * size + y * size * size;    // 한 층(16×16)씩 쌓인 순서입니다.
}

/**
 * 월드 좌표 (x, y, z)의 블록 번호를 구한다. 아직 없는 청크는 노이즈 규칙으로 계산한다.
 * @returns {number} 블록 번호 (0이면 공기)
 */
function getBlock(x, y, z) {
  if (y < 0 || y >= CONFIG.WORLD_HEIGHT) return BLOCK_ID.air;   // 세계 높이 밖은 공기입니다.
  const coords = toChunkCoords(x, z);                           // 어느 청크인지 찾습니다.
  const chunk = chunks.get(coords.key);                         // 그 청크를 꺼냅니다.
  if (!chunk) {                                                  // 아직 안 만든(또는 정리한) 청크면
    const changed = changedBlocks.get(toBlockKey(x, y, z));     // 사람이 바꾼 블록이 먼저이고
    return changed !== undefined ? changed : getGeneratedBlock(x, y, z); // 없으면 원래 지형으로 답합니다.
  }
  return chunk.blocks[getBlockIndex(coords.localX, y, coords.localZ)]; // 저장된 블록 번호입니다.
}

/**
 * 청크 하나의 블록 데이터를 노이즈로 채워 만든다. (그림은 따로 buildChunkMesh가 만든다)
 * @returns {object} 만든 청크
 */
function createChunk(cx, cz) {
  const size = CONFIG.CHUNK_SIZE;                                            // 청크 크기입니다.
  const blocks = new Uint8Array(size * size * CONFIG.WORLD_HEIGHT);          // 칸마다 블록 번호 1바이트(0~255)입니다.
  for (let localZ = 0; localZ < size; localZ++) {                            // 앞뒤로 한 줄씩
    for (let localX = 0; localX < size; localX++) {                          // 좌우로 한 칸씩
      const worldX = cx * size + localX;                                     // 월드 x 좌표입니다.
      const worldZ = cz * size + localZ;                                     // 월드 z 좌표입니다.
      const height = getTerrainHeight(worldX, worldZ);                       // 이 기둥 높이는 한 번만 계산합니다. (PERF)
      for (let y = 0; y <= height; y++) {                                    // 바닥부터 땅 높이까지
        blocks[getBlockIndex(localX, y, localZ)] = getGeneratedBlock(worldX, y, worldZ); // 블록을 채웁니다.
      }
    }
  }
  applyChangedBlocks(cx, cz, blocks);                                        // 사람이 바꿔 둔 블록을 덮어씁니다.
  const chunk = { cx, cz, blocks, mesh: null };                              // 청크 정보입니다. 그림(mesh)은 아직 없습니다.
  chunks.set(`${cx},${cz}`, chunk);                                          // 목록에 넣습니다.
  return chunk;                                                              // 만든 청크를 돌려줍니다.
}

// ===== 8. 블록 그리기 (청크 메시) =====
// 텍스처 아틀라스: 블록 텍스처 여러 장을 한 장의 그림에 나란히 붙인 것입니다. 재질을 하나만 써서 빠릅니다.
const atlasCanvas = document.createElement('canvas');                 // 아틀라스를 그릴 그림판입니다.
atlasCanvas.width = TILE_SIZE_PX * TEXTURE_TILES.length;              // 칸 수만큼 가로로 깁니다.
atlasCanvas.height = TILE_SIZE_PX;                                    // 세로는 한 칸입니다.
const atlasContext = atlasCanvas.getContext('2d');                    // 그림판에 그리는 도구입니다.
TEXTURE_TILES.forEach((tile, index) => {                              // 칸마다
  atlasContext.fillStyle = tile.fallbackColor;                        // 기본 색으로
  atlasContext.fillRect(index * TILE_SIZE_PX, 0, TILE_SIZE_PX, TILE_SIZE_PX); // 칸을 칠합니다.
});
const atlasTexture = new THREE.CanvasTexture(atlasCanvas);           // 그림판을 3D 텍스처로 씁니다.
atlasTexture.magFilter = THREE.NearestFilter;                         // 확대할 때 흐리지 않고 픽셀을 또렷하게 둡니다.
atlasTexture.minFilter = THREE.NearestFilter;                         // 축소할 때도 또렷하게 둡니다.
atlasTexture.colorSpace = THREE.SRGBColorSpace;                       // 그림 색이 원래대로 보이게 합니다.
const TEXTURE_FOLDER = 'assets/textures/'; // 블록 텍스처 그림이 있는 폴더입니다.

/**
 * 텍스처 그림을 하나씩 불러와 아틀라스의 제자리 칸에 그린다.
 * 불러오기에 실패한 칸은 처음에 칠해 둔 기본 색이 그대로 남는다. (게임은 멈추지 않는다)
 */
function loadBlockTextures() {
  TEXTURE_TILES.forEach((tile, index) => {                       // 칸마다
    const image = new Image();                                   // 그림을 담을 빈 이미지입니다.
    image.onload = () => {                                       // 다 불러오면
      atlasContext.clearRect(index * TILE_SIZE_PX, 0, TILE_SIZE_PX, TILE_SIZE_PX);                     // 기본 색을 지우고
      atlasContext.drawImage(image, index * TILE_SIZE_PX, 0, TILE_SIZE_PX, TILE_SIZE_PX);              // 그림을 칸에 그린 뒤
      atlasTexture.needsUpdate = true;                           // 그래픽 카드에 바뀐 그림을 다시 보내라고 알립니다.
    };
    image.onerror = () => console.warn(`텍스처를 불러오지 못해 기본 색으로 보여요: ${image.src}`); // 실패해도 이유만 남기고 계속합니다.
    image.src = `${TEXTURE_FOLDER}${tile.name}.png`;             // 불러오기를 시작합니다. (예: assets/textures/grass-top.png)
  });
}

const blockMaterial = new THREE.MeshLambertMaterial({ map: atlasTexture, vertexColors: true }); // 모든 블록이 같이 쓰는 재질입니다. (꼭짓점 색 = 그늘)

// 정육면체 6면: 바깥 방향(dir)과 꼭짓점 4개(pos)·텍스처 좌표(uv). 바깥에서 볼 때 반시계 순서라 앞면으로 보입니다.
const CUBE_FACES = [
  { side: 'side',   dir: [-1, 0, 0], corners: [[0, 1, 0, 0, 1], [0, 0, 0, 0, 0], [0, 1, 1, 1, 1], [0, 0, 1, 1, 0]] }, // 왼쪽 면 (x-)
  { side: 'side',   dir: [1, 0, 0],  corners: [[1, 1, 1, 0, 1], [1, 0, 1, 0, 0], [1, 1, 0, 1, 1], [1, 0, 0, 1, 0]] }, // 오른쪽 면 (x+)
  { side: 'bottom', dir: [0, -1, 0], corners: [[1, 0, 1, 1, 0], [0, 0, 1, 0, 0], [1, 0, 0, 1, 1], [0, 0, 0, 0, 1]] }, // 아랫면 (y-)
  { side: 'top',    dir: [0, 1, 0],  corners: [[0, 1, 1, 1, 1], [1, 1, 1, 0, 1], [0, 1, 0, 1, 0], [1, 1, 0, 0, 0]] }, // 윗면 (y+)
  { side: 'side',   dir: [0, 0, -1], corners: [[1, 0, 0, 0, 0], [0, 0, 0, 1, 0], [1, 1, 0, 0, 1], [0, 1, 0, 1, 1]] }, // 뒷면 (z-)
  { side: 'side',   dir: [0, 0, 1],  corners: [[0, 0, 1, 0, 0], [1, 0, 1, 1, 0], [0, 1, 1, 0, 1], [1, 1, 1, 1, 1]] }, // 앞면 (z+)
];
const AO_BRIGHTNESS = [0.45, 0.65, 0.82, 1.0]; // 구석 그늘(앰비언트 오클루전) 밝기. 주변이 막힐수록(0) 어둡다

/**
 * 블록 면의 한 꼭짓점이 구석에 얼마나 묻혀 있는지(0~3)를 구한다. 0이면 가장 어둡다.
 * 꼭짓점 옆 두 칸과 대각선 한 칸에 블록이 있는지를 본다.
 */
function getVertexAmbientOcclusion(x, y, z, face, corner) {
  const offsets = [corner[0] * 2 - 1, corner[1] * 2 - 1, corner[2] * 2 - 1]; // 꼭짓점이 있는 쪽(-1 또는 +1)입니다.
  const axes = [0, 1, 2].filter((axis) => face.dir[axis] === 0);           // 면과 나란한 두 축입니다.
  const base = [x + face.dir[0], y + face.dir[1], z + face.dir[2]];         // 면 바로 바깥 칸입니다.
  const sideA = base.slice(); sideA[axes[0]] += offsets[axes[0]];           // 첫 번째 옆 칸입니다.
  const sideB = base.slice(); sideB[axes[1]] += offsets[axes[1]];           // 두 번째 옆 칸입니다.
  const cornerCell = sideA.slice(); cornerCell[axes[1]] += offsets[axes[1]]; // 대각선 칸입니다.
  const hasA = getBlock(sideA[0], sideA[1], sideA[2]) !== BLOCK_ID.air ? 1 : 0;   // 옆 칸 A가 막혔는지
  const hasB = getBlock(sideB[0], sideB[1], sideB[2]) !== BLOCK_ID.air ? 1 : 0;   // 옆 칸 B가 막혔는지
  if (hasA && hasB) return 0;                                                       // 양옆이 다 막히면 가장 어둡습니다.
  const hasCorner = getBlock(cornerCell[0], cornerCell[1], cornerCell[2]) !== BLOCK_ID.air ? 1 : 0; // 대각선이 막혔는지
  return 3 - (hasA + hasB + hasCorner);                                             // 막힌 칸이 많을수록 작은 수입니다.
}

/**
 * 청크의 보이는 면만 모아 하나의 메시(그림)로 만든다.
 * PERF: 블록마다 물체를 만들지 않고 청크 하나를 물체 하나로 합친다. 다른 블록에 가려진 면은 아예 만들지 않는다.
 * @param {object} chunk - 그릴 청크
 */
function buildChunkMesh(chunk) {
  const size = CONFIG.CHUNK_SIZE;                     // 청크 크기입니다.
  const positions = [];                               // 꼭짓점 위치 목록입니다.
  const normals = [];                                 // 면이 바라보는 방향(빛 계산용)입니다.
  const uvs = [];                                     // 텍스처 좌표입니다.
  const colors = [];                                  // 꼭짓점 밝기(구석 그늘)입니다.
  const indices = [];                                 // 꼭짓점 4개로 삼각형 2개를 만드는 순서입니다.
  const tileWidth = 1 / TEXTURE_TILES.length;         // 아틀라스에서 한 칸의 가로 비율입니다.
  const insetU = 0.5 / atlasCanvas.width;             // 칸 경계의 옆 칸 색이 번지지 않게 가로로 반 픽셀 안쪽만 씁니다.
  const insetV = 0.5 / atlasCanvas.height;            // 세로도 반 픽셀 안쪽만 씁니다.
  for (let y = 0; y < CONFIG.WORLD_HEIGHT; y++) {                         // 아래층부터
    for (let localZ = 0; localZ < size; localZ++) {                       // 앞뒤로
      for (let localX = 0; localX < size; localX++) {                     // 좌우로
        const blockId = chunk.blocks[getBlockIndex(localX, y, localZ)];   // 이 칸의 블록입니다.
        if (blockId === BLOCK_ID.air) continue;                           // 공기는 그리지 않습니다.
        const worldX = chunk.cx * size + localX;                          // 월드 x입니다.
        const worldZ = chunk.cz * size + localZ;                          // 월드 z입니다.
        for (const face of CUBE_FACES) {                                  // 6면을 하나씩 봅니다.
          const neighbor = getBlock(worldX + face.dir[0], y + face.dir[1], worldZ + face.dir[2]); // 면 바깥 칸입니다.
          if (neighbor !== BLOCK_ID.air) continue;                        // 바깥이 막혀 있으면 안 보이므로 건너뜁니다.
          const tileName = BLOCK_TYPES[blockId].faces[face.side];         // 이 면에 쓸 텍스처 칸 이름입니다.
          const tileLeft = TILE_INDEX[tileName] * tileWidth;              // 그 칸의 왼쪽 끝 위치입니다.
          const firstVertex = positions.length / 3;                       // 이번 면 첫 꼭짓점 번호입니다.
          for (const corner of face.corners) {                            // 꼭짓점 4개를
            positions.push(localX + corner[0], y + corner[1], localZ + corner[2]); // 위치를 넣습니다.
            normals.push(face.dir[0], face.dir[1], face.dir[2]);           // 방향을 넣습니다.
            const u = tileLeft + insetU + corner[3] * (tileWidth - insetU * 2); // 가로 텍스처 좌표입니다.
            const v = insetV + corner[4] * (1 - insetV * 2);                     // 세로 텍스처 좌표입니다.
            uvs.push(u, v);                                                // 텍스처 좌표를 넣습니다.
            const brightness = AO_BRIGHTNESS[getVertexAmbientOcclusion(worldX, y, worldZ, face, corner)]; // 구석 그늘 밝기입니다.
            colors.push(brightness, brightness, brightness);              // 밝기를 색으로 넣습니다.
          }
          indices.push(firstVertex, firstVertex + 1, firstVertex + 2, firstVertex + 2, firstVertex + 1, firstVertex + 3); // 삼각형 2개입니다.
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();                                       // 빈 모양을 만듭니다.
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); // 위치를 넣습니다.
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));     // 방향을 넣습니다.
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));             // 텍스처 좌표를 넣습니다.
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));       // 밝기를 넣습니다.
  geometry.setIndex(indices);                                                        // 삼각형 순서를 넣습니다.
  if (chunk.mesh) {                                                                  // 예전 그림이 있으면
    chunk.mesh.geometry.dispose();                                                   // 예전 모양의 메모리를 풀고
    chunk.mesh.geometry = geometry;                                                  // 새 모양으로 바꿉니다.
    return;                                                                          // 물체는 그대로 씁니다.
  }
  chunk.mesh = new THREE.Mesh(geometry, blockMaterial);                              // 처음이면 물체를 만들고
  chunk.mesh.position.set(chunk.cx * size, 0, chunk.cz * size);                      // 청크 자리로 옮긴 뒤
  scene.add(chunk.mesh);                                                             // 무대에 넣습니다.
}

/**
 * 사람이 바꾼 블록 중 이 청크 안에 있는 것을 청크 데이터에 덮어쓴다.
 * PERF: 바꾼 블록 전체를 한 번 훑는다. 수천 개까지는 충분히 빠르다.
 */
function applyChangedBlocks(cx, cz, blocks) {
  changedBlocks.forEach((blockId, key) => {                     // 바꾼 블록마다
    const [x, y, z] = key.split(',').map(Number);              // "x,y,z" 키를 숫자 3개로 나눕니다.
    const coords = toChunkCoords(x, z);                         // 어느 청크에 속하는지 봅니다.
    if (coords.cx !== cx || coords.cz !== cz) return;           // 이 청크가 아니면 건너뜁니다.
    blocks[getBlockIndex(coords.localX, y, coords.localZ)] = blockId; // 바꾼 블록으로 덮어씁니다.
  });
}

/**
 * 청크를 정리한다. 그림을 무대에서 빼고 메모리를 풀어 준다. (데이터도 지운다)
 * @param {object} chunk - 정리할 청크
 */
function removeChunk(chunk) {
  if (chunk.mesh) {                                             // 그림이 있으면
    scene.remove(chunk.mesh);                                   // 무대에서 빼고
    chunk.mesh.geometry.dispose();                              // 그래픽 카드 메모리를 풉니다. (재질은 모든 청크가 같이 쓰므로 그대로 둠)
  }
  chunks.delete(`${chunk.cx},${chunk.cz}`);                     // 목록에서 지웁니다.
}

/**
 * 플레이어 주변에 필요한 청크는 만들고, 멀어진 청크는 정리한다. (매 프레임)
 * 가까운 청크부터 한 프레임에 CHUNKS_PER_FRAME개씩만 만들어 화면이 멈추지 않게 한다.
 * @param {number} budget - 이번에 새로 만들 수 있는 청크 수
 */
function updateChunks(budget = CONFIG.CHUNKS_PER_FRAME) {
  const center = toChunkCoords(Math.floor(state.position.x), Math.floor(state.position.z)); // 플레이어가 있는 청크입니다.
  const distance = CONFIG.RENDER_DISTANCE;                      // 보여 줄 범위(청크)입니다.
  const missing = [];                                           // 아직 없는 청크 목록입니다.
  for (let dz = -distance; dz <= distance; dz++) {              // 주변 청크를 모두 봅니다.
    for (let dx = -distance; dx <= distance; dx++) {            //
      if (dx * dx + dz * dz > distance * distance + 1) continue; // 네모 대신 둥글게 만들어 모서리 낭비를 줄입니다.
      const cx = center.cx + dx;                                // 청크 번호입니다.
      const cz = center.cz + dz;                                //
      if (!chunks.has(`${cx},${cz}`)) missing.push({ cx, cz, order: dx * dx + dz * dz }); // 이미 있으면 다시 만들지 않습니다. (중복 방지)
    }
  }
  missing.sort((a, b) => a.order - b.order);                   // 가까운 청크부터 만듭니다.
  missing.slice(0, budget).forEach(({ cx, cz }) => buildChunkMesh(createChunk(cx, cz))); // 정해진 개수만 만들고 그립니다.
  const unloadDistance = distance + CONFIG.UNLOAD_MARGIN;      // 이보다 멀면 정리합니다.
  chunks.forEach((chunk) => {                                   // 있는 청크마다
    const far = Math.max(Math.abs(chunk.cx - center.cx), Math.abs(chunk.cz - center.cz)); // 몇 청크 떨어졌는지
    if (far > unloadDistance) removeChunk(chunk);               // 멀어졌으면 정리합니다.
  });
}

/**
 * 시작 위치를 가운데 땅 위로 정한다.
 */
function placePlayerAtSpawn() {
  state.position.set(0.5, getTerrainHeight(0, 0) + 1 + CONFIG.SPAWN_DROP, 0.5); // (0, 0) 블록 가운데, 땅보다 조금 위에서 떨어지며 시작합니다.
  state.velocityY = 0;                                                         // 떨어지던 속도를 없앱니다.
}

// ===== 9. 블록 조준·부수기·놓기 =====
// Raycaster: 화면 가운데(조준점)에서 앞으로 보이지 않는 광선을 쏴서 처음 맞는 면을 찾습니다.
const raycaster = new THREE.Raycaster();                     // 광선을 쏘는 도구입니다.
raycaster.far = CONFIG.REACH_DISTANCE;                       // 이 거리보다 먼 블록은 맞지 않습니다.
const SCREEN_CENTER = new THREE.Vector2(0, 0);               // 화면 가운데 (-1~1 좌표에서 0, 0)
const targetOutline = new THREE.LineSegments(                // 조준한 블록에 그리는 검은 테두리입니다.
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), // 블록보다 아주 조금 크게 해서 면에 묻히지 않게 합니다.
  new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6 }) // 반투명 검은 선입니다.
);
targetOutline.visible = false;                               // 처음엔 숨깁니다.
scene.add(targetOutline);                                    // 무대에 넣습니다.

/**
 * (x, y, z) 블록을 바꾸고, 그 블록이 닿아 있는 청크 그림을 다시 만든다.
 * @param {number} x - 월드 x(정수)
 * @param {number} y - 월드 y(정수)
 * @param {number} z - 월드 z(정수)
 * @param {number} blockId - 바꿀 블록 번호 (0이면 지우기)
 * @returns {boolean} 바꿨으면 true
 */
// ===== 저장·불러오기 (localStorage) =====
// 세계 전체가 아니라 "사람이 바꾼 블록"만 저장합니다. 나머지는 시드로 언제든 똑같이 다시 만들 수 있기 때문입니다.
let saveTimer = null; // 저장 예약 타이머 번호입니다.

/**
 * 바꾼 블록을 localStorage에 저장한다. 모양: [[x, y, z, 블록번호], ...]
 */
function saveChangedBlocks() {
  saveTimer = null;                                             // 예약이 끝났습니다.
  const list = [];                                              // 저장할 목록입니다.
  changedBlocks.forEach((blockId, key) => list.push([...key.split(',').map(Number), blockId])); // "x,y,z" → [x, y, z, 번호]
  try {                                                         // 저장 공간이 꽉 찼거나 막혀 있어도 게임은 계속되게 합니다.
    if (list.length === 0) localStorage.removeItem(CONFIG.STORAGE_KEY);     // 바꾼 게 없으면 저장 칸을 비웁니다.
    else localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(list));    // 글자(JSON)로 바꿔 저장합니다.
  } catch (error) {                                             // 저장에 실패하면
    console.warn('블록을 저장하지 못했어요:', error);            // 이유만 남깁니다.
  }
}

/**
 * 저장을 조금 뒤로 예약한다. 연달아 블록을 바꾸면 마지막에 한 번만 저장된다.
 */
function scheduleSave() {
  clearTimeout(saveTimer);                                      // 앞 예약은 취소하고
  saveTimer = setTimeout(saveChangedBlocks, CONFIG.SAVE_DELAY * 1000); // 새로 예약합니다.
}

/**
 * 저장해 둔 바꾼 블록을 불러온다. 망가진 값이 있어도 게임이 멈추지 않게 확인하며 읽는다.
 * @returns {number} 불러온 블록 수
 */
function loadChangedBlocks() {
  try {                                                         // JSON이 깨졌거나 저장소를 못 쓰면 catch로 갑니다.
    const saved = JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEY) || '[]'); // 없으면 빈 목록입니다.
    if (!Array.isArray(saved)) return 0;                        // 목록 모양이 아니면 무시합니다.
    saved.forEach((item) => {                                   // 하나씩 확인하며 넣습니다.
      if (!Array.isArray(item) || item.length !== 4 || !item.every(Number.isInteger)) return; // 정수 4개가 아니면 건너뜁니다.
      const [x, y, z, blockId] = item;                          // 좌표와 블록 번호입니다.
      if (y < 0 || y >= CONFIG.WORLD_HEIGHT || blockId < 0 || blockId >= BLOCK_TYPES.length) return; // 범위를 벗어난 값은 건너뜁니다.
      changedBlocks.set(toBlockKey(x, y, z), blockId);          // 바꾼 블록 목록에 넣습니다.
    });
  } catch (error) {                                             // 읽기에 실패하면
    console.warn('저장된 블록을 불러오지 못해 새 세계로 시작해요:', error); // 이유만 남기고 새로 시작합니다.
    changedBlocks.clear();                                      // 반쯤 읽은 값은 비웁니다.
  }
  return changedBlocks.size;                                    // 불러온 수를 알려 줍니다.
}

/**
 * 세계를 처음 상태로 되돌린다. (R 두 번) 바꾼 블록과 저장을 지우고 청크를 새로 만든다.
 */
function resetWorld() {
  clearTimeout(saveTimer);                                      // 남은 저장 예약을 취소합니다.
  changedBlocks.clear();                                        // 바꾼 블록을 모두 잊고
  saveChangedBlocks();                                          // 저장 칸도 비웁니다.
  [...chunks.values()].forEach(removeChunk);                    // 지금 청크를 모두 정리합니다. (복사본으로 돌려야 지우면서 돌아도 안전)
  placePlayerAtSpawn();                                         // 시작 위치로 돌아갑니다.
  updateChunks(9);                                              // 주변 청크를 원래 지형으로 다시 만듭니다.
  showMessage('세계를 처음 상태로 되돌렸어요');                  // 알려 줍니다.
}

/**
 * R을 누르면 한 번은 확인 안내만, 정한 시간 안에 한 번 더 누르면 초기화한다.
 */
function handleResetKey() {
  const now = clock.elapsedTime;                                // 게임 시작 후 지난 시간(초)입니다.
  if (now - state.resetAskedAt <= CONFIG.RESET_CONFIRM_SECONDS) { // 조금 전에 한 번 눌렀으면
    state.resetAskedAt = -Infinity;                             // 확인 상태를 풀고
    resetWorld();                                               // 초기화합니다.
    return;                                                     //
  }
  state.resetAskedAt = now;                                     // 처음 누른 시각을 기억하고
  showMessage('R을 한 번 더 누르면 바꾼 블록이 모두 사라져요');   // 한 번 더 누르라고 알려 줍니다.
}

function setBlock(x, y, z, blockId) {
  if (y < 0 || y >= CONFIG.WORLD_HEIGHT) return false;          // 세계 높이 밖에는 놓을 수 없습니다.
  const coords = toChunkCoords(x, z);                           // 어느 청크인지 찾습니다.
  const chunk = chunks.get(coords.key);                         // 그 청크입니다.
  if (!chunk) return false;                                     // 만들어지지 않은 곳은 바꾸지 않습니다.
  chunk.blocks[getBlockIndex(coords.localX, y, coords.localZ)] = blockId; // 블록 번호를 바꿉니다.
  const blockKey = toBlockKey(x, y, z);                         // 바꾼 자리의 키입니다.
  if (blockId === getGeneratedBlock(x, y, z)) changedBlocks.delete(blockKey); // 원래 지형과 같아졌으면 기억할 필요가 없습니다.
  else changedBlocks.set(blockKey, blockId);                    // 다르면 바꾼 블록으로 기억합니다.
  scheduleSave();                                               // 조금 뒤에 저장합니다.
  const touchedKeys = new Set();                                // 다시 그릴 청크 목록입니다. (같은 청크를 두 번 그리지 않게 Set)
  for (const dx of [-1, 0, 1]) {                                // 바뀐 블록과 그 옆 칸이 속한 청크를 모두 모읍니다.
    for (const dz of [-1, 0, 1]) touchedKeys.add(toChunkCoords(x + dx, z + dz).key); // 청크 경계면 옆 청크도 면·그늘이 바뀌기 때문입니다.
  }
  touchedKeys.forEach((key) => {                                // 모은 청크마다
    const touchedChunk = chunks.get(key);                       // 청크를 꺼내서
    if (touchedChunk) buildChunkMesh(touchedChunk);             // 있으면 다시 그립니다.
  });
  return true;                                                  // 바꿨다고 알려 줍니다.
}

/**
 * 화면 가운데로 광선을 쏴서 조준한 블록과 맞은 면 방향을 찾는다.
 * @returns {{x:number, y:number, z:number, normal:THREE.Vector3}|null} 조준한 블록 (없으면 null)
 */
function findTargetBlock() {
  raycaster.setFromCamera(SCREEN_CENTER, camera);               // 카메라 위치에서 화면 가운데 방향으로 광선을 맞춥니다.
  const meshes = [];                                            // 광선이 맞을 수 있는 물체 목록입니다.
  chunks.forEach((chunk) => { if (chunk.mesh) meshes.push(chunk.mesh); }); // 청크 그림만 모읍니다.
  const hit = raycaster.intersectObjects(meshes, false)[0];     // 가장 가까이 맞은 것 하나입니다.
  if (!hit) return null;                                        // 아무것도 안 맞으면 없음입니다.
  const normal = hit.face.normal.clone();                       // 맞은 면이 바라보는 방향입니다. (예: 윗면이면 0,1,0)
  // NOTE: 맞은 점은 면 위에 있으므로, 면 방향 반대로 반 칸 들어가면 맞은 블록 안쪽이 됩니다.
  const inside = hit.point.clone().addScaledVector(normal, -0.5); // 맞은 블록 안쪽 점입니다.
  return { x: Math.floor(inside.x), y: Math.floor(inside.y), z: Math.floor(inside.z), normal }; // 블록 좌표(정수)로 바꿉니다.
}

/**
 * 블록 자리가 플레이어 몸과 겹치는지 확인한다. (내 몸 안에 블록을 놓아 끼이지 않게)
 * @returns {boolean} 겹치면 true
 */
function isInsidePlayer(x, y, z) {
  const half = CONFIG.PLAYER_WIDTH / 2;                         // 몸 폭의 절반입니다.
  const position = state.position;                              // 플레이어 발 위치입니다.
  const overlapX = x < position.x + half && x + 1 > position.x - half;             // 좌우로 겹치는지
  const overlapY = y < position.y + CONFIG.PLAYER_HEIGHT && y + 1 > position.y;    // 위아래로 겹치는지
  const overlapZ = z < position.z + half && z + 1 > position.z - half;             // 앞뒤로 겹치는지
  return overlapX && overlapY && overlapZ;                      // 세 방향 모두 겹쳐야 겹친 것입니다.
}

/**
 * 조준한 블록을 부순다. (좌클릭)
 */
function breakTargetBlock() {
  const target = state.target;                                  // 지금 조준한 블록입니다.
  if (!target) return;                                          // 조준한 블록이 없으면 아무것도 안 합니다.
  const brokenId = getBlock(target.x, target.y, target.z);      // 부수기 전에 무슨 블록이었는지 기억합니다. (조각 색)
  if (!setBlock(target.x, target.y, target.z, BLOCK_ID.air)) return; // 공기로 바꿔 지웁니다. 못 바꿨으면 조각도 안 튑니다.
  spawnBreakParticles(target.x, target.y, target.z, brokenId);  // 부순 자리에서 조각을 튀게 합니다.
}

// ===== 부서지는 조각(파티클) =====
const particles = [];                                           // 지금 날아다니는 조각 목록입니다.
// PERF: 조각 모양(상자)은 하나를 만들어 모든 조각이 같이 씁니다. 계속 쓰므로 지우지(dispose) 않습니다.
const particleGeometry = new THREE.BoxGeometry(CONFIG.PARTICLE_SIZE, CONFIG.PARTICLE_SIZE, CONFIG.PARTICLE_SIZE); // 작은 상자 모양입니다.

/**
 * 부순 블록 자리에서 블록 색 조각을 여러 개 튀게 한다.
 * @param {number} x - 부순 블록 x
 * @param {number} y - 부순 블록 y
 * @param {number} z - 부순 블록 z
 * @param {number} blockId - 부순 블록 번호 (색을 정한다)
 */
function spawnBreakParticles(x, y, z, blockId) {
  const baseColor = new THREE.Color(BLOCK_TYPES[blockId].color ?? 0xffffff); // 블록의 대표 색입니다.
  for (let i = 0; i < CONFIG.PARTICLE_COUNT; i++) {             // 정한 개수만큼
    const color = baseColor.clone().multiplyScalar(0.75 + Math.random() * 0.4); // 조각마다 밝기를 조금씩 다르게 해서 자연스럽게
    const material = new THREE.MeshLambertMaterial({ color });  // 조각 재질입니다. (조각이 사라질 때 같이 지웁니다)
    const mesh = new THREE.Mesh(particleGeometry, material);    // 조각 하나입니다.
    mesh.position.set(x + 0.2 + Math.random() * 0.6, y + 0.2 + Math.random() * 0.6, z + 0.2 + Math.random() * 0.6); // 블록 안 아무 곳에서 시작합니다.
    const velocity = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.4, Math.random() - 0.5); // 사방으로, 주로 위로
    velocity.multiplyScalar(CONFIG.PARTICLE_SPEED);             // 정한 빠르기로 튑니다.
    scene.add(mesh);                                            // 무대에 넣습니다.
    particles.push({ mesh, velocity, age: 0 });                 // 목록에 넣어 매 프레임 움직입니다.
  }
}

/**
 * 조각을 움직이고(중력·바닥), 수명이 다하면 무대에서 빼고 메모리를 푼다.
 * @param {number} dt - 흐른 시간(초)
 */
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {             // 뒤에서부터 돌아야 지우면서 돌아도 순서가 꼬이지 않습니다.
    const particle = particles[i];                              // 조각 하나입니다.
    particle.age += dt;                                         // 나이를 먹습니다.
    if (particle.age >= CONFIG.PARTICLE_LIFETIME) {             // 수명이 다했으면
      scene.remove(particle.mesh);                              // 무대에서 빼고
      particle.mesh.material.dispose();                         // 재질 메모리를 풉니다. (모양은 같이 쓰므로 그대로)
      particles.splice(i, 1);                                   // 목록에서 지웁니다.
      continue;                                                 // 다음 조각으로
    }
    particle.velocity.y -= CONFIG.GRAVITY * dt;                 // 중력으로 아래로 빨라집니다.
    particle.mesh.position.addScaledVector(particle.velocity, dt); // 속도 × 시간만큼 움직입니다.
    const { x, y, z } = particle.mesh.position;                 // 지금 위치입니다.
    if (getBlock(Math.floor(x), Math.floor(y - CONFIG.PARTICLE_SIZE / 2), Math.floor(z)) !== BLOCK_ID.air) { // 바닥 블록에 닿았으면
      particle.mesh.position.y = Math.floor(y - CONFIG.PARTICLE_SIZE / 2) + 1 + CONFIG.PARTICLE_SIZE / 2; // 바닥 위에 올려놓고
      particle.velocity.set(particle.velocity.x * 0.5, 0, particle.velocity.z * 0.5); // 멈추듯 느려집니다.
    }
    particle.mesh.scale.setScalar(1 - particle.age / CONFIG.PARTICLE_LIFETIME); // 점점 작아지며 사라집니다.
  }
}

/**
 * 조준한 면의 바깥쪽 칸에 블록을 놓는다. (우클릭)
 */
function placeBlockAtTarget() {
  const target = state.target;                                  // 지금 조준한 블록입니다.
  if (!target) return;                                          // 조준한 블록이 없으면 아무것도 안 합니다.
  const x = target.x + target.normal.x;                         // 맞은 면 방향으로 한 칸 바깥입니다.
  const y = target.y + target.normal.y;                         // (윗면이면 한 칸 위)
  const z = target.z + target.normal.z;                         // (옆면이면 그 옆 칸)
  if (getBlock(x, y, z) !== BLOCK_ID.air) return;               // 이미 블록이 있으면 놓지 않습니다.
  if (isInsidePlayer(x, y, z)) return;                          // 내 몸과 겹치면 놓지 않습니다.
  setBlock(x, y, z, BLOCK_ID[state.selectedBlock]);             // 고른 종류의 블록을 놓습니다.
}

/**
 * 마우스 버튼을 누르면 부수기(좌클릭) 또는 놓기(우클릭)를 한다.
 * @param {MouseEvent} event - 마우스 이벤트 (button 0 = 왼쪽, 2 = 오른쪽)
 */
function handleMouseDown(event) {
  if (!state.isPlaying) return;                                 // 게임 중이 아니면 무시합니다.
  if (event.button === 0) breakTargetBlock();                   // 왼쪽 버튼: 부수기
  if (event.button === 2) placeBlockAtTarget();                 // 오른쪽 버튼: 놓기
}

/**
 * 조준한 블록을 찾아 테두리를 옮긴다. (매 프레임)
 */
function updateTarget() {
  state.target = state.isPlaying ? findTargetBlock() : null;    // 게임 중일 때만 조준합니다.
  targetOutline.visible = state.target !== null;                // 조준한 블록이 있을 때만 테두리를 보입니다.
  if (state.target) targetOutline.position.set(state.target.x + 0.5, state.target.y + 0.5, state.target.z + 0.5); // 블록 가운데로 옮깁니다.
}

// ===== 10. 입력 처리 =====
/**
 * 화면을 클릭하면 마우스를 잠가(포인터 잠금) 게임을 시작한다.
 */
function handleStartClick() {
  try {
    const request = renderer.domElement.requestPointerLock(); // 마우스 커서를 숨기고 움직임만 받습니다.
    if (request && request.catch) request.catch(startWithoutPointerLock); // 최신 브라우저는 실패를 약속(Promise)으로 알려 줍니다.
  } catch (error) {
    startWithoutPointerLock(error); // 옛 브라우저는 바로 오류를 던질 수 있습니다.
  }
}

/**
 * 마우스 잠금을 못 쓰는 환경(일부 내장 브라우저 등)에서도 게임을 시작한다.
 * 이때는 커서가 보이고, 마우스를 움직인 만큼 시야가 돈다. Esc로 멈춘다.
 * @param {Error} error - 잠금 실패 이유
 */
function startWithoutPointerLock(error) {
  console.warn('마우스 잠금을 쓸 수 없어 잠금 없이 시작합니다:', error); // 조용히 삼키지 않고 이유를 남깁니다.
  state.isPointerFallback = true; // 잠금 없이 하는 중이라고 기억합니다.
  setPlaying(true);               // 게임을 시작합니다.
}

/**
 * 게임 진행/멈춤을 바꾸고 안내 화면을 맞춘다.
 * @param {boolean} isPlaying - 진행하면 true
 */
function setPlaying(isPlaying) {
  state.isPlaying = isPlaying;                                  // 진행 상태를 저장합니다.
  startScreen.classList.toggle('is-hidden', isPlaying || state.isGameOver); // 게임 중에는 안내 화면을 숨깁니다. [NEW] 게임 오버 때도 숨깁니다. (게임 오버 화면이 대신 나옴)
  if (!isPlaying) state.pressedKeys.clear();                    // 멈추면 눌린 키를 잊어서 혼자 걸어가지 않게 합니다.
}

/**
 * 마우스 잠금이 켜지거나 풀릴 때 게임 시작/멈춤을 바꾼다.
 */
function handlePointerLockChange() {
  state.isPointerFallback = false;                                // 잠금이 실제로 바뀌었으니 정상 방식입니다.
  setPlaying(document.pointerLockElement === renderer.domElement); // 우리 화면이 잠겼으면 게임 중입니다.
}

/**
 * 마우스 움직임만큼 시야를 돌린다.
 * @param {MouseEvent} event - 마우스 이동 이벤트 (movementX/Y = 이번에 움직인 픽셀)
 */
function handleMouseMove(event) {
  if (!state.isPlaying) return;                                  // 게임 중이 아니면 무시합니다.
  state.yaw -= event.movementX * CONFIG.MOUSE_SENSITIVITY;       // 오른쪽으로 움직이면 오른쪽으로 돕니다.
  state.pitch -= event.movementY * CONFIG.MOUSE_SENSITIVITY;     // 위로 움직이면 위를 봅니다.
  const PITCH_LIMIT = Math.PI / 2 - 0.01;                        // 바로 위·아래(90도)에서 살짝 모자라게 막습니다. (뒤집힘 방지)
  state.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, state.pitch)); // 범위를 넘지 않게 자릅니다.
}

/**
 * 인벤토리 칸을 고르고 화면 표시(빨간 테두리)를 맞춘다.
 * @param {number} slotIndex - 고를 칸 번호 (0~3)
 */
function selectInventorySlot(slotIndex) {
  const slotCount = CONFIG.INVENTORY_BLOCKS.length;                   // 칸 수입니다.
  state.selectedSlot = (slotIndex + slotCount) % slotCount;           // 범위를 넘으면 반대쪽 끝으로 돌아갑니다. (휠로 돌릴 때)
  state.selectedBlock = CONFIG.INVENTORY_BLOCKS[state.selectedSlot]; // 그 칸의 블록 종류를 놓을 블록으로 정합니다.
  inventorySlots.forEach((slot, index) => {                           // 칸마다
    const isSelected = index === state.selectedSlot;                  // 고른 칸인지
    slot.classList.toggle('is-selected', isSelected);                 // 고른 칸에만 빨간 테두리를 붙입니다.
    slot.setAttribute('aria-current', isSelected ? 'true' : 'false'); // 화면 읽기 프로그램에도 알려 줍니다.
  });
  selectedBlockName.textContent = inventorySlots[state.selectedSlot].dataset.label; // 고른 블록 이름을 보여 주고
  selectedBlockName.classList.remove('is-showing');                   // 효과를 처음부터 다시 시작하려고 뺐다가
  void selectedBlockName.offsetWidth;                                 // (브라우저에 한 번 그리게 해서 애니메이션을 다시 켭니다)
  selectedBlockName.classList.add('is-showing');                      // 다시 붙입니다. → 잠깐 보였다가 사라짐
}

/**
 * 마우스 휠로 인벤토리 칸을 하나씩 옮긴다.
 * @param {WheelEvent} event - 휠 이벤트 (deltaY가 +면 아래로 굴림)
 */
function handleWheel(event) {
  if (!state.isPlaying) return;                                       // 게임 중일 때만
  selectInventorySlot(state.selectedSlot + (event.deltaY > 0 ? 1 : -1)); // 아래로 굴리면 다음 칸, 위로 굴리면 이전 칸
}

/**
 * 키를 누르면 목록에 넣고, 숫자키·R 같은 한 번 누름 키를 처리한다.
 * @param {KeyboardEvent} event - 키보드 이벤트
 */
function handleKeyDown(event) {
  if (state.isGameOver) {                                       // [NEW] 게임 오버 화면에서는
    if (event.code === 'Enter') restartGame();                  // [NEW] Enter로도 다시 시작할 수 있고
    return;                                                     // [NEW] 다른 키는 무시합니다.
  }
  if (event.code === 'Escape' && state.isPointerFallback) setPlaying(false); // 잠금 없이 하는 중이면 Esc로 직접 멈춥니다.
  state.pressedKeys.add(event.code); // event.code는 자판 위치 이름입니다. (한/영 상태와 상관없이 'KeyW')
  const slotNumber = Number(event.code.replace('Digit', ''));   // 'Digit1' → 1 (숫자키가 아니면 NaN)
  if (slotNumber >= 1 && slotNumber <= CONFIG.INVENTORY_BLOCKS.length) selectInventorySlot(slotNumber - 1); // 숫자키 1~4로 칸을 고릅니다.
  if (event.code === 'KeyR' && state.isPlaying && !event.repeat) handleResetKey(); // R: 초기화 (두 번 눌러야 함, 꾹 눌러 반복되는 건 무시)
}

/**
 * 키를 떼면 목록에서 뺀다.
 * @param {KeyboardEvent} event - 키보드 이벤트
 */
function handleKeyUp(event) {
  state.pressedKeys.delete(event.code); // 뗀 키를 지웁니다.
}

/**
 * 창 크기가 바뀌면 카메라 비율과 그림판 크기를 맞춘다.
 */
function handleResize() {
  camera.aspect = window.innerWidth / window.innerHeight; // 새 화면 비율입니다.
  camera.updateProjectionMatrix();                        // 비율을 바꾼 뒤에는 꼭 다시 계산해야 합니다.
  renderer.setSize(window.innerWidth, window.innerHeight); // 그림판 크기도 맞춥니다.
}

startScreen.addEventListener('click', handleStartClick);                  // 안내 화면을 누르면 시작합니다.
gameOverScreen.addEventListener('click', restartGame);                    // [NEW] 게임 오버 화면을 누르면 다시 시작합니다.
document.addEventListener('mousedown', handleMouseDown);                  // 마우스 버튼(부수기·놓기)을 받습니다.
document.addEventListener('contextmenu', (event) => event.preventDefault()); // 우클릭해도 브라우저 메뉴가 뜨지 않게 막습니다.
document.addEventListener('pointerlockchange', handlePointerLockChange);  // 잠금 상태가 바뀌면 알려 줍니다.
document.addEventListener('mousemove', handleMouseMove);                  // 마우스 움직임을 받습니다.
document.addEventListener('keydown', handleKeyDown);                      // 키 누름을 받습니다.
document.addEventListener('keyup', handleKeyUp);                          // 키 뗌을 받습니다.
document.addEventListener('wheel', handleWheel);                          // 마우스 휠로 칸을 바꿉니다.
window.addEventListener('resize', handleResize);                          // 창 크기 변경을 받습니다.
window.addEventListener('pagehide', () => { if (saveTimer) saveChangedBlocks(); }); // 저장 예약이 남은 채로 창을 닫아도 바로 저장합니다.

// ===== 11. 갱신 (매 프레임 상태를 바꾼다) =====
/**
 * WASD 입력으로 이번 프레임에 움직일 방향(길이 1 이하)을 구한다.
 * @returns {THREE.Vector3} 바라보는 방향 기준으로 돌린 수평 이동 방향
 */
function getMoveDirection() {
  const direction = new THREE.Vector3(0, 0, 0);           // 처음엔 움직이지 않습니다.
  if (state.pressedKeys.has('KeyW')) direction.z -= 1;    // W: 앞 (Three.js에서 앞은 -z)
  if (state.pressedKeys.has('KeyS')) direction.z += 1;    // S: 뒤
  if (state.pressedKeys.has('KeyA')) direction.x -= 1;    // A: 왼쪽
  if (state.pressedKeys.has('KeyD')) direction.x += 1;    // D: 오른쪽
  if (direction.lengthSq() > 0) direction.normalize();    // 대각선이 더 빠르지 않게 길이를 1로 맞춥니다.
  direction.applyAxisAngle(new THREE.Vector3(0, 1, 0), state.yaw); // 내가 바라보는 쪽으로 돌립니다.
  return direction;                                        // 이동 방향을 돌려줍니다.
}

/**
 * 발 위치가 position인 몸(상자)이 블록과 겹치는지 확인한다.
 * @param {THREE.Vector3} position - 확인할 발 위치
 * @param {number} width - 몸 폭(블록)
 * @param {number} height - 키(블록)
 * @returns {boolean} 블록과 겹치면 true
 */
function isBodyBlocked(position, width, height) {
  const EDGE = 0.001;                                           // 딱 맞닿은 면은 겹친 것으로 보지 않게 아주 조금 줄입니다.
  const half = width / 2;                                       // 몸 폭의 절반입니다.
  const minX = Math.floor(position.x - half + EDGE);            // 몸이 걸친 가장 왼쪽 블록 x
  const maxX = Math.floor(position.x + half - EDGE);            // 가장 오른쪽 블록 x
  const minY = Math.floor(position.y + EDGE);                   // 발이 있는 블록 y
  const maxY = Math.floor(position.y + height - EDGE);          // 머리가 있는 블록 y
  const minZ = Math.floor(position.z - half + EDGE);            // 가장 앞쪽 블록 z
  const maxZ = Math.floor(position.z + half - EDGE);            // 가장 뒤쪽 블록 z
  for (let x = minX; x <= maxX; x++) {                          // 몸이 걸친 블록을 모두 봅니다.
    for (let y = minY; y <= maxY; y++) {                        // 발부터 머리까지
      for (let z = minZ; z <= maxZ; z++) {                      // 앞부터 뒤까지
        if (getBlock(x, y, z) !== BLOCK_ID.air) return true;    // 하나라도 블록이면 막힌 것입니다.
      }
    }
  }
  return false;                                                 // 모두 공기면 지나갈 수 있습니다.
}

/**
 * 몸을 한 축(x, y, z 중 하나)으로 움직이고, 블록에 막히면 그 축 이동을 멈춘다.
 * 축을 하나씩 따로 움직여야 벽에 비스듬히 부딪혀도 벽을 따라 미끄러지듯 걸을 수 있다.
 * @param {object} body - 움직일 몸 { position, velocityY, isOnGround, width, height }
 * @param {'x'|'y'|'z'} axis - 움직일 축
 * @param {number} distance - 움직일 거리(블록, 부호 포함)
 */
function moveBodyAlongAxis(body, axis, distance) {
  const steps = Math.max(1, Math.ceil(Math.abs(distance) / CONFIG.MOVE_STEP)); // 잘게 나눌 횟수입니다. (빨리 떨어져도 뚫지 않게)
  const stepDistance = distance / steps;                                       // 한 번에 움직일 거리입니다.
  for (let i = 0; i < steps; i++) {                                            // 나눈 만큼 반복합니다.
    body.position[axis] += stepDistance;                                       // 일단 움직여 봅니다.
    if (!isBodyBlocked(body.position, body.width, body.height)) continue;      // 안 막혔으면 계속 갑니다.
    body.position[axis] -= stepDistance;                                       // 막혔으면 되돌립니다.
    snapBodyToBlockFace(body, axis, stepDistance);                             // 막은 블록 면에 몸을 딱 붙입니다. (틈이 남지 않게)
    if (axis === 'y') {                                                        // 위아래로 막혔을 때
      if (stepDistance < 0) body.isOnGround = true;                            // 떨어지다 막혔으면 땅 위에 선 것입니다.
      body.velocityY = 0;                                                      // 천장이나 바닥에 막히면 위아래 속도를 없앱니다.
    }
    return;                                                                    // 이 축 이동은 여기서 끝입니다.
  }
}

/**
 * 막힌 쪽 블록 면에 몸을 딱 붙인다. 잘게 나눈 한 걸음을 통째로 되돌리면 벽·바닥과 최대 한 걸음만큼 틈이 생기기 때문이다.
 * @param {object} body - 몸 { position, width, height }
 * @param {'x'|'y'|'z'} axis - 막힌 축
 * @param {number} stepDistance - 막힌 한 걸음 거리(부호로 방향을 안다)
 */
function snapBodyToBlockFace(body, axis, stepDistance) {
  const EDGE = 0.001;                                                // 면에 닿기만 하고 파고들지 않게 남기는 아주 작은 틈입니다.
  const before = body.position[axis];                                // 붙이기 전 위치입니다. (실패하면 되돌리려고)
  const half = body.width / 2;                                       // 몸 폭의 절반입니다.
  const low = axis === 'y' ? 0 : half;                               // 위치에서 몸 아래쪽(뒤쪽) 끝까지 거리입니다. (y는 발이 기준)
  const high = axis === 'y' ? body.height : half;                    // 위치에서 몸 위쪽(앞쪽) 끝까지 거리입니다.
  if (stepDistance > 0) {                                            // +방향으로 막혔으면 (오른쪽·위·뒤)
    body.position[axis] = Math.floor(before + stepDistance + high) - high - EDGE; // 막은 블록의 앞면에 몸 끝을 맞춥니다.
  } else {                                                           // -방향으로 막혔으면 (왼쪽·아래·앞)
    body.position[axis] = Math.floor(before + stepDistance - low) + 1 + low + EDGE; // 막은 블록의 뒷면(윗면)에 몸 끝을 맞춥니다.
  }
  if (isBodyBlocked(body.position, body.width, body.height)) body.position[axis] = before; // 붙인 자리가 막혀 있으면 원래대로 둡니다.
}

/**
 * 중력과 충돌을 적용해 몸을 움직인다. (플레이어와 나중에 좀비가 같이 쓴다)
 * @param {object} body - 움직일 몸 { position, velocityY, isOnGround, width, height }
 * @param {THREE.Vector3} horizontalMove - 이번 프레임 수평 이동 거리(블록)
 * @param {number} dt - 흐른 시간(초)
 */
function moveBodyWithPhysics(body, horizontalMove, dt) {
  body.velocityY = Math.max(body.velocityY - CONFIG.GRAVITY * dt, -CONFIG.MAX_FALL_SPEED); // 중력만큼 아래로 빨라집니다. (최대 속도까지)
  body.isOnGround = false;                                     // 이번 프레임에 땅에 닿는지 새로 확인합니다.
  moveBodyAlongAxis(body, 'x', horizontalMove.x);              // 좌우로 움직입니다.
  moveBodyAlongAxis(body, 'z', horizontalMove.z);              // 앞뒤로 움직입니다.
  moveBodyAlongAxis(body, 'y', body.velocityY * dt);           // 위아래로 움직입니다. (속도 × 시간)
}

/**
 * 플레이어 위치를 갱신한다. (이동·점프·중력·충돌)
 * @param {number} dt - 지난 프레임부터 흐른 시간(초)
 */
function updatePlayer(dt) {
  if (!state.isPlaying) return;                            // 멈춘 동안에는 움직이지 않습니다.
  state.surviveTime += dt;                                 // [NEW] 버틴 시간을 셉니다.
  if (state.pressedKeys.has('Space') && state.isOnGround) state.velocityY = CONFIG.JUMP_POWER; // 땅에 있을 때만 점프합니다. (공중에서는 다시 못 뜀)
  const move = getMoveDirection().multiplyScalar(CONFIG.PLAYER_SPEED * dt); // 속도 × 시간 = 이번 프레임 수평 이동 거리입니다.
  const body = { position: state.position, velocityY: state.velocityY, isOnGround: state.isOnGround, width: CONFIG.PLAYER_WIDTH, height: CONFIG.PLAYER_HEIGHT }; // 물리 계산용 몸 정보입니다.
  moveBodyWithPhysics(body, move, dt);                     // 중력과 충돌을 적용해 움직입니다.
  state.velocityY = body.velocityY;                        // 계산한 속도를 저장합니다.
  state.isOnGround = body.isOnGround;                      // 땅에 닿았는지 저장합니다.
  if (state.position.y < CONFIG.FALL_LIMIT_Y) placePlayerAtSpawn(); // 세계 밖으로 떨어지면 시작 위치로 돌아갑니다.
}

// ===== 좀비 =====
// 상자 몇 개로 만든 단순한 사람 모양입니다. (다른 게임의 캐릭터 그림을 쓰지 않고 색만 직접 정함)
// PERF: 모양(geometry)과 재질(material)은 한 번만 만들어 모든 좀비가 같이 씁니다. 좀비는 지우지 않고 자리만 옮기므로 dispose도 필요 없습니다.
const ZOMBIE_LOOK = {                                                          // 좀비 몸 부분별 크기와 색입니다.
  skin: new THREE.MeshLambertMaterial({ color: 0x7d9a6a }),                    // 잿빛 도는 초록 피부
  shirt: new THREE.MeshLambertMaterial({ color: 0x6b4f3a }),                   // 낡은 갈색 웃옷
  pants: new THREE.MeshLambertMaterial({ color: 0x3b3f4a }),                   // 짙은 회색 바지
  eye: new THREE.MeshBasicMaterial({ color: 0xffd23a }),                       // 밤에도 보이게 빛나는 노란 눈 (빛 영향을 안 받는 재질)
  head: new THREE.BoxGeometry(0.5, 0.5, 0.5),                                  // 머리 상자
  body: new THREE.BoxGeometry(0.5, 0.7, 0.28),                                 // 몸통 상자
  limb: new THREE.BoxGeometry(0.22, 0.7, 0.22),                                // 팔·다리 상자 (같은 모양을 같이 씀)
  eyeBox: new THREE.BoxGeometry(0.1, 0.07, 0.02),                              // 눈 상자
};

/**
 * 팔·다리처럼 위쪽 끝(어깨·엉덩이)을 축으로 흔들리는 부분을 만든다.
 * @param {THREE.Material} material - 색(재질)
 * @param {number} x - 축의 좌우 위치
 * @param {number} y - 축의 높이
 * @returns {THREE.Group} 돌리면 위쪽 끝을 중심으로 흔들리는 묶음
 */
function createSwingingLimb(material, x, y) {
  const pivot = new THREE.Group();                                             // 돌리는 축(어깨·엉덩이)입니다.
  pivot.position.set(x, y, 0);                                                 // 축 위치입니다.
  const limb = new THREE.Mesh(ZOMBIE_LOOK.limb, material);                     // 팔·다리 상자입니다.
  limb.position.y = -0.35;                                                     // 축 아래로 늘어뜨립니다. (길이 0.7의 절반)
  pivot.add(limb);                                                             // 축에 붙입니다.
  return pivot;                                                                // 만든 묶음을 돌려줍니다.
}

/**
 * 좀비 한 마리를 만든다. (모양 + 물리용 몸 정보)
 * @returns {object} 좀비 { group, position, velocityY, isOnGround, width, height, walkTime, legs, arms }
 */
function createZombie() {
  const group = new THREE.Group();                                             // 좀비 전체를 묶는 그룹입니다. (발 위치가 원점)
  const leftLeg = createSwingingLimb(ZOMBIE_LOOK.pants, -0.13, 0.7);           // 왼다리
  const rightLeg = createSwingingLimb(ZOMBIE_LOOK.pants, 0.13, 0.7);           // 오른다리
  const body = new THREE.Mesh(ZOMBIE_LOOK.body, ZOMBIE_LOOK.shirt);            // 몸통
  body.position.y = 1.05;                                                      // 다리 위에 올립니다.
  const head = new THREE.Mesh(ZOMBIE_LOOK.head, ZOMBIE_LOOK.skin);             // 머리
  head.position.y = 1.65;                                                      // 몸통 위에 올립니다. (키 약 1.9)
  const leftArm = createSwingingLimb(ZOMBIE_LOOK.skin, -0.36, 1.35);          // 왼팔 (피부색: 소매 없는 팔)
  const rightArm = createSwingingLimb(ZOMBIE_LOOK.skin, 0.36, 1.35);          // 오른팔
  [-0.11, 0.11].forEach((eyeX) => {                                            // 눈 두 개
    const eye = new THREE.Mesh(ZOMBIE_LOOK.eyeBox, ZOMBIE_LOOK.eye);           // 눈 상자
    eye.position.set(eyeX, 1.7, 0.26);                                         // 머리 앞면(+z)에 붙입니다.
    group.add(eye);                                                            // 그룹에 넣습니다.
  });
  group.add(leftLeg, rightLeg, body, head, leftArm, rightArm);                 // 부분을 모두 묶습니다.
  scene.add(group);                                                            // 무대에 넣습니다.
  return {                                                                     // 물리 계산에 쓰는 몸 정보도 함께 돌려줍니다.
    group, position: group.position, velocityY: 0, isOnGround: false,          // position은 그룹 위치를 그대로 씁니다. (따로 맞출 필요 없음)
    width: CONFIG.PLAYER_WIDTH, height: CONFIG.PLAYER_HEIGHT,                  // 충돌 크기는 플레이어와 같습니다.
    walkTime: 0, legs: [leftLeg, rightLeg], arms: [leftArm, rightArm],         // 걷는 동작용 값입니다.
  };
}

/**
 * (x, z) 기둥에서 가장 위 블록 바로 위 높이를 찾는다. (사람이 쌓은 블록도 반영)
 * @returns {number} 서 있을 수 있는 높이(발 위치)
 */
function findSurfaceY(x, z) {
  for (let y = CONFIG.WORLD_HEIGHT - 1; y >= 0; y--) {                         // 위에서부터 내려오며
    if (getBlock(x, y, z) !== BLOCK_ID.air) return y + 1;                     // 처음 만나는 블록 바로 위입니다.
  }
  return 0;                                                                    // 블록이 없으면 바닥입니다.
}

/**
 * 좀비를 플레이어 주변 아무 곳(정한 거리 사이)의 땅 위에 놓는다.
 * @param {object} zombie - 옮길 좀비
 */
function placeZombieNearPlayer(zombie) {
  const angle = Math.random() * Math.PI * 2;                                   // 아무 방향
  const distance = CONFIG.ZOMBIE_SPAWN_MIN + Math.random() * (CONFIG.ZOMBIE_SPAWN_MAX - CONFIG.ZOMBIE_SPAWN_MIN); // 정한 거리 사이 아무 거리
  const x = Math.floor(state.position.x + Math.sin(angle) * distance);        // 그 방향·거리의 블록 x
  const z = Math.floor(state.position.z + Math.cos(angle) * distance);        // 블록 z
  zombie.position.set(x + 0.5, findSurfaceY(x, z), z + 0.5);                   // 그 칸 가운데, 땅 위에 세웁니다.
  zombie.velocityY = 0;                                                        // 떨어지던 속도를 없앱니다.
}

const zombies = [];                                                            // 좀비 목록입니다.

/**
 * 정한 수만큼 좀비를 만들어 플레이어 주변에 놓는다.
 */
function spawnZombies() {
  for (let i = 0; i < CONFIG.ZOMBIE_COUNT; i++) {                              // 정한 수만큼
    const zombie = createZombie();                                             // 만들고
    placeZombieNearPlayer(zombie);                                             // 주변에 놓은 뒤
    zombies.push(zombie);                                                      // 목록에 넣습니다.
  }
}

/**
 * 좀비가 플레이어를 향해 걸어오게 한다. (중력·충돌은 플레이어와 같은 함수)
 * @param {number} dt - 흐른 시간(초)
 */
function updateZombies(dt) {
  if (!state.isPlaying) return;                                                // 멈춘 동안에는 좀비도 멈춥니다.
  zombies.forEach((zombie) => {                                                // 좀비마다
    const toPlayer = new THREE.Vector3(state.position.x - zombie.position.x, 0, state.position.z - zombie.position.z); // 플레이어 쪽 수평 방향입니다.
    const distance = toPlayer.length();                                        // 플레이어까지 수평 거리입니다.
    if (distance > CONFIG.ZOMBIE_DESPAWN_DISTANCE || zombie.position.y < CONFIG.FALL_LIMIT_Y) { // 너무 멀어졌거나 세계 밖으로 떨어졌으면
      placeZombieNearPlayer(zombie);                                           // 플레이어 근처로 다시 데려옵니다.
      return;                                                                  // 이번 프레임은 여기까지입니다.
    }
    if (isBodyBlocked(zombie.position, zombie.width, zombie.height)) zombie.position.y = Math.floor(zombie.position.y) + 1; // 누가 좀비 몸 안에 블록을 놓았으면 위로 빼 줍니다. (끼임 방지)
    const isMoving = distance > CONFIG.ZOMBIE_STOP_DISTANCE;                   // 아직 멀면 걸어옵니다.
    const move = isMoving ? toPlayer.normalize().multiplyScalar(CONFIG.ZOMBIE_SPEED * dt) : new THREE.Vector3(); // 이번 프레임 이동 거리입니다.
    const before = zombie.position.clone();                                    // 움직이기 전 위치입니다. (막혔는지 보려고)
    moveBodyWithPhysics(zombie, move, dt);                                     // 중력·충돌을 적용해 움직입니다.
    const moved = Math.hypot(zombie.position.x - before.x, zombie.position.z - before.z); // 실제로 수평으로 움직인 거리입니다.
    if (isMoving && zombie.isOnGround && moved < move.length() * 0.5) zombie.velocityY = CONFIG.JUMP_POWER; // 벽에 막혔으면 점프합니다. (1칸 턱은 넘어옴)
    if (isMoving) zombie.group.rotation.y = Math.atan2(move.x, move.z);        // 걷는 방향을 바라봅니다. (모델 앞이 +z)
    const hitDistance = Math.hypot(state.position.x - zombie.position.x, state.position.z - zombie.position.z); // [NEW] 움직인 뒤 플레이어와의 수평 거리입니다.
    const heightGap = Math.abs(state.position.y - zombie.position.y);         // [NEW] 높이 차이입니다. (높은 곳에 올라가 있으면 안 닿음)
    if (hitDistance < CONFIG.ZOMBIE_HIT_DISTANCE && heightGap < 1.5) damagePlayer(zombie); // [NEW] 가까이 닿았으면 체력이 줄어듭니다.
    zombie.walkTime += isMoving ? dt : 0;                                      // 걷는 동안만 동작 시간이 흐릅니다.
    const swing = isMoving ? Math.sin(zombie.walkTime * 8) * 0.6 : 0;         // 다리를 앞뒤로 흔드는 각도입니다.
    zombie.legs[0].rotation.x = swing;                                         // 왼다리
    zombie.legs[1].rotation.x = -swing;                                        // 오른다리는 반대로
    zombie.arms[0].rotation.x = -Math.PI / 2.3 + swing * 0.15;                 // 팔은 앞으로 내민 자세에서 조금씩 흔들립니다.
    zombie.arms[1].rotation.x = -Math.PI / 2.3 - swing * 0.15;                 // 반대 팔은 반대로
  });
}

// ===== [NEW] 체력과 게임 오버 =====
/**
 * [NEW] 체력바 길이·숫자·경고 표시를 지금 체력에 맞춘다.
 */
function updateHealthBar() {
  const ratio = state.health / CONFIG.MAX_HEALTH;                              // [NEW] 남은 체력 비율 (0~1)입니다.
  healthFill.style.width = `${ratio * 100}%`;                                  // [NEW] 비율만큼 빨간 막대를 채웁니다.
  healthText.textContent = String(state.health);                               // [NEW] 숫자로도 보여 줍니다.
  healthBar.setAttribute('aria-valuenow', String(state.health));               // [NEW] 화면 읽기 프로그램에도 알려 줍니다.
  healthBar.classList.toggle('is-low', ratio > 0 && ratio <= CONFIG.LOW_HEALTH_RATIO); // [NEW] 얼마 안 남았으면 깜빡이며 경고합니다.
}

/**
 * [NEW] 좀비에게 맞았을 때: 무적 시간이 아니면 체력을 줄이고, 뒤로 밀려나고, 0이면 게임 오버.
 * @param {object} zombie - 때린 좀비 (밀려날 방향을 정한다)
 */
function damagePlayer(zombie) {
  if (state.isGameOver || clock.elapsedTime < state.invincibleUntil) return;   // [NEW] 이미 끝났거나 무적 시간이면 무시합니다.
  state.health = Math.max(0, state.health - CONFIG.ZOMBIE_DAMAGE);             // [NEW] 체력을 줄입니다. (0 아래로는 안 내려감)
  state.invincibleUntil = clock.elapsedTime + CONFIG.INVINCIBLE_SECONDS;       // [NEW] 잠깐 무적이 됩니다.
  updateHealthBar();                                                           // [NEW] 체력바를 맞춥니다.
  damageFlash.classList.remove('is-hit');                                      // [NEW] 붉은 번쩍임을 처음부터 다시 하려고 뺐다가
  void damageFlash.offsetWidth;                                                // [NEW] (브라우저에 한 번 그리게 해서 애니메이션을 다시 켭니다)
  damageFlash.classList.add('is-hit');                                         // [NEW] 다시 붙입니다.
  const away = new THREE.Vector3(state.position.x - zombie.position.x, 0, state.position.z - zombie.position.z); // [NEW] 좀비 반대쪽 방향입니다.
  if (away.lengthSq() < 0.0001) away.set(0, 0, 1);                             // [NEW] 완전히 겹쳤으면 아무 쪽으로나 밉니다.
  away.normalize().multiplyScalar(CONFIG.KNOCKBACK_DISTANCE);                  // [NEW] 정한 거리만큼
  const body = { position: state.position, velocityY: state.velocityY, isOnGround: state.isOnGround, width: CONFIG.PLAYER_WIDTH, height: CONFIG.PLAYER_HEIGHT }; // [NEW] 충돌 계산용 몸 정보입니다.
  moveBodyAlongAxis(body, 'x', away.x);                                        // [NEW] 벽을 뚫지 않게 충돌을 확인하며 밀려납니다.
  moveBodyAlongAxis(body, 'z', away.z);                                        // [NEW]
  state.velocityY = Math.max(state.velocityY, CONFIG.KNOCKBACK_HOP);          // [NEW] 살짝 튀어 오릅니다.
  if (state.health === 0) showGameOver();                                      // [NEW] 체력이 다 떨어지면 게임 오버입니다.
}

/**
 * [NEW] 버틴 시간(초)을 "1분 23초" 같은 글로 바꾼다.
 */
function formatSurviveTime(seconds) {
  const minutes = Math.floor(seconds / 60);                                    // [NEW] 분
  const rest = Math.floor(seconds % 60);                                       // [NEW] 남은 초
  return minutes > 0 ? `${minutes}분 ${rest}초` : `${rest}초`;                 // [NEW] 1분이 안 되면 초만
}

/**
 * [NEW] 게임 오버: 게임을 멈추고 안내 화면을 띄운다.
 */
function showGameOver() {
  state.isGameOver = true;                                                     // [NEW] 끝났다고 기억합니다. (setPlaying보다 먼저: 시작 화면 대신 게임 오버 화면)
  gameOverDetail.textContent = `버틴 시간 ${formatSurviveTime(state.surviveTime)}`; // [NEW] 이번 판 기록을 보여 줍니다.
  gameOverScreen.classList.remove('is-hidden');                                // [NEW] 게임 오버 화면을 보입니다.
  setPlaying(false);                                                           // [NEW] 게임을 멈춥니다.
  if (document.pointerLockElement) document.exitPointerLock();                 // [NEW] 마우스 잠금을 풀어 화면을 누를 수 있게 합니다.
}

/**
 * [NEW] 다시 시작: 체력을 채우고 시작 위치로 돌아가 좀비도 새로 풀어 놓는다. (쌓은 블록은 그대로)
 */
function restartGame() {
  state.isGameOver = false;                                                    // [NEW] 게임 오버를 풉니다.
  state.health = CONFIG.MAX_HEALTH;                                            // [NEW] 체력을 가득 채웁니다.
  state.invincibleUntil = clock.elapsedTime + CONFIG.INVINCIBLE_SECONDS;       // [NEW] 시작하자마자 맞지 않게 잠깐 무적
  state.surviveTime = 0;                                                       // [NEW] 버틴 시간을 처음부터 셉니다.
  updateHealthBar();                                                           // [NEW] 체력바를 맞춥니다.
  gameOverScreen.classList.add('is-hidden');                                   // [NEW] 게임 오버 화면을 숨깁니다.
  placePlayerAtSpawn();                                                        // [NEW] 시작 위치로 돌아갑니다.
  zombies.forEach(placeZombieNearPlayer);                                      // [NEW] 좀비도 다시 멀리 놓습니다.
  handleStartClick();                                                          // [NEW] 시작 화면을 누른 것처럼 게임을 이어 갑니다. (클릭이라 마우스 잠금도 됨)
}

/**
 * 카메라를 플레이어 눈 위치와 시야 각도에 맞춘다.
 */
function updateCamera() {
  camera.position.set(state.position.x, state.position.y + CONFIG.EYE_HEIGHT, state.position.z); // 발 위치 + 눈 높이입니다.
  camera.rotation.set(state.pitch, state.yaw, 0); // 위아래(x축), 좌우(y축) 회전을 적용합니다.
}

// ===== 12. 게임 루프 (입력 → 갱신 → 그리기) =====
const clock = new THREE.Clock(); // 프레임 사이 시간을 재는 시계입니다.

/**
 * 매 프레임 불리는 메인 루프. 입력은 이벤트로 이미 받아 두었으므로 갱신 → 그리기 순서로 진행한다.
 */
function gameLoop() {
  const dt = Math.min(clock.getDelta(), CONFIG.MAX_DT); // 지난 프레임부터 흐른 시간(초)입니다. 너무 크면 자릅니다.
  updatePlayer(dt);                                     // 갱신: 플레이어를 움직입니다.
  updateCamera();                                       // 갱신: 카메라를 맞춥니다.
  updateChunks();                                       // 갱신: 주변 청크를 만들고 먼 청크를 정리합니다.
  updateTarget();                                       // 갱신: 조준한 블록을 찾습니다. (카메라를 옮긴 뒤에 해야 정확)
  updateParticles(dt);                                  // 갱신: 부서진 조각을 움직이고 정리합니다.
  updateZombies(dt);                                    // 갱신: 좀비가 다가옵니다.
  renderer.render(scene, camera);                       // 그리기: 무대를 카메라로 찍어 화면에 그립니다.
}

// ===== 13. 시작 =====
loadBlockTextures();                    // 블록 텍스처를 불러옵니다. (다 올 때까지는 기본 색)
const loadedCount = loadChangedBlocks(); // 저장해 둔 블록을 먼저 불러옵니다. (청크를 만들 때 덮어써야 하므로 청크보다 먼저)
placePlayerAtSpawn();                   // 땅 위에서 시작합니다.
updateChunks(9);                        // 시작 위치 바로 주변 청크(약 3×3)는 먼저 만들어 둡니다. 나머지는 게임하며 조금씩 만듭니다.
spawnZombies();                         // 좀비를 주변에 풀어 놓습니다.
renderer.setAnimationLoop(gameLoop);    // 화면이 다시 그려질 때마다(보통 1초에 60번) gameLoop를 부릅니다.
if (loadedCount > 0) showMessage(`저장된 블록 ${loadedCount}개를 불러왔어요`); // 이어서 하는 중이라고 알려 줍니다.
// NOTE: F12 콘솔에서 game.state 처럼 지금 상태를 들여다보는 용도입니다. (모듈 안 변수는 원래 콘솔에서 안 보임)
window.game = { state, CONFIG, chunks, changedBlocks, particles, zombies, getBlock, setBlock, getTerrainHeight, tick: gameLoop }; // 좀비 목록(zombies)도 열어 둡니다.
