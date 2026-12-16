/**
 * journal.js  새 파일
 * 역할: 모험 일지: 게임에서 해 볼 만한 목표 목록. 이루면 알림과 경험치를 주고 저장한다. (J 키로 봄)
 * 사용처: 목표를 이룬 파일들이 completeGoal(이름)을 부르고, inventory.js가 noticeItem(), input.js가 J 키로 openJournal()을 부른다.
 */
import { CONFIG } from './config.js';                              // 설정값
import { state } from './state.js';                                // 게임 상태
import { addXp } from './survival.js';                             // 경험치
import { setPlaying, handleStartClick } from './input.js';         // 멈춤·이어 하기
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { journalScreen, journalList, journalCount, journalFill, journalToast } from './ui.js'; // 화면

// 목표: [이름표, 그림, 제목, 하는 법, 경험치, 이 물건을 얻으면 이룸(없으면 다른 파일이 알려 줌)]
const CHAPTERS = [ // 목표 묶음
  ['첫걸음', [ // '첫걸음' 묶음
    ['wood', '🪵', '나무 얻기', '나무를 좌클릭으로 꾹 눌러 캐요', 5, 'wood'], // 나무 얻기
    ['table', '🛠️', '작업대 만들기', 'E를 눌러 나무 판자 4개로 만들어요', 5, 'craftingTable'], // 작업대 만들기
    ['iron', '⛏️', '철 얻기', '철 광석을 캐서 화로에 구워요', 10, 'ironIngot'], // 철 얻기
    ['diamond', '💎', '다이아몬드 찾기', '땅속 깊은 곳(Y -16 아래)을 철 곡괭이로 파요', 20, 'diamond'], // 다이아몬드 찾기
    ['enchant', '✨', '마법 걸기', '마법부여대에서 청금석과 레벨을 써요', 15], // 마법 걸기
  ]],
  ['살아가기', [ // '살아가기' 묶음
    ['village', '🏘️', '마을 찾기', '', 10], // 마을 찾기
    ['trade', '🤝', '첫 거래', '주민을 우클릭해서 물건을 바꿔요', 10], // 첫 거래
    ['fish', '🎣', '낚시하기', '낚싯대로 물을 우클릭하고, 찌가 들어가면 다시 우클릭', 10], // 낚시하기
    ['breed', '🐣', '동물 기르기', '같은 동물 두 마리에게 먹이를 줘요 (소·양 밀, 돼지 사과·버섯, 닭 씨앗)', 10], // 동물 기르기
    ['potion', '🧪', '물약 마시기', '물약 솥에서 만들거나 물약장수에게 사요', 10], // 물약 마시기
    ['block', '🛡️', '방패로 막기', '방패나 검을 들고 우클릭을 누르고 있어요 (검은 가방에 방패가 있을 때)', 10], // 방패로 막기
  ]],
  ['모험', [ // '모험' 묶음
    ['dungeon', '🗝️', '지하 유적 찾기', '탐험가에게 유적 지도를 사서 들고 다녀요', 20], // 지하 유적 찾기
    ['spawner', '💥', '소환석 부수기', '지하 유적 가운데 있는 몬스터 소환석을 곡괭이로 부숴요', 20], // 소환석 부수기
    ['meteor', '🌠', '유성 자리 찾기', '밤에 떨어지는 별똥별의 빛기둥을 따라가요', 20], // 유성 자리 찾기
    ['starSword', '🗡️', '별빛 검 만들기', '별조각 5개와 다이아몬드로 만들어요', 25, 'starSword'], // 별빛 검 만들기
    ['hell', '🔥', '지옥에 가기', '흑요석 문틀에 점화석으로 불을 붙여요', 20], // 지옥에 가기
    ['flameRod', '🪄', '화염 막대 얻기', '지옥의 불씨 정령을 잡아요', 20, 'flameRod'], // 화염 막대 얻기
  ]],
  ['하늘 섬의 주인', [ // '하늘 섬의 주인' 묶음
    ['void', '🌌', '공허의 섬에 가기', '별의 눈을 던져 별의 제단을 찾고 틀을 채워요', 30], // 공허의 섬에 가기
    ['dragon', '🐉', '공허 용 이기기', '수정을 깨고, 땅에 앉았을 때 옆에서 공격해요', 100], // 공허 용 이기기
    ['manta', '🌊', '공허 가오리 이기기', '보호 구슬을 깨고, 이어지는 돌진을 피한 뒤 지쳤을 때 공격해요', 100], // 공허 가오리 이기기
    ['alloy', '⚒️', '흑강 장비 만들기', '지옥 깊은 곳의 고대 광석으로 흑강 주괴를 만들어요', 40, 'alloyIngot'], // 흑강 장비 만들기
  ]],
];
const GOALS = new Map(CHAPTERS.flatMap(([, goals]) => goals.map((goal) => [goal[0], goal]))); // 이름표로 찾기
const ITEM_GOALS = new Map([...GOALS.values()].filter((goal) => goal[5]).map((goal) => [goal[5], goal[0]])); // 물건 → 목표
const done = new Set();                                            // 이룬 목표
const waiting = [];                                                // 보여 줄 알림
let toastTimer = null;                                             // 알림 시계
let villageHint = '';                                              // 마을이 어느 쪽인지 (main.js가 알려 줌)

