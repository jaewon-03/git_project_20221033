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
  // 4단계 새 블록. shape 'fence'는 기둥+가로대, 'gate'는 여닫는 울타리 문 / gate: 우클릭하면 바뀔 블록 / collisionHeight: 부딪히는 높이 (1보다 크면 뛰어넘을 수 없음)
  { key: 'goldOre', name: '금 광석', color: 0xe0b93a, faces: { top: 'gold-ore', side: 'gold-ore', bottom: 'gold-ore' }, solid: true, opaque: true, hardness: 2.2, sound: 'stone', tool: 'pickaxe', needsTool: 3 }, // 40: 금 광석 (땅속 깊은 곳, 철 곡괭이 필요, 화로에서 금 주괴로)
  { key: 'fence', name: '나무 울타리', color: 0xb08652, faces: { top: 'planks', side: 'planks', bottom: 'planks' }, shape: 'fence', box: [0.375, 0, 0.375, 0.625, 1, 0.625], solid: true, opaque: false, hardness: 1, sound: 'wood', tool: 'axe' }, // 41: 울타리 (옆 울타리·블록과 이어짐, 동물이 못 넘음)
  { key: 'gateClosedX', name: '울타리 문', color: 0xb08652, faces: { top: 'planks', side: 'planks', bottom: 'planks' }, shape: 'gate', box: [0, 0.3125, 0.375, 1, 1, 0.625], gateAxis: 'x', gate: 'gateOpenX', solid: true, opaque: false, hardness: 1, sound: 'wood', tool: 'axe', drop: 'fenceGate' }, // 42: 닫힌 울타리 문 (좌우로 놓임)
  { key: 'gateClosedZ', name: '울타리 문', color: 0xb08652, faces: { top: 'planks', side: 'planks', bottom: 'planks' }, shape: 'gate', box: [0.375, 0.3125, 0, 0.625, 1, 1], gateAxis: 'z', gate: 'gateOpenZ', solid: true, opaque: false, hardness: 1, sound: 'wood', tool: 'axe', drop: 'fenceGate' }, // 43: 닫힌 울타리 문 (앞뒤로 놓임)
  { key: 'gateOpenX', name: '울타리 문', color: 0xb08652, faces: { top: 'planks', side: 'planks', bottom: 'planks' }, shape: 'gate', box: [0, 0.3125, 0.375, 1, 1, 0.9375], gateAxis: 'x', gate: 'gateClosedX', open: true, solid: false, opaque: false, hardness: 1, sound: 'wood', tool: 'axe', drop: 'fenceGate' }, // 44: 열린 울타리 문 (좌우)
  { key: 'gateOpenZ', name: '울타리 문', color: 0xb08652, faces: { top: 'planks', side: 'planks', bottom: 'planks' }, shape: 'gate', box: [0.375, 0.3125, 0, 0.9375, 1, 1], gateAxis: 'z', gate: 'gateClosedZ', open: true, solid: false, opaque: false, hardness: 1, sound: 'wood', tool: 'axe', drop: 'fenceGate' }, // 45: 열린 울타리 문 (앞뒤)
  { key: 'enchantingTable', name: '마법부여대', color: 0x5b3f8c, faces: { top: 'enchant-top', side: 'enchant-side', bottom: 'brick' }, shape: 'slab', height: 0.75, solid: true, opaque: false, light: 7, hardness: 2.5, sound: 'stone', tool: 'pickaxe', needsTool: 1, enchants: true }, // 46: 마법부여대 (우클릭하면 경험치 레벨로 도구를 강하게, 은은하게 빛남)
  { key: 'blastBlock', name: '폭약', color: 0xd9a53a, faces: { top: 'blast-top', side: 'blast-side', bottom: 'blast-top' }, solid: true, opaque: true, hardness: 0.2, sound: 'wood', explosive: true }, // 47: 폭약 (우클릭하면 3초 뒤 폭발)
  // 5단계 새 블록. dropCount: 나오는 개수 [최소, 최대] / slow: 위에서 걸으면 느려짐 / hurts: 위에 서면 뜨거움 / portal: 들어가면 다른 세계로 / shape 'portal'은 반투명하게 그림
  { key: 'copperOre', name: '구리 광석', color: 0xc07a4e, faces: { top: 'copper-ore', side: 'copper-ore', bottom: 'copper-ore' }, solid: true, opaque: true, hardness: 1.8, sound: 'stone', tool: 'pickaxe', needsTool: 2 }, // 48: 구리 광석 (얕은 곳에 많음, 화로에서 구리 주괴로)
  { key: 'redOre', name: '붉은 수정 광석', color: 0xc02a22, faces: { top: 'red-ore', side: 'red-ore', bottom: 'red-ore' }, solid: true, opaque: true, light: 5, hardness: 2.2, sound: 'stone', tool: 'pickaxe', needsTool: 3, drop: 'redDust', dropCount: [3, 5], xp: 2 }, // 49: 붉은 수정 광석 (깊은 곳에서 은은하게 빛남, 붉은 가루)
  { key: 'lapisOre', name: '청금석 광석', color: 0x2f55c8, faces: { top: 'lapis-ore', side: 'lapis-ore', bottom: 'lapis-ore' }, solid: true, opaque: true, hardness: 2.2, sound: 'stone', tool: 'pickaxe', needsTool: 2, drop: 'lapis', dropCount: [3, 6], xp: 3 }, // 50: 청금석 광석 (마법부여에 씀)
  { key: 'emeraldOre', name: '에메랄드 광석', color: 0x2cc060, faces: { top: 'emerald-ore', side: 'emerald-ore', bottom: 'emerald-ore' }, solid: true, opaque: true, hardness: 2.5, sound: 'stone', tool: 'pickaxe', needsTool: 3, drop: 'emerald', xp: 5 }, // 51: 에메랄드 광석 (눈 덮인 높은 산속에서만)
  { key: 'hellRock', name: '지옥암', color: 0x742a2a, faces: { top: 'hell-rock', side: 'hell-rock', bottom: 'hell-rock' }, solid: true, opaque: true, hardness: 0.5, sound: 'stone', tool: 'pickaxe', needsTool: 1 }, // 52: 지옥암 (지옥의 땅, 잘 부서짐)
  { key: 'quartzOre', name: '석영 광석', color: 0xb88880, faces: { top: 'quartz-ore', side: 'quartz-ore', bottom: 'quartz-ore' }, solid: true, opaque: true, hardness: 1.6, sound: 'stone', tool: 'pickaxe', needsTool: 1, drop: 'quartz', xp: 2 }, // 53: 석영 광석 (지옥)
  { key: 'hellGoldOre', name: '지옥 금 광석', color: 0xc08030, faces: { top: 'hell-gold-ore', side: 'hell-gold-ore', bottom: 'hell-gold-ore' }, solid: true, opaque: true, hardness: 1.6, sound: 'stone', tool: 'pickaxe', needsTool: 1, drop: 'goldNugget', dropCount: [2, 6], xp: 1 }, // 54: 지옥 금 광석 (금 조각이 나옴)
  { key: 'glowRock', name: '빛나는 돌', color: 0xf0c060, faces: { top: 'glow-rock', side: 'glow-rock', bottom: 'glow-rock' }, solid: true, opaque: true, light: 15, hardness: 0.4, sound: 'glass', drop: 'glowDust', dropCount: [2, 4] }, // 55: 빛나는 돌 (지옥 천장에 매달림, 가장 밝은 빛)
  { key: 'mireSand', name: '수렁 모래', color: 0x54402f, faces: { top: 'mire-sand', side: 'mire-sand', bottom: 'mire-sand' }, solid: true, opaque: true, hardness: 0.6, sound: 'soft', tool: 'shovel', slow: true }, // 56: 수렁 모래 (걸으면 느려짐)
  { key: 'basalt', name: '현무암', color: 0x4a4a52, faces: { top: 'basalt-top', side: 'basalt-side', bottom: 'basalt-top' }, solid: true, opaque: true, hardness: 1.4, sound: 'stone', tool: 'pickaxe', needsTool: 1 }, // 57: 현무암 (지옥의 검은 기둥)
  { key: 'lava', name: '용암', color: 0xf07818, faces: { top: 'lava', side: 'lava', bottom: 'lava' }, solid: false, opaque: false, liquid: true, lava: true, light: 15 }, // 58: 용암 (닿으면 크게 다치고 불이 붙음, 물과 만나면 흑요석)
  { key: 'obsidian', name: '흑요석', color: 0x1c1428, faces: { top: 'obsidian', side: 'obsidian', bottom: 'obsidian' }, solid: true, opaque: true, hardness: 24, sound: 'stone', tool: 'pickaxe', needsTool: 4, blastProof: true }, // 59: 흑요석 (아주 단단함, 다이아몬드 곡괭이 필요, 지옥문 재료)
  { key: 'hellBrick', name: '지옥 벽돌', color: 0x3c161c, faces: { top: 'hell-brick', side: 'hell-brick', bottom: 'hell-brick' }, solid: true, opaque: true, hardness: 2, sound: 'stone', tool: 'pickaxe', needsTool: 1 }, // 60: 지옥 벽돌 (지옥암을 구워 만듦)
  { key: 'hellPortalX', name: '지옥문', color: 0x8a34d8, faces: { top: 'hell-portal', side: 'hell-portal', bottom: 'hell-portal' }, shape: 'portal', box: [0, 0, 0.375, 1, 1, 0.625], solid: false, opaque: false, light: 11, unbreakable: true, portal: 'hell' }, // 61: 지옥문 (좌우로 놓임)
  { key: 'hellPortalZ', name: '지옥문', color: 0x8a34d8, faces: { top: 'hell-portal', side: 'hell-portal', bottom: 'hell-portal' }, shape: 'portal', box: [0.375, 0, 0, 0.625, 1, 1], solid: false, opaque: false, light: 11, unbreakable: true, portal: 'hell' }, // 62: 지옥문 (앞뒤로 놓임)
  { key: 'ancientOre', name: '고대 광석', color: 0x5e463c, faces: { top: 'ancient-top', side: 'ancient-side', bottom: 'ancient-top' }, solid: true, opaque: true, hardness: 16, sound: 'stone', tool: 'pickaxe', needsTool: 4, blastProof: true, xp: 4 }, // 63: 고대 광석 (지옥 깊은 곳에 아주 드묾, 녹이면 고대 조각)
  { key: 'voidStone', name: '공허석', color: 0xcfd6ea, faces: { top: 'void-stone', side: 'void-stone', bottom: 'void-stone' }, solid: true, opaque: true, hardness: 1.8, sound: 'stone', tool: 'pickaxe', needsTool: 1 }, // 64: 공허석 (공허의 섬의 땅)
  { key: 'voidBrick', name: '공허 벽돌', color: 0xc8cfe6, faces: { top: 'void-brick', side: 'void-brick', bottom: 'void-brick' }, solid: true, opaque: true, hardness: 1.8, sound: 'stone', tool: 'pickaxe', needsTool: 1 }, // 65: 공허 벽돌
  { key: 'starFrame', name: '별의 틀', color: 0x58a0c0, faces: { top: 'star-frame-top', side: 'star-frame-side', bottom: 'void-stone' }, shape: 'slab', height: 0.8125, solid: true, opaque: false, light: 3, unbreakable: true, sound: 'stone' }, // 66: 별의 틀 (별의 눈을 끼우는 제단)
  { key: 'starFrameFilled', name: '눈이 박힌 별의 틀', color: 0x5af0d0, faces: { top: 'star-frame-filled', side: 'star-frame-side', bottom: 'void-stone' }, shape: 'slab', height: 0.8125, solid: true, opaque: false, light: 8, unbreakable: true, sound: 'stone' }, // 67: 눈을 끼운 별의 틀
  { key: 'starPortal', name: '별의 문', color: 0x0a0e22, faces: { top: 'star-portal', side: 'star-portal', bottom: 'star-portal' }, shape: 'portal', box: [0, 0.6, 0, 1, 0.7, 1], solid: false, opaque: false, light: 15, unbreakable: true, portal: 'void' }, // 68: 별의 문 (공허의 섬으로, 공허의 섬에서는 집으로)
  { key: 'healCrystal', name: '회복 수정', color: 0xff8ad0, faces: { top: 'heal-crystal', side: 'heal-crystal', bottom: 'heal-crystal' }, shape: 'box', box: [0.2, 0.05, 0.2, 0.8, 0.95, 0.8], solid: true, opaque: false, light: 14, hardness: 0, sound: 'glass', drop: null, crystal: true }, // 69: 회복 수정 (보스를 치료함, 부수면 폭발)
  { key: 'starEgg', name: '별의 알', color: 0x1c1838, faces: { top: 'star-egg', side: 'star-egg', bottom: 'star-egg' }, shape: 'box', box: [0.125, 0, 0.125, 0.875, 0.9375, 0.875], solid: true, opaque: false, light: 3, hardness: 3, sound: 'stone' }, // 70: 별의 알 (보스를 이긴 기념품)
  { key: 'crystalLamp', name: '수정등', color: 0xffe9a0, faces: { top: 'crystal-lamp', side: 'crystal-lamp', bottom: 'crystal-lamp' }, solid: true, opaque: true, light: 15, hardness: 0.4, sound: 'glass' }, // 71: 수정등 (붉은 가루 + 빛나는 돌)
  { key: 'hotStone', name: '뜨거운 돌', color: 0x6a2a18, faces: { top: 'hot-stone', side: 'hot-stone', bottom: 'hot-stone' }, solid: true, opaque: true, light: 4, hardness: 0.7, sound: 'stone', tool: 'pickaxe', needsTool: 1, hurts: true }, // 72: 뜨거운 돌 (위에 서면 데임, Shift로 살금살금 가면 괜찮음)
  { key: 'emberMoss', name: '불이끼', color: 0xd05a24, faces: { top: 'ember-moss', side: 'hell-rock', bottom: 'hell-rock' }, solid: true, opaque: true, hardness: 0.5, sound: 'stone', tool: 'pickaxe', needsTool: 1, drop: 'hellRock' }, // 73: 불이끼 (지옥 땅을 덮은 주황 이끼)
  { key: 'emberShroom', name: '불버섯', color: 0xff9a3a, faces: { top: 'ember-shroom', side: 'ember-shroom', bottom: 'ember-shroom' }, shape: 'cross', solid: false, opaque: false, light: 9, hardness: 0, sound: 'grass', support: true }, // 74: 불버섯 (지옥에서 빛나는 버섯)
  { key: 'voidFlower', name: '공허꽃', color: 0xa060e0, faces: { top: 'void-flower', side: 'void-flower', bottom: 'void-flower' }, shape: 'cross', solid: false, opaque: false, light: 7, hardness: 0, sound: 'grass', support: true, drop: 'voidFruit' }, // 75: 공허꽃 (부수면 공허 열매)
  { key: 'coalBlock', name: '석탄 블록', color: 0x26262b, faces: { top: 'coal-block', side: 'coal-block', bottom: 'coal-block' }, solid: true, opaque: true, hardness: 2.5, sound: 'stone', tool: 'pickaxe', needsTool: 1 }, // 76: 석탄 블록 (재료 9개로 만들고 다시 나눌 수 있음)
  { key: 'copperBlock', name: '구리 블록', color: 0xd07a4a, faces: { top: 'copper-block', side: 'copper-block', bottom: 'copper-block' }, solid: true, opaque: true, hardness: 2.5, sound: 'stone', tool: 'pickaxe', needsTool: 2 }, // 77: 구리 블록 (재료 9개로 만들고 다시 나눌 수 있음)
  { key: 'ironBlock', name: '철 블록', color: 0xd8dce2, faces: { top: 'iron-block', side: 'iron-block', bottom: 'iron-block' }, solid: true, opaque: true, hardness: 2.5, sound: 'stone', tool: 'pickaxe', needsTool: 2 }, // 78: 철 블록 (재료 9개로 만들고 다시 나눌 수 있음)
  { key: 'goldBlock', name: '금 블록', color: 0xf4c63e, faces: { top: 'gold-block', side: 'gold-block', bottom: 'gold-block' }, solid: true, opaque: true, hardness: 2.5, sound: 'stone', tool: 'pickaxe', needsTool: 3 }, // 79: 금 블록 (재료 9개로 만들고 다시 나눌 수 있음)
  { key: 'diamondBlock', name: '다이아몬드 블록', color: 0x62e4d8, faces: { top: 'diamond-block', side: 'diamond-block', bottom: 'diamond-block' }, solid: true, opaque: true, hardness: 2.5, sound: 'stone', tool: 'pickaxe', needsTool: 3 }, // 80: 다이아몬드 블록 (재료 9개로 만들고 다시 나눌 수 있음)
  { key: 'emeraldBlock', name: '에메랄드 블록', color: 0x34cc6a, faces: { top: 'emerald-block', side: 'emerald-block', bottom: 'emerald-block' }, solid: true, opaque: true, hardness: 2.5, sound: 'stone', tool: 'pickaxe', needsTool: 3 }, // 81: 에메랄드 블록 (재료 9개로 만들고 다시 나눌 수 있음)
  { key: 'lapisBlock', name: '청금석 블록', color: 0x2c50cc, faces: { top: 'lapis-block', side: 'lapis-block', bottom: 'lapis-block' }, solid: true, opaque: true, hardness: 2.5, sound: 'stone', tool: 'pickaxe', needsTool: 2 }, // 82: 청금석 블록 (재료 9개로 만들고 다시 나눌 수 있음)
  { key: 'redBlock', name: '붉은 수정 블록', color: 0xc41a18, faces: { top: 'red-block', side: 'red-block', bottom: 'red-block' }, solid: true, opaque: true, light: 7, hardness: 2.5, sound: 'stone', tool: 'pickaxe', needsTool: 1 }, // 83: 붉은 수정 블록 (재료 9개로 만들고 다시 나눌 수 있음)
  { key: 'quartzBlock', name: '석영 블록', color: 0xf0e8e0, faces: { top: 'quartz-block', side: 'quartz-block', bottom: 'quartz-block' }, solid: true, opaque: true, hardness: 2.5, sound: 'stone', tool: 'pickaxe', needsTool: 1 }, // 84: 석영 블록 (재료 4개로 만들고 다시 나눌 수 있음)
  { key: 'alloyBlock', name: '흑강 블록', color: 0x46424a, faces: { top: 'alloy-block', side: 'alloy-block', bottom: 'alloy-block' }, solid: true, opaque: true, hardness: 2.5, sound: 'stone', tool: 'pickaxe', needsTool: 4, blastProof: true }, // 85: 흑강 블록 (재료 9개로 만들고 다시 나눌 수 있음)
  // 6단계 새 블록. spawner: 근처에 사람이 오면 몬스터를 불러내는 블록 (structures.js)
  { key: 'starOre', name: '별조각 광석', color: 0xffe27a, faces: { top: 'star-ore', side: 'star-ore', bottom: 'star-ore' }, solid: true, opaque: true, light: 9, hardness: 2.2, sound: 'stone', tool: 'pickaxe', needsTool: 2, drop: 'starShard', dropCount: [1, 2], xp: 4 }, // 86: 별조각 광석 (밤에 떨어진 유성 구덩이에서만)
  { key: 'spawner', name: '몬스터 소환석', color: 0x2c3a4e, faces: { top: 'spawner', side: 'spawner', bottom: 'spawner' }, solid: true, opaque: true, hardness: 3, sound: 'stone', tool: 'pickaxe', needsTool: 1, drop: null, xp: 20 }, // 87: 몬스터 소환석 (지하 유적 가운데, 부수면 멈춤)
  { key: 'brewingStand', name: '물약 솥', color: 0x55555f, faces: { top: 'brew-top', side: 'brew-side', bottom: 'furnace-top' }, shape: 'slab', height: 0.75, solid: true, opaque: false, light: 6, hardness: 1.6, sound: 'stone', tool: 'pickaxe', needsTool: 1, station: true }, // 88: 물약 솥 (우클릭하면 물약 만들기)
  { key: 'mossBrick', name: '이끼 벽돌', color: 0x5a6258, faces: { top: 'moss-brick', side: 'moss-brick', bottom: 'moss-brick' }, solid: true, opaque: true, hardness: 1.8, sound: 'stone', tool: 'pickaxe', needsTool: 1 }, // 89: 이끼 벽돌 (지하 유적의 벽)
  { key: 'hayBlock', name: '밀짚 더미', color: 0xd0a640, faces: { top: 'hay-top', side: 'hay-side', bottom: 'hay-top' }, solid: true, opaque: true, hardness: 0.5, sound: 'grass' }, // 90: 밀짚 더미 (마을 밭 옆, 밀 9개로 만듦)
  { key: 'deepStone', name: '깊은돌', color: 0x4c4e58, faces: { top: 'deep-stone', side: 'deep-stone', bottom: 'deep-stone' }, solid: true, opaque: true, hardness: 2.2, sound: 'stone', tool: 'pickaxe', needsTool: 1, drop: 'stone' }, // [NEW] 91: 깊은돌 (0보다 깊은 땅속, 돌보다 단단하고 캐면 돌이 나옴)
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

