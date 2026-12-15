/**
 * mesher.js
 * 역할: 청크의 보이는 면만 모아 3D 물체로 만든다. (구석 그늘 포함) 땅과 물을 따로 그리고, 손에 든 블록 모양도 만든다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { scene } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_TYPES, BLOCK_ID, atlasTexture, getTileUV, isOpaque, isLiquid, getBlockShape, getBlockHeight, getBlockBox } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getBlockIndex, getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.

// 모든 블록이 같이 쓰는 재질입니다. (꼭짓점 색 = 그늘) alphaTest: 나뭇잎·유리 그림의 투명한 픽셀은 아예 그리지 않아 구멍처럼 보입니다.
export const blockMaterial = new THREE.MeshLambertMaterial({ map: atlasTexture, vertexColors: true, alphaTest: 0.5 });
// 물 재질: 반투명. 물속에서 올려다봐도 수면이 보이게 양면으로 그리고, 뒤의 물체를 가리지 않게 깊이를 쓰지 않습니다.
export const waterMaterial = new THREE.MeshLambertMaterial({ map: atlasTexture, vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });

// 정육면체 6면: 바깥 방향(dir)과 꼭짓점 4개(위치 x,y,z + 텍스처 u,v). 바깥에서 볼 때 반시계 순서라 앞면으로 보입니다.
export const CUBE_FACES = [
  { side: 'side',   dir: [-1, 0, 0], shade: 0.8, corners: [[0, 1, 0, 0, 1], [0, 0, 0, 0, 0], [0, 1, 1, 1, 1], [0, 0, 1, 1, 0]] }, // 왼쪽 면 (x-)
  { side: 'side',   dir: [1, 0, 0],  shade: 0.8, corners: [[1, 1, 1, 0, 1], [1, 0, 1, 0, 0], [1, 1, 0, 1, 1], [1, 0, 0, 1, 0]] }, // 오른쪽 면 (x+)
  { side: 'bottom', dir: [0, -1, 0], shade: 0.6, corners: [[1, 0, 1, 1, 0], [0, 0, 1, 0, 0], [1, 0, 0, 1, 1], [0, 0, 0, 0, 1]] }, // 아랫면 (y-)
  { side: 'top',    dir: [0, 1, 0],  shade: 1.0, corners: [[0, 1, 1, 1, 1], [1, 1, 1, 0, 1], [0, 1, 0, 1, 0], [1, 1, 0, 0, 0]] }, // 윗면 (y+)
  { side: 'side',   dir: [0, 0, -1], shade: 0.9, corners: [[1, 0, 0, 0, 0], [0, 0, 0, 1, 0], [1, 1, 0, 0, 1], [0, 1, 0, 1, 1]] }, // 뒷면 (z-)
  { side: 'side',   dir: [0, 0, 1],  shade: 0.9, corners: [[0, 0, 1, 0, 0], [1, 0, 1, 1, 0], [0, 1, 1, 0, 1], [1, 1, 1, 1, 1]] }, // 앞면 (z+)
];
export const AO_BRIGHTNESS = [0.45, 0.65, 0.82, 1.0]; // 구석 그늘(앰비언트 오클루전) 밝기. 주변이 막힐수록(0) 어둡다
const WATER_SURFACE = 0.875; // 수면 높이 (블록 꼭대기보다 살짝 낮게 해서 물처럼 보이게)

/** 구석 그늘을 만드는 블록인지 (꽉 찬 블록과 나뭇잎) */
function castsShadow(blockId) {
  return isOpaque(blockId) || blockId === BLOCK_ID.leaves; // 유리·물·공기는 그늘을 만들지 않습니다.
}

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
  const hasA = castsShadow(getBlock(sideA[0], sideA[1], sideA[2])) ? 1 : 0;   // 옆 칸 A가 막혔는지
  const hasB = castsShadow(getBlock(sideB[0], sideB[1], sideB[2])) ? 1 : 0;   // 옆 칸 B가 막혔는지
  if (hasA && hasB) return 0;                                                 // 양옆이 다 막히면 가장 어둡습니다.
  const hasCorner = castsShadow(getBlock(cornerCell[0], cornerCell[1], cornerCell[2])) ? 1 : 0; // 대각선이 막혔는지
  return 3 - (hasA + hasB + hasCorner);                                       // 막힌 칸이 많을수록 작은 수입니다.
}

