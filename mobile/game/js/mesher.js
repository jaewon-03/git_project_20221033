/**
 * mesher.js
 * 역할: 청크의 보이는 면만 모아 하나의 3D 물체로 만든다. (구석 그늘 포함)
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { scene } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_TYPES, BLOCK_ID, TEXTURE_TILES, TILE_INDEX, atlasCanvas, atlasTexture } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getBlockIndex, getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.

export const blockMaterial = new THREE.MeshLambertMaterial({ map: atlasTexture, vertexColors: true }); // 모든 블록이 같이 쓰는 재질입니다. (꼭짓점 색 = 그늘)

// 정육면체 6면: 바깥 방향(dir)과 꼭짓점 4개(pos)·텍스처 좌표(uv). 바깥에서 볼 때 반시계 순서라 앞면으로 보입니다.
export const CUBE_FACES = [
  { side: 'side',   dir: [-1, 0, 0], corners: [[0, 1, 0, 0, 1], [0, 0, 0, 0, 0], [0, 1, 1, 1, 1], [0, 0, 1, 1, 0]] }, // 왼쪽 면 (x-)
  { side: 'side',   dir: [1, 0, 0],  corners: [[1, 1, 1, 0, 1], [1, 0, 1, 0, 0], [1, 1, 0, 1, 1], [1, 0, 0, 1, 0]] }, // 오른쪽 면 (x+)
  { side: 'bottom', dir: [0, -1, 0], corners: [[1, 0, 1, 1, 0], [0, 0, 1, 0, 0], [1, 0, 0, 1, 1], [0, 0, 0, 0, 1]] }, // 아랫면 (y-)
  { side: 'top',    dir: [0, 1, 0],  corners: [[0, 1, 1, 1, 1], [1, 1, 1, 0, 1], [0, 1, 0, 1, 0], [1, 1, 0, 0, 0]] }, // 윗면 (y+)
  { side: 'side',   dir: [0, 0, -1], corners: [[1, 0, 0, 0, 0], [0, 0, 0, 1, 0], [1, 1, 0, 0, 1], [0, 1, 0, 1, 1]] }, // 뒷면 (z-)
  { side: 'side',   dir: [0, 0, 1],  corners: [[0, 0, 1, 0, 0], [1, 0, 1, 1, 0], [0, 1, 1, 0, 1], [1, 1, 1, 1, 1]] }, // 앞면 (z+)
];
export const AO_BRIGHTNESS = [0.45, 0.65, 0.82, 1.0]; // 구석 그늘(앰비언트 오클루전) 밝기. 주변이 막힐수록(0) 어둡다

/**
 * 블록 면의 한 꼭짓점이 구석에 얼마나 묻혀 있는지(0~3)를 구한다. 0이면 가장 어둡다.
 * 꼭짓점 옆 두 칸과 대각선 한 칸에 블록이 있는지를 본다.
 */
export function getVertexAmbientOcclusion(x, y, z, face, corner) {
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
export function buildChunkMesh(chunk) {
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
