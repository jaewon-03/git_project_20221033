// 경기 여행 가이드 - 화면 파일입니다. data.js가 정리한 데이터로 카드·상세 창·날씨를 그리고, 버튼을 처리합니다.

const PAGE_STEP = 12; // "더 보기"를 누를 때마다 늘어나는 카드 수입니다.
const TOUR_STEP = 6; // 시티투어는 카드가 커서 6개씩 늘립니다.
const PLACE_GROUP_ORDER = ["전체", "문화·역사", "자연", "레포츠", "쇼핑"]; // 관광지 종류 버튼 순서입니다.
const EVENT_CATEGORY_ORDER = ["전체", "축제", "공연", "전시", "행사", "교육"]; // 행사 종류 버튼 순서입니다.
const STAY_KIND_ORDER = ["전체", "호텔·리조트", "펜션", "한옥", "캠핑", "기타"]; // 숙소 종류 버튼 순서입니다.
const STAY_TONE = { "펜션": 1, "한옥": 2, "캠핑": 3, "호텔·리조트": 4, "기타": 4 }; // 사진 없는 숙소 카드의 배경색 번호입니다.
const FEATURED_PLACES = [ // 대표 명소입니다. 이 순서대로 관광지 맨 앞에 보여 줍니다. (데이터 속 이름과 똑같이 적습니다)
  "수원화성 관광특구", "화성행궁", "에버랜드", "한국민속촌", "남한산성도립공원 [유네스코 세계유산]", "광명동굴", // 1~6번째 대표 명소입니다.
  "아침고요수목원", "화담숲", "파주 임진각(평화누리공원)", "양평 두물머리", "쁘띠프랑스", "국립현대미술관 과천", // 7~12번째 대표 명소입니다.
  "서울대공원", "마장호수 출렁다리", "포천아트밸리 (한탄강 유네스코 세계지질공원)", "세미원", "행주산성", "화성 융건릉", // 13~18번째 대표 명소입니다.
  "제부도", "신륵사(여주)", "포천 산정호수", "한탄강 관광지", "의왕레일파크", "곤지암 루지 360도", // 19~24번째 대표 명소입니다.
  "물향기수목원", "벽초지수목원", "궁평항", "행궁동 벽화마을", "광교호수공원", "아쿠아플라넷 일산", "서울랜드", "스타필드 하남" // 25~32번째 대표 명소입니다.
]; // 대표 명소 목록을 마칩니다.
const FEATURED_RANK = new Map(FEATURED_PLACES.map((name, index) => [name, index])); // 이름으로 순서를 빨리 찾으려고 표로 만듭니다.
const THEMES = [ // 테마로 고르기 목록입니다. test는 그 테마에 맞는 장소인지 확인하는 함수입니다.
  { id: "history", emoji: "🏯", title: "역사 여행", desc: "궁궐·성곽·유적지", test: (place) => place.type === "역사관광지" }, // 역사관광지 분류입니다.
  { id: "nature", emoji: "🌳", title: "자연 힐링", desc: "수목원·휴양림·호수", test: (place) => place.group === "자연" }, // 자연 분류입니다.
  { id: "kids", emoji: "🧸", title: "아이와 함께", desc: "테마파크·체험·과학관", test: (place) => ["테마공원", "이색체험", "농.산.어촌 체험", "썰매장", "동굴"].includes(place.detail) || /과학관|동물원|아쿠아/.test(place.title) }, // 아이가 좋아할 곳입니다.
  { id: "date", emoji: "💑", title: "데이트 코스", desc: "전망·예술·이색 거리", test: (place) => ["이색거리", "미술관/화랑", "기념탑/기념비/전망대", "다리/대교", "유명건물", "호수"].includes(place.detail) || /호수공원|출렁다리/.test(place.title) }, // 둘이 걷기 좋은 곳입니다.
  { id: "indoor", emoji: "☔", title: "비 오는 날 실내", desc: "박물관·전시·공연·스파", test: (place) => ["박물관", "미술관/화랑", "전시관", "공연장", "기념관", "온천/욕장/스파", "이색찜질방", "백화점"].includes(place.detail) || /아쿠아|스타필드/.test(place.title) }, // 날씨와 상관없는 실내입니다.
  { id: "market", emoji: "🛒", title: "시장 구경", desc: "전통시장·5일장", test: (place) => ["상설시장", "5일장"].includes(place.detail) }, // 시장입니다.
  { id: "activity", emoji: "🚣", title: "신나는 액티비티", desc: "레포츠·캠핑·루지", test: (place) => place.group === "레포츠" } // 레포츠 분류입니다.
]; // 테마 목록을 마칩니다.
const DEFAULT_CENTER = { lat: 37.2893, lng: 127.0535 }; // 지역을 고르지 않았을 때 날씨 기준(경기도청 근처)입니다.
const GROUP_EMOJI = { "문화·역사": "🏛️", "자연": "🌿", "레포츠": "🚣", "쇼핑": "🛍️", "음식": "🍽️", "숙박": "🛏️" }; // 사진이 없을 때 보여 줄 분류 그림입니다.
const KIND_EMOJI = { "호텔·리조트": "🏨", "펜션": "🏡", "한옥": "🏯", "캠핑": "⛺", "기타": "🛏️" }; // 숙소 종류 그림입니다.
const CATEGORY_EMOJI = { "축제": "🎉", "공연": "🎭", "전시": "🖼️", "행사": "🎪", "교육": "📚" }; // 행사 종류 그림입니다.
const WEATHER_TEXT = { 0: ["☀️", "맑음"], 1: ["🌤️", "대체로 맑음"], 2: ["⛅", "구름 조금"], 3: ["☁️", "흐림"], 45: ["🌫️", "안개"], 48: ["🌫️", "안개"], 51: ["🌦️", "약한 이슬비"], 53: ["🌦️", "이슬비"], 55: ["🌧️", "강한 이슬비"], 61: ["🌧️", "약한 비"], 63: ["🌧️", "비"], 65: ["🌧️", "강한 비"], 71: ["🌨️", "약한 눈"], 73: ["🌨️", "눈"], 75: ["❄️", "많은 눈"], 77: ["🌨️", "싸락눈"], 80: ["🌦️", "소나기"], 81: ["🌧️", "소나기"], 82: ["⛈️", "강한 소나기"], 85: ["🌨️", "눈 소나기"], 86: ["❄️", "강한 눈 소나기"], 95: ["⛈️", "뇌우"], 96: ["⛈️", "우박 뇌우"], 99: ["⛈️", "강한 우박 뇌우"] }; // Open-Meteo 날씨 코드를 그림·글자로 바꾸는 표입니다.

const state = { // 지금 화면의 선택 상태입니다.
  sigun: "", // 고른 시·군입니다. (빈 글자는 경기도 전체)
  keyword: "", // 검색어입니다.
  placeGroup: "전체", // 고른 관광지 종류입니다.
  eventTab: "now", // 행사 탭(now: 진행 중, soon: 곧 열려요)입니다.
  eventCategory: "전체", // 고른 행사 종류입니다.
  stayKind: "전체", // 고른 숙소 종류입니다.
  theme: "", // 고른 테마 id입니다. (빈 글자는 테마 없음)
  weatherCode: null, // 지금 날씨 코드입니다. (날씨에 맞는 테마를 추천할 때 씁니다)
  photoOnly: { place: false, stay: false, food: false }, // 구역마다 "사진 있는 곳만" 버튼을 켰는지입니다.
  limits: { place: PAGE_STEP, event: PAGE_STEP, stay: PAGE_STEP, tour: TOUR_STEP, food: PAGE_STEP } // 구역마다 보여 줄 카드 수입니다.
}; // 선택 상태를 마칩니다.

const store = { tourInfo: null, events: null, stays: null, tours: null, restaurants: null, tourStays: null, camps: null }; // 불러온 데이터를 담는 곳입니다. (null은 아직 없음)
let mergedStays = null; // 경기도 숙소와 관광공사 사진을 합친 결과입니다. (데이터가 새로 오면 다시 만듭니다)
const loadState = {}; // 데이터마다 불러오기 상태(loading, ready, error)와 오류를 담습니다.
const itemIndex = new Map(); // 상세 창을 열 때 id로 빨리 찾으려고 모든 항목을 담아 둡니다.

const sigunSelect = document.getElementById("sigunSelect"); // 지역 고르기 칸입니다.
const keywordInput = document.getElementById("keywordInput"); // 검색어 칸입니다.
const finderForm = document.getElementById("finderForm"); // 찾기 폼입니다.
const weatherBox = document.getElementById("weatherBox"); // 날씨 글자 자리입니다.
const statsList = document.getElementById("statsList"); // 요약 숫자 자리입니다.
const noticeBar = document.getElementById("noticeBar"); // 전체 안내 줄입니다.
const detailDialog = document.getElementById("detailDialog"); // 상세 정보 창입니다.
const detailBody = document.getElementById("detailBody"); // 상세 정보 내용 자리입니다.
const themeGrid = document.getElementById("themeGrid"); // 테마 카드 자리입니다.
const themeBar = document.getElementById("themeBar"); // 고른 테마 표시 줄입니다.

const sections = { // 구역마다 쓰는 화면 요소입니다.
  place: { grid: document.getElementById("placeGrid"), more: document.getElementById("placeMore"), desc: document.getElementById("placesDesc"), chips: document.getElementById("placeChips") }, // 관광지 구역입니다.
  event: { grid: document.getElementById("eventGrid"), more: document.getElementById("eventMore"), desc: document.getElementById("eventsDesc"), chips: document.getElementById("eventChips") }, // 축제·행사 구역입니다.
  stay: { grid: document.getElementById("stayGrid"), more: document.getElementById("stayMore"), desc: document.getElementById("staysDesc"), chips: document.getElementById("stayChips") }, // 숙소 구역입니다.
  tour: { grid: document.getElementById("tourList"), more: document.getElementById("tourMore"), desc: document.getElementById("toursDesc") }, // 시티투어 구역입니다.
  food: { grid: document.getElementById("foodGrid"), more: document.getElementById("foodMore"), desc: document.getElementById("foodsDesc") } // 맛집 구역입니다.
}; // 구역 요소를 마칩니다.

function escapeHtml(text) { // 데이터 글자를 HTML에 안전하게 넣으려고 특수 문자를 바꿉니다.
  return String(text ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]); // 꺾쇠·따옴표 등을 바꿉니다.
} // 안전한 글자 함수를 마칩니다.

function today() { // 오늘 날짜(시간은 0시)를 만듭니다.
  const now = new Date(); // 지금 시각입니다.
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()); // 날짜만 남깁니다.
} // 오늘 함수를 마칩니다.

function formatDate(value) { // "20261218"을 "12.18"처럼 짧게 바꿉니다.
  const date = toDate(value); // 날짜로 바꿉니다.
  if (!date) return ""; // 날짜가 아니면 빈 글자입니다.
  const sameYear = date.getFullYear() === today().getFullYear(); // 올해인지 확인합니다.
  return `${sameYear ? "" : `${date.getFullYear()}.`}${date.getMonth() + 1}.${date.getDate()}`; // 올해가 아니면 연도를 붙입니다.
} // 날짜 글자 함수를 마칩니다.

function dayDiff(value) { // 오늘부터 그날까지 며칠 남았는지 셉니다.
  const date = toDate(value); // 날짜로 바꿉니다.
  return date ? Math.round((date - today()) / 86400000) : null; // 하루(86400000ms)로 나눕니다.
} // 남은 날 계산 함수를 마칩니다.

function matchSigun(item) { // 항목이 고른 시·군에 있는지 확인합니다.
  return !state.sigun || item.sigun === state.sigun; // 전체를 골랐거나 시·군이 같으면 true입니다.
} // 시·군 확인 함수를 마칩니다.

function matchKeyword(item) { // 항목이 검색어와 맞는지 확인합니다.
  if (!state.keyword) return true; // 검색어가 없으면 모두 맞습니다.
  const text = `${item.title} ${item.type || ""} ${item.detail || ""} ${item.kind || ""} ${item.address || ""}`.toLowerCase(); // 이름·분류·주소를 한 글자로 합칩니다.
  return state.keyword.toLowerCase().split(/\s+/).every((word) => text.includes(word)); // 띄어 쓴 낱말이 모두 들어 있으면 true입니다.
} // 검색어 확인 함수를 마칩니다.