/** 용암인지 */
export function isLava(blockId) {
  return BLOCK_TYPES[blockId].lava === true; // 닿으면 다치는 액체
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

/** 부수면 나오는 개수 (dropCount가 없으면 1개) */
export function getDropCount(blockId) {
  const [min, max] = BLOCK_TYPES[blockId].dropCount || [1, 1]; // 최소·최대
  return min + Math.floor(Math.random() * (max - min + 1));     // 그 사이에서 하나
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
  { name: 'gold-ore',   fallbackColor: '#b59a4a' }, // 금 광석
  { name: 'enchant-top', fallbackColor: '#5b3f8c' }, // 마법부여대 윗면
  { name: 'enchant-side', fallbackColor: '#4a3a6a' }, // 마법부여대 옆면
  { name: 'blast-top',  fallbackColor: '#8a6234' }, // 폭약 윗면
  { name: 'blast-side', fallbackColor: '#d9a53a' }, // 폭약 옆면
  { name: 'copper-ore', fallbackColor: '#b07a5a' }, // 5단계 그림
  { name: 'red-ore', fallbackColor: '#a04a44' }, // 5단계 그림
  { name: 'lapis-ore', fallbackColor: '#5a6a9a' }, // 5단계 그림
  { name: 'emerald-ore', fallbackColor: '#5a9a6a' }, // 5단계 그림
  { name: 'hell-rock', fallbackColor: '#742a2a' }, // 5단계 그림
  { name: 'quartz-ore', fallbackColor: '#b88880' }, // 5단계 그림
  { name: 'hell-gold-ore', fallbackColor: '#a86a30' }, // 5단계 그림
  { name: 'glow-rock', fallbackColor: '#f0c060' }, // 5단계 그림
  { name: 'mire-sand', fallbackColor: '#54402f' }, // 5단계 그림
  { name: 'basalt-side', fallbackColor: '#4a4a52' }, // 5단계 그림
  { name: 'basalt-top', fallbackColor: '#55555e' }, // 5단계 그림
  { name: 'lava', fallbackColor: '#f07818' }, // 5단계 그림
  { name: 'obsidian', fallbackColor: '#1c1428' }, // 5단계 그림
  { name: 'hell-brick', fallbackColor: '#3c161c' }, // 5단계 그림
  { name: 'hell-portal', fallbackColor: '#8a34d8' }, // 5단계 그림
  { name: 'ancient-side', fallbackColor: '#5e463c' }, // 5단계 그림
  { name: 'ancient-top', fallbackColor: '#6e564a' }, // 5단계 그림
  { name: 'void-stone', fallbackColor: '#cfd6ea' }, // 5단계 그림
  { name: 'void-brick', fallbackColor: '#c8cfe6' }, // 5단계 그림
  { name: 'star-frame-top', fallbackColor: '#58a0c0' }, // 5단계 그림
  { name: 'star-frame-filled', fallbackColor: '#5af0d0' }, // 5단계 그림
  { name: 'star-frame-side', fallbackColor: '#8ab0cc' }, // 5단계 그림
  { name: 'star-portal', fallbackColor: '#0a0e22' }, // 5단계 그림
  { name: 'heal-crystal', fallbackColor: '#ff8ad0' }, // 5단계 그림
  { name: 'star-egg', fallbackColor: '#1c1838' }, // 5단계 그림
  { name: 'crystal-lamp', fallbackColor: '#ffe9a0' }, // 5단계 그림
  { name: 'hot-stone', fallbackColor: '#6a2a18' }, // 5단계 그림
  { name: 'ember-moss', fallbackColor: '#d05a24' }, // 5단계 그림
  { name: 'ember-shroom', fallbackColor: '#ff9a3a' }, // 5단계 그림
  { name: 'void-flower', fallbackColor: '#a060e0' }, // 5단계 그림
  { name: 'coal-block', fallbackColor: '#26262b' }, // 5단계 그림
  { name: 'copper-block', fallbackColor: '#d07a4a' }, // 5단계 그림
  { name: 'iron-block', fallbackColor: '#d8dce2' }, // 5단계 그림
  { name: 'gold-block', fallbackColor: '#f4c63e' }, // 5단계 그림
  { name: 'diamond-block', fallbackColor: '#62e4d8' }, // 5단계 그림
  { name: 'emerald-block', fallbackColor: '#34cc6a' }, // 5단계 그림
  { name: 'lapis-block', fallbackColor: '#2c50cc' }, // 5단계 그림
  { name: 'red-block', fallbackColor: '#c41a18' }, // 5단계 그림
  { name: 'quartz-block', fallbackColor: '#f0e8e0' }, // 5단계 그림
  { name: 'alloy-block', fallbackColor: '#46424a' }, // 5단계 그림
  { name: 'star-ore', fallbackColor: '#c9a850' },   // 별조각 광석
  { name: 'spawner', fallbackColor: '#2c3a4e' },    // 몬스터 소환석
  { name: 'brew-top', fallbackColor: '#7a4ad0' },   // 물약 솥 윗면
  { name: 'brew-side', fallbackColor: '#4a4a54' },  // 물약 솥 옆면
  { name: 'moss-brick', fallbackColor: '#5a6258' }, // 이끼 벽돌
  { name: 'hay-side', fallbackColor: '#d0a640' },   // 밀짚 더미 옆면
  { name: 'hay-top', fallbackColor: '#dcb450' },    // 밀짚 더미 윗면
  { name: 'deep-stone', fallbackColor: '#4c4e58' }, // [NEW] 깊은돌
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