/**
 * 이 면을 그려야 하는지 정한다. (가려진 면은 그리지 않는다)
 * @param {number} blockId - 이 블록
 * @param {number} neighbor - 면 바깥 칸의 블록
 */
function shouldDrawFace(blockId, neighbor) {
  if (isLiquid(blockId)) return !isLiquid(neighbor) && !isOpaque(neighbor); // 물은 물·꽉 찬 블록과 맞닿은 면을 그리지 않습니다. (수면·물가 면만)
  if (isOpaque(neighbor)) return false;                                      // 바깥이 꽉 막혀 있으면 안 보이므로 그리지 않습니다.
  if (neighbor === blockId && blockId === BLOCK_ID.glass) return false;      // 유리끼리 붙은 면은 그리지 않아 큰 창문처럼 보입니다.
  return true;                                                               // 그 밖(공기·물·나뭇잎·유리 옆)은 그립니다.
}

/**
 * 면에 쓸 텍스처 칸 이름. 앞뒤(z) 면은 front 그림이 있으면 그것을 쓴다. (화로 불구멍)
 */
function getFaceTile(blockId, face) {
  const faces = BLOCK_TYPES[blockId].faces;                                  // 블록 면 그림들
  if (face.dir[2] !== 0 && faces.front) return faces.front;                  // 앞뒤 면이고 앞면 그림이 있으면
  return faces[face.side];                                                   // 아니면 위·옆·아래 그림
}

// X자 그림(풀·꽃·횃불): 칸 대각선 두 장을 앞뒤 모두 보이게 4장 그립니다. (x0,z0 → x1,z1)
const CROSS_PLANES = [[0.12, 0.12, 0.88, 0.88], [0.12, 0.88, 0.88, 0.12]];  // 대각선 두 개 (칸 안쪽으로 조금 들임)

/**
 * X자 그림 블록의 면을 꼭짓점 목록에 넣는다.
 * @param {object} target - 꼭짓점 목록
 * @param {number} x - 놓을 위치 x (청크 안 좌표 또는 원점 기준)
 * @param {number} y - 위치 y
 * @param {number} z - 위치 z
 * @param {number} blockId - 블록 번호
 * @param {number} brightness - 밝기
 */
export function pushCrossFaces(target, x, y, z, blockId, brightness) {
  const uv = getTileUV(BLOCK_TYPES[blockId].faces.side);                     // 그림 칸 범위
  CROSS_PLANES.forEach(([x0, z0, x1, z1]) => {                               // 대각선 판마다
    [false, true].forEach((isBack) => {                                      // 앞면과 뒷면 (한쪽만 그리는 재질이라 두 번)
      const first = target.positions.length / 3;                             // 첫 꼭짓점 번호
      const corners = [[x0, 0, z0, 0, 0], [x1, 0, z1, 1, 0], [x0, 1, z0, 0, 1], [x1, 1, z1, 1, 1]]; // 아래 둘·위 둘 (u, v 포함)
      corners.forEach(([cx, cy, cz, u, v]) => {                              // 꼭짓점마다
        target.positions.push(x + cx, y + cy, z + cz);                       // 위치
        target.normals.push(0, 1, 0);                                        // 위를 보는 방향으로 해서 햇빛을 고르게 받게
        target.uvs.push(uv.left + u * (uv.right - uv.left), uv.bottom + v * (uv.top - uv.bottom)); // 텍스처 좌표
        target.colors.push(brightness, brightness, brightness);              // 밝기
      });
      if (isBack) target.indices.push(first, first + 2, first + 1, first + 1, first + 2, first + 3); // 뒷면은 감는 순서를 반대로
      else target.indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3); // 앞면
    });
  });
}

// [NEW] 면마다 텍스처 가로(u)·세로(v)가 어느 축을 따라가는지 (0 x, 1 y, 2 z). CUBE_FACES 순서와 같음
const FACE_UV_AXES = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]];

