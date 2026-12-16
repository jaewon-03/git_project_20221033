/**
 * breaking.js
 * 역할: 블록을 부수고 떨어질 물건을 떨어뜨린다. 얹힌 풀·붙은 사다리·문 반쪽도 같이 치운다.
 * 사용처: interaction.js가 다 캔 순간 breakTargetBlock()을 부른다.
 */

import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { BLOCK_ID, BLOCK_TYPES, getDropCount, getDropKey } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { ITEM_TYPES, getEnchantLevel, getIdByKey, isTool } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { breakPortalsNear } from './travel.js'; // 세계 이름(travel.js)에서 가져옵니다.
import { completeGoal } from './journal.js'; // 모험 일지(journal.js)에서 가져옵니다.
import { fillWaterAround, getBlock, setBlock, toBlockKey } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { getSelectedItemId, wearSelectedTool } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다.
import { playBlockSound } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { shatterCrystal } from './boss-crystals.js'; // 회복 수정(boss-crystals.js)에서 가져옵니다.
import { showMessage } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { CONFIG } from './config.js'; // [NEW] 세계 바닥 높이(config.js)를 가져옵니다.
import { spawnBreakParticles } from './particles.js'; // 파편(particles.js)에서 가져옵니다.
import { spawnDrop } from './drops.js'; // 떨어진 물건(drops.js)에서 가져옵니다.
import { spawnXpOrbs } from './survival.js'; // 경험치(survival.js)에서 가져옵니다.
import { takeAllFromChest } from './chests.js'; // 상자(chests.js)에서 가져옵니다.

/** 지금 든 물건(칸)에 걸린 마법 단계 */
export function getHeldEnchant(key) {
  return getEnchantLevel(state.slots[state.selectedSlot], key); // 빈손이면 0
}

/**
 * 지금 든 도구가 그 블록에 맞는 도구인지와 등급을 본다.
 * @returns {{held: object|null, isRightTool: boolean, canHarvest: boolean}}
 */
export function getToolInfo(blockId) {
  const type = BLOCK_TYPES[blockId];                            // 블록 종류
  const heldId = getSelectedItemId();                           // 든 물건
  const held = heldId !== null && isTool(heldId) ? ITEM_TYPES[heldId] : null; // 도구 정보 (재료·블록이면 null)
  const isRightTool = Boolean(held && type.tool === held.kind); // 돌에 곡괭이, 나무에 도끼, 흙에 삽
  const canHarvest = !type.needsTool || (isRightTool && held.tier >= type.needsTool); // 곡괭이가 필요한 블록은 알맞은 등급이어야 물건이 나옴
  return { held, isRightTool, canHarvest };                     // 결과를 돌려줍니다.
}

/**
 * (x, y, z) 블록을 부수고 떨어질 물건을 떨어뜨린다. 위에 얹힌 풀·꽃·횃불도 함께 떨어진다.
 * @param {boolean} canHarvest - 알맞은 도구로 캤는지 (아니면 아무것도 안 떨어짐)
 */
