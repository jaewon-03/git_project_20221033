/**
 * mesher.js
 * 역할: 청크의 보이는 면만 모아 3D 물체로 만든다. (구석 그늘 포함) 땅과 물을 따로 그리고, 손에 든 블록 모양도 만든다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { scene } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_TYPES, BLOCK_ID, atlasTexture, getTileUV, isOpaque, isLiquid, isLava, getBlockShape, getBlockHeight, getBlockBox } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getBlockIndex, getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { useVertexLight, useEntityLight, playerLight } from './light-shader.js'; // 빛 재질(light-shader.js)에서 가져옵니다.
import { computeChunkLight, readRegionLight, lightToBrightness } from './lighting.js'; // 칸마다 빛(lighting.js)에서 가져옵니다.

// 모든 블록이 같이 쓰는 재질입니다. (꼭짓점 색 = 그늘) alphaTest: 나뭇잎·유리 그림의 투명한 픽셀은 아예 그리지 않아 구멍처럼 보입니다.
export const blockMaterial = new THREE.MeshLambertMaterial({ map: atlasTexture, vertexColors: true, alphaTest: 0.5 });
// 물 재질: 반투명. 물속에서 올려다봐도 수면이 보이게 양면으로 그리고, 뒤의 물체를 가리지 않게 깊이를 쓰지 않습니다.
export const waterMaterial = new THREE.MeshLambertMaterial({ map: atlasTexture, vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
useVertexLight(blockMaterial);                                              // 땅은 꼭짓점마다 하늘빛·횃불빛을 받습니다. (동굴 안쪽만 어두움)
useVertexLight(waterMaterial);                                              // 물도 같은 방식
export const lavaMaterial = new THREE.MeshLambertMaterial({ map: atlasTexture, vertexColors: true, side: THREE.DoubleSide }); // 용암 재질 (뒤가 안 비침)
useVertexLight(lavaMaterial);                                    // 용암도 칸마다 빛을 씀 (스스로 가장 밝음)
// 손에 든 블록·떨어진 블록 재질: 땅과 같은 그림이지만 플레이어 자리의 빛 하나로 밝기를 정합니다.
export const itemBlockMaterial = new THREE.MeshLambertMaterial({ map: atlasTexture, vertexColors: true, alphaTest: 0.5 });
useEntityLight(itemBlockMaterial, playerLight);                             // 플레이어가 동굴에 들어가면 같이 어두워짐
const DEFAULT_LIGHT = [1, 0];                                               // 빛 값을 따로 주지 않으면 밝은 바깥 (하늘빛 1, 횃불빛 0)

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
  const sideA = base.slice();                                           // 첫 번째 옆 칸입니다.
  sideA[axes[0]] += offsets[axes[0]];                                   // 첫 축으로 한 칸
  const sideB = base.slice();                                           // 두 번째 옆 칸입니다.
  sideB[axes[1]] += offsets[axes[1]];                                   // 둘째 축으로 한 칸
  const cornerCell = sideA.slice();                                     // 대각선 칸입니다.
  cornerCell[axes[1]] += offsets[axes[1]];                              // 둘째 축으로도 한 칸 더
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
 * @param {{x:number, y:number, z:number, blockId:number}} place - 놓을 위치(청크 안 좌표 또는 원점 기준)와 블록 번호
 * @param {{brightness:number, light:number[]}} look - 밝기와 그 칸의 빛
 */
export function pushCrossFaces(target, { x, y, z, blockId }, { brightness, light = DEFAULT_LIGHT }) {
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
        target.lights.push(light[0], light[1]);                              // 그 칸의 하늘빛·횃불빛
      });
      if (isBack) target.indices.push(first, first + 2, first + 1, first + 1, first + 2, first + 3); // 뒷면은 감는 순서를 반대로
      else target.indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3); // 앞면
    });
  });
}

// 면마다 텍스처 가로(u)·세로(v)가 어느 축을 따라가는지 (0 x, 1 y, 2 z). CUBE_FACES 순서와 같음
const FACE_UV_AXES = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]];