/**
 * [NEW] 칸 안 작은 상자 모양(상자·문·사다리)의 6면을 꼭짓점 목록에 넣는다. 그림은 상자 크기만큼 잘라 써서 픽셀이 늘어나지 않는다.
 * @param {object} target - 꼭짓점 목록
 * @param {number} x - 놓을 위치 x (청크 안 좌표 또는 원점 기준)
 * @param {number} y - 위치 y
 * @param {number} z - 위치 z
 * @param {number} blockId - 블록 번호
 * @param {number} [vStart=0] - 그림 세로 시작 (문 위 칸은 그림 위쪽 절반)
 * @param {number} [vSize=1] - 그림 세로로 쓰는 비율 (문은 칸마다 절반)
 */
export function pushBoxFaces(target, x, y, z, blockId, vStart = 0, vSize = 1) {
  const box = getBlockBox(blockId);                                          // [NEW] [x0, y0, z0, x1, y1, z1]
  CUBE_FACES.forEach((face, faceIndex) => {                                  // [NEW] 6면마다
    const uv = getTileUV(getFaceTile(blockId, face));                        // [NEW] 그림 칸 범위
    const [uAxis, vAxis] = FACE_UV_AXES[faceIndex];                          // [NEW] 이 면의 그림 방향
    const first = target.positions.length / 3;                               // [NEW] 첫 꼭짓점 번호
    face.corners.forEach((corner) => {                                       // [NEW] 꼭짓점 4개
      const point = [0, 1, 2].map((axis) => box[axis + (corner[axis] ? 3 : 0)]); // [NEW] 0이면 상자 시작, 1이면 끝
      const u = corner[uAxis] === corner[3] ? point[uAxis] : 1 - point[uAxis]; // [NEW] 그림 가로 위치 (면마다 방향이 달라서 뒤집힘도 따라감)
      const v = vStart + (corner[vAxis] === corner[4] ? point[vAxis] : 1 - point[vAxis]) * vSize; // [NEW] 그림 세로 위치 (문은 절반씩)
      target.positions.push(x + point[0], y + point[1], z + point[2]);       // [NEW] 위치
      target.normals.push(face.dir[0], face.dir[1], face.dir[2]);            // [NEW] 면 방향
      target.uvs.push(uv.left + u * (uv.right - uv.left), uv.bottom + v * (uv.top - uv.bottom)); // [NEW] 텍스처 좌표
      target.colors.push(face.shade, face.shade, face.shade);                // [NEW] 면마다 밝기를 달리해 입체감
    });
    target.indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3); // [NEW] 삼각형 2개
  });
}

/** [NEW] 문 칸이면 그림의 어느 절반을 쓸지 (위 칸은 창이 있는 위쪽 절반) */
function getDoorHalf(worldX, y, worldZ, blockId) {
  if (!BLOCK_TYPES[blockId].door) return [0, 1];                             // [NEW] 문이 아니면 그림 전체
  const isUpper = Boolean(BLOCK_TYPES[getBlock(worldX, y - 1, worldZ)].door); // [NEW] 아래 칸도 문이면 위 칸
  return isUpper ? [0.5, 0.5] : [0, 0.5];                                    // [NEW] 위 칸은 위쪽 절반, 아래 칸은 아래쪽 절반
}

/** 꼭짓점 목록으로 BufferGeometry를 만든다. */
function createGeometry(data) {
  const geometry = new THREE.BufferGeometry();                                       // 빈 모양을 만듭니다.
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3)); // 위치를 넣습니다.
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(data.normals, 3));     // 방향을 넣습니다.
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(data.uvs, 2));             // 텍스처 좌표를 넣습니다.
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3));       // 밝기를 넣습니다.
  geometry.setIndex(data.indices);                                                        // 삼각형 순서를 넣습니다.
  return geometry;                                                                        // 만든 모양을 돌려줍니다.
}

/** 빈 꼭짓점 목록 묶음을 만든다. */
function createMeshData() {
  return { positions: [], normals: [], uvs: [], colors: [], indices: [] }; // 위치·방향·텍스처 좌표·밝기·삼각형 순서
}

/**
 * 청크 물체를 새 모양으로 바꾸거나(있으면) 새로 만든다. 면이 하나도 없으면 물체를 치운다.
 * @returns {THREE.Mesh|null} 청크 물체
 */
