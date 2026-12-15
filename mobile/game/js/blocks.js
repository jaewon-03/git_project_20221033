/**
 * blocks.js
 * 역할: 블록 종류(번호·이름·색·면 그림·성질)와 텍스처 아틀라스(그림 모음판)를 만든다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.

// 블록 번호(배열 위치)와 이름·색·성질입니다. 0번은 빈칸(공기)입니다.
// 숫자로 저장하면 메모리를 적게 쓰므로(Uint8Array) 세계 안에서는 번호로, 사람이 볼 때는 이름(key)으로 씁니다.
// NOTE: 저장된 세계가 깨지지 않게 예전 번호(0~6)는 그대로 두고 새 블록은 뒤에 붙입니다.
// 성질: solid(부딪힘) / opaque(뒤가 안 보임) / cutout(구멍 난 그림: 나뭇잎·유리) / liquid(물) / hardness(캐는 시간, 초) / sound(소리 종류) / drop(부수면 얻는 블록, null이면 없음)
export const BLOCK_TYPES = [
  { key: 'air', name: '공기', solid: false, opaque: false },                                                                     // 0: 빈칸
  { key: 'grass', name: '잔디', color: 0x5fa83a, faces: { top: 'grass-top', side: 'grass-side', bottom: 'dirt' }, solid: true, opaque: true, hardness: 0.5, sound: 'grass', drop: 'dirt', tool: 'shovel' }, // 1: 잔디 부수면 흙이 나옴 삽으로 빨리
  { key: 'dirt', name: '흙', color: 0x8b5a2b, faces: { top: 'dirt', side: 'dirt', bottom: 'dirt' }, solid: true, opaque: true, hardness: 0.45, sound: 'soft', tool: 'shovel' },              // 2: 흙 삽으로 빨리
  { key: 'stone', name: '돌', color: 0x8a8a8a, faces: { top: 'stone', side: 'stone', bottom: 'stone' }, solid: true, opaque: true, hardness: 1.5, sound: 'stone', tool: 'pickaxe', needsTool: 1 },       // 3: 돌 곡괭이로 빨리 캠 곡괭이가 없으면 아주 느리고 아무것도 안 나옴
  { key: 'wood', name: '나무', color: 0x7a5530, faces: { top: 'wood-top', side: 'wood-side', bottom: 'wood-top' }, solid: true, opaque: true, hardness: 1.4, sound: 'wood', tool: 'axe' }, // 4: 나무 도끼로 빨리 (위아래는 나이테, 옆은 나무껍질)
  { key: 'brick', name: '벽돌', color: 0xa84834, faces: { top: 'brick', side: 'brick', bottom: 'brick' }, solid: true, opaque: true, hardness: 1.6, sound: 'stone', tool: 'pickaxe', needsTool: 1 },      // 5: 벽돌 곡괭이로 빨리 캠 곡괭이 필요
  { key: 'snow', name: '눈', color: 0xeef4fa, faces: { top: 'snow', side: 'snow-side', bottom: 'dirt' }, solid: true, opaque: true, hardness: 0.3, sound: 'soft', tool: 'shovel' },        // 6: 눈 삽으로 빨리 (산꼭대기 맨 위)
  { key: 'sand', name: '모래', color: 0xdbcd96, faces: { top: 'sand', side: 'sand', bottom: 'sand' }, solid: true, opaque: true, hardness: 0.45, sound: 'soft', tool: 'shovel' },          // 7: 모래 삽으로 빨리 (물가·물 밑)
  { key: 'water', name: '물', color: 0x346cc4, faces: { top: 'water', side: 'water', bottom: 'water' }, solid: false, opaque: false, liquid: true },                       // 8: 물 (지나갈 수 있고 반투명)
  { key: 'leaves', name: '나뭇잎', color: 0x3a7c2c, faces: { top: 'leaves', side: 'leaves', bottom: 'leaves' }, solid: true, opaque: false, cutout: true, hardness: 0.25, sound: 'grass', drop: null, bonusDrops: [['apple', 0.06], ['sapling', 0.05]] }, // 9: 나뭇잎 6% 확률로 사과 (구멍 사이로 뒤가 보임)
  { key: 'planks', name: '나무 판자', color: 0xb08652, faces: { top: 'planks', side: 'planks', bottom: 'planks' }, solid: true, opaque: true, hardness: 1, sound: 'wood', tool: 'axe' }, // 10: 나무 판자 도끼로 빨리
  { key: 'glass', name: '유리', color: 0xcde8f0, faces: { top: 'glass', side: 'glass', bottom: 'glass' }, solid: true, opaque: false, cutout: true, hardness: 0.3, sound: 'glass', drop: null }, // 11: 유리 (깨지면 사라짐)
  { key: 'coalOre', name: '석탄 광석', color: 0x5a5a5e, faces: { top: 'coal-ore', side: 'coal-ore', bottom: 'coal-ore' }, solid: true, opaque: true, hardness: 1.8, sound: 'stone', tool: 'pickaxe', needsTool: 1, drop: 'coal', xp: 1 }, // 12: 석탄 광석 (땅속) 캐면 경험치 1 곡괭이로 빨리 캠 캐면 석탄이 나옴
  { key: 'ironOre', name: '철 광석', color: 0x9a8070, faces: { top: 'iron-ore', side: 'iron-ore', bottom: 'iron-ore' }, solid: true, opaque: true, hardness: 2, sound: 'stone', tool: 'pickaxe', needsTool: 2 }, // 13: 철 광석 (깊은 땅속) 곡괭이로 빨리 캠 돌 곡괭이 이상이 있어야 나옴 (화로에서 녹여 철 주괴)
  // 아래부터 새 블록 (예전 저장이 깨지지 않게 뒤에 붙임). shape: 'cross'는 X자로 엇갈린 그림(풀·꽃·횃불), 'slab'은 낮은 블록(height 높이)
  // support: 아래 블록이 없어지면 함께 떨어짐 / replaceable: 블록을 놓으면 덮어씀(풀) / light: 빛을 냄(횃불) / station: 제작 창에서 쓰는 작업 장소
  { key: 'tallGrass', name: '풀', color: 0x5fa83a, faces: { top: 'tall-grass', side: 'tall-grass', bottom: 'tall-grass' }, shape: 'cross', solid: false, opaque: false, hardness: 0, sound: 'grass', drop: null, bonusDrops: [['seeds', 0.125]], support: true, replaceable: true }, // 14: 풀 (잔디 위에 자람)
  { key: 'flowerRed', name: '빨간 꽃', color: 0xd62828, faces: { top: 'flower-red', side: 'flower-red', bottom: 'flower-red' }, shape: 'cross', solid: false, opaque: false, hardness: 0, sound: 'grass', support: true }, // 15: 빨간 꽃
  { key: 'flowerYellow', name: '노란 꽃', color: 0xfad432, faces: { top: 'flower-yellow', side: 'flower-yellow', bottom: 'flower-yellow' }, shape: 'cross', solid: false, opaque: false, hardness: 0, sound: 'grass', support: true }, // 16: 노란 꽃
  { key: 'mushroom', name: '버섯', color: 0xc42824, faces: { top: 'mushroom', side: 'mushroom', bottom: 'mushroom' }, shape: 'cross', solid: false, opaque: false, hardness: 0, sound: 'grass', support: true }, // 17: 버섯 (숲 그늘)
  { key: 'torch', name: '횃불', color: 0xffb040, faces: { top: 'torch', side: 'torch', bottom: 'torch' }, shape: 'cross', solid: false, opaque: false, hardness: 0, sound: 'wood', support: true, light: true }, // 18: 횃불 (밤에 주변을 밝힘)
  { key: 'craftingTable', name: '작업대', color: 0xa0743e, faces: { top: 'crafting-top', side: 'crafting-side', bottom: 'planks' }, solid: true, opaque: true, hardness: 1.2, sound: 'wood', tool: 'axe', station: true }, // 19: 작업대 (근처에 있으면 도구를 만들 수 있음)
  { key: 'furnace', name: '화로', color: 0x6e6e6e, faces: { top: 'furnace-top', side: 'furnace-side', front: 'furnace-front', bottom: 'furnace-top' }, solid: true, opaque: true, hardness: 1.8, sound: 'stone', tool: 'pickaxe', needsTool: 1, station: true }, // 20: 화로 (근처에 있으면 굽기·녹이기)
  { key: 'bed', name: '침대', color: 0xb02e2e, faces: { top: 'bed-top', side: 'bed-side', bottom: 'planks' }, shape: 'slab', height: 0.5625, solid: true, opaque: false, cutout: true, hardness: 0.4, sound: 'wood' }, // 21: 침대 (밤에 우클릭하면 아침까지 자고, 여기서 다시 태어남)
  // 3단계 새 블록. shape 'box'는 칸 안의 작은 상자(box: [x0, y0, z0, x1, y1, z1], 0~1)로 그림(상자·문·사다리)
  // unbreakable: 부술 수 없음 / soil: 놓을 수 있는 바닥 블록 이름들 / grows: 시간이 지나면 자람('tree' 나무, 'crop' 다음 단계) / climbable: 타고 오름 / container: 물건을 넣는 상자 / xp: 캐면 나오는 경험치
  { key: 'wool', name: '양털', color: 0xecece6, faces: { top: 'wool', side: 'wool', bottom: 'wool' }, solid: true, opaque: true, hardness: 0.5, sound: 'soft' }, // 22: 양털 (양이 떨어뜨림, 침대 재료)
  { key: 'bedrock', name: '기반암', color: 0x404044, faces: { top: 'bedrock', side: 'bedrock', bottom: 'bedrock' }, solid: true, opaque: true, unbreakable: true, sound: 'stone' }, // 23: 기반암 (세계 맨 아래, 부술 수 없음)
  { key: 'diamondOre', name: '다이아몬드 광석', color: 0x5ce8dc, faces: { top: 'diamond-ore', side: 'diamond-ore', bottom: 'diamond-ore' }, solid: true, opaque: true, hardness: 2.5, sound: 'stone', tool: 'pickaxe', needsTool: 3, drop: 'diamond', xp: 5 }, // 24: 다이아몬드 광석 (아주 깊은 곳, 철 곡괭이 필요)
  { key: 'chest', name: '상자', color: 0x96642e, faces: { top: 'chest-top', side: 'chest-side', front: 'chest-front', bottom: 'chest-top' }, shape: 'box', box: [0.0625, 0, 0.0625, 0.9375, 0.875, 0.9375], height: 0.875, solid: true, opaque: false, hardness: 1.2, sound: 'wood', tool: 'axe', container: true }, // 25: 상자 (우클릭하면 27칸 보관)
  { key: 'sapling', name: '묘목', color: 0x3c842c, faces: { top: 'sapling', side: 'sapling', bottom: 'sapling' }, shape: 'cross', solid: false, opaque: false, hardness: 0, sound: 'grass', support: true, soil: ['grass', 'dirt'], grows: 'tree' }, // 26: 묘목 (잔디·흙에 심으면 나무로 자람)
  { key: 'farmland', name: '농지', color: 0x644022, faces: { top: 'farmland', side: 'dirt', bottom: 'dirt' }, shape: 'slab', height: 0.9375, solid: true, opaque: false, hardness: 0.45, sound: 'soft', tool: 'shovel', drop: 'dirt' }, // 27: 농지 (괭이로 흙을 갈면 생김)
  { key: 'wheat0', name: '밀 싹', color: 0x50aa32, faces: { top: 'wheat-0', side: 'wheat-0', bottom: 'wheat-0' }, shape: 'cross', solid: false, opaque: false, hardness: 0, sound: 'grass', support: true, soil: ['farmland'], grows: 'crop', next: 'wheat1', drop: 'seeds' }, // 28: 밀 1단계
  { key: 'wheat1', name: '밀 (자라는 중)', color: 0x60a830, faces: { top: 'wheat-1', side: 'wheat-1', bottom: 'wheat-1' }, shape: 'cross', solid: false, opaque: false, hardness: 0, sound: 'grass', support: true, soil: ['farmland'], grows: 'crop', next: 'wheat2', drop: 'seeds' }, // 29: 밀 2단계
  { key: 'wheat2', name: '밀 (거의 다 자람)', color: 0x96aa38, faces: { top: 'wheat-2', side: 'wheat-2', bottom: 'wheat-2' }, shape: 'cross', solid: false, opaque: false, hardness: 0, sound: 'grass', support: true, soil: ['farmland'], grows: 'crop', next: 'wheat3', drop: 'seeds' }, // 30: 밀 3단계
  { key: 'wheat3', name: '다 자란 밀', color: 0xd6ba4a, faces: { top: 'wheat-3', side: 'wheat-3', bottom: 'wheat-3' }, shape: 'cross', solid: false, opaque: false, hardness: 0, sound: 'grass', support: true, soil: ['farmland'], drop: 'wheat', bonusDrops: [['seeds', 1], ['seeds', 0.5]] }, // 31: 다 자란 밀 (밀 + 씨앗)
  { key: 'doorClosedX', name: '나무 문', color: 0xa07440, faces: { top: 'door', side: 'door', bottom: 'door' }, shape: 'box', box: [0, 0, 0.40625, 1, 1, 0.59375], solid: true, opaque: false, hardness: 1, sound: 'wood', tool: 'axe', drop: 'door', door: 'doorOpenX' }, // 32: 닫힌 문 (좌우로 놓임)
  { key: 'doorClosedZ', name: '나무 문', color: 0xa07440, faces: { top: 'door', side: 'door', bottom: 'door' }, shape: 'box', box: [0.40625, 0, 0, 0.59375, 1, 1], solid: true, opaque: false, hardness: 1, sound: 'wood', tool: 'axe', drop: 'door', door: 'doorOpenZ' }, // 33: 닫힌 문 (앞뒤로 놓임)
  { key: 'doorOpenX', name: '나무 문', color: 0xa07440, faces: { top: 'door', side: 'door', bottom: 'door' }, shape: 'box', box: [0, 0, 0, 0.1875, 1, 1], solid: false, opaque: false, hardness: 1, sound: 'wood', tool: 'axe', drop: 'door', door: 'doorClosedX' }, // 34: 열린 문 (옆으로 젖혀짐, 지나갈 수 있음)
  { key: 'doorOpenZ', name: '나무 문', color: 0xa07440, faces: { top: 'door', side: 'door', bottom: 'door' }, shape: 'box', box: [0, 0, 0, 1, 1, 0.1875], solid: false, opaque: false, hardness: 1, sound: 'wood', tool: 'axe', drop: 'door', door: 'doorClosedZ' }, // 35: 열린 문
  { key: 'ladderW', name: '사다리', color: 0x9c6c3a, faces: { top: 'ladder', side: 'ladder', bottom: 'ladder' }, shape: 'box', box: [0, 0, 0, 0.125, 1, 1], solid: false, opaque: false, cutout: true, hardness: 0.4, sound: 'wood', tool: 'axe', drop: 'ladder', climbable: true }, // 36: 사다리 (왼쪽 벽에 붙음)
  { key: 'ladderE', name: '사다리', color: 0x9c6c3a, faces: { top: 'ladder', side: 'ladder', bottom: 'ladder' }, shape: 'box', box: [0.875, 0, 0, 1, 1, 1], solid: false, opaque: false, cutout: true, hardness: 0.4, sound: 'wood', tool: 'axe', drop: 'ladder', climbable: true }, // 37: 사다리 (오른쪽 벽)
  { key: 'ladderN', name: '사다리', color: 0x9c6c3a, faces: { top: 'ladder', side: 'ladder', bottom: 'ladder' }, shape: 'box', box: [0, 0, 0, 1, 1, 0.125], solid: false, opaque: false, cutout: true, hardness: 0.4, sound: 'wood', tool: 'axe', drop: 'ladder', climbable: true }, // 38: 사다리 (뒤쪽 벽)
  { key: 'ladderS', name: '사다리', color: 0x9c6c3a, faces: { top: 'ladder', side: 'ladder', bottom: 'ladder' }, shape: 'box', box: [0, 0, 0.875, 1, 1, 1], solid: false, opaque: false, cutout: true, hardness: 0.4, sound: 'wood', tool: 'axe', drop: 'ladder', climbable: true }, // 39: 사다리 (앞쪽 벽)
  // [NEW] 4단계 새 블록. shape 'fence'는 기둥+가로대, 'gate'는 여닫는 울타리 문 / gate: 우클릭하면 바뀔 블록 / collisionHeight: 부딪히는 높이 (1보다 크면 뛰어넘을 수 없음)
  { key: 'goldOre', name: '금 광석', color: 0xe0b93a, faces: { top: 'gold-ore', side: 'gold-ore', bottom: 'gold-ore' }, solid: true, opaque: true, hardness: 2.2, sound: 'stone', tool: 'pickaxe', needsTool: 3 }, // [NEW] 40: 금 광석 (땅속 깊은 곳, 철 곡괭이 필요, 화로에서 금 주괴로)
  { key: 'fence', name: '나무 울타리', color: 0xb08652, faces: { top: 'planks', side: 'planks', bottom: 'planks' }, shape: 'fence', box: [0.375, 0, 0.375, 0.625, 1, 0.625], solid: true, opaque: false, hardness: 1, sound: 'wood', tool: 'axe' }, // [NEW] 41: 울타리 (옆 울타리·블록과 이어짐, 동물이 못 넘음)
  { key: 'gateClosedX', name: '울타리 문', color: 0xb08652, faces: { top: 'planks', side: 'planks', bottom: 'planks' }, shape: 'gate', box: [0, 0.3125, 0.375, 1, 1, 0.625], gateAxis: 'x', gate: 'gateOpenX', solid: true, opaque: false, hardness: 1, sound: 'wood', tool: 'axe', drop: 'fenceGate' }, // [NEW] 42: 닫힌 울타리 문 (좌우로 놓임)
  { key: 'gateClosedZ', name: '울타리 문', color: 0xb08652, faces: { top: 'planks', side: 'planks', bottom: 'planks' }, shape: 'gate', box: [0.375, 0.3125, 0, 0.625, 1, 1], gateAxis: 'z', gate: 'gateOpenZ', solid: true, opaque: false, hardness: 1, sound: 'wood', tool: 'axe', drop: 'fenceGate' }, // [NEW] 43: 닫힌 울타리 문 (앞뒤로 놓임)
  { key: 'gateOpenX', name: '울타리 문', color: 0xb08652, faces: { top: 'planks', side: 'planks', bottom: 'planks' }, shape: 'gate', box: [0, 0.3125, 0.375, 1, 1, 0.9375], gateAxis: 'x', gate: 'gateClosedX', open: true, solid: false, opaque: false, hardness: 1, sound: 'wood', tool: 'axe', drop: 'fenceGate' }, // [NEW] 44: 열린 울타리 문 (좌우)
  { key: 'gateOpenZ', name: '울타리 문', color: 0xb08652, faces: { top: 'planks', side: 'planks', bottom: 'planks' }, shape: 'gate', box: [0.375, 0.3125, 0, 0.9375, 1, 1], gateAxis: 'z', gate: 'gateClosedZ', open: true, solid: false, opaque: false, hardness: 1, sound: 'wood', tool: 'axe', drop: 'fenceGate' }, // [NEW] 45: 열린 울타리 문 (앞뒤)
  { key: 'enchantingTable', name: '마법부여대', color: 0x5b3f8c, faces: { top: 'enchant-top', side: 'enchant-side', bottom: 'brick' }, shape: 'slab', height: 0.75, solid: true, opaque: false, light: 7, hardness: 2.5, sound: 'stone', tool: 'pickaxe', needsTool: 1, enchants: true }, // [NEW] 46: 마법부여대 (우클릭하면 경험치 레벨로 도구를 강하게, 은은하게 빛남)
  { key: 'blastBlock', name: '폭약', color: 0xd9a53a, faces: { top: 'blast-top', side: 'blast-side', bottom: 'blast-top' }, solid: true, opaque: true, hardness: 0.2, sound: 'wood', explosive: true }, // [NEW] 47: 폭약 (우클릭하면 3초 뒤 폭발)
];
export const BLOCK_ID = {};                                                   // 이름으로 번호를 찾는 표입니다. 예: BLOCK_ID.grass → 1
BLOCK_TYPES.forEach((type, id) => { BLOCK_ID[type.key] = id; });     // 표를 채웁니다.

/** 부딪히는(지나갈 수 없는) 블록인지 */
export function isSolid(blockId) {
  return BLOCK_TYPES[blockId].solid === true; // 공기·물은 false
}