function withPhotoFirst(a, b) { // 사진 있는 항목을 앞에, 그다음 이름 순으로 정렬합니다.
  return Number(Boolean(b.thumb || b.image)) - Number(Boolean(a.thumb || a.image)) || a.title.localeCompare(b.title, "ko"); // 사진 여부, 이름 순서로 비교합니다.
} // 정렬 함수를 마칩니다.

function placeRank(place) { // 대표 명소면 그 순서, 아니면 큰 숫자를 돌려줍니다.
  return FEATURED_RANK.has(place.title) ? FEATURED_RANK.get(place.title) : 999; // 목록에 없으면 999(맨 뒤)입니다.
} // 순서 함수를 마칩니다.

function featuredFirst(a, b) { // 대표 명소를 맨 앞에, 그다음 사진 있는 곳, 이름 순으로 정렬합니다.
  return placeRank(a) - placeRank(b) || withPhotoFirst(a, b); // 대표 순서가 같으면 사진·이름으로 비교합니다.
} // 대표 명소 정렬 함수를 마칩니다.

function findTheme(id) { // id로 테마를 찾습니다.
  return THEMES.find((theme) => theme.id === id) || null; // 없으면 null입니다.
} // 테마 찾기 함수를 마칩니다.

function weatherPickId() { // 지금 날씨에 어울리는 테마 id입니다.
  if (state.weatherCode === null) return ""; // 날씨를 아직 모르면 추천하지 않습니다.
  if (state.weatherCode >= 51) return "indoor"; // 비·눈이 오면 실내를 추천합니다.
  if (state.weatherCode <= 2) return "nature"; // 맑으면 자연을 추천합니다.
  return ""; // 흐리거나 안개면 추천하지 않습니다.
} // 날씨 추천 함수를 마칩니다.

function hasPhoto(item) { // 사진 주소가 있는지 확인합니다.
  return Boolean(item.thumb || item.image); // 작은 사진이나 큰 사진 중 하나라도 있으면 true입니다.
} // 사진 확인 함수를 마칩니다.

function photoFilter(section) { // "사진 있는 곳만"을 켰으면 사진 있는 것만 남기는 함수를 돌려줍니다.
  return (item) => !state.photoOnly[section] || hasPhoto(item); // 버튼이 꺼져 있으면 모두 통과합니다.
} // 사진 거르기 함수를 마칩니다.

function photoNote(section) { // 설명 문구 뒤에 붙일 "사진 있는 곳만" 표시입니다.
  return state.photoOnly[section] ? " (📷 사진 있는 곳만)" : ""; // 켜져 있을 때만 붙입니다.
} // 사진 표시 함수를 마칩니다.

function rememberItems(items) { // 상세 창에서 찾을 수 있게 항목을 id로 기억합니다.
  items.forEach((item) => itemIndex.set(item.id, item)); // 하나씩 기억합니다.
} // 기억 함수를 마칩니다.

function kakaoMapUrl(item) { // 카카오맵에서 장소를 보는 주소를 만듭니다.
  if (item.lat && item.lng) return `https://map.kakao.com/link/map/${encodeURIComponent(item.title)},${item.lat},${item.lng}`; // 좌표가 있으면 그 자리에 핀을 찍습니다.
  const query = item.address || `${item.sigun} ${item.place || item.title}`; // 좌표가 없으면 주소나 장소 이름으로 검색합니다.
  return `https://map.kakao.com/?q=${encodeURIComponent(query.trim())}`; // 카카오맵 검색 주소입니다.
} // 카카오맵 주소 함수를 마칩니다.

function kakaoSearchUrl(item) { // 카카오맵에서 장소 이름으로 찾는 주소입니다. (가게·숙소 상세 페이지에서 사진·리뷰를 볼 수 있습니다)
  return `https://map.kakao.com/?q=${encodeURIComponent(`${item.sigun || ""} ${item.title}`.trim())}`; // 시·군과 이름으로 검색합니다.
} // 장소 검색 주소 함수를 마칩니다.

function kakaoRouteUrl(item) { // 카카오맵 길찾기 주소를 만듭니다. (좌표가 있을 때만)
  return item.lat && item.lng ? `https://map.kakao.com/link/to/${encodeURIComponent(item.title)},${item.lat},${item.lng}` : ""; // 도착지를 그 장소로 정합니다.
} // 길찾기 주소 함수를 마칩니다.

function telHref(tel) { // 전화번호를 tel: 링크 주소로 바꿉니다.
  const number = String(tel || "").match(/0\d{1,2}-?\d{3,4}-?\d{4}/); // 글자 안에서 전화번호 모양만 찾습니다.
  return number ? `tel:${number[0].replace(/-/g, "")}` : ""; // 찾으면 tel: 주소, 없으면 빈 글자입니다.
} // 전화 링크 함수를 마칩니다.

function altAttr(src, other) { // 사진을 못 불러오면 대신 써 볼 다른 크기 사진 주소(data-alt)를 만듭니다.
  return other && other !== src ? ` data-alt="${escapeHtml(other)}"` : ""; // 다른 주소가 있을 때만 넣습니다.
} // 대체 사진 함수를 마칩니다.

function photoImgHtml(item, emoji) { // 카드 사진 <img>를 만듭니다.
  const src = item.thumb || item.image; // 작은 사진을 먼저, 없으면 큰 사진을 씁니다.
  return `<img src="${escapeHtml(src)}" alt="" loading="lazy" decoding="async" data-fallback="${emoji}" data-item="${escapeHtml(item.id)}"${altAttr(src, item.image)}>`; // 사진을 늦게 불러오기(lazy)로 넣습니다.
} // 사진 태그 함수를 마칩니다.

function mediaHtml(item, emoji, lookup) { // 카드 위쪽 사진(없으면 그림) 부분을 만듭니다. lookup이 true면 사진이 없을 때 관광공사에서 찾아봅니다.
  if (item.thumb || item.image) return `<div class="card-media">${photoImgHtml(item, emoji)}</div>`; // 사진이 있으면 넣습니다.
  const canLookup = lookup && hasTourKey() && !item.photoChecked; // 아직 찾아보지 않았고 키가 있으면 찾아봅니다.
  return `<div class="card-media placeholder tone-${STAY_TONE[item.kind] || 0}"${canLookup ? ` data-lookup="${escapeHtml(item.id)}"` : ""} aria-hidden="true"><span>${emoji}</span><small>${canLookup ? "사진 찾는 중…" : "사진 없음"}</small></div>`; // 사진이 없으면 종류별 색 배경에 그림을 보여 줍니다.
} // 사진 부분 함수를 마칩니다.

async function freshPhotoFor(item) { // 장소 이름과 위치가 맞는 관광공사 사진을 찾습니다.
  const list = await findPhotosByName(item.title); // 이름이 똑같은 사진 목록입니다.
  return list.find((photo) => { const km = distanceKm(item, photo); return photo.image && (km === null || km < 3); }) || null; // 사진이 있고 3km 안에 있는 것만 같은 장소로 봅니다.
} // 맞는 사진 찾기 함수를 마칩니다.

async function fillPhoto(box) { // 화면에 보이게 된 "사진 없음" 카드의 사진을 찾아 채웁니다.
  const item = itemIndex.get(box.dataset.lookup); // 카드의 장소입니다.
  if (!item) return; // 못 찾으면 그만둡니다.
  let photo = null; // 찾은 사진입니다.
  try { photo = await freshPhotoFor(item); } catch (error) { photo = null; } // 검색이 실패하면 사진 없음으로 둡니다.
  item.photoChecked = true; // 찾아봤다고 표시합니다. (다시 그려도 또 찾지 않게)
  if (photo) { item.image = photo.image; item.thumb = photo.thumb; item.photoSource = "한국관광공사 국문 관광정보"; } // 찾았으면 장소 정보에 넣어 둡니다. (상세 창에도 나오게)
  if (!box.isConnected) return; // 그사이 목록이 다시 그려졌으면 끝냅니다. (다시 그릴 때 위 정보가 쓰입니다)
  const emoji = box.querySelector("span").textContent; // 원래 그림입니다.
  box.removeAttribute("data-lookup"); // 찾기 표시를 지웁니다.
  if (photo) { box.className = "card-media"; box.innerHTML = photoImgHtml(item, emoji); } // 사진으로 바꿉니다.
  else box.querySelector("small").textContent = "사진 없음"; // 못 찾았으면 "사진 없음"으로 바꿉니다.
} // 사진 채우기 함수를 마칩니다.

const photoObserver = "IntersectionObserver" in window ? new IntersectionObserver((entries) => { // 카드가 화면 가까이 오면 사진을 찾습니다. (보지 않는 카드는 찾지 않아서 API를 아낍니다)
  entries.filter((entry) => entry.isIntersecting).forEach((entry) => { photoObserver.unobserve(entry.target); fillPhoto(entry.target); }); // 한 번만 찾도록 지켜보기를 끝냅니다.
}, { rootMargin: "300px" }) : null; // 화면 300px 앞에서 미리 찾습니다.

function watchLookups(container) { // 새로 그린 카드 중 사진을 찾아야 하는 것을 지켜봅니다.
  container.querySelectorAll("[data-lookup]").forEach((box) => (photoObserver ? photoObserver.observe(box) : fillPhoto(box))); // 지원하지 않는 브라우저는 바로 찾습니다.
} // 지켜보기 함수를 마칩니다.

function placeCardHtml(item) { // 관광지·맛집 카드 HTML을 만듭니다.
  const emoji = GROUP_EMOJI[item.group] || "📍"; // 분류 그림입니다.
  return `<article class="card"><button type="button" class="card-button" data-id="${escapeHtml(item.id)}">` + // 카드 전체를 누를 수 있는 버튼으로 만듭니다.
    mediaHtml(item, emoji, true) + // 사진 부분입니다. (없으면 관광공사에서 찾아봅니다)
    (FEATURED_RANK.has(item.title) ? `<span class="card-badge star">⭐ 대표 명소</span>` : "") + // 대표 명소면 사진 위에 표시합니다.
    `<div class="card-body"><p class="card-tag">${emoji} ${escapeHtml(item.detail || item.type || item.group)}</p>` + // 분류 글자입니다.
    `<h3 class="card-title">${escapeHtml(item.title)}</h3>` + // 장소 이름입니다.
    `<p class="card-sub">${escapeHtml(item.sigun || "경기도")}${item.type === "관광식당" ? ' · <span class="badge">관광식당 지정</span>' : ""}</p></div>` + // 시·군과 지정 표시입니다.
    `</button></article>`; // 카드를 마칩니다.
} // 관광지 카드 함수를 마칩니다.

function eventCardHtml(item) { // 축제·행사 카드 HTML을 만듭니다.
  const emoji = CATEGORY_EMOJI[item.category] || "🎪"; // 종류 그림입니다.
  const left = state.eventTab === "now" ? dayDiff(item.end) : dayDiff(item.begin); // 진행 중이면 끝날 때까지, 곧 열림이면 시작까지 남은 날입니다.
  const badge = state.eventTab === "now" ? (left === 0 ? "오늘 마감" : left <= 7 ? `마감 D-${left}` : "진행 중") : `D-${left}`; // 남은 날에 맞는 표시입니다.
  const period = item.begin === item.end ? formatDate(item.begin) : `${formatDate(item.begin)} ~ ${formatDate(item.end)}`; // 기간 글자입니다.
  return `<article class="card event-card"><button type="button" class="card-button" data-id="${escapeHtml(item.id)}">` + // 카드 버튼입니다.
    mediaHtml(item, emoji) + // 포스터 부분입니다.
    `<span class="card-badge${left !== null && left <= 7 ? " hot" : ""}">${escapeHtml(badge)}</span>` + // D-day 표시입니다.
    `<div class="card-body"><p class="card-tag">${emoji} ${escapeHtml(item.category)}</p>` + // 종류 글자입니다.
    `<h3 class="card-title">${escapeHtml(item.title)}</h3>` + // 행사 이름입니다.
    `<p class="card-sub">🗓️ ${escapeHtml(period)}</p>` + // 기간입니다.
    `<p class="card-sub ellipsis">📍 ${escapeHtml(item.place || item.sigun || "경기도")}</p></div>` + // 장소입니다.
    `</button></article>`; // 카드를 마칩니다.
} // 행사 카드 함수를 마칩니다.