function updateChunkPart(chunk, oldMesh, data, material) {
  const size = CONFIG.CHUNK_SIZE;                                          // 청크 크기입니다.
  if (data.indices.length === 0) {                                         // 그릴 면이 없으면
    if (oldMesh) { scene.remove(oldMesh); oldMesh.geometry.dispose(); }    // 예전 물체를 치우고 메모리를 풉니다.
    return null;                                                           // 물체 없음
  }
  const geometry = createGeometry(data);                                   // 새 모양입니다.
  if (oldMesh) {                                                           // 예전 그림이 있으면
    oldMesh.geometry.dispose();                                            // 예전 모양의 메모리를 풀고
    oldMesh.geometry = geometry;                                           // 새 모양으로 바꿉니다.
    return oldMesh;                                                        // 물체는 그대로 씁니다.
  }
  const mesh = new THREE.Mesh(geometry, material);                         // 처음이면 물체를 만들고
  mesh.position.set(chunk.cx * size, 0, chunk.cz * size);                  // 청크 자리로 옮긴 뒤
  scene.add(mesh);                                                         // 무대에 넣습니다.
  return mesh;                                                             // 만든 물체입니다.
}

/**
 * 청크의 보이는 면만 모아 메시(그림)로 만든다. 땅(불투명·구멍 난 블록)과 물(반투명)을 따로 만든다.
 * PERF: 블록마다 물체를 만들지 않고 청크 하나를 물체 2개로 합친다. 다른 블록에 가려진 면은 아예 만들지 않는다.
 * @param {object} chunk - 그릴 청크
 */
export function buildChunkMesh(chunk) {
  const size = CONFIG.CHUNK_SIZE;                     // 청크 크기입니다.
  const solid = createMeshData();                     // 땅 블록 꼭짓점 목록입니다.
  const water = createMeshData();                     // 물 꼭짓점 목록입니다.
  for (let y = 0; y < CONFIG.WORLD_HEIGHT; y++) {                         // 아래층부터
    for (let localZ = 0; localZ < size; localZ++) {                       // 앞뒤로
      for (let localX = 0; localX < size; localX++) {                     // 좌우로
        const blockId = chunk.blocks[getBlockIndex(localX, y, localZ)];   // 이 칸의 블록입니다.
        if (blockId === BLOCK_ID.air) continue;                           // 공기는 그리지 않습니다.
        const worldX = chunk.cx * size + localX;                          // 월드 x입니다.
        const worldZ = chunk.cz * size + localZ;                          // 월드 z입니다.
        const liquid = isLiquid(blockId);                                 // 물인지
        const target = liquid ? water : solid;                            // 물이면 물 목록에, 아니면 땅 목록에 넣습니다.
        if (getBlockShape(blockId) === 'cross') { pushCrossFaces(solid, localX, y, localZ, blockId, 0.92); continue; } // X자 그림 블록은 따로 그립니다.
        if (getBlockShape(blockId) === 'box') { pushBoxFaces(solid, localX, y, localZ, blockId, ...getDoorHalf(worldX, y, worldZ, blockId)); continue; } // [NEW] 상자·문·사다리는 작은 상자 모양으로
        const blockHeight = getBlockHeight(blockId);                      // 블록 높이 (침대는 1보다 낮음)
        const lowerTop = liquid && !isLiquid(getBlock(worldX, y + 1, worldZ)); // 위가 물이 아니면 수면이라 윗면을 조금 낮춥니다.
        for (const face of CUBE_FACES) {                                  // 6면을 하나씩 봅니다.
          const neighbor = getBlock(worldX + face.dir[0], y + face.dir[1], worldZ + face.dir[2]); // 면 바깥 칸입니다.
          if (!shouldDrawFace(blockId, neighbor) && !(blockHeight < 1 && face.dir[1] === 1)) continue; // 가려진 면은 건너뜁니다. 낮은 블록 윗면은 위가 막혀도 보임
          const uv = getTileUV(getFaceTile(blockId, face));               // 이 면에 쓸 텍스처 칸 범위입니다. 앞면 그림도
          const firstVertex = target.positions.length / 3;                // 이번 면 첫 꼭짓점 번호입니다.
          for (const corner of face.corners) {                            // 꼭짓점 4개를
            const cornerY = corner[1] === 1 && lowerTop ? WATER_SURFACE : corner[1] * blockHeight; // 수면이면 위쪽 꼭짓점을 낮춥니다. 낮은 블록도 낮춤
            const cornerV = face.dir[1] === 0 ? corner[4] * blockHeight : corner[4]; // 옆면은 그림 아래쪽만 씁니다. (낮은 블록이 찌그러지지 않게)
            target.positions.push(localX + corner[0], y + cornerY, localZ + corner[2]); // 위치를 넣습니다.
            target.normals.push(face.dir[0], face.dir[1], face.dir[2]);   // 방향을 넣습니다.
            target.uvs.push(uv.left + corner[3] * (uv.right - uv.left), uv.bottom + cornerV * (uv.top - uv.bottom)); // 텍스처 좌표를 넣습니다.
            const brightness = liquid ? 1 : AO_BRIGHTNESS[getVertexAmbientOcclusion(worldX, y, worldZ, face, corner)]; // 구석 그늘 밝기입니다. 물은 그늘 없음
            target.colors.push(brightness, brightness, brightness);       // 밝기를 색으로 넣습니다.
          }
          target.indices.push(firstVertex, firstVertex + 1, firstVertex + 2, firstVertex + 2, firstVertex + 1, firstVertex + 3); // 삼각형 2개입니다.
        }
      }
    }
  }
  chunk.mesh = updateChunkPart(chunk, chunk.mesh, solid, blockMaterial);        // 땅 물체를 바꿉니다.
  chunk.waterMesh = updateChunkPart(chunk, chunk.waterMesh, water, waterMaterial); // 물 물체를 바꿉니다.
  if (chunk.waterMesh) chunk.waterMesh.renderOrder = 1;                          // 물은 땅을 다 그린 다음에 그려야 비쳐 보입니다.
}