/** 뒤가 전혀 안 보이는 블록인지 (이웃 면을 숨길 수 있는지) */
export function isOpaque(blockId) {
  return BLOCK_TYPES[blockId].opaque === true; // 나뭇잎·유리·물·공기는 false
}

/** 물 같은 액체인지 */
export function isLiquid(blockId) {
  return BLOCK_TYPES[blockId].liquid === true; // 지금은 물만 true
}

/** 블록을 놓을 수 있는 빈자리인지 (공기나 물이면 그 자리에 놓을 수 있다) */
export function isReplaceable(blockId) {
  return blockId === BLOCK_ID.air || isLiquid(blockId) || BLOCK_TYPES[blockId].replaceable === true; // 물속에도 블록을 놓을 수 있게 풀도 덮어씀
}

/** 칸 안 상자 모양 범위 [x0, y0, z0, x1, y1, z1] (상자·문·사다리). 정하지 않았으면 꽉 찬 칸 */
export function getBlockBox(blockId) {
  const type = BLOCK_TYPES[blockId];                        // 블록 종류
  if (type.box) return type.box;                            // 정한 상자 범위
  return [0, 0, 0, 1, getBlockHeight(blockId), 1];          // 아니면 칸 전체 (낮은 블록은 그 높이까지)
}

/** 타고 오를 수 있는 블록인지 (사다리) */
export function isClimbable(blockId) {
  return BLOCK_TYPES[blockId].climbable === true;           // 사다리만 true
}

