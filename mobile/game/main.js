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
  SKY_COLOR: 0x8ecbff,      // 하늘색 (맑은 낮 하늘)
  CHUNK_SIZE: 16,           // [NEW] 한 청크(땅 조각)의 가로·세로 블록 수
  WORLD_HEIGHT: 48,         // [NEW] 세계의 최대 높이(블록). 산 위에 쌓을 공간까지 생각한 값
  WORLD_RADIUS_CHUNKS: 2,   // [NEW] 처음에 만들 청크 범위. 2면 가운데 기준 5×5 청크(80×80 블록)
  MIN_TERRAIN_HEIGHT: 4,    // [NEW] 가장 낮은 계곡 바닥 높이(블록)
  MAX_TERRAIN_HEIGHT: 24,   // [NEW] 가장 높은 산꼭대기 높이(블록)
  TERRAIN_SCALE: 0.018,     // [NEW] 지형 무늬 크기. 작을수록 산이 넓고 완만해진다
  MOUNTAIN_SHARPNESS: 1.6,  // [NEW] 1보다 크면 계곡은 넓게, 산은 뾰족하게 만든다
  WORLD_SEED: 20221033,     // [NEW] 지형을 정하는 씨앗 숫자. 같은 숫자면 항상 같은 지형이 나온다
  FLY_SPEED: 5,             // [NEW] 스페이스·Shift로 위아래로 나는 속도 (Part 4에서 중력이 생기기 전까지)
  MAX_DT: 0.1,              // 한 프레임 최대 시간(초). 탭을 오래 비웠다 돌아와도 순간이동하지 않게 막는다
};

// ===== 3. 게임 상태 (바뀌는 값은 여기에 모은다) =====
const state = {
  isPlaying: false,                       // 게임이 진행 중인지 (마우스가 잠겼는지)
  isPointerFallback: false,               // 마우스 잠금을 못 써서 잠금 없이 하는 중인지
  yaw: 0,                                 // 좌우로 돌아간 각도(라디안)
  pitch: 0,                               // 위아래로 숙인 각도(라디안)
  position: new THREE.Vector3(0, 0, 0),   // 플레이어 발 위치 (x 좌우, y 높이, z 앞뒤)
  pressedKeys: new Set(),                 // 지금 눌려 있는 키 목록
};

// ===== 4. 화면 준비 =====
const container = document.getElementById('game-container'); // 3D 화면을 넣을 상자입니다.
const startScreen = document.getElementById('start-screen');   // 시작 안내 화면입니다.

const scene = new THREE.Scene();                         // 3D 물체를 모아 두는 무대입니다.
scene.background = new THREE.Color(CONFIG.SKY_COLOR);    // 무대 배경을 하늘색으로 칠합니다.

// 원근 카메라: 시야각 75도, 화면 비율, 가까운/먼 그리기 한계
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.rotation.order = 'YXZ'; // NOTE: 좌우(Y)를 먼저, 위아래(X)를 나중에 돌려야 시야가 비스듬히 기울지 않는다

const renderer = new THREE.WebGLRenderer({ antialias: true });  // 그림을 그려 주는 도구입니다. 계단 현상을 줄입니다.
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));   // 고해상도 화면 대응 (2배까지만: 너무 크면 느려짐)
renderer.setSize(window.innerWidth, window.innerHeight);       // 창 크기만큼 그립니다.
container.appendChild(renderer.domElement);                     // 그림판(canvas)을 화면에 붙입니다.

// 빛: 하늘·땅에서 오는 은은한 빛 + 해처럼 한 방향에서 오는 빛
const skyLight = new THREE.HemisphereLight(0xffffff, 0x5a6b4a, 0.9); // 위는 흰빛, 아래는 풀빛이 섞인 반사광입니다.
scene.add(skyLight);                                                 // 무대에 넣습니다.
const sunLight = new THREE.DirectionalLight(0xffffff, 1.0);          // 햇빛처럼 한 방향에서 오는 빛입니다.
sunLight.position.set(50, 100, 30);                                  // 오른쪽 위에서 비춥니다.
scene.add(sunLight);                                                 // 무대에 넣습니다.

