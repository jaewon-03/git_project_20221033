/**
 * placing.js
 * 역할: 블록과 씨앗·문·사다리를 놓고, 괭이로 밭을 간다.
 * 사용처: interaction.js가 우클릭할 때 부른다.
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { BLOCK_ID, BLOCK_TYPES, getBlockHeight, getBlockShape, isLiquid, isReplaceable, isSolid } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { breakBlockAt } from './breaking.js'; // 부수기(breaking.js)에서 가져옵니다.
import { getBlock, setBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { getLookDirection } from './view.js'; // 시점(view.js)에서 가져옵니다.
import { getSelectedBlockId, useSelectedItem, wearSelectedTool } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다.
import { playBlockSound, playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { rayDirection } from './targeting.js'; // 조준(targeting.js)에서 가져옵니다.
import { showMessage } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { swingHand } from './hand.js'; // 손(hand.js)에서 가져옵니다.

/**
 * 블록 자리가 플레이어 몸과 겹치는지 확인한다. (내 몸 안에 블록을 놓아 끼이지 않게)
 * @returns {boolean} 겹치면 true
 */
export function isInsidePlayer(x, y, z) {
  const half = CONFIG.PLAYER_WIDTH / 2;                         // 몸 폭의 절반입니다.
  const position = state.position;                              // 플레이어 발 위치입니다.
  const overlapX = x < position.x + half && x + 1 > position.x - half;             // 좌우로 겹치는지
  const overlapY = y < position.y + CONFIG.PLAYER_HEIGHT && y + 1 > position.y;    // 위아래로 겹치는지
  const overlapZ = z < position.z + half && z + 1 > position.z - half;             // 앞뒤로 겹치는지
  return overlapX && overlapY && overlapZ;                      // 세 방향 모두 겹쳐야 겹친 것입니다.
}

/**
 * 풀·꽃·횃불을 그 자리에 놓을 수 있는지 (아래가 단단해야 하고, 풀·꽃은 흙이나 잔디 위)
 */
function canSupport(blockId, x, y, z) {
  if (!BLOCK_TYPES[blockId].support) return true;               // 받침이 필요 없는 블록이면 됨
  if (isLiquid(getBlock(x, y, z))) return false;                // 물속에는 못 놓음
  const belowId = getBlock(x, y - 1, z);                        // 아래 블록
  const soil = BLOCK_TYPES[blockId].soil;                       // 놓을 수 있는 바닥 이름들 (묘목: 잔디·흙, 밀: 농지)
  if (soil) return soil.includes(BLOCK_TYPES[belowId].key);     // 정해 둔 바닥 위에만 (농지는 높이가 1보다 낮아도 됨)
  if (!isSolid(belowId) || getBlockHeight(belowId) < 1) return false; // 단단한 보통 블록이어야
  const needsSoil = [BLOCK_ID.tallGrass, BLOCK_ID.flowerRed, BLOCK_ID.flowerYellow].includes(blockId); // 풀·꽃인지
  return !needsSoil || belowId === BLOCK_ID.grass || belowId === BLOCK_ID.dirt; // 풀·꽃은 잔디·흙 위에만
}

/**
 * 조준한 면의 바깥쪽 칸에 고른 블록을 놓는다. (우클릭)
 * @returns {boolean} 놓았으면 true
 */