/**
 * 칸 안 작은 상자 모양(상자·문·사다리)의 6면을 꼭짓점 목록에 넣는다. 그림은 상자 크기만큼 잘라 써서 픽셀이 늘어나지 않는다.
 * @param {object} target - 꼭짓점 목록
 * @param {{x:number, y:number, z:number, blockId:number}} place - 놓을 위치(청크 안 좌표 또는 원점 기준)와 블록 번호
 * @param {object} [options] - vStart 그림 세로 시작(문 위 칸은 위쪽 절반) / vSize 세로로 쓰는 비율 / light 빛 / box 상자 범위(울타리 막대)
 */
export function pushBoxFaces(target, { x, y, z, blockId }, { vStart = 0, vSize = 1, light = DEFAULT_LIGHT, box = getBlockBox(blockId) } = {}) { // 여러 값을 묶음으로 받음
  CUBE_FACES.forEach((face, faceIndex) => {                                  // 6면마다
    const uv = getTileUV(getFaceTile(blockId, face));                        // 그림 칸 범위
    const [uAxis, vAxis] = FACE_UV_AXES[faceIndex];                          // 이 면의 그림 방향
    const first = target.positions.length / 3;                               // 첫 꼭짓점 번호
    face.corners.forEach((corner) => {                                       // 꼭짓점 4개
      const point = [0, 1, 2].map((axis) => box[axis + (corner[axis] ? 3 : 0)]); // 0이면 상자 시작, 1이면 끝
      const tileX = corner[uAxis] === corner[3] ? point[uAxis] : 1 - point[uAxis]; // 그림 가로 위치 (면마다 방향이 달라서 뒤집힘도 따라감)
      const tileY = vStart + (corner[vAxis] === corner[4] ? point[vAxis] : 1 - point[vAxis]) * vSize; // 그림 세로 위치 (문은 절반씩)
      target.positions.push(x + point[0], y + point[1], z + point[2]);       // 위치
      target.normals.push(face.dir[0], face.dir[1], face.dir[2]);            // 면 방향
      target.uvs.push(uv.left + tileX * (uv.right - uv.left), uv.bottom + tileY * (uv.top - uv.bottom)); // 텍스처 좌표
      target.colors.push(face.shade, face.shade, face.shade);                // 면마다 밝기를 달리해 입체감
      target.lights.push(light[0], light[1]);                                // 그 칸의 하늘빛·횃불빛
    });
    target.indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3); // 삼각형 2개
  });
}

// 울타리 기둥과 가로대 범위 (0~1). 가로대는 이웃 쪽으로만 뻗습니다.
const FENCE_POST = [0.375, 0, 0.375, 0.625, 1, 0.625];                       // 가운데 기둥
const FENCE_RAILS = {                                                        // 방향별 가로대 두 줄 (아래·위)
  west: [[0, 0.375, 0.4375, 0.375, 0.5625, 0.5625], [0, 0.75, 0.4375, 0.375, 0.9375, 0.5625]],   // 왼쪽(x-)
  east: [[0.625, 0.375, 0.4375, 1, 0.5625, 0.5625], [0.625, 0.75, 0.4375, 1, 0.9375, 0.5625]],   // 오른쪽(x+)
  north: [[0.4375, 0.375, 0, 0.5625, 0.5625, 0.375], [0.4375, 0.75, 0, 0.5625, 0.9375, 0.375]],  // 뒤(z-)
  south: [[0.4375, 0.375, 0.625, 0.5625, 0.5625, 1], [0.4375, 0.75, 0.625, 0.5625, 0.9375, 1]],  // 앞(z+)
};
// 울타리 문: x축으로 놓인 문(좌우로 막음) 기준. z축 문은 x와 z를 바꿔 씁니다.
const GATE_CLOSED = [[0, 0.3125, 0.4375, 0.125, 1, 0.5625], [0.875, 0.3125, 0.4375, 1, 1, 0.5625], // 양쪽 기둥
  [0.125, 0.375, 0.4375, 0.875, 0.5625, 0.5625], [0.125, 0.75, 0.4375, 0.875, 0.9375, 0.5625],     // 가로대 두 줄
  [0.4375, 0.5625, 0.4375, 0.5625, 0.75, 0.5625]];                                                   // 가운데 세로대