function stayCardHtml(item) { // 숙소 카드 HTML을 만듭니다.
  const emoji = KIND_EMOJI[item.kind] || "🛏️"; // 종류 그림입니다.
  return `<article class="card"><button type="button" class="card-button" data-id="${escapeHtml(item.id)}">` + // 카드 버튼입니다.
    mediaHtml(item, emoji) + // 사진(대부분 그림) 부분입니다.
    `<div class="card-body"><p class="card-tag">${emoji} ${escapeHtml(item.kind)}</p>` + // 종류 글자입니다.
    `<h3 class="card-title">${escapeHtml(item.title)}</h3>` + // 숙소 이름입니다.
    `<p class="card-sub">${escapeHtml(item.sigun || "경기도")}${item.fee ? ` · 💳 ${escapeHtml(item.fee)}` : ""}</p></div>` + // 시·군과 요금입니다.
    `</button></article>`; // 카드를 마칩니다.
} // 숙소 카드 함수를 마칩니다.

function tourCardHtml(tour) { // 시티투어 카드 HTML을 만듭니다. (상세 창 없이 카드에 모두 보여 줍니다)
  const stops = tour.stops.map((stop, index) => `<li><span class="stop-no">${index + 1}</span>${escapeHtml(stop)}</li>`).join(""); // 코스 정류장 목록입니다.
  const tel = telHref(tour.tel); // 전화 링크입니다.
  return `<article class="tour-card">` + // 카드를 시작합니다.
    `<div class="tour-head"><span class="badge">${escapeHtml(tour.sigun)}</span><h3>${escapeHtml(tour.title)}</h3></div>` + // 시·군과 코스 이름입니다.
    `<dl class="tour-info">` + // 운행 정보 목록입니다.
    `<div><dt>운행</dt><dd>${escapeHtml(tour.days || "문의")}</dd></div>` + // 운행일입니다.
    `<div><dt>요금</dt><dd>${escapeHtml(tour.fee || "문의")}</dd></div>` + // 요금입니다.
    `<div><dt>타는 곳</dt><dd>${escapeHtml(tour.boarding || "문의")}</dd></div>` + // 타는 곳입니다.
    `</dl>` + // 운행 정보를 마칩니다.
    `<ol class="stops">${stops}</ol>` + // 코스 순서입니다.
    `<div class="tour-actions">` + // 버튼 줄입니다.
    (tour.link ? `<a class="action primary" href="${escapeHtml(tour.link)}" target="_blank" rel="noopener">예약·안내 페이지</a>` : "") + // 홈페이지가 있으면 버튼을 넣습니다.
    (tel ? `<a class="action" href="${tel}">📞 ${escapeHtml(tour.tel)}</a>` : "") + // 전화번호가 있으면 버튼을 넣습니다.
    `</div></article>`; // 카드를 마칩니다.
} // 시티투어 카드 함수를 마칩니다.

function skeletonHtml(count) { // 불러오는 동안 보여 줄 빈 카드 모양을 만듭니다.
  return Array.from({ length: count }, () => `<div class="card skeleton" aria-hidden="true"><div class="card-media"></div><div class="card-body"><span></span><span></span></div></div>`).join(""); // 빈 카드를 여러 개 만듭니다.
} // 빈 카드 함수를 마칩니다.

function messageHtml(emoji, text, retryName, extraHtml) { // 결과 없음·오류 안내 상자를 만듭니다. extraHtml은 더 넣을 버튼입니다.
  const retry = retryName ? `<button type="button" class="action" data-retry="${retryName}">다시 시도</button>` : ""; // 다시 시도 버튼입니다. (오류일 때만)
  return `<div class="empty"><span class="empty-emoji" aria-hidden="true">${emoji}</span><p>${text}</p>${retry}${extraHtml || ""}</div>`; // 안내 상자입니다.
} // 안내 상자 함수를 마칩니다.

function chipsHtml(order, counts, selected, dataName) { // 종류 고르기 버튼 묶음을 만듭니다.
  return order.filter((name) => name === "전체" || counts[name]).map((name) => // 개수가 있는 종류만 버튼으로 만듭니다.
    `<button type="button" class="chip" data-${dataName}="${escapeHtml(name)}" aria-pressed="${name === selected}">${escapeHtml(name)} <span class="chip-count">${counts[name] || 0}</span></button>` // 이름과 개수를 보여 줍니다.
  ).join(""); // 버튼들을 이어 붙입니다.
} // 버튼 묶음 함수를 마칩니다.

function countBy(items, key) { // 항목들을 key 값별로 셉니다. ("전체"도 함께 셉니다)
  return items.reduce((counts, item) => { // 하나씩 세어 나갑니다.
    counts[item[key]] = (counts[item[key]] || 0) + 1; // 그 종류의 개수를 1 늘립니다.
    return counts; // 센 결과를 넘깁니다.
  }, { "전체": items.length }); // 처음에는 전체 개수만 넣어 둡니다.
} // 세기 함수를 마칩니다.

function renderSectionState(section, names, skeletonCount) { // 데이터가 아직이거나 오류면 그 상태를 그리고 true를 돌려줍니다.
  const target = sections[section]; // 그릴 구역입니다.
  const clearExtras = () => { // 카드 대신 안내를 보여 줄 때 쓰는 정리 함수입니다.
    if (target.chips) target.chips.innerHTML = ""; // 예전 종류 버튼을 지웁니다.
    if (target.desc) target.desc.textContent = ""; // 예전 개수 설명을 지웁니다.
  }; // 정리 함수를 마칩니다.
  if (!hasApiKey()) { // 키가 없으면
    clearExtras(); // 예전 버튼과 설명을 지웁니다.
    target.grid.innerHTML = messageHtml("🔑", "API 키가 없어요. js/config.example.js를 복사해 js/config.js를 만들고 키를 넣어 주세요."); // 키 안내를 보여 줍니다.
    target.more.hidden = true; // 더 보기 버튼을 숨깁니다.
    return true; // 상태를 그렸다고 알립니다.
  } // 키 확인을 마칩니다.
  const failed = names.find((name) => loadState[name] && loadState[name].status === "error"); // 실패한 데이터가 있는지 찾습니다.
  if (failed) { // 실패한 데이터가 있으면
    clearExtras(); // 예전 버튼과 설명을 지웁니다.
    target.grid.innerHTML = messageHtml("⚠️", escapeHtml(loadState[failed].error.message), failed); // 오류와 다시 시도 버튼을 보여 줍니다.
    target.more.hidden = true; // 더 보기 버튼을 숨깁니다.
    return true; // 상태를 그렸다고 알립니다.
  } // 실패 확인을 마칩니다.
  if (names.some((name) => !store[name])) { // 아직 불러오는 중인 데이터가 있으면
    target.grid.innerHTML = skeletonHtml(skeletonCount); // 빈 카드를 보여 줍니다.
    target.more.hidden = true; // 더 보기 버튼을 숨깁니다.
    return true; // 상태를 그렸다고 알립니다.
  } // 불러오는 중 확인을 마칩니다.
  return false; // 데이터가 모두 준비됐습니다.
} // 구역 상태 함수를 마칩니다.

function renderList(section, items, cardMaker, emptyText, emptyExtra) { // 카드 목록과 "더 보기" 버튼을 그립니다.
  const target = sections[section]; // 그릴 구역입니다.
  const limit = state.limits[section]; // 지금 보여 줄 개수입니다.
  target.grid.innerHTML = items.length ? items.slice(0, limit).map(cardMaker).join("") : messageHtml("🔍", emptyText, "", emptyExtra); // 카드 또는 결과 없음 안내를 넣습니다.
  watchLookups(target.grid); // 사진 없는 카드는 화면에 보일 때 사진을 찾습니다.
  target.more.hidden = items.length <= limit; // 더 보여 줄 게 있을 때만 버튼을 보입니다.
  target.more.textContent = `더 보기 (${items.length - limit > 0 ? items.length - limit : 0}곳 남음)`; // 남은 개수를 알려 줍니다.
} // 목록 그리기 함수를 마칩니다.

function areaName() { // 설명 문구에 쓸 지역 이름입니다.
  return state.sigun || "경기도"; // 고른 시·군이 없으면 경기도입니다.
} // 지역 이름 함수를 마칩니다.

function noResultText(name) { // 결과가 없을 때 보여 줄 안내 문구입니다.
  if (state.keyword) return `"${escapeHtml(state.keyword)}"와(과) 맞는 ${name}이(가) 없어요. 다른 낱말로 찾아보세요.`; // 검색어 때문에 없으면 다른 낱말을 권합니다.
  return `${escapeHtml(areaName())}에는 등록된 ${name}이(가) 없어요. 다른 지역을 골라 보세요.`; // 지역 때문에 없으면 다른 지역을 권합니다.
} // 안내 문구 함수를 마칩니다.

function getPlaces(ignoreTheme) { // 지금 조건에 맞는 관광지 목록입니다. (종류 고르기 전, ignoreTheme이면 테마도 빼고)
  const theme = ignoreTheme ? null : findTheme(state.theme); // 적용할 테마입니다.
  return (store.tourInfo || []).filter((item) => ["문화·역사", "자연", "레포츠", "쇼핑"].includes(item.group) && matchSigun(item) && matchKeyword(item) && (!theme || theme.test(item))); // 관광지 분류만 고릅니다.
} // 관광지 목록 함수를 마칩니다.

function renderThemes() { // 테마 카드를 그립니다.
  const ready = Boolean(store.tourInfo); // 관광지 데이터가 준비됐는지 확인합니다.
  const places = ready ? getPlaces(true).sort(featuredFirst) : []; // 테마를 빼고 지금 지역·검색어에 맞는 관광지입니다.
  const pickId = weatherPickId(); // 날씨에 맞는 추천 테마입니다.
  const pickText = pickId === "indoor" ? "☔ 지금 날씨에 추천" : "☀️ 맑은 날 추천"; // 추천 표시 글자입니다.
  const usedCovers = new Set(); // 이미 다른 테마 배경으로 쓴 장소입니다. (같은 사진이 두 번 나오지 않게)
  themeGrid.innerHTML = THEMES.map((theme) => { // 테마마다 카드를 만듭니다.
    const matched = places.filter(theme.test); // 이 테마에 맞는 장소들입니다.
    const cover = matched.find((place) => (place.thumb || place.image) && !usedCovers.has(place.image || place.thumb)); // 카드 배경으로 쓸 사진입니다. (대표 명소가 먼저, 안 쓴 사진만)
    if (cover) usedCovers.add(cover.image || cover.thumb); // 쓴 사진을 기억합니다.
    const selected = state.theme === theme.id; // 지금 고른 테마인지 확인합니다.
    return `<button type="button" class="theme-card" data-trip-theme="${theme.id}" aria-pressed="${selected}"${ready && !matched.length && !selected ? " disabled" : ""}>` + // 테마 버튼입니다. (장소가 없으면 누를 수 없게)
      (cover ? `<span class="theme-bg"><img src="${escapeHtml(cover.image || cover.thumb)}" alt="" loading="lazy" decoding="async" data-fallback="${theme.emoji}" data-item="${escapeHtml(cover.id)}"${altAttr(cover.image || cover.thumb, cover.thumb)}></span>` : `<span class="theme-bg placeholder"><span aria-hidden="true">${theme.emoji}</span></span>`) + // 배경 사진(없으면 그림)입니다.
      `<span class="theme-text"><span class="theme-emoji" aria-hidden="true">${theme.emoji}</span><strong>${theme.title}</strong>` + // 테마 이름입니다.
      `<small>${theme.desc} · ${ready ? `${matched.length.toLocaleString()}곳` : "…"}</small></span>` + // 설명과 개수입니다.
      (theme.id === pickId ? `<span class="theme-pick">${pickText}</span>` : "") + // 날씨 추천 표시입니다.
      `</button>`; // 테마 카드를 마칩니다.
  }).join("") + // 카드들을 이어 붙입니다.
    `<button type="button" class="theme-card random-card" data-random><span class="theme-text"><span class="theme-emoji" aria-hidden="true">🎲</span><strong>아무 데나 골라 줘</strong><small>결정이 어려우면 한 곳을 뽑아 드려요</small></span></button>`; // 마지막 칸은 무작위 추천 카드입니다.
  const pick = findTheme(pickId); // 날씨 추천 테마입니다.
  document.getElementById("themesDesc").textContent = pick ? `누구와, 어떤 여행을 할지 골라 보세요. 오늘 같은 날씨엔 ${pick.emoji} ${pick.title} 테마를 추천해요.` : "누구와, 어떤 여행을 할지 골라 보세요."; // 설명에 날씨 추천을 붙입니다.
} // 테마 그리기 함수를 마칩니다.