export function placeBlockAtTarget() {
  const target = state.target;                                  // 지금 조준한 블록입니다.
  const blockId = getSelectedBlockId();                         // 고른 칸의 블록 (빈 칸이면 null)
  if (!target || blockId === null) return false;                // 조준한 블록이 없거나 빈 칸이면 아무것도 안 합니다.
  const targetId = getBlock(target.x, target.y, target.z);      // 조준한 블록
  const intoTarget = isReplaceable(targetId) || getBlockShape(targetId) === 'cross'; // 풀·꽃을 조준했으면 그 칸에 놓기
  if (intoTarget && !isReplaceable(targetId)) return false;     // 꽃·횃불 칸에는 놓지 않습니다. (풀만 덮어씀)
  const x = intoTarget ? target.x : target.x + target.normal.x; // 맞은 면 방향으로 한 칸 바깥입니다. 풀이면 그 칸
  const y = intoTarget ? target.y : target.y + target.normal.y; // (윗면이면 한 칸 위)
  const z = intoTarget ? target.z : target.z + target.normal.z; // (옆면이면 그 옆 칸)
  if (!isReplaceable(getBlock(x, y, z))) return false;          // 이미 블록이 있으면 놓지 않습니다. 물 자리에는 놓을 수 있습니다.
  if (isSolid(blockId) && isInsidePlayer(x, y, z)) return false; // 내 몸과 겹치면 놓지 않습니다. 풀·횃불은 겹쳐도 됨
  if (!canSupport(blockId, x, y, z)) return false;              // 풀·꽃·횃불은 받침이 있어야
  if (!setBlock(x, y, z, blockId)) return false;                // 고른 종류의 블록을 놓습니다.
  useSelectedItem();                                            // 인벤토리에서 하나 줄입니다.
  playBlockSound(BLOCK_TYPES[blockId].sound, 'place');          // 놓는 소리
  swingHand();                                                  // 손을 휘두릅니다.
  return true;                                                  // 놓았습니다.
}

/**
 * 조준한 면 바깥쪽에 물건을 놓을 칸을 찾는다. 풀을 조준했으면 그 칸 자체.
 * @returns {{x:number, y:number, z:number}|null}
 */
export function getPlaceCell(target) {
  const targetId = getBlock(target.x, target.y, target.z);      // 조준한 블록
  if (isReplaceable(targetId)) return { x: target.x, y: target.y, z: target.z }; // 풀이면 그 칸에
  const cell = { x: target.x + target.normal.x, y: target.y + target.normal.y, z: target.z + target.normal.z }; // 맞은 면 바깥 칸
  return isReplaceable(getBlock(cell.x, cell.y, cell.z)) ? cell : null; // 비어 있어야 놓을 수 있음
}

/** 사다리: 옆면에만, 붙는 벽 방향으로 놓는다. 놓은 블록 번호를 돌려준다 (못 놓으면 null) */
function placeLadder(target, cell) {
  if (target.normal.y !== 0 || !isSolid(getBlock(target.x, target.y, target.z)) || getBlockShape(getBlock(target.x, target.y, target.z)) !== 'cube') { // 벽 옆면이 아니면 안 됨
    showMessage('사다리는 블록 옆면에 붙여요');                           // 놓는 법을 알려 줌
    return null;                                              // 못 놓음
  }
  const key = target.normal.x === 1 ? 'ladderW' : target.normal.x === -1 ? 'ladderE' : target.normal.z === 1 ? 'ladderN' : 'ladderS'; // 벽이 있는 쪽 (벽에서 나온 방향의 반대)
  const placed = BLOCK_ID[key];                                     // 그 방향 사다리
  if (!setBlock(cell.x, cell.y, cell.z, placed)) return null; // 놓음
  return placed;                                                // 놓은 블록
}

/** 울타리 문: 내 앞을 가로막는 방향으로 놓는다. 놓은 블록 번호를 돌려준다 (못 놓으면 null) */
function placeGate(cell) {
  if (isInsidePlayer(cell.x, cell.y, cell.z)) return null;     // 몸이 있는 자리에는 못 놓음
  const look = getLookDirection(rayDirection);                  // 보는 방향
  const placed = Math.abs(look.z) >= Math.abs(look.x) ? BLOCK_ID.gateClosedX : BLOCK_ID.gateClosedZ; // 내 앞을 가로막는 방향으로
  if (!setBlock(cell.x, cell.y, cell.z, placed)) return null;  // 놓기
  return placed;                                                // 놓은 블록
}