const GATE_OPEN = [[0, 0.3125, 0.4375, 0.125, 1, 0.5625], [0.875, 0.3125, 0.4375, 1, 1, 0.5625],   // 양쪽 기둥
  [0, 0.375, 0.5625, 0.125, 0.5625, 0.9375], [0, 0.75, 0.5625, 0.125, 0.9375, 0.9375],               // 왼쪽 문짝 (안쪽으로 젖힘)
  [0.875, 0.375, 0.5625, 1, 0.5625, 0.9375], [0.875, 0.75, 0.5625, 1, 0.9375, 0.9375]];               // 오른쪽 문짝

/** 울타리가 그 이웃 블록 쪽으로 이어지는지 (울타리·울타리 문·꽉 찬 블록) */
function connectsFence(neighborId) {
  const type = BLOCK_TYPES[neighborId];                                      // 이웃 블록 종류
  return type.shape === 'fence' || type.shape === 'gate' || (type.solid && type.opaque); // 이어 붙는 블록
}

/**
 * 울타리·울타리 문의 상자 범위 목록을 만든다. 울타리는 이웃에 따라 가로대가 달라진다.
 * @returns {number[][]} 상자 범위 목록
 */
export function getFenceBoxes(worldX, y, worldZ, blockId) {
  const type = BLOCK_TYPES[blockId];                                         // 블록 종류
  if (type.shape === 'gate') {                                               // 울타리 문이면
    const boxes = type.open ? GATE_OPEN : GATE_CLOSED;                       // 열림·닫힘 모양
    return type.gateAxis === 'z' ? boxes.map(([x0, y0, z0, x1, y1, z1]) => [z0, y0, x0, z1, y1, x1]) : boxes; // z축 문은 x·z를 바꿈
  }
  const boxes = [FENCE_POST];                                                // 기둥은 항상
  if (connectsFence(getBlock(worldX - 1, y, worldZ))) boxes.push(...FENCE_RAILS.west);  // 왼쪽 이웃과 이음
  if (connectsFence(getBlock(worldX + 1, y, worldZ))) boxes.push(...FENCE_RAILS.east);  // 오른쪽
  if (connectsFence(getBlock(worldX, y, worldZ - 1))) boxes.push(...FENCE_RAILS.north); // 뒤
  if (connectsFence(getBlock(worldX, y, worldZ + 1))) boxes.push(...FENCE_RAILS.south); // 앞
  return boxes;                                                              // 결과를 돌려줍니다.
}

/** 문 칸이면 그림의 어느 절반을 쓸지 (위 칸은 창이 있는 위쪽 절반) { vStart, vSize } 묶음으로 돌려줌 */
function getDoorHalf(worldX, y, worldZ, blockId) {
  if (!BLOCK_TYPES[blockId].door) return { vStart: 0, vSize: 1 };            // 문이 아니면 그림 전체
  const isUpper = Boolean(BLOCK_TYPES[getBlock(worldX, y - 1, worldZ)].door); // 아래 칸도 문이면 위 칸
  return isUpper ? { vStart: 0.5, vSize: 0.5 } : { vStart: 0, vSize: 0.5 };  // 위 칸은 위쪽 절반, 아래 칸은 아래쪽 절반
}

/**
 * 블록 면의 한 꼭짓점 빛을 구한다. 면 바깥 칸과 꼭짓점 옆 두 칸·대각선 칸의 빛을 평균해서 부드러운 빛 번짐을 만든다.
 * @returns {number[]} [하늘빛 밝기, 횃불빛 밝기] (0~1)
 */
