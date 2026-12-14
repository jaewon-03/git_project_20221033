/**
 * blocks.js
 * 역할: 블록 종류(번호·이름·색·면 그림·성질)와 텍스처 아틀라스(그림 모음판)를 만든다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.

// 블록 번호(배열 위치)와 이름·색·성질입니다. 0번은 빈칸(공기)입니다.
// 숫자로 저장하면 메모리를 적게 쓰므로(Uint8Array) 세계 안에서는 번호로, 사람이 볼 때는 이름(key)으로 씁니다.
// NOTE: 저장된 세계가 깨지지 않게 예전 번호(0~6)는 그대로 두고 새 블록은 뒤에 붙입니다.
// [NEW] 성질: solid(부딪힘) / opaque(뒤가 안 보임) / cutout(구멍 난 그림: 나뭇잎·유리) / liquid(물) / hardness(캐는 시간, 초) / sound(소리 종류) / drop(부수면 얻는 블록, null이면 없음)
export const BLOCK_TYPES = [
  { key: 'air', name: '공기', solid: false, opaque: false },                                                                     // 0: 빈칸
  { key: 'grass', name: '잔디', color: 0x5fa83a, faces: { top: 'grass-top', side: 'grass-side', bottom: 'dirt' }, solid: true, opaque: true, hardness: 0.45, sound: 'grass', drop: 'dirt' }, // 1: 잔디 [NEW] 부수면 흙이 나옴
  { key: 'dirt', name: '흙', color: 0x8b5a2b, faces: { top: 'dirt', side: 'dirt', bottom: 'dirt' }, solid: true, opaque: true, hardness: 0.4, sound: 'soft' },              // 2: 흙
  { key: 'stone', name: '돌', color: 0x8a8a8a, faces: { top: 'stone', side: 'stone', bottom: 'stone' }, solid: true, opaque: true, hardness: 1.1, sound: 'stone' },       // 3: 돌
  { key: 'wood', name: '나무', color: 0x7a5530, faces: { top: 'wood-top', side: 'wood-side', bottom: 'wood-top' }, solid: true, opaque: true, hardness: 0.9, sound: 'wood' }, // 4: 나무 (위아래는 나이테, 옆은 나무껍질)
  { key: 'brick', name: '벽돌', color: 0xa84834, faces: { top: 'brick', side: 'brick', bottom: 'brick' }, solid: true, opaque: true, hardness: 1.2, sound: 'stone' },      // 5: 벽돌
  { key: 'snow', name: '눈', color: 0xeef4fa, faces: { top: 'snow', side: 'snow-side', bottom: 'dirt' }, solid: true, opaque: true, hardness: 0.3, sound: 'soft' },        // 6: 눈 (산꼭대기 맨 위)
  { key: 'sand', name: '모래', color: 0xdbcd96, faces: { top: 'sand', side: 'sand', bottom: 'sand' }, solid: true, opaque: true, hardness: 0.4, sound: 'soft' },          // [NEW] 7: 모래 (물가·물 밑)
  { key: 'water', name: '물', color: 0x346cc4, faces: { top: 'water', side: 'water', bottom: 'water' }, solid: false, opaque: false, liquid: true },                       // [NEW] 8: 물 (지나갈 수 있고 반투명)
  { key: 'leaves', name: '나뭇잎', color: 0x3a7c2c, faces: { top: 'leaves', side: 'leaves', bottom: 'leaves' }, solid: true, opaque: false, cutout: true, hardness: 0.2, sound: 'grass', drop: null }, // [NEW] 9: 나뭇잎 (구멍 사이로 뒤가 보임)
  { key: 'planks', name: '나무 판자', color: 0xb08652, faces: { top: 'planks', side: 'planks', bottom: 'planks' }, solid: true, opaque: true, hardness: 0.8, sound: 'wood' }, // [NEW] 10: 나무 판자
  { key: 'glass', name: '유리', color: 0xcde8f0, faces: { top: 'glass', side: 'glass', bottom: 'glass' }, solid: true, opaque: false, cutout: true, hardness: 0.3, sound: 'glass', drop: null }, // [NEW] 11: 유리 (깨지면 사라짐)
  { key: 'coalOre', name: '석탄 광석', color: 0x5a5a5e, faces: { top: 'coal-ore', side: 'coal-ore', bottom: 'coal-ore' }, solid: true, opaque: true, hardness: 1.4, sound: 'stone' }, // [NEW] 12: 석탄 광석 (땅속)
  { key: 'ironOre', name: '철 광석', color: 0x9a8070, faces: { top: 'iron-ore', side: 'iron-ore', bottom: 'iron-ore' }, solid: true, opaque: true, hardness: 1.6, sound: 'stone' }, // [NEW] 13: 철 광석 (깊은 땅속)
];
export const BLOCK_ID = {};                                                   // 이름으로 번호를 찾는 표입니다. 예: BLOCK_ID.grass → 1
BLOCK_TYPES.forEach((type, id) => { BLOCK_ID[type.key] = id; });     // 표를 채웁니다.

/** [NEW] 부딪히는(지나갈 수 없는) 블록인지 */
export function isSolid(blockId) {
  return BLOCK_TYPES[blockId].solid === true; // [NEW] 공기·물은 false
}