// ===== 5. 블록 종류 =====
// [NEW] 블록 번호(배열 위치)와 이름·색입니다. 0번은 빈칸(공기)입니다.
// [NEW] 숫자로 저장하면 메모리를 적게 쓰므로(Uint8Array) 세계 안에서는 번호로, 사람이 볼 때는 이름(key)으로 씁니다.
const BLOCK_TYPES = [
  { key: 'air' },                                                      // [NEW] 0: 빈칸
  { key: 'grass', color: 0x5fa83a, faces: { top: 'grass-top', side: 'grass-side', bottom: 'dirt' } }, // [NEW] 1: 잔디
  { key: 'dirt',  color: 0x8b5a2b, faces: { top: 'dirt', side: 'dirt', bottom: 'dirt' } },             // [NEW] 2: 흙
  { key: 'stone', color: 0x8a8a8a, faces: { top: 'stone', side: 'stone', bottom: 'stone' } },          // [NEW] 3: 돌
];
const BLOCK_ID = {};                                                   // [NEW] 이름으로 번호를 찾는 표입니다. 예: BLOCK_ID.grass → 1
BLOCK_TYPES.forEach((type, id) => { BLOCK_ID[type.key] = id; });     // [NEW] 표를 채웁니다.

// [NEW] 텍스처 칸(아틀라스 한 칸)마다 기본 색입니다. Part 5 전까지는 이 색만 칠합니다.
const TEXTURE_TILES = [
  { name: 'grass-top',  fallbackColor: '#5fa83a' }, // [NEW] 잔디 윗면
  { name: 'grass-side', fallbackColor: '#7d5a36' }, // [NEW] 잔디 옆면 (흙색)
  { name: 'dirt',       fallbackColor: '#8b5a2b' }, // [NEW] 흙
  { name: 'stone',      fallbackColor: '#8a8a8a' }, // [NEW] 돌
];
const TILE_INDEX = {};                                                  // [NEW] 칸 이름 → 몇 번째 칸인지
TEXTURE_TILES.forEach((tile, index) => { TILE_INDEX[tile.name] = index; }); // [NEW] 표를 채웁니다.
const TILE_SIZE_PX = 16;                                                // [NEW] 텍스처 한 칸 크기(픽셀)

// ===== 6. 지형 노이즈 (심플렉스 노이즈) =====
// [NEW] 노이즈: 가까운 곳끼리는 비슷하고 먼 곳은 달라지는 "자연스러운 무작위" 값(-1~1)입니다. 산과 계곡 높이에 씁니다.

/**
 * [NEW] 씨앗 숫자로 항상 같은 순서의 무작위 수(0~1)를 만드는 함수를 돌려준다. (mulberry32 방식)
 * @param {number} seed - 씨앗 숫자
 * @returns {function(): number} 부를 때마다 0 이상 1 미만의 수를 주는 함수
 */
function createRandom(seed) {
  let value = seed >>> 0;                                // [NEW] 32비트 양의 정수로 바꿉니다.
  return function random() {
    value = (value + 0x6d2b79f5) >>> 0;                  // [NEW] 값을 한 걸음 옮깁니다.
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);        // [NEW] 비트를 섞습니다.
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);   // [NEW] 한 번 더 섞습니다.
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;            // [NEW] 0~1 사이로 바꿔 돌려줍니다.
  };
}

/**
 * [NEW] 2D 심플렉스 노이즈 함수를 만든다. 씨앗이 같으면 같은 지형이 나온다.
 * @param {number} seed - 씨앗 숫자
 * @returns {function(number, number): number} (x, y)를 넣으면 -1~1 값을 주는 함수
 */