function getVertexLight(region, x, y, z, face, corner) {
  const ox = corner[0] * 2 - 1;                                         // 꼭짓점이 있는 쪽 (-1 또는 +1)
  const oy = corner[1] * 2 - 1;                                         // 위아래 쪽
  const oz = corner[2] * 2 - 1;                                         // 앞뒤 쪽
  const bx = x + face.dir[0];                                           // 면 바로 바깥 칸
  const by = y + face.dir[1];                                           // 높이
  const bz = z + face.dir[2];                                           // 앞뒤
  const ax = face.dir[0] === 0 ? 0 : 1;                                      // 면과 나란한 첫 축 (x가 수직이면 y)
  const stepA = ax === 0 ? [ox, 0, 0] : [0, oy, 0];                          // 첫 번째 옆 칸 방향
  const stepB = face.dir[2] === 0 ? [0, 0, oz] : [0, oy, 0];                 // 두 번째 옆 칸 방향 (z가 수직이면 y)
  if (face.dir[1] !== 0) {                                              // 윗면·아랫면은 x와 z
    stepA[0] = ox;                                                      // 첫 옆 칸은 좌우로
    stepA[1] = 0;                                                       // 위아래로는 안 감
    stepB[0] = 0;                                                       // 둘째 옆 칸은 좌우로 안 감
    stepB[1] = 0;                                                       // 위아래로도 안 감
    stepB[2] = oz;                                                      // 앞뒤로 감
  }
  const base = readRegionLight(region, bx, by, bz);                          // 바깥 칸 빛
  const sideA = readRegionLight(region, bx + stepA[0], by + stepA[1], bz + stepA[2]); // 옆 칸 A
  const sideB = readRegionLight(region, bx + stepB[0], by + stepB[1], bz + stepB[2]); // 옆 칸 B
  const corn = sideA < 0 && sideB < 0 ? -1 : readRegionLight(region, bx + stepA[0] + stepB[0], by + stepA[1] + stepB[1], bz + stepA[2] + stepB[2]); // 대각선 (양옆이 막혔으면 빛이 못 옴)
  let sky = 0;                                                          // 밝기 합과 센 칸 수
  let block = 0;                                                        // 횃불빛 합
  let count = 0;                                                        // 센 칸 수
  [base, sideA, sideB, corn].forEach((levels) => {                           // 네 칸마다
    if (levels < 0) return;                                                  // 막힌 칸은 빼고
    sky += lightToBrightness(levels >> 4);                                   // 하늘빛 밝기
    block += (levels & 15) > 0 ? lightToBrightness(levels & 15) : 0;         // 횃불빛 밝기 (0단계는 0)
    count += 1;                                                              // 센 칸
  });
  return count > 0 ? [sky / count, block / count] : [0, 0];                  // 평균 (모두 막혔으면 깜깜)
}

/** 칸 자기 자리의 빛 (풀·횃불·상자·울타리처럼 칸 안에 있는 블록) */
function getCellLight(region, x, y, z) {
  const levels = readRegionLight(region, x, y, z);                           // 그 칸 빛
  if (levels < 0) return [0, 0];                                             // 막혔으면 깜깜
  return [lightToBrightness(levels >> 4), (levels & 15) > 0 ? lightToBrightness(levels & 15) : 0]; // 하늘·횃불 밝기
}

/** 꼭짓점 목록으로 BufferGeometry를 만든다. */
function createGeometry(data) {
  const geometry = new THREE.BufferGeometry();                                       // 빈 모양을 만듭니다.
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3)); // 위치를 넣습니다.
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(data.normals, 3));     // 방향을 넣습니다.
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(data.uvs, 2));             // 텍스처 좌표를 넣습니다.
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3));       // 밝기를 넣습니다.
  if (data.lights.length > 0) geometry.setAttribute('light', new THREE.Float32BufferAttribute(data.lights, 2)); // 칸마다 빛 (땅·물만)
  geometry.setIndex(data.indices);                                                        // 삼각형 순서를 넣습니다.
  return geometry;                                                                        // 만든 모양을 돌려줍니다.
}

/** 빈 꼭짓점 목록 묶음을 만든다. */
function createMeshData() {
  return { positions: [], normals: [], uvs: [], colors: [], lights: [], indices: [] }; // 위치·방향·텍스처 좌표·밝기·빛·삼각형 순서
}

const PART_MATERIALS = { mesh: blockMaterial, waterMesh: waterMaterial, lavaMesh: lavaMaterial }; // 청크 물체마다 쓰는 재질

