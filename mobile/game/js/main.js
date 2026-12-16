/**
 * main.js
 * 역할: 게임의 시작점. 모든 파일을 연결하고 메인 루프(입력 → 갱신 → 그리기)를 돌린다.
 * 사용처: index.html 에서 <script type="module" src="js/main.js"> 로 불러온다.
 * 의존: Three.js 0.170.0 (index.html의 importmap이 CDN 주소를 알려 준다)
 * NOTE: ES 모듈이라 파일을 더블클릭해서 열면 동작하지 않는다. VS Code Live Server로 연다.
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { setUpDifficulty } from './difficulty.js'; // 난이도 단추
import { showMessage } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { scene, camera, renderer, clock } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { loadBlockTextures } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getTerrainHeight } from './terrain.js'; // 지형 생성(terrain.js)에서 가져옵니다.
import { chunks, worldChanges, changedBlocks, getBlock, updateChunks, setBlock, fillWaterAround } from './world.js'; // 월드(world.js)에서 가져옵니다.
import { updateTravel, warpTo, changeWorld, lightPortal, openAltarPortal, travelThroughStarPortal } from './travel.js'; // 다른 세계로 가기(travel.js)에서 가져옵니다.
import { shots, updateProjectiles } from './projectiles.js'; // 날아가는 것(projectiles.js)에서 가져옵니다.
import { updateBossBar, updateBossSpawns, summonBoss } from './boss.js'; // 보스(boss.js)에서 가져옵니다.
import { getCrystals, shatterCrystal } from './boss-crystals.js'; // 회복 수정(boss-crystals.js)에서 가져옵니다.
import { toggleCreative, getPaletteIds } from './creative.js'; // 크리에이티브(creative.js)에서 가져옵니다.
import { getAltar } from './dimensions.js'; // 세계 정보(dimensions.js)에서 가져옵니다.
import { updatePlayer } from './player.js'; // 플레이어(player.js)에서 가져옵니다.
import { updateCamera } from './view.js'; // 시점(view.js)에서 가져옵니다. (1인칭·3인칭 카메라)
import { updateAvatar } from './avatar.js'; // 3인칭 캐릭터(avatar.js)에서 가져옵니다.
import { arrows, updateArrows } from './arrows.js'; // 화살(arrows.js)에서 가져옵니다.
import { updateTarget } from './targeting.js'; // 조준(targeting.js)에서 가져옵니다.
import { updateActions } from './interaction.js'; // 마우스 동작(interaction.js)에서 가져옵니다.
import { loadChangedBlocks, loadInventory, loadSettings, loadPlayer, savePlayer } from './storage.js'; // 저장(storage.js)에서 가져옵니다. 소리·음악 설정
import { particles, updateParticles } from './particles.js'; // 부서지는 조각(particles.js)에서 가져옵니다.
import { mobs, updateMobs } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.
import { spawnMob, spawnStartingAnimals } from './mob-spawning.js'; // 몹 만들기·없애기(mob-spawning.js)에서 가져옵니다.
import { updateHealth, updateHealthBar, updateHungerBar } from './health.js'; // 체력(health.js)에서 가져옵니다. 배고픔 막대
import { drops, spawnDrop, updateDrops } from './drops.js'; // 떨어진 물건(drops.js)에서 가져옵니다.
import { RECIPES } from './recipes.js'; // 제작법 표(recipes.js)에서 가져옵니다.
import { createInventoryScreen, openInventory, closeInventory, craftOnce } from './crafting.js'; // 가방·만들기(crafting.js)에서 가져옵니다.
import { setWeather, updateWeather } from './weather.js'; // 날씨(weather.js)에서 가져옵니다.
import { updateTorchLights } from './lights.js'; // 횃불 일렁임(lights.js)에서 가져옵니다.
import { updatePlayerLight } from './lighting.js'; // 칸마다 빛(lighting.js)에서 가져옵니다.
import { litBlasts, igniteBlast, explode, updateExplosions } from './explosions.js'; // 폭발(explosions.js)에서 가져옵니다.
import { updateMusic } from './music.js'; // 배경 음악(music.js)에서 가져옵니다.
import { updateHazards } from './boss-moves.js'; // 보스의 바닥 공격
import { updateVillagers, JOBS } from './villagers.js'; // 마을 주민
import { updateSpawners } from './spawners.js'; // 유적의 소환석
import { updateShield } from './shield.js'; // 방패
import { updateWeapons } from './weapons.js'; // 특별한 무기
import { updateFishing } from './fishing.js'; // 낚시
import { updateEffects, drinkPotion } from './effects.js'; // 물약 효과
import { updateMeteors, dropMeteor } from './meteors.js'; // 유성
import { loadAnimals, returnAnimals } from './animals.js'; // 기르는 동물
import { loadJournal, completeGoal, setVillageHint } from './journal.js'; // 모험 일지
import { findNearest } from './structures.js'; // 마을·유적 찾기
import { addItem } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다. (확인용)
import { chestContents, loadChests } from './chests.js'; // 상자(chests.js)에서 가져옵니다.
import { updatePlants } from './plants.js'; // 자라는 것(plants.js)에서 가져옵니다.
import { updateSurvival, spawnXpOrbs, addXp } from './survival.js'; // 숨·갑옷·경험치(survival.js)에서 가져옵니다.
import { getIdByKey } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { createHotbar, renderHotbar } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다.
import { updateSky } from './sky.js'; // 낮과 밤(sky.js)에서 가져옵니다.
import { updateHand, renderHand } from './hand.js'; // 손(hand.js)에서 가져옵니다.
import { updateDebug } from './debug.js'; // 정보 화면(debug.js)에서 가져옵니다.
import { registerInputEvents } from './input.js'; // 입력(input.js)에서 가져옵니다.

let autoSaveTimer = 0;                                          // 마지막 자동 저장 뒤 흐른 시간(초)

/** 시작 자리에서 가장 가까운 마을이 어느 쪽인지 일지에 적는다 */
function describeVillage() {
  const home = state.spawnPoint || { x: 0, z: 0 };                // 시작 자리
  const village = findNearest('village', home.x, home.z);         // 가까운 마을
  if (!village) return;                                           // 없으면 그냥 둠
  const dx = village.x - home.x;                        // 차이 (z가 작을수록 북쪽)
  const dz = village.z - home.z;                        // 앞뒤 차이
  const names = ['동', '남동', '남', '남서', '서', '북서', '북', '북동']; // 여덟 방향
  const name = names[((Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) % 8) + 8) % 8]; // 가까운 방향
  setVillageHint(`시작 자리에서 ${name}쪽 약 ${Math.round(Math.hypot(dx, dz) / 10) * 10}칸 (해가 뜨는 쪽이 동쪽)`); // 안내
}