function createNoise2D(seed) {
  const random = createRandom(seed);                     // [NEW] 섞을 때 쓸 무작위 함수입니다.
  const shuffled = new Uint8Array(256);                  // [NEW] 0~255를 섞어 둘 표입니다.
  for (let i = 0; i < 256; i++) shuffled[i] = i;         // [NEW] 0, 1, 2, … 255를 넣습니다.
  for (let i = 255; i > 0; i--) {                        // [NEW] 뒤에서부터 하나씩 무작위 자리와 바꿉니다. (피셔-예이츠 섞기)
    const j = Math.floor(random() * (i + 1));            // [NEW] 바꿀 자리입니다.
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; // [NEW] 두 값을 바꿉니다.
  }
  const perm = new Uint8Array(512);                      // [NEW] 범위를 넘지 않게 두 번 이어 붙인 표입니다.
  for (let i = 0; i < 512; i++) perm[i] = shuffled[i & 255]; // [NEW] 표를 채웁니다.
  const GRADIENTS = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]; // [NEW] 꼭짓점마다 고를 기울기 8가지입니다.
  const SKEW = 0.5 * (Math.sqrt(3) - 1);                 // [NEW] 정사각형 격자를 삼각형 격자로 비트는 값입니다.
  const UNSKEW = (3 - Math.sqrt(3)) / 6;                 // [NEW] 다시 되돌리는 값입니다.

  /** [NEW] 삼각형 꼭짓점 하나가 이 점에 주는 영향(값)을 구한다. */
  function getCornerValue(gradientIndex, dx, dy) {
    const falloff = 0.5 - dx * dx - dy * dy;             // [NEW] 꼭짓점에서 멀수록 작아지고, 일정 거리 밖이면 0 이하입니다.
    if (falloff <= 0) return 0;                          // [NEW] 너무 멀면 영향이 없습니다.
    const gradient = GRADIENTS[gradientIndex % 8];       // [NEW] 이 꼭짓점의 기울기입니다.
    return falloff ** 4 * (gradient[0] * dx + gradient[1] * dy); // [NEW] 거리 감쇠 × 기울기 방향 값입니다.
  }

  return function noise2D(x, y) {
    const skew = (x + y) * SKEW;                         // [NEW] 비튼 좌표로 바꿉니다.
    const cellX = Math.floor(x + skew);                  // [NEW] 이 점이 들어 있는 칸의 x 번호입니다.
    const cellY = Math.floor(y + skew);                  // [NEW] 칸의 y 번호입니다.
    const unskew = (cellX + cellY) * UNSKEW;             // [NEW] 칸의 시작점을 원래 좌표로 되돌릴 값입니다.
    const dx0 = x - (cellX - unskew);                    // [NEW] 첫 꼭짓점에서 이 점까지 x 거리입니다.
    const dy0 = y - (cellY - unskew);                    // [NEW] 첫 꼭짓점에서 이 점까지 y 거리입니다.
    const stepX = dx0 > dy0 ? 1 : 0;                     // [NEW] 칸 안의 두 삼각형 중 어느 쪽인지 정합니다.
    const stepY = dx0 > dy0 ? 0 : 1;                     // [NEW] (위 삼각형이면 y 먼저)
    const dx1 = dx0 - stepX + UNSKEW;                    // [NEW] 둘째 꼭짓점까지 x 거리입니다.
    const dy1 = dy0 - stepY + UNSKEW;                    // [NEW] 둘째 꼭짓점까지 y 거리입니다.
    const dx2 = dx0 - 1 + 2 * UNSKEW;                    // [NEW] 셋째 꼭짓점까지 x 거리입니다.
    const dy2 = dy0 - 1 + 2 * UNSKEW;                    // [NEW] 셋째 꼭짓점까지 y 거리입니다.
    const ix = cellX & 255;                              // [NEW] 표 범위(0~255)로 자릅니다.
    const iy = cellY & 255;                              // [NEW] 표 범위로 자릅니다.
    const total =
      getCornerValue(perm[ix + perm[iy]], dx0, dy0) +                    // [NEW] 첫 꼭짓점 영향
      getCornerValue(perm[ix + stepX + perm[iy + stepY]], dx1, dy1) +    // [NEW] 둘째 꼭짓점 영향
      getCornerValue(perm[ix + 1 + perm[iy + 1]], dx2, dy2);             // [NEW] 셋째 꼭짓점 영향
    return 70 * total;                                   // [NEW] 대략 -1~1 범위가 되도록 키웁니다.
  };
}

const terrainNoise = createNoise2D(CONFIG.WORLD_SEED);  // [NEW] 이 세계의 지형 노이즈입니다.

/**
 * [NEW] (x, z) 위치의 땅 높이(맨 위 블록의 y)를 구한다.
 * 큰 무늬 + 중간 무늬 + 작은 무늬를 겹쳐(옥타브) 산·언덕·울퉁불퉁함을 함께 만든다.
 * @param {number} x - 월드 x 좌표(블록)
 * @param {number} z - 월드 z 좌표(블록)
 * @returns {number} 땅 높이(정수)
 */