/** 저장한다. */
function saveJournal() {
  try {                                                            // 저장이 막힌 브라우저도 있음
    localStorage.setItem(CONFIG.JOURNAL_STORAGE_KEY, JSON.stringify([...done])); // 이룬 목표를 적음
  } catch (error) {                                                // 막혀도 게임은 계속
    console.warn('모험 일지를 저장하지 못했어요:', error);          // 이유를 남김
  }
}

/** 저장된 일지를 읽는다. */
export function loadJournal() {
  try {                                                            // 망가진 값이면 catch로
    const saved = JSON.parse(localStorage.getItem(CONFIG.JOURNAL_STORAGE_KEY) || '[]'); // 없으면 빈 목록
    if (Array.isArray(saved)) saved.filter((key) => GOALS.has(key)).forEach((key) => done.add(key)); // 아는 목표만
  } catch (error) {                                                // 실패하면
    console.warn('모험 일지를 불러오지 못했어요:', error);          // 이유만
  }
}

/** 처음으로 되돌린다. */
export function resetJournal() {
  done.clear();                                                    // 비우고
  saveJournal();                                                   // 저장
}

/** 마을 방향 안내를 넣는다. */
export function setVillageHint(text) {
  villageHint = text;                                              // "시작 자리에서 북동쪽으로 약 80칸"
}

/** 목표를 이뤘다고 알린다. 이미 이뤘으면 아무 일도 없다. */
export function completeGoal(key) {
  if (state.isCreative || done.has(key) || !GOALS.has(key)) return; // 크리에이티브이거나, 이미 했거나, 모르는 목표
  done.add(key);                                                   // 이룸
  addXp(GOALS.get(key)[4]);                                        // 경험치
  saveJournal();                                                   // 저장
  waiting.push(GOALS.get(key));                                    // 알림 줄에
  if (!toastTimer) showNextToast();                                // 바로 보여 줌
}

/** 물건을 얻었을 때 목표가 있으면 이룬다. (inventory.js가 부름) */
export function noticeItem(itemKey) {
  if (ITEM_GOALS.has(itemKey)) completeGoal(ITEM_GOALS.get(itemKey)); // 있으면
}