/** 플레이어 쪽(방패·걷기·카메라·조준·캐기)을 한 프레임 진행한다. 순서를 바꾸면 조준이 어긋난다. */
function updatePlayerSide(dt) {
  updateShield(); // 방패로 막는지 (걷는 빠르기에 쓰여서 먼저)
  updatePlayer(dt);                                     // 갱신: 플레이어를 움직입니다.
  updateTravel(dt);                                             // 문에 들어가면 다른 세계로
  updateCamera(dt);                                     // 갱신: 카메라를 맞춥니다. 걸음 흔들림·달리기 시야각 1인칭·3인칭
  updateChunks();                                       // 갱신: 주변 청크를 만들고 먼 청크를 정리합니다.
  updateTarget();                                       // 갱신: 조준한 블록을 찾습니다. (카메라를 옮긴 뒤에 해야 정확)
  updateActions(dt);                                    // 갱신: 꾹 눌러 캐기·계속 놓기
}

/** 움직이는 것들(조각·화살·몹·보스·떨어진 물건 등)을 한 프레임 진행한다. */
function updateMovingThings(dt) {
  updateParticles(dt);                                  // 갱신: 부서진 조각을 움직이고 정리합니다.
  updateArrows(dt);                                     // 갱신: 화살이 날아가고 박힙니다.
  updateProjectiles(dt);                                        // 불덩이·공허 구슬
  updateMobs(dt);                                       // 갱신: 몬스터·동물이 움직이고 새로 나타납니다.
  updateHazards(dt); // 보스의 웅덩이·별비
  updateWeapons(dt); // 별·부메랑
  updateVillagers(dt); // 주민 세우기
  updateSpawners(dt); // 유적의 소환석
  updateFishing(dt); // 낚시
  updateMeteors(dt); // 유성
  updateEffects(dt); // 물약 효과
  updateExplosions(dt);                                              // 불붙은 폭약·폭발 불덩이
  updateBossSpawns();                                           // 바깥 섬의 가오리 나타나기·멀어진 보스 정리
  updateBossBar();                                              // 보스 체력 막대
  updateDrops(dt);                                      // 갱신: 떨어진 물건이 돌고, 가까우면 주워집니다.
}

/** 몸 상태·식물·날씨·하늘·빛·음악과 손·캐릭터 그림을 한 프레임 진행한다. */
function updateSurroundings(dt) {
  updateHealth(dt);                                     // 갱신: 체력이 천천히 찹니다. 배고픔도
  updateSurvival(dt);                                   // 갱신: 물속 숨, 경험치 구슬, 갑옷·숨·경험치 표시
  updatePlants(dt);                                     // 갱신: 심은 묘목·밀이 자랍니다.
  updateWeather(dt);                                    // 갱신: 날씨가 바뀌고 비·눈이 내립니다. (하늘보다 먼저)
  updateSky(dt);                                        // 갱신: 시간이 흐르고 하늘·빛이 바뀝니다. (카메라를 옮긴 뒤: 해·구름이 따라옴)
  updateTorchLights(dt);                                // 갱신: 가까운 횃불에 빛을 켭니다.
  updatePlayerLight(dt);                                             // 플레이어 자리의 빛(손·캐릭터·떨어진 물건 밝기)
  updateMusic(dt);                                      // 갱신: 배경 음악과 새·벌레 소리
  updateHand(dt);                                       // 갱신: 손에 든 블록이 흔들립니다. 팔과 무기도
  updateAvatar(dt);                                     // 갱신: 3인칭 캐릭터가 걷고 팔을 휘두릅니다.
  updateDebug(dt);                                      // 갱신: F3 정보 화면
}