/** [NEW] 뒤가 전혀 안 보이는 블록인지 (이웃 면을 숨길 수 있는지) */
export function isOpaque(blockId) {
  return BLOCK_TYPES[blockId].opaque === true; // [NEW] 나뭇잎·유리·물·공기는 false
}

/** [NEW] 물 같은 액체인지 */
export function isLiquid(blockId) {
  return BLOCK_TYPES[blockId].liquid === true; // [NEW] 지금은 물만 true
}

/** [NEW] 블록을 놓을 수 있는 빈자리인지 (공기나 물이면 그 자리에 놓을 수 있다) */
export function isReplaceable(blockId) {
  return blockId === BLOCK_ID.air || isLiquid(blockId); // [NEW] 물속에도 블록을 놓을 수 있게
}

/** [NEW] 부쉈을 때 얻는 블록 번호 (없으면 null) */
export function getDropId(blockId) {
  const drop = BLOCK_TYPES[blockId].drop;                   // [NEW] 따로 정한 값입니다.
  if (drop === null) return null;                           // [NEW] null이면 얻는 것이 없습니다. (나뭇잎·유리)
  return drop ? BLOCK_ID[drop] : blockId;                   // [NEW] 정하지 않았으면 자기 자신을 얻습니다.
}

// 텍스처 칸(아틀라스 한 칸)마다 기본 색입니다. 그림(assets/textures/이름.png)을 못 불러오면 이 색으로 보입니다.
export const TEXTURE_TILES = [
  { name: 'grass-top',  fallbackColor: '#5fa83a' }, // 잔디 윗면
  { name: 'grass-side', fallbackColor: '#7d5a36' }, // 잔디 옆면 (흙색)
  { name: 'dirt',       fallbackColor: '#8b5a2b' }, // 흙
  { name: 'stone',      fallbackColor: '#8a8a8a' }, // 돌
  { name: 'wood-side',  fallbackColor: '#7a5530' }, // 나무 옆면
  { name: 'wood-top',   fallbackColor: '#b08856' }, // 나무 윗면(나이테)
  { name: 'brick',      fallbackColor: '#a84834' }, // 벽돌
  { name: 'snow',       fallbackColor: '#eef4fa' }, // 눈 윗면
  { name: 'snow-side',  fallbackColor: '#c9d4dc' }, // 눈 옆면(위는 눈, 아래는 흙)
  { name: 'sand',       fallbackColor: '#dbcd96' }, // [NEW] 모래
  { name: 'water',      fallbackColor: '#346cc4' }, // [NEW] 물
  { name: 'leaves',     fallbackColor: '#3a7c2c' }, // [NEW] 나뭇잎 (그림에 구멍이 있음)
  { name: 'planks',     fallbackColor: '#b08652' }, // [NEW] 나무 판자
  { name: 'glass',      fallbackColor: '#cde8f0' }, // [NEW] 유리 (테두리만 있고 가운데는 투명)
  { name: 'coal-ore',   fallbackColor: '#5a5a5e' }, // [NEW] 석탄 광석
  { name: 'iron-ore',   fallbackColor: '#9a8070' }, // [NEW] 철 광석
];
export const TILE_INDEX = {};                                                  // 칸 이름 → 몇 번째 칸인지
TEXTURE_TILES.forEach((tile, index) => { TILE_INDEX[tile.name] = index; }); // 표를 채웁니다.
export const TILE_SIZE_PX = 16;                                                // 텍스처 한 칸 크기(픽셀)