function getTerrainHeight(x, z) {
  const scale = CONFIG.TERRAIN_SCALE;                                  // [NEW] 기본 무늬 크기입니다.
  const large = terrainNoise(x * scale, z * scale);                    // [NEW] 큰 산맥 모양입니다.
  const medium = terrainNoise(x * scale * 2.3, z * scale * 2.3) * 0.5; // [NEW] 중간 크기 언덕입니다. (영향 절반)
  const small = terrainNoise(x * scale * 5.1, z * scale * 5.1) * 0.2;  // [NEW] 작은 울퉁불퉁함입니다. (영향 작게)
  const combined = (large + medium + small) / 1.7;                     // [NEW] 합친 값을 대략 -1~1로 맞춥니다.
  const normalized = Math.min(1, Math.max(0, (combined + 1) / 2));     // [NEW] 0~1 범위로 바꿉니다.
  const shaped = normalized ** CONFIG.MOUNTAIN_SHARPNESS;              // [NEW] 제곱해서 계곡은 넓고 산은 뾰족하게 만듭니다.
  const range = CONFIG.MAX_TERRAIN_HEIGHT - CONFIG.MIN_TERRAIN_HEIGHT; // [NEW] 높이 차이입니다.
  return Math.floor(CONFIG.MIN_TERRAIN_HEIGHT + shaped * range);       // [NEW] 실제 블록 높이로 바꿉니다.
}

/**
 * [NEW] 노이즈 규칙대로 (x, y, z)에 원래 있어야 할 블록 번호를 구한다. (사람이 바꾸기 전 모습)
 * @returns {number} 블록 번호
 */
function getGeneratedBlock(x, y, z) {
  const height = getTerrainHeight(x, z);              // [NEW] 이 기둥의 땅 높이입니다.
  if (y > height) return BLOCK_ID.air;                // [NEW] 땅보다 위는 공기입니다.
  if (y === height) return BLOCK_ID.grass;            // [NEW] 맨 위는 잔디입니다.
  return BLOCK_ID.dirt;                               // [NEW] 그 아래는 흙입니다.
}

// ===== 7. 세계(청크) 데이터 =====
// [NEW] 블록 수천 개를 하나씩 물체로 만들면 매우 느리므로, 16×16 기둥 묶음(청크)마다 숫자 배열에 담습니다.
const chunks = new Map(); // [NEW] 청크 키("cx,cz") → 청크 정보 { cx, cz, blocks, mesh }

/**
 * [NEW] 월드 좌표를 청크 번호와 청크 안 좌표로 바꾼다. (좌표 변환은 이 함수 하나로만 한다)
 * @param {number} x - 월드 x(정수)
 * @param {number} z - 월드 z(정수)
 * @returns {{cx:number, cz:number, localX:number, localZ:number, key:string}}
 */
function toChunkCoords(x, z) {
  const size = CONFIG.CHUNK_SIZE;                     // [NEW] 청크 크기입니다.
  const cx = Math.floor(x / size);                    // [NEW] 몇 번째 청크인지 (음수 좌표도 맞게 floor 사용)
  const cz = Math.floor(z / size);                    // [NEW] z 방향 청크 번호입니다.
  const localX = x - cx * size;                       // [NEW] 청크 안에서의 x (0~15)
  const localZ = z - cz * size;                       // [NEW] 청크 안에서의 z (0~15)
  return { cx, cz, localX, localZ, key: `${cx},${cz}` }; // [NEW] 청크 키는 "cx,cz" 문자열입니다.
}

/**
 * [NEW] 청크 배열 안에서 (localX, y, localZ) 블록이 몇 번째 칸인지 구한다.
 */
function getBlockIndex(localX, y, localZ) {
  const size = CONFIG.CHUNK_SIZE;                     // [NEW] 청크 크기입니다.
  return localX + localZ * size + y * size * size;    // [NEW] 한 층(16×16)씩 쌓인 순서입니다.
}

/**
 * [NEW] 월드 좌표 (x, y, z)의 블록 번호를 구한다. 아직 없는 청크는 노이즈 규칙으로 계산한다.
 * @returns {number} 블록 번호 (0이면 공기)
 */
function getBlock(x, y, z) {
  if (y < 0 || y >= CONFIG.WORLD_HEIGHT) return BLOCK_ID.air;   // [NEW] 세계 높이 밖은 공기입니다.
  const coords = toChunkCoords(x, z);                           // [NEW] 어느 청크인지 찾습니다.
  const chunk = chunks.get(coords.key);                         // [NEW] 그 청크를 꺼냅니다.
  if (!chunk) return getGeneratedBlock(x, y, z);                // [NEW] 아직 안 만든 청크면 원래 지형으로 답합니다.
  return chunk.blocks[getBlockIndex(coords.localX, y, coords.localZ)]; // [NEW] 저장된 블록 번호입니다.
}

/**
 * [NEW] 청크 하나의 블록 데이터를 노이즈로 채워 만든다. (그림은 따로 buildChunkMesh가 만든다)
 * @returns {object} 만든 청크
 */