export function breakBlockAt(x, y, z, canHarvest) {
  const brokenId = getBlock(x, y, z);                           // 부수기 전 블록
  if (brokenId === BLOCK_ID.air) return false;                  // 빈 칸은 부술 것이 없음
  if (BLOCK_TYPES[brokenId].unbreakable && !state.isCreative) return false; // 기반암·문 틀은 크리에이티브에서만 부술 수 있음
  if (brokenId === BLOCK_ID.bedrock && y === CONFIG.WORLD_BOTTOM_Y) { // [NEW] 세계의 맨 밑바닥은 크리에이티브에서도
    showMessage('세계의 맨 밑바닥이에요 · 더는 팔 수 없어요');       // [NEW] 부수면 세계 밖으로 떨어지므로 막음
    return false;                                               // [NEW] 부수지 않음
  }
  if (BLOCK_TYPES[brokenId].crystal) return shatterCrystal(x, y, z); // 회복 수정은 터짐
  if (!setBlock(x, y, z, BLOCK_ID.air)) return false;           // 공기로 바꿔 지웁니다.
  if (brokenId === BLOCK_ID.spawner) completeGoal('spawner');     // 소환석을 부숨
  if (BLOCK_TYPES[brokenId].door) breakOtherDoorHalf(x, y, z);  // 문이면 위·아래 다른 반쪽도 함께 치웁니다. (문은 하나만 떨어짐)
  if (BLOCK_TYPES[brokenId].container) {                        // 상자면
    takeAllFromChest(toBlockKey(x, y, z)).forEach((item) => spawnDrop(item, x + 0.5, y + 0.5, z + 0.5)); // 안의 물건을 모두 쏟습니다.
  }
  if (canHarvest && !state.isCreative && BLOCK_TYPES[brokenId].xp) spawnXpOrbs(BLOCK_TYPES[brokenId].xp, x + 0.5, y + 0.5, z + 0.5); // 광석은 경험치 구슬도
  spawnBreakParticles(x, y, z, brokenId);                       // 조각을 튀게 하고
  playBlockSound(BLOCK_TYPES[brokenId].sound, 'break');         // 부서지는 소리
  const dropKey = canHarvest && !state.isCreative ? getDropKey(brokenId) : null; // 떨어질 물건 (크리에이티브는 없음)
  const fortune = dropKey && dropKey !== BLOCK_TYPES[brokenId].key && BLOCK_TYPES[brokenId].key.endsWith('Ore') ? getHeldEnchant('fortune') : 0; // 행운은 광석에서 나오는 물건에만
  if (dropKey) spawnDrop({ id: getIdByKey(dropKey), count: getDropCount(brokenId) * (1 + Math.floor(Math.random() * (fortune + 1))) }, x + 0.5, y + 0.3, z + 0.5); // 떨어뜨립니다. (행운 단계만큼 더 나올 수 있음)
  (state.isCreative ? [] : BLOCK_TYPES[brokenId].bonusDrops || []).forEach(([key, chance]) => { // 가끔 나오는 것 (나뭇잎 → 사과) 여러 가지 (나뭇잎 → 사과·묘목, 풀 → 씨앗)
    if (Math.random() < chance) spawnDrop({ id: getIdByKey(key), count: 1 }, x + 0.5, y + 0.3, z + 0.5); // 정한 확률로 덤을 떨어뜨립니다.
  });
  const aboveId = getBlock(x, y + 1, z);                        // 바로 위 블록
  if (BLOCK_TYPES[aboveId].support) breakBlockAt(x, y + 1, z, true); // 풀·꽃·횃불이 얹혀 있었으면 함께 떨어집니다.
  breakDetachedLadders(x, y, z);                                // 이 블록에 붙어 있던 사다리도 떨어집니다.
  if (brokenId === BLOCK_ID.obsidian) breakPortalsNear(x, y, z); // 틀이 깨진 지옥문은 꺼짐
  fillWaterAround(x, y, z);                                     // 옆에 물·용암이 있으면 흘러들어 옵니다.
  return true;                                                  // 됐다고 알려 줍니다.
}

/** 문 한쪽을 부수면 위나 아래의 다른 반쪽도 물건 없이 치운다. */
function breakOtherDoorHalf(x, y, z) {
  [y + 1, y - 1].forEach((otherY) => {                          // 위·아래 칸
    if (BLOCK_TYPES[getBlock(x, otherY, z)].door) setBlock(x, otherY, z, BLOCK_ID.air); // 문이면 치움
  });
}

// 사다리 방향별로 붙어 있는 벽 쪽 (사다리 칸 + 이만큼 = 벽 칸)
const LADDER_WALL = { ladderW: [-1, 0], ladderE: [1, 0], ladderN: [0, -1], ladderS: [0, 1] };

/** (x, y, z) 블록이 없어져서 옆 칸 사다리가 붙을 벽이 사라졌으면 그 사다리를 떨어뜨린다. */
function breakDetachedLadders(x, y, z) {
  Object.entries(LADDER_WALL).forEach(([key, [dx, dz]]) => {    // 방향마다
    const lx = x - dx;                                          // 이 블록을 벽으로 쓰는 사다리 자리
    const lz = z - dz;                                          // (앞뒤)
    if (getBlock(lx, y, lz) === BLOCK_ID[key]) breakBlockAt(lx, y, lz, true); // 그 방향 사다리면 떨어짐
  });
}

/**
 * 조준한 블록을 다 캐서 부순다. 얻은 블록은 인벤토리에 들어가고, 물가였다면 물이 흘러든다.
 */
export function breakTargetBlock() {
  const target = state.target;                                  // 지금 조준한 블록입니다.
  if (!target) return;                                          // 조준한 블록이 없으면 아무것도 안 합니다.
  const blockId = getBlock(target.x, target.y, target.z);       // 부수는 블록
  const { held, canHarvest } = getToolInfo(blockId);            // 든 도구
  if (BLOCK_TYPES[blockId].unbreakable && !state.isCreative) {  // 안내
    showMessage(`${BLOCK_TYPES[blockId].name}은(는) 부술 수 없어요`);   // 부술 수 없다고 알림
    return;                                                     // 여기서 끝
  }
  if (!breakBlockAt(target.x, target.y, target.z, canHarvest)) return; // 부수고 떨어뜨립니다.
  if (held && BLOCK_TYPES[blockId].hardness > 0) wearSelectedTool(1); // 도구로 캤으면 조금 닳습니다. (풀·꽃은 안 닳음)
  if (!canHarvest && !state.isCreative) showMessage('알맞은 곡괭이가 있어야 얻을 수 있어요');  // 아무것도 안 나온 이유
  state.breaking.key = '';                                      // 캐기를 끝냅니다.
  state.breaking.progress = 0;                                  // 처음부터 다시 캠
}