function renderPlaces() { // 관광지 구역을 그립니다.
  const target = sections.place; // 관광지 구역입니다.
  if (renderSectionState("place", ["tourInfo"], 8)) return; // 데이터가 아직이면 상태만 그립니다.
  const all = getPlaces().filter(photoFilter("place")); // 조건에 맞는 관광지입니다. (켜져 있으면 사진 있는 곳만)
  target.chips.innerHTML = chipsHtml(PLACE_GROUP_ORDER, countBy(all, "group"), state.placeGroup, "place-group"); // 종류 버튼을 그립니다.
  const items = all.filter((item) => state.placeGroup === "전체" || item.group === state.placeGroup).sort(featuredFirst); // 고른 종류만 남기고 대표 명소부터 정렬합니다.
  const theme = findTheme(state.theme); // 고른 테마입니다.
  themeBar.hidden = !theme; // 테마를 골랐을 때만 표시 줄을 보입니다.
  themeBar.innerHTML = theme ? `<span><span aria-hidden="true">${theme.emoji}</span> <strong>${theme.title}</strong> 테마로 보는 중</span><button type="button" class="chip" data-clear-theme>✕ 테마 해제</button>` : ""; // 테마 이름과 해제 버튼입니다.
  target.desc.textContent = `${areaName()}${state.keyword ? ` · "${state.keyword}"` : ""}${theme ? ` · ${theme.title}` : ""}에서 ${items.length.toLocaleString()}곳을 찾았어요${photoNote("place")}. ⭐는 꼭 가 볼 대표 명소예요.`; // 개수 설명입니다.
  renderList("place", items, placeCardHtml, noResultText("관광지")); // 카드를 그립니다.
} // 관광지 그리기 함수를 마칩니다.

function getEvents() { // 지금 탭·지역에 맞는 행사 목록입니다. (종류 고르기 전)
  const now = today(); // 오늘입니다.
  return (store.events || []).filter((item) => { // 조건에 맞는 것만 고릅니다.
    const begin = toDate(item.begin) || toDate(item.end); // 시작일입니다.
    const end = toDate(item.end); // 종료일입니다.
    const inTab = state.eventTab === "now" ? begin <= now && end >= now : begin > now; // 탭에 맞는지 확인합니다.
    return inTab && matchSigun(item); // 탭과 지역이 모두 맞아야 합니다.
  }); // 고르기를 마칩니다.
} // 행사 목록 함수를 마칩니다.

function renderEvents() { // 축제·행사 구역을 그립니다.
  const target = sections.event; // 행사 구역입니다.
  if (renderSectionState("event", ["events"], 8)) return; // 데이터가 아직이면 상태만 그립니다.
  const all = getEvents(); // 조건에 맞는 행사입니다.
  target.chips.innerHTML = chipsHtml(EVENT_CATEGORY_ORDER, countBy(all, "category"), state.eventCategory, "event-category"); // 종류 버튼을 그립니다.
  const sortKey = state.eventTab === "now" ? "end" : "begin"; // 진행 중은 마감 순, 곧 열림은 시작 순으로 정렬합니다.
  const items = all.filter((item) => state.eventCategory === "전체" || item.category === state.eventCategory).sort((a, b) => toDate(a[sortKey]) - toDate(b[sortKey])); // 고른 종류만 남기고 날짜순으로 정렬합니다.
  target.desc.textContent = `${areaName()}에서 ${state.eventTab === "now" ? "지금 열리는" : "곧 열리는"} 행사 ${items.length.toLocaleString()}건${state.sigun ? " (행사 이름·기관에 지역 이름이 들어간 것)" : ""}`; // 개수 설명입니다.
  document.querySelectorAll("[data-event-tab]").forEach((tab) => tab.setAttribute("aria-selected", String(tab.dataset.eventTab === state.eventTab))); // 고른 탭을 표시합니다.
  const wholeCount = state.sigun ? (store.events || []).filter((item) => { const begin = toDate(item.begin) || toDate(item.end); const end = toDate(item.end); return state.eventTab === "now" ? begin <= today() && end >= today() : begin > today(); }).length : 0; // 경기도 전체에서 같은 탭의 행사 수입니다.
  const wholeButton = state.sigun && wholeCount ? `<button type="button" class="action primary" data-clear-sigun>경기도 전체 행사 ${wholeCount}건 보기</button>` : ""; // 전체 보기 버튼입니다.
  renderList("event", items, eventCardHtml, state.sigun ? `${escapeHtml(state.sigun)} 행사를 찾지 못했어요. 행사 데이터에는 주소가 없어서, 기관·제목에 지역 이름이 있는 것만 찾을 수 있어요.` : "조건에 맞는 행사가 없어요.", wholeButton); // 카드를 그립니다.
} // 행사 그리기 함수를 마칩니다.

function normName(text) { // 숙소 이름을 비교하기 쉽게 바꿉니다. (괄호·띄어쓰기·특수 문자를 뺍니다)
  return String(text || "").toLowerCase().replace(/\(주\)|㈜|주식회사/g, "").replace(/\([^)]*\)/g, "").replace(/[^0-9a-z가-힣]/g, ""); // 예: "고려호텔(부천)" → "고려호텔"
} // 이름 바꾸기 함수를 마칩니다.

function distanceKm(a, b) { // 두 장소 사이의 대략적인 거리(km)입니다. (좌표가 없으면 null)
  if (!a.lat || !a.lng || !b.lat || !b.lng) return null; // 좌표가 하나라도 없으면 잴 수 없습니다.
  const dx = (a.lng - b.lng) * 88.4; // 경도 1도는 우리나라에서 약 88.4km입니다.
  const dy = (a.lat - b.lat) * 111; // 위도 1도는 약 111km입니다.
  return Math.sqrt(dx * dx + dy * dy); // 피타고라스로 거리를 구합니다.
} // 거리 함수를 마칩니다.

function stayKindFromTitle(title) { // 이름으로 숙소 종류를 짐작합니다. (여행 안내 숙소는 종류 정보가 없어서)
  if (/한옥/.test(title)) return "한옥"; // 한옥입니다.
  if (/캠핑|글램핑|야영|카라반/.test(title)) return "캠핑"; // 캠핑입니다.
  if (/펜션|풀빌라|빌라/.test(title)) return "펜션"; // 펜션입니다.
  if (/호텔|리조트|콘도|스테이|모텔/.test(title)) return "호텔·리조트"; // 호텔·리조트입니다.
  return "기타"; // 그 밖의 숙소입니다.
} // 종류 짐작 함수를 마칩니다.

function buildStays() { // 경기도 숙소(펜션·한옥·캠핑장)에 관광공사 사진을 붙이고, 목록에 없던 관광공사 숙소를 더합니다.
  const pool = (store.tourStays || []).concat(store.camps || []).map((item) => ({ item: item, norm: normName(item.title), used: false })); // 관광공사 숙소·캠핑장을 비교용으로 준비합니다.
  const bySigun = new Map(); // 시·군별로 나눠 두면 비교가 빨라집니다.
  pool.forEach((entry) => { const key = entry.item.sigun || ""; if (!bySigun.has(key)) bySigun.set(key, []); bySigun.get(key).push(entry); }); // 시·군별로 담습니다.
  const findMatch = (stay) => { // 같은 숙소로 보이는 관광공사 항목을 찾습니다.
    const name = normName(stay.title); // 비교할 이름입니다.
    if (name.length < 2) return null; // 이름이 너무 짧으면 찾지 않습니다.
    const candidates = stay.sigun ? bySigun.get(stay.sigun) || [] : pool; // 같은 시·군 안에서만 찾습니다.
    return candidates.find((entry) => { // 조건에 맞는 첫 항목입니다.
      if (entry.used || (entry.item.kind === "캠핑") !== (stay.kind === "캠핑")) return false; // 이미 짝지었거나, 캠핑장과 일반 숙소는 섞지 않습니다.
      const sameName = entry.norm === name || Math.min(entry.norm.length, name.length) >= 3 && (entry.norm.includes(name) || name.includes(entry.norm)); // 이름이 같거나 한쪽이 다른 쪽을 품으면 같은 이름으로 봅니다.
      const km = distanceKm(stay, entry.item); // 두 곳의 거리입니다.
      return sameName && (km === null || km < 3); // 이름이 같고 3km 안이면 같은 숙소입니다.
    }) || null; // 없으면 null입니다.
  }; // 짝 찾기 함수를 마칩니다.
  const campsReady = Array.isArray(store.camps) && store.camps.length > 0; // 최신 고캠핑 데이터를 받았는지 확인합니다.
  const base = (store.stays || []).map((stay) => { // 경기도 숙소마다
    const hit = findMatch(stay); // 짝을 찾습니다.
    if (!hit && campsReady && stay.id.startsWith("camp-")) return null; // 2019년 기준 경기도 야영장 중 최신 고캠핑에 없는 곳은 문 닫았을 수 있어서 뺍니다.
    if (!hit) return stay; // 없으면 그대로 둡니다. (사진 없음)
    hit.used = true; // 한 번 짝지은 항목은 다시 쓰지 않습니다.
    const photo = hit.item; // 짝지은 관광공사 항목입니다.
    return { ...stay, image: photo.image, thumb: photo.thumb, summary: stay.summary || photo.summary, link: stay.link || photo.link, info: stay.info || photo.info, tel: stay.tel || photo.tel, photoSource: photo.image ? photo.source : "" }; // 사진과 빈 정보를 채웁니다.
  }).filter(Boolean); // 뺀 캠핑장(null)을 목록에서 지웁니다.
  const extras = pool.filter((entry) => !entry.used).map((entry) => entry.item); // 경기도 목록에 없던 관광공사 숙소·캠핑장입니다.
  const known = new Set(base.concat(extras).map((stay) => normName(stay.title))); // 이미 있는 숙소 이름들입니다.
  const guide = (store.tourInfo || []).filter((item) => item.group === "숙박" && !known.has(normName(item.title))).map((item) => ({ ...item, kind: stayKindFromTitle(item.title) })); // 여행 안내 숙소 중 겹치지 않는 것만 더합니다.
  const all = base.concat(extras, guide); // 모두 합칩니다.
  rememberItems(all); // 상세 창에서 찾을 수 있게 기억합니다.
  return all; // 합친 목록을 돌려줍니다.
} // 숙소 합치기 함수를 마칩니다.

function staySort(a, b) { // 숙소 정렬입니다: 사진 있는 곳 → 종류 순서(호텔·펜션·한옥·캠핑) → 이름(괄호 빼고) 순서입니다.
  const photo = Number(Boolean(b.thumb || b.image)) - Number(Boolean(a.thumb || a.image)); // 사진 있는 곳을 앞으로 보냅니다.
  const kind = STAY_KIND_ORDER.indexOf(a.kind) - STAY_KIND_ORDER.indexOf(b.kind); // 종류 버튼 순서대로 놓습니다.
  return photo || kind || normName(a.title).localeCompare(normName(b.title), "ko"); // 앞의 기준이 같으면 다음 기준으로 비교합니다.
} // 숙소 정렬 함수를 마칩니다.

function getStays() { // 지금 조건에 맞는 숙소 목록입니다. (종류 고르기 전)
  if (!mergedStays) mergedStays = buildStays(); // 아직 합치지 않았으면 합칩니다.
  return mergedStays.filter((item) => matchSigun(item) && matchKeyword(item)); // 조건에 맞는 것만 남깁니다.
} // 숙소 목록 함수를 마칩니다.

function renderStays() { // 숙소 구역을 그립니다.
  const target = sections.stay; // 숙소 구역입니다.
  if (renderSectionState("stay", ["stays", "tourInfo"], 8)) return; // 데이터가 아직이면 상태만 그립니다.
  const all = getStays().filter(photoFilter("stay")); // 조건에 맞는 숙소입니다. (켜져 있으면 사진 있는 곳만)
  target.chips.innerHTML = chipsHtml(STAY_KIND_ORDER, countBy(all, "kind"), state.stayKind, "stay-kind"); // 종류 버튼을 그립니다.
  const items = all.filter((item) => state.stayKind === "전체" || item.kind === state.stayKind).sort(staySort); // 고른 종류만 남기고 정렬합니다.
  const kindName = state.stayKind === "전체" ? "숙소" : state.stayKind; // 고른 숙소 종류 이름입니다.
  target.desc.textContent = `${areaName()}${state.keyword ? ` · "${state.keyword}"` : ""}에서 찾은 ${kindName} ${items.length.toLocaleString()}곳이에요${photoNote("stay")}.`; // 개수 설명입니다.
  renderList("stay", items, stayCardHtml, noResultText("숙소")); // 카드를 그립니다.
} // 숙소 그리기 함수를 마칩니다.