/** 무대와 손을 화면에 그린다. */
function drawFrame() {
  renderer.info.reset();                                // 그리기 통계(F3의 삼각형 수)를 프레임마다 새로 셉니다. (F3은 위에서 지난 프레임 값을 읽음)
  renderer.clear();                                     // 그리기: 화면을 비우고
  renderer.render(scene, camera);                       // 그리기: 무대를 카메라로 찍어 화면에 그립니다.
  renderHand();                                         // 그리기: 손을 맨 위에 덧그립니다.
}

/**
 * 매 프레임 불리는 메인 루프. 입력은 이벤트로 이미 받아 두었으므로 갱신 → 그리기 순서로 진행한다.
 */
function gameLoop() {
  const dt = Math.min(clock.getDelta(), CONFIG.MAX_DT); // 지난 프레임부터 흐른 시간(초)입니다. 너무 크면 자릅니다.
  updatePlayerSide(dt);                   // 갱신: 플레이어 쪽
  updateMovingThings(dt);                 // 갱신: 움직이는 것들
  updateSurroundings(dt);                 // 갱신: 몸 상태와 둘레
  autoSaveTimer += dt;                                          // 자동 저장 시간
  if (autoSaveTimer >= CONFIG.AUTO_SAVE_SECONDS && state.isPlaying) { // 때가 되면 자리·체력을 저장
    autoSaveTimer = 0;                                  // 시간을 다시 셈
    savePlayer();                                       // 자리와 체력을 저장
  }
  drawFrame();                            // 그리기
}

renderer.autoClear = false;             // 세계와 손을 두 번 나눠 그리므로 자동으로 지우지 않게 합니다. (gameLoop에서 직접 지움)
renderer.info.autoReset = false;        // 통계도 그릴 때마다 지우지 않고 프레임 단위로 셉니다.
registerInputEvents();                  // 키보드·마우스 이벤트를 연결합니다.
const loadedCount = loadChangedBlocks(); // 저장해 둔 블록을 먼저 불러옵니다. (청크를 만들 때 덮어써야 하므로 청크보다 먼저)
loadSettings();                         // 저장해 둔 소리·음악 설정을 불러옵니다.
setUpDifficulty();                      // 난이도 단추를 연결하고 저장해 둔 난이도를 보여 줍니다.
loadInventory();                        // 저장해 둔 인벤토리를 불러옵니다. (없으면 처음 블록)
loadChests();                           // 상자 안에 넣어 둔 물건을 불러옵니다.
createHotbar();                         // 아래쪽 9칸을 만듭니다.
createInventoryScreen();                // E 키 가방·만들기 화면 칸을 만듭니다.
loadBlockTextures().then(renderHotbar); // 블록 텍스처를 불러옵니다. (다 올 때까지는 기본 색) 다 오면 칸 그림을 다시 그립니다.
loadAnimals(); // 기르는 동물 목록 (플레이어보다 먼저)
loadJournal(); // 모험 일지
loadPlayer();                                                   // 저장한 세계·자리에서 이어 합니다. (없으면 시작 자리)
updateHealthBar();                                              // 불러온 체력으로 막대를 맞춥니다.
updateHungerBar();                                              // 배고픔 막대도
if (state.dimension === 'over') spawnStartingAnimals();         // 지상이면 주변 풀밭에 동물을 몇 마리 놓습니다. (몬스터는 밤에 나타남)
returnAnimals(); // 지상이면 기르는 동물을 세움
describeVillage(); // 일지에 마을 방향 적기
updateCamera();                         // 시작 화면 뒤로 보이는 풍경도 플레이어 눈높이에서 보이게 합니다.
renderer.setAnimationLoop(gameLoop);    // 화면이 다시 그려질 때마다(보통 1초에 60번) gameLoop를 부릅니다.
if (loadedCount > 0) showMessage(`저장된 블록 ${loadedCount}개를 불러왔어요`); // 이어서 하는 중이라고 알려 줍니다.
// NOTE: F12 콘솔에서 game.state 처럼 지금 상태를 들여다보는 용도입니다. (모듈 안 변수는 원래 콘솔에서 안 보임)
window.game = { state, CONFIG, chunks, worldChanges, get changedBlocks() { return changedBlocks; }, changeWorld, lightPortal, openAltarPortal, travelThroughStarPortal, getAltar, getCrystals, summonBoss, warpTo, shatterCrystal, shots, toggleCreative, getPaletteIds, savePlayer, particles, mobs, arrows, drops, getBlock, setBlock, fillWaterAround, getTerrainHeight, spawnMob, spawnDrop, setWeather, openInventory, RECIPES, craftOnce, addItem, getIdByKey, tick: gameLoop, dropMeteor, drinkPotion, completeGoal, findNearest, JOBS, chestContents, spawnXpOrbs, addXp, litBlasts, igniteBlast, explode, closeInventory }; // 상자·경험치도 확인용으로 // 물 채우기도 확인용으로 화살 목록도 몹·물건·날씨·만들기도 확인용으로
