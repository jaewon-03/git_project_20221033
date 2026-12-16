/**
 * item-models.js
 * 역할: 물건 그림을 두께 있는 입체 모양으로 만든다. (손에 든 물건·떨어진 물건)
 * 사용처: hand.js·avatar.js·drops.js 등이 buildItemGeometry()를 부른다.
 * PERF: 물건마다 한 번만 만들고 다시 쓴다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { SPRITES } from './item-sprites.js'; // 물건 그림(item-sprites.js)에서 가져옵니다.
import { SPRITE_SIZE } from './sprite-canvas.js'; // 픽셀 그림판(sprite-canvas.js)에서 가져옵니다.
import { playerLight, useEntityLight } from './light-shader.js'; // 빛 재질(light-shader.js)에서 가져옵니다.

// 물건 입체 모양 재질: 꼭짓점마다 색을 넣으므로 하나를 모든 물건이 같이 씁니다.
export const toolMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
useEntityLight(toolMaterial, playerLight);                  // 동굴에 들어가면 손에 든 도구도 같이 어두워짐
export const enchantedMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x7a3cff }); // 마법이 걸린 물건: 보라색으로 반짝임
useEntityLight(enchantedMaterial, playerLight);             // 빛은 보통 물건과 똑같이 받음
enchantedMaterial.emissiveIntensity = 0.3;                  // 반짝임 세기 (updateEnchantGlow가 물결치게 함)
let glowTime = 0;                                           // 반짝임 시간(초)

/** 마법 걸린 물건의 보라색 반짝임을 천천히 물결치게 한다. (매 프레임) */
export function updateEnchantGlow(dt) {
  glowTime += dt;                                           // 시간을 모읍니다.
  enchantedMaterial.emissiveIntensity = 0.28 + Math.sin(glowTime * 3) * 0.16; // 0.12~0.44
}

const geometryCache = new Map();    // 물건 번호 → 입체 모양 (한 번 만들면 다시 씀)

const PIXEL_FACES = [               // 픽셀 상자의 6면: 방향과 꼭짓점 4개 (0~1)
  { dir: [0, 0, 1], shade: 1.0, corners: [[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]] },   // 앞
  { dir: [0, 0, -1], shade: 0.75, corners: [[1, 0, 0], [0, 0, 0], [1, 1, 0], [0, 1, 0]] }, // 뒤
  { dir: [-1, 0, 0], shade: 0.8, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 0], [0, 1, 1]] },  // 왼쪽
  { dir: [1, 0, 0], shade: 0.8, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 1], [1, 1, 0]] },   // 오른쪽
  { dir: [0, 1, 0], shade: 0.95, corners: [[0, 1, 1], [1, 1, 1], [0, 1, 0], [1, 1, 0]] },  // 위
  { dir: [0, -1, 0], shade: 0.6, corners: [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1]] },  // 아래
];

/**
 * 물건 그림을 두께 있는 입체로 만든다. 색이 있는 픽셀마다 작은 상자를 놓고, 옆 픽셀과 맞닿은 옆면은 뺀다.
 * 크기는 가로·세로 1, 두께 1/16이고 가운데가 원점이다.
 * PERF: 픽셀 상자를 물체 하나로 합쳐서 그리기 한 번에 끝난다. 물건마다 한 번만 만든다.
 * @param {number} itemId - 물건 번호
 * @returns {THREE.BufferGeometry} 입체 모양
 */
export function buildItemGeometry(itemId) {
  if (geometryCache.has(itemId)) return geometryCache.get(itemId);            // 이미 만들었으면 그대로
  const grid = SPRITES[itemId];                                                // 그림
  const positions = [];                                                 // 꼭짓점 목록들
  const normals = [];                                                   // 면 방향
  const colors = [];                                                    // 색
  const indices = [];                                                   // 삼각형 순서
  const unit = 1 / SPRITE_SIZE;                                                // 픽셀 한 칸 크기
  const color = new THREE.Color();                                             // 색 계산용 (계속 다시 씀)
  const isFilled = (x, y) => x >= 0 && x < SPRITE_SIZE && y >= 0 && y < SPRITE_SIZE && grid[y][x] !== null; // 색이 있는 칸인지
  grid.forEach((row, y) => row.forEach((hex, x) => {                           // 칸마다
    if (!hex) return;                                                          // 투명이면 건너뜀
    color.set(hex).convertSRGBToLinear();                                      // 화면 색 → 계산용 색
    PIXEL_FACES.forEach((face) => {                                            // 6면 중
      if (face.dir[0] !== 0 && isFilled(x + face.dir[0], y)) return;           // 옆 픽셀과 붙은 면은 안 보이므로 뺍니다.
      if (face.dir[1] !== 0 && isFilled(x, y - face.dir[1])) return;           // (그림은 y가 아래로 커서 위아래를 뒤집어 봅니다)
      const first = positions.length / 3;                                      // 이번 면 첫 꼭짓점 번호
      face.corners.forEach(([cx, cy, cz]) => {                                 // 꼭짓점 4개
        positions.push((x + cx) * unit - 0.5, (SPRITE_SIZE - 1 - y + cy) * unit - 0.5, (cz - 0.5) * unit); // 가운데가 원점, 위가 +y
        normals.push(face.dir[0], face.dir[1], face.dir[2]);                   // 면 방향
        colors.push(color.r * face.shade, color.g * face.shade, color.b * face.shade); // 면마다 밝기를 달리해 입체감
      });
      indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3); // 삼각형 2개
    });
  }));
  const geometry = new THREE.BufferGeometry();                                 // 빈 모양
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); // 위치
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); // 방향
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));  // 색
  geometry.setIndex(indices);                                                  // 삼각형 순서
  geometryCache.set(itemId, geometry);                                         // 기억해 두고
  return geometry;                                                             // 돌려줍니다.
}