function createChunk(cx, cz) {
  const size = CONFIG.CHUNK_SIZE;                                            // [NEW] 청크 크기입니다.
  const blocks = new Uint8Array(size * size * CONFIG.WORLD_HEIGHT);          // [NEW] 칸마다 블록 번호 1바이트(0~255)입니다.
  for (let localZ = 0; localZ < size; localZ++) {                            // [NEW] 앞뒤로 한 줄씩
    for (let localX = 0; localX < size; localX++) {                          // [NEW] 좌우로 한 칸씩
      const worldX = cx * size + localX;                                     // [NEW] 월드 x 좌표입니다.
      const worldZ = cz * size + localZ;                                     // [NEW] 월드 z 좌표입니다.
      const height = getTerrainHeight(worldX, worldZ);                       // [NEW] 이 기둥 높이는 한 번만 계산합니다. (PERF)
      for (let y = 0; y <= height; y++) {                                    // [NEW] 바닥부터 땅 높이까지
        blocks[getBlockIndex(localX, y, localZ)] = getGeneratedBlock(worldX, y, worldZ); // [NEW] 블록을 채웁니다.
      }
    }
  }
  const chunk = { cx, cz, blocks, mesh: null };                              // [NEW] 청크 정보입니다. 그림(mesh)은 아직 없습니다.
  chunks.set(`${cx},${cz}`, chunk);                                          // [NEW] 목록에 넣습니다.
  return chunk;                                                              // [NEW] 만든 청크를 돌려줍니다.
}

// ===== 8. 블록 그리기 (청크 메시) =====
// [NEW] 텍스처 아틀라스: 블록 텍스처 여러 장을 한 장의 그림에 나란히 붙인 것입니다. 재질을 하나만 써서 빠릅니다.
const atlasCanvas = document.createElement('canvas');                 // [NEW] 아틀라스를 그릴 그림판입니다.
atlasCanvas.width = TILE_SIZE_PX * TEXTURE_TILES.length;              // [NEW] 칸 수만큼 가로로 깁니다.
atlasCanvas.height = TILE_SIZE_PX;                                    // [NEW] 세로는 한 칸입니다.
const atlasContext = atlasCanvas.getContext('2d');                    // [NEW] 그림판에 그리는 도구입니다.
TEXTURE_TILES.forEach((tile, index) => {                              // [NEW] 칸마다
  atlasContext.fillStyle = tile.fallbackColor;                        // [NEW] 기본 색으로
  atlasContext.fillRect(index * TILE_SIZE_PX, 0, TILE_SIZE_PX, TILE_SIZE_PX); // [NEW] 칸을 칠합니다.
});
const atlasTexture = new THREE.CanvasTexture(atlasCanvas);           // [NEW] 그림판을 3D 텍스처로 씁니다.
atlasTexture.magFilter = THREE.NearestFilter;                         // [NEW] 확대할 때 흐리지 않고 픽셀을 또렷하게 둡니다.
atlasTexture.minFilter = THREE.NearestFilter;                         // [NEW] 축소할 때도 또렷하게 둡니다.
atlasTexture.colorSpace = THREE.SRGBColorSpace;                       // [NEW] 그림 색이 원래대로 보이게 합니다.
const blockMaterial = new THREE.MeshLambertMaterial({ map: atlasTexture, vertexColors: true }); // [NEW] 모든 블록이 같이 쓰는 재질입니다. (꼭짓점 색 = 그늘)

// [NEW] 정육면체 6면: 바깥 방향(dir)과 꼭짓점 4개(pos)·텍스처 좌표(uv). 바깥에서 볼 때 반시계 순서라 앞면으로 보입니다.
const CUBE_FACES = [
  { side: 'side',   dir: [-1, 0, 0], corners: [[0, 1, 0, 0, 1], [0, 0, 0, 0, 0], [0, 1, 1, 1, 1], [0, 0, 1, 1, 0]] }, // [NEW] 왼쪽 면 (x-)
  { side: 'side',   dir: [1, 0, 0],  corners: [[1, 1, 1, 0, 1], [1, 0, 1, 0, 0], [1, 1, 0, 1, 1], [1, 0, 0, 1, 0]] }, // [NEW] 오른쪽 면 (x+)
  { side: 'bottom', dir: [0, -1, 0], corners: [[1, 0, 1, 1, 0], [0, 0, 1, 0, 0], [1, 0, 0, 1, 1], [0, 0, 0, 0, 1]] }, // [NEW] 아랫면 (y-)
  { side: 'top',    dir: [0, 1, 0],  corners: [[0, 1, 1, 1, 1], [1, 1, 1, 0, 1], [0, 1, 0, 1, 0], [1, 1, 0, 0, 0]] }, // [NEW] 윗면 (y+)
  { side: 'side',   dir: [0, 0, -1], corners: [[1, 0, 0, 0, 0], [0, 0, 0, 1, 0], [1, 1, 0, 0, 1], [0, 1, 0, 1, 1]] }, // [NEW] 뒷면 (z-)
  { side: 'side',   dir: [0, 0, 1],  corners: [[0, 0, 1, 0, 0], [1, 0, 1, 1, 0], [0, 1, 1, 0, 1], [1, 1, 1, 1, 1]] }, // [NEW] 앞면 (z+)
];
const AO_BRIGHTNESS = [0.45, 0.65, 0.82, 1.0]; // [NEW] 구석 그늘(앰비언트 오클루전) 밝기. 주변이 막힐수록(0) 어둡다