function renderTours() { // 시티투어 구역을 그립니다.
  const target = sections.tour; // 시티투어 구역입니다.
  if (renderSectionState("tour", ["tours"], 3)) return; // 데이터가 아직이면 상태만 그립니다.
  const items = store.tours.filter(matchSigun); // 고른 지역의 코스만 남깁니다.
  const siguns = new Set(store.tours.map((tour) => tour.sigun)); // 시티투어가 있는 시·군 목록입니다.
  target.desc.textContent = state.sigun ? `${state.sigun} 시티투어 ${items.length}개 코스예요.` : `경기도 ${siguns.size}개 시·군에서 ${items.length}개 코스를 운영해요.`; // 개수 설명입니다.
  renderList("tour", items, tourCardHtml, `${escapeHtml(areaName())}에는 등록된 시티투어가 없어요. 시티투어가 있는 곳: ${escapeHtml([...siguns].join(", "))}`); // 카드를 그립니다.
} // 시티투어 그리기 함수를 마칩니다.

function getFoods() { // 지금 조건에 맞는 맛집 목록입니다.
  const guideFoods = (store.tourInfo || []).filter((item) => item.group === "음식"); // 여행 안내 음식점(사진 있음)입니다.
  return guideFoods.concat(store.restaurants || []).filter((item) => matchSigun(item) && matchKeyword(item)); // 관광식당과 합쳐서 조건에 맞는 것만 남깁니다.
} // 맛집 목록 함수를 마칩니다.

function renderFoods() { // 맛집 구역을 그립니다.
  const target = sections.food; // 맛집 구역입니다.
  if (renderSectionState("food", ["tourInfo", "restaurants"], 8)) return; // 데이터가 아직이면 상태만 그립니다.
  const items = getFoods().filter(photoFilter("food")).sort(withPhotoFirst); // (켜져 있으면 사진 있는 곳만 남기고) 사진 있는 곳을 앞에 둡니다.
  target.desc.textContent = `${areaName()}${state.keyword ? ` · "${state.keyword}"` : ""}의 여행지 음식점과 관광식당 ${items.length.toLocaleString()}곳이에요${photoNote("food")}.`; // 개수 설명입니다.
  renderList("food", items, placeCardHtml, noResultText("맛집")); // 카드를 그립니다.
} // 맛집 그리기 함수를 마칩니다.

function renderStats() { // 첫 화면의 요약 숫자를 그립니다.
  const stat = (emoji, label, value, href) => `<li><a href="${href}"><span aria-hidden="true">${emoji}</span><strong>${value === null ? "…" : value.toLocaleString()}</strong><span>${label}</span></a></li>`; // 숫자 한 칸을 만듭니다.
  const eventNow = store.events ? (store.events || []).filter((item) => toDate(item.begin) <= today() && toDate(item.end) >= today() && matchSigun(item)).length : null; // 지금 열리는 행사 수입니다.
  statsList.innerHTML = [ // 네 칸을 그립니다.
    stat("🏞️", "관광지", store.tourInfo ? getPlaces().length : null, "#places"), // 관광지 수입니다.
    stat("🎉", "진행 중 행사", eventNow, "#events"), // 행사 수입니다.
    stat("🏡", "숙소", store.stays && store.tourInfo ? getStays().length : null, "#stays"), // 숙소 수입니다.
    stat("🚌", "시티투어", store.tours ? store.tours.filter(matchSigun).length : null, "#tours") // 시티투어 수입니다.
  ].join(""); // 칸들을 이어 붙입니다.
} // 요약 숫자 함수를 마칩니다.

// ===== 저장한 곳 =====
const SAVED_KEY = "gg-tour-saved"; // 저장한 곳을 기억하는 이름(localStorage)입니다.
function loadSaved() { // 저장한 곳 목록을 읽습니다.
  try { const list = JSON.parse(localStorage.getItem(SAVED_KEY)); return Array.isArray(list) ? list : []; } catch (error) { return []; } // 못 읽으면 빈 목록입니다.
} // 읽기 함수를 마칩니다.
function isSavedPlace(id) { // 이 장소를 저장했는지 확인합니다.
  return loadSaved().some((item) => item.id === id); // 목록에 있으면 true입니다.
} // 확인 함수를 마칩니다.
function saveButtonHtml(item) { // 상세 창의 저장 버튼 HTML입니다.
  const saved = isSavedPlace(item.id); // 저장 상태입니다.
  return `<button type="button" class="action save-action${saved ? " on" : ""}" data-save="${escapeHtml(item.id)}" aria-pressed="${saved}">${saved ? "♥ 저장됨" : "♡ 저장"}</button>`; // 저장했으면 꽉 찬 하트입니다.
} // 저장 버튼 함수를 마칩니다.
function toggleSavedPlace(id) { // 저장하기·저장 취소를 바꿉니다.
  const item = itemIndex.get(id); // 장소 정보입니다.
  if (!item) return; // 못 찾으면 그만둡니다.
  const list = loadSaved(); // 지금 목록입니다.
  const index = list.findIndex((saved) => saved.id === id); // 목록에서 몇 번째인지입니다.
  if (index >= 0) list.splice(index, 1); // 있으면 뺍니다.
  else list.unshift(JSON.parse(JSON.stringify(item))); // 없으면 장소 정보를 통째로 맨 앞에 넣습니다. (자료를 다시 받지 않아도 열 수 있게)
  try { localStorage.setItem(SAVED_KEY, JSON.stringify(list.slice(0, 30))); } catch (error) { /* 저장하지 못해도 화면은 바뀝니다. */ } // 30곳까지 저장합니다.
  document.querySelectorAll(`[data-save="${CSS.escape(id)}"]`).forEach((button) => { button.outerHTML = saveButtonHtml(item); }); // 상세 창 버튼 모양을 바꿉니다.
  renderSaved(); // 저장한 곳 구역을 다시 그립니다.
} // 저장 바꾸기 함수를 마칩니다.
function renderSaved() { // 저장한 곳 구역을 그립니다.
  const list = loadSaved(); // 저장한 곳입니다.
  rememberItems(list); // 상세 창에서 찾을 수 있게 기억합니다. (자료를 아직 못 받았어도 열림)
  document.getElementById("saved").hidden = list.length === 0; // 저장한 곳이 없으면 구역을 숨깁니다.
  document.getElementById("savedDesc").textContent = `상세 창에서 ♡ 저장을 누른 ${list.length}곳이에요. 이 브라우저에만 저장돼요.`; // 개수를 알려 줍니다.
  document.getElementById("savedGrid").innerHTML = list.map((item) => (item.begin ? eventCardHtml(item) : item.kind ? stayCardHtml(item) : placeCardHtml(item))).join(""); // 종류에 맞는 카드로 그립니다.
} // 저장한 곳 그리기 함수를 마칩니다.

function renderAll() { // 모든 구역을 다시 그립니다.
  renderStats(); // 요약 숫자를 그립니다.
  renderSaved(); // 저장한 곳을 그립니다.
  renderThemes(); // 테마 카드를 그립니다.
  renderPlaces(); // 관광지를 그립니다.
  renderEvents(); // 행사를 그립니다.
  renderStays(); // 숙소를 그립니다.
  renderTours(); // 시티투어를 그립니다.
  renderFoods(); // 맛집을 그립니다.
} // 전체 그리기 함수를 마칩니다.

function resetLimits() { // 조건이 바뀌면 보여 줄 개수를 처음으로 되돌립니다.
  state.limits = { place: PAGE_STEP, event: PAGE_STEP, stay: PAGE_STEP, tour: TOUR_STEP, food: PAGE_STEP }; // 처음 개수로 바꿉니다.
} // 개수 되돌리기 함수를 마칩니다.

function infoRow(emoji, label, valueHtml) { // 상세 창의 정보 한 줄을 만듭니다.
  return valueHtml ? `<div class="info-row"><dt><span aria-hidden="true">${emoji}</span> ${label}</dt><dd>${valueHtml}</dd></div>` : ""; // 값이 있을 때만 만듭니다.
} // 정보 줄 함수를 마칩니다.

function openDetail(id) { // 카드를 누르면 상세 정보 창을 엽니다.
  const item = itemIndex.get(id); // id로 항목을 찾습니다.
  if (!item) return; // 못 찾으면 아무것도 하지 않습니다.
  const tel = telHref(item.tel); // 전화 링크입니다.
  const route = kakaoRouteUrl(item); // 길찾기 주소입니다.
  const period = item.begin ? (item.begin === item.end ? formatDate(item.begin) : `${formatDate(item.begin)} ~ ${formatDate(item.end)}`) : ""; // 행사 기간입니다.
  const label = item.category || item.kind || item.detail || item.group || ""; // 종류 글자입니다.
  const image = item.image || item.thumb; // 큰 사진입니다.
  detailBody.innerHTML = // 상세 내용을 채웁니다.
    `<button type="button" class="detail-close" data-close aria-label="닫기">✕</button>` + // 닫기 버튼입니다.
    (image ? `<div class="detail-media"><img src="${escapeHtml(image)}" alt="${escapeHtml(item.title)} 사진" data-fallback="📍" data-item="${escapeHtml(item.id)}"${altAttr(image, item.thumb)}></div>` : "") + // 사진이 있으면 넣습니다.
    `<div class="detail-content">` + // 글 부분을 시작합니다.
    `<p class="card-tag">${escapeHtml(label)}${item.sigun ? ` · ${escapeHtml(item.sigun)}` : ""}</p>` + // 종류와 시·군입니다.
    `<h2 id="detailTitle">${escapeHtml(item.title)}</h2>` + // 이름입니다.
    (item.summary ? `<p class="detail-summary">${escapeHtml(item.summary)}</p>` : "") + // 설명이 있으면 넣습니다.
    (hasTourKey() ? `<p class="detail-loading" id="detailLoading">소개·이용 안내를 불러오는 중…</p>` : "") + // 관광공사 정보를 불러오는 동안 보여 줄 글자입니다.
    `<div class="detail-overview" id="detailOverview" hidden></div>` + // 장소 소개 글이 들어갈 자리입니다.
    `<dl class="info-list" id="detailInfo">` + // 정보 목록을 시작합니다. (관광공사 이용 안내도 여기에 덧붙입니다)
    infoRow("🗓️", "기간", escapeHtml(period)) + // 기간입니다.
    infoRow("📍", item.address ? "주소" : "장소", escapeHtml(item.address || item.place)) + // 주소(없으면 장소)입니다.
    infoRow("🕒", "시간", escapeHtml(item.time)) + // 운영 시간입니다.
    infoRow("💳", "요금", escapeHtml(item.fee)) + // 요금입니다.
    infoRow("📞", "전화", tel ? `<a href="${tel}">${escapeHtml(item.tel)}</a>` : escapeHtml(item.tel)) + // 전화번호입니다.
    infoRow("🏢", "주최", item.host && item.host !== item.place ? escapeHtml(item.host) : "") + // 주최 기관입니다.
    infoRow("ℹ️", "정보", escapeHtml(item.info)) + // 추가 정보입니다.
    `</dl>` + // 정보 목록을 마칩니다.
    `<div class="detail-actions" id="detailActions">` + // 버튼 줄을 시작합니다.
    saveButtonHtml(item) + // ♡ 저장 버튼입니다.
    (!item.category ? `<a class="action primary" href="${kakaoSearchUrl(item)}" target="_blank" rel="noopener">📷 카카오맵에서 사진·리뷰 보기</a>` : "") + // 행사가 아니면 카카오맵 장소 검색(사진·리뷰)으로 연결합니다.
    (item.address || item.lat || item.place ? `<a class="action${item.category ? " primary" : ""}" href="${kakaoMapUrl(item)}" target="_blank" rel="noopener">🗺️ 지도</a>` : "") + // 지도 버튼입니다.
    (route ? `<a class="action" href="${route}" target="_blank" rel="noopener">🧭 길찾기</a>` : "") + // 길찾기 버튼입니다.
    (item.link ? `<a class="action" href="${escapeHtml(item.link)}" target="_blank" rel="noopener">🔗 자세히 보기</a>` : "") + // 홈페이지 버튼입니다.
    `</div>` + // 버튼 줄을 마칩니다.
    `<div class="detail-nearby" id="detailNearby" hidden></div>` + // 근처 가 볼 만한 곳·맛집이 들어갈 자리입니다.
    `<p class="detail-source" id="detailSource">출처: ${escapeHtml(item.source)} (${escapeHtml(item.provider || "경기데이터드림")})${item.photoSource ? ` · 사진: ${escapeHtml(item.photoSource)} (한국관광공사)` : ""}</p>` + // 데이터와 사진 출처입니다.
    `</div>`; // 글 부분을 마칩니다.
  detailDialog.scrollTop = 0; // 근처 장소를 눌러 다시 열 때도 맨 위부터 보이게 합니다.
  if (!detailDialog.open) { // 창이 닫혀 있을 때만 엽니다. (근처 장소를 누르면 열린 창의 내용만 바꿉니다)
    if (typeof detailDialog.showModal === "function") detailDialog.showModal(); // 창을 모달로 엽니다.
    else detailDialog.setAttribute("open", ""); // 오래된 브라우저는 그냥 엽니다.
  } // 창 열기를 마칩니다.
  fillDetailMore(item, ++detailRequest); // 관광공사 소개·이용 안내·사진·근처 장소를 덧붙입니다.
} // 상세 창 열기 함수를 마칩니다.