/** 알림을 하나씩 보여 준다. */
function showNextToast() {
  const goal = waiting.shift();                                    // 다음 것
  if (!goal) {                                                     // 없으면 끝
    toastTimer = null;                                             // 예약도 지움
    return;                                                        // 여기서 끝
  }
  const [, icon, title, , xp] = goal;                              // 내용
  const iconBox = document.createElement('span');                  // 그림
  iconBox.className = 'journal-icon';                              // 그림 칸 모양
  iconBox.textContent = icon;                                      // 목표 그림을 넣음
  const text = document.createElement('span');                     // 글 묶음
  const small = document.createElement('small');                   // 작은 글
  small.textContent = `목표 달성 · 경험치 +${xp}`;                        // 받은 경험치를 적음
  const strong = document.createElement('strong');                 // 제목
  strong.textContent = title;                                      // 목표 이름을 적음
  text.append(small, strong);                                      // 두 줄
  journalToast.replaceChildren(iconBox, text);                     // 바꿔 넣기
  journalToast.classList.add('is-showing');                        // 나타남
  playEffect('goal');                                              // 따란
  toastTimer = setTimeout(() => {                                  // 조금 뒤
    journalToast.classList.remove('is-showing');                   // 사라지고
    toastTimer = setTimeout(showNextToast, 350);                   // 다음 것
  }, 3200); // 3.2초 뒤에 숨김
}

/** 목표 목록을 그린다. */
function renderJournal() {
  const total = GOALS.size;                                        // 전체 수
  journalCount.textContent = `${total}개 중 ${done.size}개 달성`;    // 글자
  journalFill.style.width = `${(done.size / total) * 100}%`;        // 막대
  const nextKey = [...GOALS.keys()].find((key) => !done.has(key)); // 다음 목표
  journalList.replaceChildren(...CHAPTERS.map(([name, goals]) => { // 장마다
    const section = document.createElement('section');             // 한 장
    const title = document.createElement('h3');                    // 장 이름
    title.className = 'journal-chapter';                           // 장 이름 모양
    title.textContent = name;                                      // 장 이름을 적음
    const list = document.createElement('ul');                     // 목표들
    list.className = 'journal-goals';                              // 목록 모양
    goals.forEach(([key, icon, label, how, xp]) => {               // 목표마다
      const item = document.createElement('li');                   // 한 줄
      item.className = 'journal-goal';                             // 모양
      item.classList.toggle('is-done', done.has(key));             // 이룸
      item.classList.toggle('is-next', key === nextKey);           // 다음 목표
      const iconBox = document.createElement('span');              // 그림
      iconBox.className = 'journal-icon';                          // 그림 칸 모양
      iconBox.textContent = icon;                                  // 목표 그림을 넣음
      const text = document.createElement('span');                 // 글 묶음
      const strong = document.createElement('strong');             // 제목
      strong.textContent = label;                                  // 목표 이름을 적음
      const small = document.createElement('small');               // 하는 법
      small.textContent = key === 'village' ? `집과 밭, 거래하는 주민이 있어요. ${villageHint}` : how; // 하는 법을 적음 (마을이면 방향도)
      text.append(strong, small);                                  // 두 줄
      const mark = document.createElement('span');                 // 오른쪽 표시
      mark.className = 'journal-mark';                             // 표시 모양
      mark.textContent = done.has(key) ? '✔ 달성' : key === nextKey ? '다음 목표' : `+${xp}`; // 달성·다음 목표·받을 경험치 중 하나
      item.append(iconBox, text, mark);                            // 한 줄로
      list.appendChild(item);                                      // 목록에
    });
    section.append(title, list);                                   // 장 완성
    return section;                                                // 돌려줌
  }));
}

/** 일지를 연다. */
export function openJournal() {
  if (!state.isPlaying || state.isGameOver) return;                // 할 때만
  state.isJournalOpen = true;                                      // 열림
  renderJournal();                                                 // 그리기
  journalScreen.classList.remove('is-hidden');                     // 보이기
  if (document.pointerLockElement) document.exitPointerLock();     // 마우스 풀기
  else setPlaying(false);                                          // 멈춤
  playEffect('click');                                             // 딸깍
}

/** 일지를 닫는다. */
export function closeJournal(resume = true) {
  state.isJournalOpen = false;                                     // 닫힘
  journalScreen.classList.add('is-hidden');                        // 숨기기
  if (resume) handleStartClick();                                  // 이어 하기
  else setPlaying(false);                                          // 시작 화면으로
}