/** 블록 모양 ('cube' 보통 / 'cross' X자 그림 / 'slab' 낮은 블록 / 'box' 칸 안 작은 상자) */
export function getBlockShape(blockId) {
  return BLOCK_TYPES[blockId].shape || 'cube';              // 정하지 않았으면 보통 정육면체
}

/** 블록 높이 (보통 1, 침대 같은 낮은 블록은 1보다 작음) */
export function getBlockHeight(blockId) {
  return BLOCK_TYPES[blockId].height || 1;                  // 결과를 돌려줍니다.
}

/** 부쉈을 때 얻는 것의 이름 (없으면 null). 물건(석탄 등)일 수도 있어서 번호 대신 이름을 돌려주고, 번호는 interaction.js가 찾는다 */
export function getDropKey(blockId) {
  const drop = BLOCK_TYPES[blockId].drop;                   // 따로 정한 값입니다.
  if (drop === null) return null;                           // null이면 얻는 것이 없습니다. (나뭇잎·유리)
  return drop || BLOCK_TYPES[blockId].key;                  // 정하지 않았으면 자기 자신을 얻습니다.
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
  { name: 'sand',       fallbackColor: '#dbcd96' }, // 모래
  { name: 'water',      fallbackColor: '#346cc4' }, // 물
  { name: 'leaves',     fallbackColor: '#3a7c2c' }, // 나뭇잎 (그림에 구멍이 있음)
  { name: 'planks',     fallbackColor: '#b08652' }, // 나무 판자
  { name: 'glass',      fallbackColor: '#cde8f0' }, // 유리 (테두리만 있고 가운데는 투명)
  { name: 'coal-ore',   fallbackColor: '#5a5a5e' }, // 석탄 광석
  { name: 'iron-ore',   fallbackColor: '#9a8070' }, // 철 광석
  { name: 'tall-grass', fallbackColor: '#5fa83a' }, // 풀 (구멍 난 그림)
  { name: 'flower-red', fallbackColor: '#d62828' }, // 빨간 꽃
  { name: 'flower-yellow', fallbackColor: '#fad432' }, // 노란 꽃
  { name: 'mushroom',   fallbackColor: '#c42824' }, // 버섯
  { name: 'torch',      fallbackColor: '#ffb040' }, // 횃불
  { name: 'crafting-top', fallbackColor: '#a0743e' }, // 작업대 윗면
  { name: 'crafting-side', fallbackColor: '#8a6234' }, // 작업대 옆면 (톱·망치)
  { name: 'furnace-front', fallbackColor: '#4e4e4e' }, // 화로 앞면 (불구멍)
  { name: 'furnace-side', fallbackColor: '#6e6e6e' }, // 화로 옆면
  { name: 'furnace-top', fallbackColor: '#7a7a7a' }, // 화로 윗면
  { name: 'bed-top',    fallbackColor: '#b02e2e' }, // 침대 윗면 (베개·이불)
  { name: 'bed-side',   fallbackColor: '#8e2626' }, // 침대 옆면
  { name: 'wool',       fallbackColor: '#ecece6' }, // 양털
  { name: 'bedrock',    fallbackColor: '#404044' }, // 기반암
  { name: 'diamond-ore', fallbackColor: '#7aa6a2' }, // 다이아몬드 광석
  { name: 'chest-top',  fallbackColor: '#96642e' }, // 상자 윗면
  { name: 'chest-side', fallbackColor: '#8a5a28' }, // 상자 옆면
  { name: 'chest-front', fallbackColor: '#8a5a28' }, // 상자 앞면 (자물쇠)
  { name: 'sapling',    fallbackColor: '#3c842c' }, // 묘목
  { name: 'farmland',   fallbackColor: '#644022' }, // 농지 (갈아 놓은 흙)
  { name: 'wheat-0',    fallbackColor: '#50aa32' }, // 밀 1단계
  { name: 'wheat-1',    fallbackColor: '#60a830' }, // 밀 2단계
  { name: 'wheat-2',    fallbackColor: '#96aa38' }, // 밀 3단계
  { name: 'wheat-3',    fallbackColor: '#d6ba4a' }, // 다 자란 밀
  { name: 'door',       fallbackColor: '#a07440' }, // 나무 문 (위쪽 창)
  { name: 'ladder',     fallbackColor: '#9c6c3a' }, // 사다리 (구멍 난 그림)
  { name: 'gold-ore',   fallbackColor: '#b59a4a' }, // [NEW] 금 광석
  { name: 'enchant-top', fallbackColor: '#5b3f8c' }, // [NEW] 마법부여대 윗면
  { name: 'enchant-side', fallbackColor: '#4a3a6a' }, // [NEW] 마법부여대 옆면
  { name: 'blast-top',  fallbackColor: '#8a6234' }, // [NEW] 폭약 윗면
  { name: 'blast-side', fallbackColor: '#d9a53a' }, // [NEW] 폭약 옆면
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
 * 텍스처 칸 이름의 아틀라스 가로 범위(0~1)를 구한다. 칸 경계 색이 번지지 않게 반 픽셀 안쪽만 쓴다.
 * @param {string} tileName - 칸 이름 (예: 'grass-top')
 * @returns {{left:number, right:number, bottom:number, top:number}} 텍스처 좌표 범위
 */
export function getTileUV(tileName) {
  const width = 1 / TEXTURE_TILES.length;                          // 한 칸의 가로 비율입니다.
  const insetU = 0.5 / atlasCanvas.width;                          // 가로 반 픽셀
  const insetV = 0.5 / atlasCanvas.height;                         // 세로 반 픽셀
  const left = TILE_INDEX[tileName] * width;                       // 칸의 왼쪽 끝입니다.
  return { left: left + insetU, right: left + width - insetU, bottom: insetV, top: 1 - insetV }; // 안쪽 범위입니다.
}

/**
 * 텍스처 그림을 하나씩 불러와 아틀라스의 제자리 칸에 그린다.
 * 불러오기에 실패한 칸은 처음에 칠해 둔 기본 색이 그대로 남는다. (게임은 멈추지 않는다)
 * @returns {Promise<void>} 모든 그림을 다 불러왔을(또는 실패했을) 때 끝나는 약속 (인벤토리 그림을 다시 그리려고)
 */
export function loadBlockTextures() {
  const loads = TEXTURE_TILES.map((tile, index) => new Promise((resolve) => { // 칸마다 '다 불러오면 끝'인 약속을 만듭니다.
    const image = new Image();                                   // 그림을 담을 빈 이미지입니다.
    image.onload = () => {                                       // 다 불러오면
      atlasContext.clearRect(index * TILE_SIZE_PX, 0, TILE_SIZE_PX, TILE_SIZE_PX);                     // 기본 색을 지우고
      atlasContext.drawImage(image, index * TILE_SIZE_PX, 0, TILE_SIZE_PX, TILE_SIZE_PX);              // 그림을 칸에 그린 뒤
      atlasTexture.needsUpdate = true;                           // 그래픽 카드에 바뀐 그림을 다시 보내라고 알립니다.
      resolve();                                                 // 이 칸은 끝났습니다.
    };
    image.onerror = () => {                                      // 실패하면
      console.warn(`텍스처를 불러오지 못해 기본 색으로 보여요: ${image.src}`); // 실패해도 이유만 남기고 계속합니다.
      resolve();                                                 // 실패해도 끝난 것으로 칩니다. (기본 색으로 계속)
    };
    image.src = `${TEXTURE_FOLDER}${tile.name}.png`;             // 불러오기를 시작합니다. (예: assets/textures/grass-top.png)
  }));
  return Promise.all(loads).then(() => undefined);               // 모든 칸이 끝나면 끝납니다.
}