let detailRequest = 0; // 상세 창 요청 번호입니다. (다른 장소를 빨리 열면 늦게 온 옛 결과를 버리려고)
const TIME_LABELS = ["이용 시간", "영업 시간", "공연 시간"]; // 경기도 자료에 시간이 이미 있으면 겹치지 않게 뺄 이름입니다.

async function findKtoMatch(item) { // 이 장소와 같은 관광공사 장소(번호)를 찾습니다.
  if (item.contentId) return { contentId: item.contentId, contentTypeId: item.contentTypeId }; // 관광공사에서 온 장소면 번호를 그대로 씁니다.
  const list = await findPhotosByName(item.title).catch(() => []); // 이름이 똑같은 관광공사 장소들입니다.
  return list.find((place) => { const km = distanceKm(item, place); return place.contentId && (km === null || km < 3); }) || null; // 3km 안에 있는 것만 같은 장소로 봅니다.
} // 같은 장소 찾기 함수를 마칩니다.

function sameTitle(a, b) { // 두 이름이 같은 장소인지 확인합니다. (괄호·띄어쓰기를 빼고 비교)
  const plain = (text) => String(text || "").replace(/\([^)]*\)|\[[^\]]*\]/g, "").replace(/\s/g, ""); // 비교하기 쉽게 바꿉니다.
  return plain(a) === plain(b); // 같으면 true입니다.
} // 이름 비교 함수를 마칩니다.

function formatMeters(meters) { // 거리(m)를 "350m", "1.2km"처럼 바꿉니다.
  return meters < 1000 ? `${Math.round(meters / 10) * 10}m` : `${(meters / 1000).toFixed(1)}km`; // 1km보다 가까우면 m, 아니면 km입니다.
} // 거리 글자 함수를 마칩니다.

function nearCardHtml(place) { // 근처 장소 작은 카드 HTML입니다. (누르면 그 장소의 상세 창이 열립니다)
  const emoji = place.contentTypeId === "39" ? "🍽️" : "📍"; // 사진이 없을 때 보여 줄 그림입니다.
  return `<button type="button" class="near-card" data-id="${escapeHtml(place.id)}">` + // 카드 전체가 버튼입니다.
    `<span class="near-media">${place.thumb ? `<img src="${escapeHtml(place.thumb)}" alt="" loading="lazy" data-fallback="${emoji}">` : `<span aria-hidden="true">${emoji}</span>`}</span>` + // 사진(없으면 그림)입니다.
    `<span class="near-title">${escapeHtml(place.title)}</span>` + // 장소 이름입니다.
    `<span class="near-dist">직선 ${formatMeters(place.distance)}</span>` + // 떨어진 거리입니다.
    `</button>`; // 카드를 마칩니다.
} // 근처 카드 함수를 마칩니다.

function nearbyGroupHtml(title, places) { // 근처 장소 묶음(제목 + 가로로 넘기는 카드들) HTML입니다.
  if (!places.length) return ""; // 장소가 없으면 묶음을 만들지 않습니다.
  return `<h3>${title}</h3><div class="near-list">${places.map(nearCardHtml).join("")}</div>`; // 제목과 카드 목록입니다.
} // 근처 묶음 함수를 마칩니다.