/**
 * [NEW] 블록 면의 한 꼭짓점이 구석에 얼마나 묻혀 있는지(0~3)를 구한다. 0이면 가장 어둡다.
 * 꼭짓점 옆 두 칸과 대각선 한 칸에 블록이 있는지를 본다.
 */
function getVertexAmbientOcclusion(x, y, z, face, corner) {
  const offsets = [corner[0] * 2 - 1, corner[1] * 2 - 1, corner[2] * 2 - 1]; // [NEW] 꼭짓점이 있는 쪽(-1 또는 +1)입니다.
  const axes = [0, 1, 2].filter((axis) => face.dir[axis] === 0);           // [NEW] 면과 나란한 두 축입니다.
  const base = [x + face.dir[0], y + face.dir[1], z + face.dir[2]];         // [NEW] 면 바로 바깥 칸입니다.
  const sideA = base.slice(); sideA[axes[0]] += offsets[axes[0]];           // [NEW] 첫 번째 옆 칸입니다.
  const sideB = base.slice(); sideB[axes[1]] += offsets[axes[1]];           // [NEW] 두 번째 옆 칸입니다.
  const cornerCell = sideA.slice(); cornerCell[axes[1]] += offsets[axes[1]]; // [NEW] 대각선 칸입니다.
  const hasA = getBlock(sideA[0], sideA[1], sideA[2]) !== BLOCK_ID.air ? 1 : 0;   // [NEW] 옆 칸 A가 막혔는지
  const hasB = getBlock(sideB[0], sideB[1], sideB[2]) !== BLOCK_ID.air ? 1 : 0;   // [NEW] 옆 칸 B가 막혔는지
  if (hasA && hasB) return 0;                                                       // [NEW] 양옆이 다 막히면 가장 어둡습니다.
  const hasCorner = getBlock(cornerCell[0], cornerCell[1], cornerCell[2]) !== BLOCK_ID.air ? 1 : 0; // [NEW] 대각선이 막혔는지
  return 3 - (hasA + hasB + hasCorner);                                             // [NEW] 막힌 칸이 많을수록 작은 수입니다.
}

/**
 * [NEW] 청크의 보이는 면만 모아 하나의 메시(그림)로 만든다.
 * PERF: 블록마다 물체를 만들지 않고 청크 하나를 물체 하나로 합친다. 다른 블록에 가려진 면은 아예 만들지 않는다.
 * @param {object} chunk - 그릴 청크
 */
