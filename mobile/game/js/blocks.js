/**
 * blocks.js
 * 역할: 블록 종류(번호·이름·색·면 그림)와 텍스처 아틀라스(그림 모음판)를 만든다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.

// 블록 번호(배열 위치)와 이름·색입니다. 0번은 빈칸(공기)입니다.
// 숫자로 저장하면 메모리를 적게 쓰므로(Uint8Array) 세계 안에서는 번호로, 사람이 볼 때는 이름(key)으로 씁니다.
export const BLOCK_TYPES = [
  { key: 'air' },                                                      // 0: 빈칸
  { key: 'grass', color: 0x5fa83a, faces: { top: 'grass-top', side: 'grass-side', bottom: 'dirt' } }, // 1: 잔디
  { key: 'dirt',  color: 0x8b5a2b, faces: { top: 'dirt', side: 'dirt', bottom: 'dirt' } },             // 2: 흙
  { key: 'stone', color: 0x8a8a8a, faces: { top: 'stone', side: 'stone', bottom: 'stone' } },          // 3: 돌
  { key: 'wood',  color: 0x7a5530, faces: { top: 'wood-top', side: 'wood-side', bottom: 'wood-top' } }, // 4: 나무 (위아래는 나이테, 옆은 나무껍질)
  { key: 'brick', color: 0xa84834, faces: { top: 'brick', side: 'brick', bottom: 'brick' } },          // 5: 벽돌
  { key: 'snow',  color: 0xeef4fa, faces: { top: 'snow', side: 'snow-side', bottom: 'dirt' } },         // 6: 눈 (산꼭대기 맨 위)
];
export const BLOCK_ID = {};                                                   // 이름으로 번호를 찾는 표입니다. 예: BLOCK_ID.grass → 1
BLOCK_TYPES.forEach((type, id) => { BLOCK_ID[type.key] = id; });     // 표를 채웁니다.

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
export const TEXTURE_FOLDER = 'assets/textures/'; // 블록 텍스처 그림이 있는 폴더입니다.

/**
 * 텍스처 그림을 하나씩 불러와 아틀라스의 제자리 칸에 그린다.
 * 불러오기에 실패한 칸은 처음에 칠해 둔 기본 색이 그대로 남는다. (게임은 멈추지 않는다)
 */
export function loadBlockTextures() {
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