function showDetailPhoto(url) { // 상세 창 큰 사진을 바꿉니다. (사진 목록에서 누른 사진으로)
  let media = detailBody.querySelector(".detail-media"); // 큰 사진 칸입니다.
  if (!media) { // 큰 사진 칸이 없으면 (원래 사진이 없던 장소)
    media = document.createElement("div"); // 새 칸을 만듭니다.
    media.className = "detail-media"; // 사진 칸 모양을 씁니다.
    detailBody.querySelector(".detail-close").after(media); // 닫기 버튼 바로 뒤(맨 위)에 넣습니다.
  } // 칸 만들기를 마칩니다.
  media.classList.remove("placeholder"); // 그림 모양이었다면 사진 모양으로 바꿉니다.
  media.innerHTML = `<img src="${escapeHtml(url)}" alt="${escapeHtml(detailBody.querySelector("#detailTitle").textContent)} 사진" data-fallback="📍">`; // 큰 사진을 바꿔 넣습니다.
  detailBody.querySelectorAll("[data-photo]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.photo === url))); // 누른 작은 사진에 표시합니다.
} // 큰 사진 바꾸기 함수를 마칩니다.

async function fillDetailMore(item, requestNo) { // 관광공사에서 소개·이용 안내·사진·근처 장소를 불러와 상세 창에 덧붙입니다.
  if (!hasTourKey()) return; // 키가 없으면 경기도 자료만 보여 줍니다.
  const isCurrent = () => requestNo === detailRequest && detailDialog.open; // 아직 같은 장소 창이 열려 있는지 확인합니다.
  const hasPoint = item.lat && item.lng; // 좌표가 있어야 근처 장소를 찾을 수 있습니다.
  const [match, nearPlaces, nearFoods] = await Promise.all([ // 같은 장소 찾기와 근처 찾기를 동시에 합니다.
    findKtoMatch(item).catch(() => null), // 같은 관광공사 장소입니다.
    hasPoint ? loadNearbyKto(item.lat, item.lng, 12).catch(() => []) : [], // 근처 관광지입니다.
    hasPoint ? loadNearbyKto(item.lat, item.lng, 39).catch(() => []) : [] // 근처 음식점입니다.
  ]); // 동시 요청을 마칩니다.
  const detail = match ? await loadKtoDetail(match.contentId, match.contentTypeId).catch(() => null) : null; // 같은 장소가 있으면 소개·이용 안내·사진을 불러옵니다.
  if (!isCurrent()) return; // 그사이 창을 닫았거나 다른 장소를 열었으면 그만둡니다.
  const loading = document.getElementById("detailLoading"); // 불러오는 중 글자입니다.
  if (loading) loading.remove(); // 다 불러왔으니 지웁니다.
  if (detail && detail.overview) { // 소개 글이 있으면
    const overview = document.getElementById("detailOverview"); // 소개 자리입니다.
    overview.innerHTML = `<p class="overview-text">${escapeHtml(detail.overview)}</p><button type="button" class="text-more" data-overview-toggle hidden>더 읽기 ▾</button>`; // 소개 글과 더 읽기 버튼입니다.
    overview.hidden = false; // 소개를 보여 줍니다.
    const text = overview.querySelector(".overview-text"); // 소개 글 칸입니다.
    overview.querySelector("[data-overview-toggle]").hidden = text.scrollHeight <= text.clientHeight + 2; // 글이 잘렸을 때만 "더 읽기" 버튼을 보여 줍니다.
  } // 소개 넣기를 마칩니다.
  if (detail) { // 이용 안내를 덧붙입니다.
    const rows = detail.rows.filter(([, label]) => !(item.time && TIME_LABELS.includes(label)) && !(item.fee && label === "요금")); // 경기도 자료에 이미 있는 시간·요금은 뺍니다.
    if (!item.tel && detail.tel) rows.unshift(["📞", "전화", detail.tel]); // 전화번호가 없던 장소면 관광공사 번호를 넣습니다.
    document.getElementById("detailInfo").insertAdjacentHTML("beforeend", rows.map(([emoji, label, value]) => infoRow(emoji, label, `<span class="pre-line">${escapeHtml(value)}</span>`)).join("")); // 이용 안내 줄들을 붙입니다. (줄바꿈 유지)
    if (detail.homepage && !item.link) document.getElementById("detailActions").insertAdjacentHTML("beforeend", `<a class="action" href="${escapeHtml(detail.homepage)}" target="_blank" rel="noopener">🏠 홈페이지</a>`); // 홈페이지 버튼을 붙입니다.
    const mainImage = item.image || item.thumb; // 지금 큰 사진입니다.
    const photos = detail.photos.filter((photo) => photo.image !== mainImage); // 큰 사진과 같은 것은 뺍니다.
    if (photos.length) { // 다른 사진이 있으면 작은 사진 줄을 만듭니다.
      const all = mainImage ? [{ image: mainImage, thumb: item.thumb || mainImage }, ...photos] : photos; // 원래 사진을 맨 앞에 둡니다. (다시 돌아갈 수 있게)
      const gallery = `<div class="detail-gallery" role="group" aria-label="사진 더 보기">${all.map((photo, index) => `<button type="button" class="gallery-thumb" data-photo="${escapeHtml(photo.image)}" aria-pressed="${index === 0}" aria-label="사진 ${index + 1}"><img src="${escapeHtml(photo.thumb)}" alt="" loading="lazy" data-fallback="📷"></button>`).join("")}</div>`; // 작은 사진 버튼들입니다.
      if (!mainImage) showDetailPhoto(all[0].image); // 큰 사진이 없던 장소면 첫 사진을 큰 사진으로 보여 줍니다.
      detailBody.querySelector(".detail-media").insertAdjacentHTML("afterend", gallery); // 큰 사진 바로 아래에 붙입니다.
    } // 사진 줄을 마칩니다.
  } // 이용 안내를 마칩니다.
  const notSelf = (place) => !(match && place.contentId === match.contentId) && !sameTitle(place.title, item.title); // 지금 보는 장소는 근처 목록에서 뺍니다.
  const places = nearPlaces.filter(notSelf).slice(0, 8); // 근처 관광지 8곳입니다.
  const foods = nearFoods.filter(notSelf).slice(0, 8); // 근처 음식점 8곳입니다.
  rememberItems(places.concat(foods)); // 누르면 상세 창을 열 수 있게 기억합니다.
  const nearby = document.getElementById("detailNearby"); // 근처 장소 자리입니다.
  nearby.innerHTML = nearbyGroupHtml("🏞️ 근처 가 볼 만한 곳", places) + nearbyGroupHtml("🍽️ 근처 맛집", foods); // 두 묶음을 그립니다.
  nearby.hidden = !nearby.innerHTML; // 둘 다 없으면 숨깁니다.
  if (detail || !nearby.hidden) document.getElementById("detailSource").insertAdjacentHTML("beforeend", "<br>소개·이용 안내·근처 장소: 한국관광공사 국문 관광정보 (공공데이터포털)"); // 관광공사 출처를 덧붙입니다.
} // 상세 정보 덧붙이기 함수를 마칩니다.

function closeDetail() { // 상세 정보 창을 닫습니다.
  if (typeof detailDialog.close === "function") detailDialog.close(); // 창을 닫습니다.
  else detailDialog.removeAttribute("open"); // 오래된 브라우저는 속성을 지웁니다.
} // 상세 창 닫기 함수를 마칩니다.

function areaCenter() { // 고른 지역의 가운데 좌표를 구합니다. (관광지 좌표의 평균)
  if (!state.sigun || !store.tourInfo) return DEFAULT_CENTER; // 지역이 없거나 데이터가 아직이면 기본 좌표입니다.
  const points = store.tourInfo.filter((item) => item.sigun === state.sigun && item.lat && item.lng); // 그 지역의 좌표들입니다.
  if (!points.length) return DEFAULT_CENTER; // 좌표가 없으면 기본 좌표입니다.
  return { lat: points.reduce((sum, item) => sum + item.lat, 0) / points.length, lng: points.reduce((sum, item) => sum + item.lng, 0) / points.length }; // 평균 좌표를 돌려줍니다.
} // 가운데 좌표 함수를 마칩니다.

let weatherRequest = 0; // 날씨 요청 번호입니다. (지역을 빨리 바꿀 때 늦게 온 옛 결과를 버리려고)

async function updateWeather() { // 고른 지역의 지금 날씨를 보여 줍니다.
  const requestNo = ++weatherRequest; // 이번 요청 번호입니다.
  const center = areaCenter(); // 날씨를 볼 좌표입니다.
  weatherBox.textContent = `${areaName()} 날씨를 불러오는 중…`; // 불러오는 중 안내입니다.
  try { // 날씨 요청 오류를 잡습니다.
    const current = await loadWeather(center.lat.toFixed(3), center.lng.toFixed(3)); // 날씨를 받습니다.
    if (requestNo !== weatherRequest) return; // 그사이 지역이 바뀌었으면 버립니다.
    const [emoji, text] = WEATHER_TEXT[current.weather_code] || ["🌡️", "날씨"]; // 날씨 코드를 그림·글자로 바꿉니다.
    state.weatherCode = current.weather_code; // 날씨 코드를 기억합니다.
    renderThemes(); // 날씨에 맞는 테마 추천을 다시 그립니다.
    weatherBox.innerHTML = `<span aria-hidden="true">${emoji}</span> <strong>${escapeHtml(areaName())}</strong> 지금 ${Math.round(current.temperature_2m)}°C · ${text} · 바람 ${Math.round(current.wind_speed_10m / 3.6)}m/s <a href="https://open-meteo.com/" target="_blank" rel="noopener">(Open-Meteo)</a>`; // 날씨를 보여 줍니다.
  } catch (error) { // 실패하면
    if (requestNo === weatherRequest) weatherBox.textContent = "날씨 정보를 불러오지 못했어요."; // 안내만 보여 줍니다.
  } // 날씨 요청을 마칩니다.
} // 날씨 함수를 마칩니다.

async function loadData(name, loader) { // 데이터 하나를 불러오고, 끝나면 화면을 다시 그립니다.
  loadState[name] = { status: "loading" }; // 불러오는 중으로 표시합니다.
  try { // 오류를 잡습니다.
    store[name] = await loader(); // 데이터를 불러와 담습니다.
    if (["stays", "tourInfo", "tourStays", "camps"].includes(name)) mergedStays = null; // 숙소에 쓰이는 데이터면 다음에 다시 합칩니다.
    rememberItems(store[name]); // 상세 창에서 찾을 수 있게 기억합니다.
    loadState[name] = { status: "ready" }; // 준비 완료로 표시합니다.
    if (name === "tourInfo") updateWeather(); // 관광지 좌표가 생기면 지역 날씨를 더 정확히 다시 봅니다.
  } catch (error) { // 실패하면
    loadState[name] = { status: "error", error: error }; // 오류로 표시합니다.
    if (error.kind === "key" || error.kind === "network") showNotice(`⚠️ ${error.message}`); // 키·연결 오류는 위쪽에도 알립니다.
    if (name === "tourStays" || name === "camps") console.warn("숙소 사진을 불러오지 못했어요:", error.message); // 사진은 없어도 되므로 콘솔에만 남깁니다.
  } // 오류 처리를 마칩니다.
  renderAll(); // 화면을 다시 그립니다.
} // 데이터 불러오기 함수를 마칩니다.

const LOADERS = { tourInfo: loadTourInfo, events: loadEvents, stays: loadStays, tours: loadTours, restaurants: loadRestaurants }; // 데이터 이름과 불러오는 함수 표입니다.
if (hasTourKey()) Object.assign(LOADERS, { tourStays: loadTourStays, camps: loadCamps }); // 관광공사 키가 있으면 숙소·캠핑장 사진도 불러옵니다.

function loadEverything() { // 모든 데이터를 동시에 불러옵니다.
  Object.keys(LOADERS).forEach((name) => loadData(name, LOADERS[name])); // 하나씩 따로 불러와서, 먼저 온 것부터 보여 줍니다.
} // 전체 불러오기 함수를 마칩니다.

function showNotice(text) { // 위쪽 안내 줄을 보여 줍니다.
  noticeBar.textContent = text; // 안내 글자를 넣습니다.
  noticeBar.hidden = false; // 안내 줄을 보입니다.
} // 안내 줄 함수를 마칩니다.

function saveToUrl() { // 고른 지역·검색어를 주소에 남깁니다. (새로고침하거나 공유해도 그대로 보이게)
  const params = new URLSearchParams(); // 주소 뒤에 붙일 값입니다.
  if (state.sigun) params.set("sigun", state.sigun); // 지역이 있으면 넣습니다.
  if (state.keyword) params.set("q", state.keyword); // 검색어가 있으면 넣습니다.
  if (state.theme) params.set("theme", state.theme); // 테마가 있으면 넣습니다.
  const query = params.toString(); // 글자로 바꿉니다.
  try { // 일부 환경(파일로 열기 등)에서 주소를 못 바꿀 때를 대비합니다.
    history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}${location.hash}`); // 페이지를 새로 열지 않고 주소만 바꿉니다.
  } catch (error) { // 주소를 못 바꾸면
    // 기능에는 문제가 없으므로 그냥 넘어갑니다.
  } // 주소 바꾸기를 마칩니다.
} // 주소 저장 함수를 마칩니다.

function applyFilters() { // 지역·검색어가 바뀌었을 때 화면을 다시 그립니다.
  resetLimits(); // 보여 줄 개수를 처음으로 되돌립니다.
  saveToUrl(); // 주소에 남깁니다.
  renderAll(); // 모든 구역을 다시 그립니다.
} // 조건 적용 함수를 마칩니다.

function fillSigunSelect() { // 지역 고르기 칸에 시·군 목록을 넣습니다.
  sigunSelect.innerHTML = `<option value="">경기도 전체</option>` + SIGUN_LIST.map((sigun) => `<option value="${sigun}">${sigun}</option>`).join(""); // 전체 + 31개 시·군입니다.
} // 지역 목록 함수를 마칩니다.

function readUrl() { // 주소에 남아 있는 지역·검색어를 읽어 옵니다.
  const params = new URLSearchParams(location.search); // 주소 뒤의 값을 읽습니다.
  const sigun = params.get("sigun") || ""; // 지역입니다.
  state.sigun = SIGUN_LIST.includes(sigun) ? sigun : ""; // 목록에 있는 지역만 받아들입니다.
  state.keyword = (params.get("q") || "").trim().slice(0, 30); // 검색어입니다. (너무 길면 자릅니다)
  state.theme = findTheme(params.get("theme")) ? params.get("theme") : ""; // 목록에 있는 테마만 받아들입니다.
  sigunSelect.value = state.sigun; // 고르기 칸에 반영합니다.
  keywordInput.value = state.keyword; // 검색어 칸에 반영합니다.
} // 주소 읽기 함수를 마칩니다.

function watchNav() { // 스크롤 위치에 맞춰 위쪽 메뉴의 현재 구역을 표시합니다.
  const links = [...document.querySelectorAll(".main-nav a")]; // 메뉴 링크들입니다.
  if (!("IntersectionObserver" in window)) return; // 지원하지 않는 브라우저는 표시하지 않습니다.
  const observer = new IntersectionObserver((entries) => { // 화면에 보이는 구역이 바뀌면 실행됩니다.
    entries.filter((entry) => entry.isIntersecting).forEach((entry) => { // 보이기 시작한 구역마다
      links.forEach((link) => link.classList.toggle("active", link.getAttribute("href") === `#${entry.target.id}`)); // 그 구역 링크만 표시합니다.
    }); // 구역 처리를 마칩니다.
  }, { rootMargin: "-45% 0px -50% 0px" }); // 화면 가운데쯤 지날 때를 기준으로 합니다.
  document.querySelectorAll("main .section").forEach((section) => observer.observe(section)); // 모든 구역을 지켜봅니다.
} // 메뉴 표시 함수를 마칩니다.

sigunSelect.addEventListener("change", () => { // 지역을 바꾸면
  state.sigun = sigunSelect.value; // 고른 지역을 기억합니다.
  applyFilters(); // 화면을 다시 그립니다.
  updateWeather(); // 그 지역 날씨를 불러옵니다.
}); // 지역 바꾸기 처리를 마칩니다.

finderForm.addEventListener("submit", (event) => { // 찾기 버튼을 누르거나 Enter를 치면
  event.preventDefault(); // 페이지가 새로 열리지 않게 막습니다.
  state.keyword = keywordInput.value.trim().slice(0, 30); // 검색어를 기억합니다.
  applyFilters(); // 화면을 다시 그립니다.
  document.getElementById("places").scrollIntoView({ behavior: "smooth", block: "start" }); // 관광지 구역으로 이동합니다.
}); // 찾기 처리를 마칩니다.

keywordInput.addEventListener("search", () => { // 검색어 칸의 ✕(지우기)를 누르면
  if (keywordInput.value === "" && state.keyword) { state.keyword = ""; applyFilters(); } // 검색을 풀고 다시 그립니다.
}); // 지우기 처리를 마칩니다.

document.addEventListener("click", (event) => { // 페이지의 클릭을 한곳에서 처리합니다.
  const saveButton = event.target.closest("[data-save]"); // ♡ 저장 버튼을 눌렀는지 확인합니다.
  if (saveButton) { toggleSavedPlace(saveButton.dataset.save); return; } // 저장하거나 뺍니다.
  const card = event.target.closest("[data-id]"); // 카드를 눌렀는지 확인합니다.
  if (card) { openDetail(card.dataset.id); return; } // 카드면 상세 창을 엽니다.
  if (event.target.closest("[data-clear-theme]")) { selectTheme(""); return; } // 테마 해제 버튼입니다.
  const photoButton = event.target.closest("[data-photo-only]"); // "사진 있는 곳만" 버튼을 눌렀는지 확인합니다.
  if (photoButton) { // 그 버튼이면
    const section = photoButton.dataset.photoOnly; // 어느 구역 버튼인지입니다.
    state.photoOnly[section] = !state.photoOnly[section]; // 켜고 끕니다.
    photoButton.setAttribute("aria-pressed", String(state.photoOnly[section])); // 눌린 모양을 바꿉니다.
    state.limits[section] = PAGE_STEP; // 보여 줄 개수를 처음으로 되돌립니다.
    ({ place: renderPlaces, stay: renderStays, food: renderFoods })[section](); // 그 구역만 다시 그립니다.
    return; // 처리를 마칩니다.
  } // 사진 버튼 처리를 마칩니다.
  const chip = event.target.closest(".chip"); // 종류 버튼을 눌렀는지 확인합니다.
  if (chip) { // 종류 버튼이면
    if (chip.dataset.placeGroup) { state.placeGroup = chip.dataset.placeGroup; state.limits.place = PAGE_STEP; renderPlaces(); } // 관광지 종류를 바꿉니다.
    if (chip.dataset.eventCategory) { state.eventCategory = chip.dataset.eventCategory; state.limits.event = PAGE_STEP; renderEvents(); } // 행사 종류를 바꿉니다.
    if (chip.dataset.stayKind) { state.stayKind = chip.dataset.stayKind; state.limits.stay = PAGE_STEP; renderStays(); } // 숙소 종류를 바꿉니다.
    return; // 처리를 마칩니다.
  } // 종류 버튼 처리를 마칩니다.
  if (event.target.closest("[data-random]")) { pickRandomPlace(); return; } // 무작위 추천 카드입니다.
  const themeCard = event.target.closest("[data-trip-theme]"); // 테마 카드를 눌렀는지 확인합니다. (다크 모드의 <html data-theme>와 헷갈리지 않게 이름을 다르게 했습니다)
  if (themeCard) { selectTheme(state.theme === themeCard.dataset.tripTheme ? "" : themeCard.dataset.tripTheme); return; } // 같은 테마를 다시 누르면 해제합니다.
  if (event.target.closest("[data-clear-sigun]")) { sigunSelect.value = ""; state.sigun = ""; applyFilters(); updateWeather(); return; } // 경기도 전체로 되돌립니다.
  const tab = event.target.closest("[data-event-tab]"); // 행사 탭을 눌렀는지 확인합니다.
  if (tab) { state.eventTab = tab.dataset.eventTab; state.eventCategory = "전체"; state.limits.event = PAGE_STEP; renderEvents(); return; } // 탭을 바꾸고 다시 그립니다.
  const retry = event.target.closest("[data-retry]"); // 다시 시도 버튼인지 확인합니다.
  if (retry) { const name = retry.dataset.retry; store[name] = null; loadData(name, LOADERS[name]); renderAll(); return; } // 그 데이터만 다시 불러옵니다.
  const photoThumb = event.target.closest("[data-photo]"); // 상세 창의 작은 사진을 눌렀는지 확인합니다.
  if (photoThumb) { showDetailPhoto(photoThumb.dataset.photo); return; } // 누른 사진을 크게 보여 줍니다.
  const overviewToggle = event.target.closest("[data-overview-toggle]"); // 소개 "더 읽기" 버튼인지 확인합니다.
  if (overviewToggle) { // 더 읽기 버튼이면
    const open = overviewToggle.parentElement.classList.toggle("open"); // 소개 글을 펼치거나 접습니다.
    overviewToggle.textContent = open ? "접기 ▴" : "더 읽기 ▾"; // 버튼 글자를 바꿉니다.
    return; // 처리를 마칩니다.
  } // 더 읽기 처리를 마칩니다.
  if (event.target.closest("[data-close]") || event.target === detailDialog) closeDetail(); // 닫기 버튼이나 창 바깥(배경)을 누르면 닫습니다.
}); // 클릭 처리를 마칩니다.