function buildChunkMesh(chunk) {
  const size = CONFIG.CHUNK_SIZE;                     // [NEW] 청크 크기입니다.
  const positions = [];                               // [NEW] 꼭짓점 위치 목록입니다.
  const normals = [];                                 // [NEW] 면이 바라보는 방향(빛 계산용)입니다.
  const uvs = [];                                     // [NEW] 텍스처 좌표입니다.
  const colors = [];                                  // [NEW] 꼭짓점 밝기(구석 그늘)입니다.
  const indices = [];                                 // [NEW] 꼭짓점 4개로 삼각형 2개를 만드는 순서입니다.
  const tileWidth = 1 / TEXTURE_TILES.length;         // [NEW] 아틀라스에서 한 칸의 가로 비율입니다.
  const insetU = 0.5 / atlasCanvas.width;             // [NEW] 칸 경계의 옆 칸 색이 번지지 않게 가로로 반 픽셀 안쪽만 씁니다.
  const insetV = 0.5 / atlasCanvas.height;            // [NEW] 세로도 반 픽셀 안쪽만 씁니다.
  for (let y = 0; y < CONFIG.WORLD_HEIGHT; y++) {                         // [NEW] 아래층부터
    for (let localZ = 0; localZ < size; localZ++) {                       // [NEW] 앞뒤로
      for (let localX = 0; localX < size; localX++) {                     // [NEW] 좌우로
        const blockId = chunk.blocks[getBlockIndex(localX, y, localZ)];   // [NEW] 이 칸의 블록입니다.
        if (blockId === BLOCK_ID.air) continue;                           // [NEW] 공기는 그리지 않습니다.
        const worldX = chunk.cx * size + localX;                          // [NEW] 월드 x입니다.
        const worldZ = chunk.cz * size + localZ;                          // [NEW] 월드 z입니다.
        for (const face of CUBE_FACES) {                                  // [NEW] 6면을 하나씩 봅니다.
          const neighbor = getBlock(worldX + face.dir[0], y + face.dir[1], worldZ + face.dir[2]); // [NEW] 면 바깥 칸입니다.
          if (neighbor !== BLOCK_ID.air) continue;                        // [NEW] 바깥이 막혀 있으면 안 보이므로 건너뜁니다.
          const tileName = BLOCK_TYPES[blockId].faces[face.side];         // [NEW] 이 면에 쓸 텍스처 칸 이름입니다.
          const tileLeft = TILE_INDEX[tileName] * tileWidth;              // [NEW] 그 칸의 왼쪽 끝 위치입니다.
          const firstVertex = positions.length / 3;                       // [NEW] 이번 면 첫 꼭짓점 번호입니다.
          for (const corner of face.corners) {                            // [NEW] 꼭짓점 4개를
            positions.push(localX + corner[0], y + corner[1], localZ + corner[2]); // [NEW] 위치를 넣습니다.
            normals.push(face.dir[0], face.dir[1], face.dir[2]);           // [NEW] 방향을 넣습니다.
            const u = tileLeft + insetU + corner[3] * (tileWidth - insetU * 2); // [NEW] 가로 텍스처 좌표입니다.
            const v = insetV + corner[4] * (1 - insetV * 2);                     // [NEW] 세로 텍스처 좌표입니다.
            uvs.push(u, v);                                                // [NEW] 텍스처 좌표를 넣습니다.
            const brightness = AO_BRIGHTNESS[getVertexAmbientOcclusion(worldX, y, worldZ, face, corner)]; // [NEW] 구석 그늘 밝기입니다.
            colors.push(brightness, brightness, brightness);              // [NEW] 밝기를 색으로 넣습니다.
          }
          indices.push(firstVertex, firstVertex + 1, firstVertex + 2, firstVertex + 2, firstVertex + 1, firstVertex + 3); // [NEW] 삼각형 2개입니다.
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();                                       // [NEW] 빈 모양을 만듭니다.
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); // [NEW] 위치를 넣습니다.
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));     // [NEW] 방향을 넣습니다.
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));             // [NEW] 텍스처 좌표를 넣습니다.
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));       // [NEW] 밝기를 넣습니다.
  geometry.setIndex(indices);                                                        // [NEW] 삼각형 순서를 넣습니다.
  if (chunk.mesh) {                                                                  // [NEW] 예전 그림이 있으면
    chunk.mesh.geometry.dispose();                                                   // [NEW] 예전 모양의 메모리를 풀고
    chunk.mesh.geometry = geometry;                                                  // [NEW] 새 모양으로 바꿉니다.
    return;                                                                          // [NEW] 물체는 그대로 씁니다.
  }
  chunk.mesh = new THREE.Mesh(geometry, blockMaterial);                              // [NEW] 처음이면 물체를 만들고
  chunk.mesh.position.set(chunk.cx * size, 0, chunk.cz * size);                      // [NEW] 청크 자리로 옮긴 뒤
  scene.add(chunk.mesh);                                                             // [NEW] 무대에 넣습니다.
}

/**
 * [NEW] 처음 시작할 때 가운데 주변 청크를 만들고 그린다.
 */
function createWorld() {
  const radius = CONFIG.WORLD_RADIUS_CHUNKS;                            // [NEW] 만들 범위입니다.
  for (let cz = -radius; cz <= radius; cz++) {                          // [NEW] 앞뒤 청크
    for (let cx = -radius; cx <= radius; cx++) createChunk(cx, cz);     // [NEW] 좌우 청크를 데이터로 만듭니다.
  }
  chunks.forEach((chunk) => buildChunkMesh(chunk));                     // [NEW] 데이터를 다 만든 뒤에 그립니다. (이웃 칸을 봐야 하므로)
}