/**
 * 청크 물체를 새 모양으로 바꾸거나(있으면) 새로 만든다. 면이 하나도 없으면 물체를 치운다.
 * @param {'mesh'|'waterMesh'|'lavaMesh'} partName - 청크의 어느 물체인지 (땅·물·용암)
 * @returns {THREE.Mesh|null} 청크 물체
 */
function updateChunkPart(chunk, partName, data) {
  const oldMesh = chunk[partName];                                         // 지금 걸려 있는 물체 (없으면 null)
  const size = CONFIG.CHUNK_SIZE;                                          // 청크 크기입니다.
  if (data.indices.length === 0) {                                         // 그릴 면이 없으면
    if (oldMesh) {                                                      // 예전 물체를 치우고 메모리를 풉니다.
      scene.remove(oldMesh);                                            // 무대에서 빼고
      oldMesh.geometry.dispose();                                       // 모양 메모리를 풂
    }
    return null;                                                           // 물체 없음
  }
  const geometry = createGeometry(data);                                   // 새 모양입니다.
  if (oldMesh) {                                                           // 예전 그림이 있으면
    oldMesh.geometry.dispose();                                            // 예전 모양의 메모리를 풀고
    oldMesh.geometry = geometry;                                           // 새 모양으로 바꿉니다.
    return oldMesh;                                                        // 물체는 그대로 씁니다.
  }
  const mesh = new THREE.Mesh(geometry, PART_MATERIALS[partName]);                         // 처음이면 물체를 만들고
  mesh.position.set(chunk.cx * size, 0, chunk.cz * size);                  // 청크 자리로 옮긴 뒤
  scene.add(mesh);                                                         // 무대에 넣습니다.
  return mesh;                                                             // 만든 물체입니다.
}

const SPECIAL_SHAPES = new Set(['cross', 'box', 'portal', 'fence', 'gate']); // 따로 그리는 모양들

/**
 * 네모가 아닌 블록(풀·상자·문·사다리·울타리·세계 문)을 그 모양대로 넣는다.
 * @param {{solid:object, water:object}} layers - 땅 꼭짓점 목록과 반투명 꼭짓점 목록
 * @param {{localX:number, y:number, localZ:number, worldX:number, worldZ:number, blockId:number}} cell - 그릴 칸
 * @param {object} region - 칸마다 빛을 계산해 둔 범위
 * @returns {boolean} 여기서 그렸으면 true (네모 블록이면 false)
 */
function pushShapedBlock({ solid, water }, cell, region) {
  const { localX, y, localZ, worldX, worldZ, blockId } = cell;  // 칸 정보
  const shape = getBlockShape(blockId);                         // 블록 모양
  if (!SPECIAL_SHAPES.has(shape)) return false;                 // 네모 블록 (대부분 여기서 끝나서 빠름)
  const light = getCellLight(region, worldX, y, worldZ);        // 그 칸의 빛
  const place = { x: localX, y, z: localZ, blockId };           // 놓을 자리와 블록
  if (shape === 'cross') {                                      // X자 그림 블록 (풀·꽃·횃불)
    pushCrossFaces(solid, place, { brightness: 0.92, light }); // 비스듬한 판 두 장
  } else if (shape === 'box') {                                 // 상자·문·사다리
    pushBoxFaces(solid, place, { ...getDoorHalf(worldX, y, worldZ, blockId), light }); // 작은 상자 모양으로
  } else if (shape === 'portal') {                              // 다른 세계로 가는 문
    pushBoxFaces(water, place, { light }); // 반투명하게
  } else {                                                      // 울타리·울타리 문
    getFenceBoxes(worldX, y, worldZ, blockId).forEach((box) => pushBoxFaces(solid, place, { light, box })); // 막대마다
  }
  return true;                                                  // 그렸음
}