/** 문: 두 칸 높이로, 바라보는 방향에 맞게 놓는다. 놓은 블록 번호를 돌려준다 (못 놓으면 null) */
function placeDoor(cell) {
  const below = getBlock(cell.x, cell.y - 1, cell.z);         // 문 아래 블록
  const upperFree = isReplaceable(getBlock(cell.x, cell.y + 1, cell.z)); // 위 칸도 비었는지
  if (!isSolid(below) || getBlockHeight(below) < 1 || !upperFree) { // 자리 확인
    showMessage('문은 땅 위 두 칸 빈 곳에 놓아요');                       // 놓을 자리를 알려 줌
    return null;                                              // 못 놓음
  }
  if (isInsidePlayer(cell.x, cell.y, cell.z) || isInsidePlayer(cell.x, cell.y + 1, cell.z)) return null; // 내 몸과 겹치면 안 됨
  const look = getLookDirection(rayDirection);                // 바라보는 방향
  const placed = Math.abs(look.z) >= Math.abs(look.x) ? BLOCK_ID.doorClosedX : BLOCK_ID.doorClosedZ; // 앞뒤를 보면 좌우로 막는 문, 옆을 보면 앞뒤로 막는 문
  if (!setBlock(cell.x, cell.y, cell.z, placed)) return null; // 아래 칸
  setBlock(cell.x, cell.y + 1, cell.z, placed);               // 위 칸
  return placed;                                                // 놓은 블록
}

/** 씨앗 (밀 싹): 농지 위에만 심는다. 놓은 블록 번호를 돌려준다 (못 놓으면 null) */
function placeSeed(kind, cell) {
  const placed = BLOCK_ID[kind];                                    // 놓을 블록
  if (!canSupport(placed, cell.x, cell.y, cell.z)) {          // 바닥 확인
    showMessage('씨앗은 괭이로 간 농지에 심어요');                         // 심는 법을 알려 줌
    return null;                                              // 못 놓음
  }
  if (!setBlock(cell.x, cell.y, cell.z, placed)) return null; // 심음
  return placed;                                                // 놓은 블록
}

/**
 * 씨앗·문·사다리처럼 '물건'으로 들고 있다가 블록으로 놓는 것을 놓는다.
 * @param {string} kind - 'wheat0' 씨앗 / 'door' 문 / 'ladder' 사다리
 */
export function placeItemBlock(kind) {
  const target = state.target;                                  // 조준한 블록
  if (!target) return false;                                    // 조준한 게 없으면 끝
  const cell = getPlaceCell(target);                            // 놓을 칸
  if (!cell) return false;                                      // 자리가 없으면 끝
  let placed = null;                                            // 실제로 놓은 블록 번호
  if (kind === 'ladder') placed = placeLadder(target, cell);    // 사다리
  else if (kind === 'gate') placed = placeGate(cell);           // 울타리 문
  else if (kind === 'door') placed = placeDoor(cell);           // 문
  else placed = placeSeed(kind, cell);                          // 씨앗
  if (placed === null) return false;                            // 못 놓음
  useSelectedItem();                                            // 하나 씀
  playBlockSound(BLOCK_TYPES[placed].sound, 'place');           // 놓는 소리
  swingHand();                                                  // 손을 휘두름
  return true;                                                  // 놓았음
}

/** 괭이로 잔디·흙을 갈아 농지로 만든다. (위가 비어 있어야) */
export function tillTarget() {
  const target = state.target;                                  // 조준한 블록
  swingHand();                                                  // 손을 휘두름
  if (!target) return false;                                    // 없으면 끝
  const blockId = getBlock(target.x, target.y, target.z);       // 조준한 블록
  if (blockId !== BLOCK_ID.grass && blockId !== BLOCK_ID.dirt) return false; // 잔디·흙만 갈 수 있음
  const aboveId = getBlock(target.x, target.y + 1, target.z);   // 위 칸
  if (aboveId !== BLOCK_ID.air && !isReplaceable(aboveId)) return false; // 위가 막혀 있으면 안 됨
  if (aboveId !== BLOCK_ID.air) breakBlockAt(target.x, target.y + 1, target.z, true); // 풀이 있으면 베고 (가끔 씨앗)
  setBlock(target.x, target.y, target.z, BLOCK_ID.farmland);    // 농지로
  wearSelectedTool(1);                                          // 괭이가 조금 닳음
  playEffect('till');                                           // 사각
  return true;                                                  // 갈았음
}