function selectTheme(id) { // 테마를 고르거나(id) 해제합니다(빈 글자).
  state.theme = id; // 고른 테마를 기억합니다.
  state.placeGroup = "전체"; // 관광지 종류는 전체로 되돌립니다.
  state.limits.place = PAGE_STEP; // 보여 줄 개수를 처음으로 되돌립니다.
  saveToUrl(); // 주소에 남깁니다.
  renderThemes(); // 테마 카드 선택 표시를 바꿉니다.
  renderPlaces(); // 관광지를 다시 그립니다.
  if (id) document.getElementById("places").scrollIntoView({ behavior: "smooth", block: "start" }); // 테마를 고르면 관광지 구역으로 이동합니다.
} // 테마 고르기 함수를 마칩니다.

function pickRandomPlace() { // "아무 데나 골라 줘"를 누르면 한 곳을 뽑아 상세 창을 엽니다.
  if (!store.tourInfo) return; // 데이터가 아직이면 아무것도 하지 않습니다.
  const places = getPlaces().filter((item) => state.placeGroup === "전체" || item.group === state.placeGroup); // 지금 조건(지역·검색어·테마·종류)에 맞는 관광지입니다.
  const withPhoto = places.filter((item) => item.thumb || item.image); // 사진 있는 곳을 먼저 후보로 씁니다.
  const pool = withPhoto.length ? withPhoto : places; // 사진 있는 곳이 없으면 전체에서 고릅니다.
  if (!pool.length) return; // 후보가 없으면 끝냅니다.
  openDetail(pool[Math.floor(Math.random() * pool.length)].id); // 무작위로 하나 골라 상세 창을 엽니다.
} // 무작위 추천 함수를 마칩니다.

Object.entries(sections).forEach(([name, target]) => { // 구역마다 "더 보기" 버튼을 연결합니다.
  target.more.addEventListener("click", () => { // 더 보기를 누르면
    state.limits[name] += name === "tour" ? TOUR_STEP : PAGE_STEP; // 보여 줄 개수를 늘립니다.
    ({ place: renderPlaces, event: renderEvents, stay: renderStays, tour: renderTours, food: renderFoods })[name](); // 그 구역만 다시 그립니다.
  }); // 더 보기 처리를 마칩니다.
}); // 더 보기 연결을 마칩니다.

document.addEventListener("error", (event) => { // 사진을 못 불러오면 (사진 주소가 깨진 경우)
  const image = event.target; // 실패한 요소입니다.
  if (!(image instanceof HTMLImageElement) || !image.dataset.fallback) return; // 우리 카드 사진이 아니면 넘어갑니다.
  if (image.dataset.alt) { // ① 다른 크기 사진 주소가 있으면 (관광공사 작은 사진이 없을 때가 있어서)
    const alt = image.dataset.alt; // 대신 쓸 주소입니다.
    delete image.dataset.alt; // 한 번만 쓰도록 지웁니다.
    image.src = alt; // 큰 사진으로 바꿔 봅니다.
    return; // 이번 처리는 끝냅니다.
  } // 다른 크기 시도를 마칩니다.
  if (!image.dataset.retried) { // ② 아직 다시 시도하지 않았으면 (사진이 한꺼번에 많이 열리면 서버가 잠깐 거절할 때가 있어서)
    image.dataset.retried = "1"; // 다시 시도했다고 표시합니다.
    const src = image.src; // 지금 주소입니다.
    setTimeout(() => { image.src = `${src}${src.includes("?") ? "&" : "?"}retry=1`; }, 800); // 0.8초 뒤에 한 번 더 불러 봅니다.
    return; // 이번 처리는 끝냅니다.
  } // 다시 시도를 마칩니다.
  const brokenItem = itemIndex.get(image.dataset.item); // 사진이 깨진 장소입니다.
  if (brokenItem && !image.dataset.looked && hasTourKey()) { // ③ 장소를 알면 관광공사에서 새 사진을 찾아봅니다. (예전 사진 주소가 지워진 경우)
    image.dataset.looked = "1"; // 한 번만 찾도록 표시합니다.
    freshPhotoFor(brokenItem).then((photo) => { // 새 사진을 찾으면
      if (photo && photo.image !== image.src) { brokenItem.image = photo.image; brokenItem.thumb = photo.image; image.src = photo.image; } // 새 주소로 바꾸고 기억합니다. (또 실패하면 아래 그림으로 바뀝니다)
      else showPhotoFallback(image); // 못 찾으면 그림을 보여 줍니다.
    }).catch(() => showPhotoFallback(image)); // 검색이 실패해도 그림을 보여 줍니다.
    return; // 이번 처리는 끝냅니다.
  } // 새 사진 찾기를 마칩니다.
  showPhotoFallback(image); // ④ 그래도 안 되면 사진 대신 분류 그림을 넣습니다.
}, true); // 오류 이벤트는 위로 전달되지 않아서 capture(true)로 받습니다.

function showPhotoFallback(image) { // 사진 자리에 분류 그림을 넣습니다.
  const box = image.parentElement; // 사진을 감싼 상자입니다.
  box.classList.add("placeholder"); // 그림 모양으로 바꿉니다.
  box.innerHTML = `<span aria-hidden="true">${image.dataset.fallback}</span>`; // 사진 대신 분류 그림을 넣습니다.
} // 그림 넣기 함수를 마칩니다.

const themeToggle = document.getElementById("themeToggle"); // 다크 모드 버튼입니다.
const themeMeta = document.querySelector('meta[name="theme-color"]'); // 폰 주소창 색 설정입니다.

function syncThemeButton() { // 지금 화면 모드에 맞게 버튼 그림과 이름을 바꿉니다.
  const dark = document.documentElement.dataset.theme === "dark"; // 지금 어두운 화면인지 확인합니다.
  const label = dark ? "밝은 화면으로 바꾸기" : "어두운 화면으로 바꾸기"; // 버튼을 누르면 일어날 일입니다.
  themeToggle.querySelector("span").textContent = dark ? "☀️" : "🌙"; // 어두우면 해, 밝으면 달 그림입니다.
  themeToggle.setAttribute("aria-label", label); // 화면 읽기 프로그램용 이름입니다.
  themeToggle.title = label; // 마우스를 올리면 보이는 설명입니다.
  if (themeMeta) themeMeta.setAttribute("content", dark ? "#0e1413" : "#0f766e"); // 폰 주소창 색도 맞춥니다.
} // 버튼 맞추기 함수를 마칩니다.

function setTheme(theme, remember) { // 화면 모드를 바꿉니다. remember가 true면 다음 방문에도 기억합니다.
  document.documentElement.dataset.theme = theme; // <html data-theme="dark|light">로 CSS 색이 바뀝니다.
  if (remember) { try { localStorage.setItem("gg-tour-theme", theme); } catch (error) { /* 저장하지 못해도 지금 화면은 바뀝니다. */ } } // 고른 값을 저장합니다.
  syncThemeButton(); // 버튼 그림을 맞춥니다.
} // 화면 모드 함수를 마칩니다.

themeToggle.addEventListener("click", () => { // 🌙/☀️ 버튼을 누르면
  setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark", true); // 반대 모드로 바꾸고 기억합니다.
}); // 다크 모드 버튼 처리를 마칩니다.

if (window.matchMedia) window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (event) => { // 기기 설정이 바뀌면
  let saved = null; // 사용자가 고른 값입니다.
  try { saved = localStorage.getItem("gg-tour-theme"); } catch (error) { saved = null; } // 저장한 값을 읽습니다.
  if (!saved) setTheme(event.matches ? "dark" : "light", false); // 직접 고른 적이 없을 때만 기기 설정을 따라갑니다.
}); // 기기 설정 처리를 마칩니다.

syncThemeButton(); // 처음 버튼 그림을 맞춥니다.

const menuToggle = document.getElementById("menuToggle"); // 햄버거 메뉴 버튼입니다.
const mainNav = document.getElementById("mainNav"); // 메뉴 링크 묶음입니다.

function setMenuOpen(open) { // 햄버거 메뉴를 열거나 닫습니다.
  mainNav.classList.toggle("open", open); // open 클래스로 메뉴 판을 보이거나 숨깁니다.
  menuToggle.setAttribute("aria-expanded", String(open)); // 화면 읽기 프로그램에 열림 상태를 알려 줍니다.
  menuToggle.setAttribute("aria-label", open ? "메뉴 닫기" : "메뉴 열기"); // 버튼 이름도 바꿉니다.
} // 메뉴 열기·닫기 함수를 마칩니다.

menuToggle.addEventListener("click", (event) => { // ☰ 버튼을 누르면
  event.stopPropagation(); // 아래의 "바깥 누르면 닫기"가 바로 닫지 않게 막습니다.
  setMenuOpen(!mainNav.classList.contains("open")); // 열려 있으면 닫고, 닫혀 있으면 엽니다.
}); // 햄버거 버튼 처리를 마칩니다.

mainNav.addEventListener("click", (event) => { // 메뉴 안을 누르면
  if (event.target.closest("a")) setMenuOpen(false); // 링크를 눌렀으면 그 구역으로 가면서 메뉴를 닫습니다.
}); // 메뉴 링크 처리를 마칩니다.

document.addEventListener("click", (event) => { // 페이지 아무 곳이나 누르면
  if (mainNav.classList.contains("open") && !event.target.closest("#mainNav")) setMenuOpen(false); // 메뉴 바깥이면 메뉴를 닫습니다.
}); // 바깥 누르기 처리를 마칩니다.

document.addEventListener("keydown", (event) => { // 키보드를 누르면
  if (event.key === "Escape" && mainNav.classList.contains("open")) { setMenuOpen(false); menuToggle.focus(); } // Esc면 메뉴를 닫고 버튼으로 돌아갑니다.
}); // 키보드 처리를 마칩니다.

window.matchMedia("(min-width: 768px)").addEventListener("change", (event) => { // 화면이 넓어지면
  if (event.matches) setMenuOpen(false); // PC 메뉴로 바뀌므로 햄버거 메뉴를 닫아 둡니다.
}); // 화면 폭 처리를 마칩니다.

fillSigunSelect(); // 지역 목록을 채웁니다.
readUrl(); // 주소에 남은 조건을 읽습니다.
watchNav(); // 메뉴 표시를 시작합니다.
renderAll(); // 처음 화면(불러오는 중 모양)을 그립니다.
updateWeather(); // 날씨를 불러옵니다.
if (hasApiKey()) loadEverything(); // 키가 있으면 데이터를 불러옵니다.
else showNotice("🔑 API 키가 없어요. js/config.example.js를 복사해서 js/config.js를 만들고 경기데이터드림 인증키를 넣어 주세요."); // 키가 없으면 안내합니다.