/**
 * 네모 블록의 한 면(꼭짓점 4개와 삼각형 2개)을 목록에 넣는다.
 * @param {object} target - 꼭짓점 목록 (땅·물·용암 중 하나)
 * @param {object} cell - 그릴 칸 (lowerTop: 수면이라 윗면을 낮추는지, liquid: 물·용암인지)
 * @param {{face:object, region:object}} side - 그릴 면과 빛 범위
 */
function pushCubeFace(target, cell, { face, region }) {
  const { localX, y, localZ, worldX, worldZ, blockId, liquid, lowerTop, blockHeight } = cell; // 칸 정보
  const uv = getTileUV(getFaceTile(blockId, face));                 // 이 면에 쓸 텍스처 칸 범위입니다. 앞면 그림도
  const firstVertex = target.positions.length / 3;                  // 이번 면 첫 꼭짓점 번호입니다.
  for (const corner of face.corners) {                          // 꼭짓점 4개를
    const cornerY = corner[1] === 1 && lowerTop ? WATER_SURFACE : corner[1] * blockHeight; // 수면이면 위쪽 꼭짓점을 낮춥니다. 낮은 블록도 낮춤
    const cornerV = face.dir[1] === 0 ? corner[4] * blockHeight : corner[4]; // 옆면은 그림 아래쪽만 씁니다. (낮은 블록이 찌그러지지 않게)
    target.positions.push(localX + corner[0], y + cornerY, localZ + corner[2]); // 위치를 넣습니다.
    target.normals.push(face.dir[0], face.dir[1], face.dir[2]);     // 방향을 넣습니다.
    target.uvs.push(uv.left + corner[3] * (uv.right - uv.left), uv.bottom + cornerV * (uv.top - uv.bottom)); // 텍스처 좌표를 넣습니다.
    const brightness = liquid ? 1 : AO_BRIGHTNESS[getVertexAmbientOcclusion(worldX, y, worldZ, face, corner)]; // 구석 그늘 밝기입니다. 물은 그늘 없음
    target.colors.push(brightness, brightness, brightness);         // 밝기를 색으로 넣습니다.
    const light = getVertexLight(region, worldX, y, worldZ, face, corner); // 이 꼭짓점의 하늘빛·횃불빛 (둘레 칸 평균)
    target.lights.push(light[0], light[1]);                         // 빛을 넣습니다.
  }
  target.indices.push(firstVertex, firstVertex + 1, firstVertex + 2, firstVertex + 2, firstVertex + 1, firstVertex + 3); // 삼각형 2개입니다.
}

/**
 * 네모 블록에서 밖으로 보이는 면만 넣는다. 가려진 면은 만들지 않는다. (PERF)
 * @param {object} layers - 땅·물·용암 꼭짓점 목록
 */
function pushCubeBlock({ solid, water, lava }, cell, region) {
  const { y, worldX, worldZ, blockId } = cell;                  // 칸 정보
  const liquid = isLiquid(blockId);                                 // 물인지
  const target = isLava(blockId) ? lava : liquid ? water : solid;      // 용암·물은 따로 모읍니다.
  const blockHeight = getBlockHeight(blockId);                      // 블록 높이 (침대는 1보다 낮음)
  const lowerTop = liquid && !isLiquid(getBlock(worldX, y + 1, worldZ)); // 위가 물이 아니면 수면이라 윗면을 조금 낮춥니다.
  cell.liquid = liquid;                                         // 면을 그릴 때 쓸 정보를 더함: 액체인지
  cell.lowerTop = lowerTop;                                     // 수면이라 낮출지
  cell.blockHeight = blockHeight;                               // 블록 높이
  for (const face of CUBE_FACES) {                                  // 6면을 하나씩 봅니다.
    const neighbor = getBlock(worldX + face.dir[0], y + face.dir[1], worldZ + face.dir[2]); // 면 바깥 칸입니다.
    if (!shouldDrawFace(blockId, neighbor) && !(blockHeight < 1 && face.dir[1] === 1)) continue; // 가려진 면은 건너뜁니다. 낮은 블록 윗면은 위가 막혀도 보임
    pushCubeFace(target, cell, { face, region });               // 이 면을 넣습니다.
  }
}