/**
 * [NEW] 시작 위치를 가운데 땅 위로 정한다.
 */
function placePlayerAtSpawn() {
  state.position.set(0.5, getTerrainHeight(0, 0) + 1, 0.5); // [NEW] (0, 0) 블록 가운데, 땅 바로 위입니다.
}

// ===== 9. 입력 처리 =====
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
  startScreen.classList.toggle('is-hidden', isPlaying);        // 게임 중에는 안내 화면을 숨깁니다.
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
 * 키를 누르면 목록에 넣는다.
 * @param {KeyboardEvent} event - 키보드 이벤트
 */
function handleKeyDown(event) {
  if (event.code === 'Escape' && state.isPointerFallback) setPlaying(false); // 잠금 없이 하는 중이면 Esc로 직접 멈춥니다.
  state.pressedKeys.add(event.code); // event.code는 자판 위치 이름입니다. (한/영 상태와 상관없이 'KeyW')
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
document.addEventListener('pointerlockchange', handlePointerLockChange);  // 잠금 상태가 바뀌면 알려 줍니다.
document.addEventListener('mousemove', handleMouseMove);                  // 마우스 움직임을 받습니다.
document.addEventListener('keydown', handleKeyDown);                      // 키 누름을 받습니다.
document.addEventListener('keyup', handleKeyUp);                          // 키 뗌을 받습니다.
window.addEventListener('resize', handleResize);                          // 창 크기 변경을 받습니다.

// ===== 10. 갱신 (매 프레임 상태를 바꾼다) =====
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
 * 플레이어 위치와 카메라를 갱신한다.
 * @param {number} dt - 지난 프레임부터 흐른 시간(초)
 */
function updatePlayer(dt) {
  if (!state.isPlaying) return;                            // 멈춘 동안에는 움직이지 않습니다.
  const direction = getMoveDirection();                    // 이번 프레임 이동 방향입니다.
  state.position.addScaledVector(direction, CONFIG.PLAYER_SPEED * dt); // 속도 × 시간만큼 움직입니다. (dt를 곱해 컴퓨터 성능과 무관)
  if (state.pressedKeys.has('Space')) state.position.y += CONFIG.FLY_SPEED * dt;     // [NEW] 스페이스: 위로 날기 (Part 4 전까지)
  if (state.pressedKeys.has('ShiftLeft')) state.position.y -= CONFIG.FLY_SPEED * dt; // [NEW] 왼쪽 Shift: 아래로 내려가기
}

/**
 * 카메라를 플레이어 눈 위치와 시야 각도에 맞춘다.
 */
function updateCamera() {
  camera.position.set(state.position.x, state.position.y + CONFIG.EYE_HEIGHT, state.position.z); // 발 위치 + 눈 높이입니다.
  camera.rotation.set(state.pitch, state.yaw, 0); // 위아래(x축), 좌우(y축) 회전을 적용합니다.
}

// ===== 11. 게임 루프 (입력 → 갱신 → 그리기) =====
const clock = new THREE.Clock(); // 프레임 사이 시간을 재는 시계입니다.

/**
 * 매 프레임 불리는 메인 루프. 입력은 이벤트로 이미 받아 두었으므로 갱신 → 그리기 순서로 진행한다.
 */
function gameLoop() {
  const dt = Math.min(clock.getDelta(), CONFIG.MAX_DT); // 지난 프레임부터 흐른 시간(초)입니다. 너무 크면 자릅니다.
  updatePlayer(dt);                                     // 갱신: 플레이어를 움직입니다.
  updateCamera();                                       // 갱신: 카메라를 맞춥니다.
  renderer.render(scene, camera);                       // 그리기: 무대를 카메라로 찍어 화면에 그립니다.
}

// ===== 12. 시작 =====
createWorld();                          // [NEW] 산과 계곡이 있는 블록 세계를 만듭니다. (예전 평지 대신)
placePlayerAtSpawn();                   // [NEW] 땅 위에서 시작합니다.
renderer.setAnimationLoop(gameLoop);    // 화면이 다시 그려질 때마다(보통 1초에 60번) gameLoop를 부릅니다.
window.game = { state, CONFIG, chunks, getBlock, getTerrainHeight, tick: gameLoop }; // [NEW] 확인용으로 세계 정보도 엽니다.        // NOTE: F12 콘솔에서 game.state 로 지금 상태를 들여다보는 용도입니다. (모듈 안 변수는 원래 콘솔에서 안 보임)