// 텍스처 아틀라스: 블록 텍스처 여러 장을 한 장의 그림에 나란히 붙인 것입니다. 재질을 하나만 써서 빠릅니다.
export const atlasCanvas = document.createElement('canvas');                 // 아틀라스를 그릴 그림판입니다.
atlasCanvas.width = TILE_SIZE_PX * TEXTURE_TILES.length;              // 칸 수만큼 가로로 깁니다.
atlasCanvas.height = TILE_SIZE_PX;                                    // 세로는 한 칸입니다.
export const atlasContext = atlasCanvas.getContext('2d');                    // 그림판에 그리는 도구입니다.
TEXTURE_TILES.forEach((tile, index) => {                              // 칸마다
  atlasContext.fillStyle = tile.fallbackColor;                        // 기본 색으로
  atlasContext.fillRect(index * TILE_SIZE_PX, 0, TILE_SIZE_PX, TILE_SIZE_PX); // 칸을 칠합니다.
});
export const atlasTexture = new THREE.CanvasTexture(atlasCanvas);           // 그림판을 3D 텍스처로 씁니다.
atlasTexture.magFilter = THREE.NearestFilter;                         // 확대할 때 흐리지 않고 픽셀을 또렷하게 둡니다.
atlasTexture.minFilter = THREE.NearestFilter;                         // 축소할 때도 또렷하게 둡니다.
atlasTexture.colorSpace = THREE.SRGBColorSpace;                       // 그림 색이 원래대로 보이게 합니다.
export const TEXTURE_FOLDER = 'assets/textures/'; // 블록 텍스처 그림이 있는 폴더입니다. (index.html 기준 경로)

/**
 * [NEW] 텍스처 칸 이름의 아틀라스 가로 범위(0~1)를 구한다. 칸 경계 색이 번지지 않게 반 픽셀 안쪽만 쓴다.
 * @param {string} tileName - 칸 이름 (예: 'grass-top')
 * @returns {{left:number, right:number, bottom:number, top:number}} 텍스처 좌표 범위
 */
export function getTileUV(tileName) {
  const width = 1 / TEXTURE_TILES.length;                          // [NEW] 한 칸의 가로 비율입니다.
  const insetU = 0.5 / atlasCanvas.width;                          // [NEW] 가로 반 픽셀
  const insetV = 0.5 / atlasCanvas.height;                         // [NEW] 세로 반 픽셀
  const left = TILE_INDEX[tileName] * width;                       // [NEW] 칸의 왼쪽 끝입니다.
  return { left: left + insetU, right: left + width - insetU, bottom: insetV, top: 1 - insetV }; // [NEW] 안쪽 범위입니다.
}

/**
 * 텍스처 그림을 하나씩 불러와 아틀라스의 제자리 칸에 그린다.
 * 불러오기에 실패한 칸은 처음에 칠해 둔 기본 색이 그대로 남는다. (게임은 멈추지 않는다)
 * @returns {Promise<void>} [NEW] 모든 그림을 다 불러왔을(또는 실패했을) 때 끝나는 약속 (인벤토리 그림을 다시 그리려고)
 */
export function loadBlockTextures() {
  const loads = TEXTURE_TILES.map((tile, index) => new Promise((resolve) => { // [NEW] 칸마다 '다 불러오면 끝'인 약속을 만듭니다.
    const image = new Image();                                   // 그림을 담을 빈 이미지입니다.
    image.onload = () => {                                       // 다 불러오면
      atlasContext.clearRect(index * TILE_SIZE_PX, 0, TILE_SIZE_PX, TILE_SIZE_PX);                     // 기본 색을 지우고
      atlasContext.drawImage(image, index * TILE_SIZE_PX, 0, TILE_SIZE_PX, TILE_SIZE_PX);              // 그림을 칸에 그린 뒤
      atlasTexture.needsUpdate = true;                           // 그래픽 카드에 바뀐 그림을 다시 보내라고 알립니다.
      resolve();                                                 // [NEW] 이 칸은 끝났습니다.
    };
    image.onerror = () => {                                      // [NEW] 실패하면
      console.warn(`텍스처를 불러오지 못해 기본 색으로 보여요: ${image.src}`); // 실패해도 이유만 남기고 계속합니다.
      resolve();                                                 // [NEW] 실패해도 끝난 것으로 칩니다. (기본 색으로 계속)
    };
    image.src = `${TEXTURE_FOLDER}${tile.name}.png`;             // 불러오기를 시작합니다. (예: assets/textures/grass-top.png)
  }));
  return Promise.all(loads).then(() => undefined);               // [NEW] 모든 칸이 끝나면 끝납니다.
}