/**
 * 청크의 보이는 면만 모아 메시(그림)로 만든다. 땅(불투명·구멍 난 블록)과 물(반투명)을 따로 만든다.
 * PERF: 블록마다 물체를 만들지 않고 청크 하나를 물체 2개로 합친다. 다른 블록에 가려진 면은 아예 만들지 않는다.
 * @param {object} chunk - 그릴 청크
 */
export function buildChunkMesh(chunk) {
  const size = CONFIG.CHUNK_SIZE;                     // 청크 크기입니다.
  const layers = { solid: createMeshData(), water: createMeshData(), lava: createMeshData() }; // 땅·물·용암 꼭짓점 목록
  const region = computeChunkLight(chunk);            // 이 청크와 둘레의 칸마다 빛을 먼저 계산합니다.
  for (let y = 0; y < CONFIG.WORLD_HEIGHT; y++) {                         // 아래층부터
    for (let localZ = 0; localZ < size; localZ++) {                       // 앞뒤로
      for (let localX = 0; localX < size; localX++) {                     // 좌우로
        const blockId = chunk.blocks[getBlockIndex(localX, y, localZ)];   // 이 칸의 블록입니다.
        if (blockId === BLOCK_ID.air) continue;                           // 공기는 그리지 않습니다.
        const worldX = chunk.cx * size + localX;                          // 월드 x입니다.
        const worldZ = chunk.cz * size + localZ;                          // 월드 z입니다.
        const cell = { localX, y, localZ, worldX, worldZ, blockId }; // 이 칸의 정보
        if (pushShapedBlock(layers, cell, region)) continue; // 풀·문·울타리 같은 모양 블록은 따로 그립니다.
        pushCubeBlock(layers, cell, region);                    // 네모 블록은 보이는 면만 그립니다.
      }
    }
  }
  chunk.mesh = updateChunkPart(chunk, 'mesh', layers.solid);        // 땅 물체를 바꿉니다.
  chunk.isMeshed = true;                                                                  // 화면에 그렸다고 표시합니다. (블록 데이터만 있는 청크와 구분)
  chunk.waterMesh = updateChunkPart(chunk, 'waterMesh', layers.water); // 물 물체를 바꿉니다.
  if (chunk.waterMesh) chunk.waterMesh.renderOrder = 1;                          // 물은 땅을 다 그린 다음에 그려야 비쳐 보입니다.
  chunk.lavaMesh = updateChunkPart(chunk, 'lavaMesh', layers.lava); // 용암 그림
}

/**
 * 블록 하나의 모양(가운데가 원점인 1×1×1 상자)을 만든다. 손에 든 블록에 쓴다.
 * @param {number} blockId - 블록 번호
 * @returns {THREE.BufferGeometry} 모양
 */
export function buildBlockGeometry(blockId) {
  const data = createMeshData();                                         // 꼭짓점 목록입니다.
  const center = { x: -0.5, y: -0.5, z: -0.5, blockId };                  // 가운데가 원점이 되는 자리
  if (getBlockShape(blockId) === 'cross') {                              // 풀·꽃·횃불은 X자 그림으로
    pushCrossFaces(data, center, { brightness: 1 });                  // 가운데가 원점이 되게
    return createGeometry(data);                                         // 결과를 돌려줍니다.
  }
  if (getBlockShape(blockId) === 'box') {                                // 상자·문·사다리는 칸 안 작은 상자로
    pushBoxFaces(data, center);                       // 가운데가 원점이 되게
    return createGeometry(data);                                         // 결과를 돌려줍니다.
  }
  if (getBlockShape(blockId) === 'fence' || getBlockShape(blockId) === 'gate') { // 울타리·울타리 문 (손에 들 때는 이웃 없이)
    const boxes = getBlockShape(blockId) === 'gate' ? getFenceBoxes(0, -1, 0, blockId) : [FENCE_POST, ...FENCE_RAILS.west, ...FENCE_RAILS.east]; // 울타리는 양옆으로 이어진 모양
    boxes.forEach((box) => pushBoxFaces(data, center, { box })); // 막대마다
    return createGeometry(data);                                         // 결과를 돌려줍니다.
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