/**
 * 블록 하나의 모양(가운데가 원점인 1×1×1 상자)을 만든다. 손에 든 블록에 쓴다.
 * @param {number} blockId - 블록 번호
 * @returns {THREE.BufferGeometry} 모양
 */
export function buildBlockGeometry(blockId) {
  const data = createMeshData();                                         // 꼭짓점 목록입니다.
  if (getBlockShape(blockId) === 'cross') {                              // 풀·꽃·횃불은 X자 그림으로
    pushCrossFaces(data, -0.5, -0.5, -0.5, blockId, 1);                  // 가운데가 원점이 되게
    return createGeometry(data);                                         // 결과를 돌려줍니다.
  }
  if (getBlockShape(blockId) === 'box') {                                // [NEW] 상자·문·사다리는 칸 안 작은 상자로
    pushBoxFaces(data, -0.5, -0.5, -0.5, blockId);                       // [NEW] 가운데가 원점이 되게
    return createGeometry(data);                                         // [NEW] 결과를 돌려줍니다.
  }
  for (const face of CUBE_FACES) {                                       // 6면 모두
    const uv = getTileUV(getFaceTile(blockId, face));                    // 면 그림 범위입니다. 앞면 그림도
    const firstVertex = data.positions.length / 3;                       // 첫 꼭짓점 번호입니다.
    for (const corner of face.corners) {                                 // 꼭짓점 4개
      data.positions.push(corner[0] - 0.5, corner[1] - 0.5, corner[2] - 0.5); // 가운데가 원점이 되게 0.5씩 뺍니다.
      data.normals.push(face.dir[0], face.dir[1], face.dir[2]);          // 면 방향
      data.uvs.push(uv.left + corner[3] * (uv.right - uv.left), uv.bottom + corner[4] * (uv.top - uv.bottom)); // 텍스처 좌표
      data.colors.push(face.shade, face.shade, face.shade);              // 면마다 밝기를 달리해 입체감을 줍니다.
    }
    data.indices.push(firstVertex, firstVertex + 1, firstVertex + 2, firstVertex + 2, firstVertex + 1, firstVertex + 3); // 삼각형 2개
  }
  return createGeometry(data);                                           // 모양을 돌려줍니다.
}
