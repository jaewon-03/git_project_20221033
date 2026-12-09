"use strict"; // 예기치 않은 변수 사용을 엄격하게 검사합니다.
const WEATHER_API_URL = "https://api.open-meteo.com/v1/forecast"; // Open-Meteo 날씨 API 주소를 설정합니다.
const GEOCODING_API_URL = "https://geocoding-api.open-meteo.com/v1/search"; // Open-Meteo 장소 검색 API 주소를 설정합니다.
const REVERSE_GEOCODING_API_URL = "https://nominatim.openstreetmap.org/reverse"; // 현재 좌표의 지역명을 찾는 OpenStreetMap API 주소를 설정합니다.
const AIR_QUALITY_API_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"; // 미세먼지 예측값을 주는 Open-Meteo 대기질 API 주소입니다. (키가 필요 없습니다)
const LAST_PLACE_KEY = "haru-weather-last-place"; // 마지막으로 본 장소를 브라우저에 기억할 때 쓰는 이름입니다.
const DEFAULT_PLACE = { latitude: 37.2636, longitude: 127.0286, name: "수원", region: "경기도, 대한민국" }; // 위치를 모를 때 대신 보여 줄 기본 장소(수원)입니다.
const WEEKDAY_NAMES = ["일", "월", "화", "수", "목", "금", "토"]; // 날짜를 요일 글자로 바꿀 때 씁니다. (getDay 순서)
const elements = { // 화면에서 사용할 HTML 요소를 한곳에서 관리합니다.
  searchForm: document.querySelector("#place-search-form"), // 장소 검색 양식을 찾습니다.
  searchInput: document.querySelector("#place-search-input"), // 장소 검색 입력창을 찾습니다.
  searchButton: document.querySelector("#search-button"), // 검색 버튼을 찾습니다.
  searchResults: document.querySelector("#search-results"), // 장소 후보를 표시할 영역을 찾습니다.
  weatherStatus: document.querySelector("#weather-status"), // 진행 상태와 오류를 안내할 영역을 찾습니다.
  weatherPanel: document.querySelector("#weather-panel"), // 성공한 날씨 정보를 담을 카드를 찾습니다.
  emptyState: document.querySelector("#weather-empty-state"), // 날씨를 아직 표시하지 않을 때 보일 안내를 찾습니다.
  currentLocationButton: document.querySelector("#current-location-button"), // 현재 위치로 돌아가는 버튼을 찾습니다.
  placeLabel: document.querySelector("#place-label"), // 날씨 기준 장소의 이름을 찾습니다.
  updatedLabel: document.querySelector("#updated-label"), // 날씨 데이터의 기준 시각을 찾습니다.
  currentIcon: document.querySelector("#current-icon"), // 현재 날씨 아이콘을 찾습니다.
  currentDescription: document.querySelector("#current-description"), // 현재 날씨 설명을 찾습니다.
  currentTemperature: document.querySelector("#current-temperature"), // 현재 기온을 표시할 요소를 찾습니다.
  feelsLike: document.querySelector("#feels-like"), // 체감 기온을 표시할 요소를 찾습니다.
  humidity: document.querySelector("#humidity"), // 습도를 표시할 요소를 찾습니다.
  windSpeed: document.querySelector("#wind-speed"), // 풍속을 표시할 요소를 찾습니다.
  forecastDate: document.querySelector("#forecast-date"), // 오늘 날짜를 표시할 요소를 찾습니다.
  dailyIcon: document.querySelector("#daily-icon"), // 오늘의 대표 날씨 아이콘을 찾습니다.
  dailyDescription: document.querySelector("#daily-description"), // 오늘의 대표 날씨 설명을 찾습니다.
  highTemperature: document.querySelector("#high-temperature"), // 오늘 최고 기온을 표시할 요소를 찾습니다.
  lowTemperature: document.querySelector("#low-temperature"), // 오늘 최저 기온을 표시할 요소를 찾습니다.
  sunriseTime: document.querySelector("#sunrise-time"), // 오늘 해돋이 시각을 표시할 요소를 찾습니다.
  sunsetTime: document.querySelector("#sunset-time"), // 오늘 해넘이 시각을 표시할 요소를 찾습니다.
  hourlyList: document.querySelector("#hourly-list"), // 시간대별 예보 카드를 표시할 요소를 찾습니다.
  quickPlaces: document.querySelector("#quick-places"), // 자주 찾는 도시 버튼 모음을 찾습니다.
  placeStar: document.querySelector("#place-star"), // 지금 장소를 저장하는 ☆ 버튼을 찾습니다.
  tipList: document.querySelector("#tip-list"), // 오늘의 생활 팁 목록을 찾습니다.
  weeklyList: document.querySelector("#weekly-list"), // 주간 날씨 목록을 찾습니다.
  pm10Value: document.querySelector("#pm10-value"), // 미세먼지 값을 표시할 요소를 찾습니다.
  pm10Grade: document.querySelector("#pm10-grade"), // 미세먼지 등급을 표시할 요소를 찾습니다.
  pm25Value: document.querySelector("#pm25-value"), // 초미세먼지 값을 표시할 요소를 찾습니다.
  pm25Grade: document.querySelector("#pm25-grade"), // 초미세먼지 등급을 표시할 요소를 찾습니다.
  uvValue: document.querySelector("#uv-value"), // 자외선 지수를 표시할 요소를 찾습니다.
  uvGrade: document.querySelector("#uv-grade") // 자외선 등급을 표시할 요소를 찾습니다.
}; // 화면 요소 모음을 마칩니다.
const appState = { // 여러 기능에서 공유하는 사용자 선택 상태를 저장합니다.
  currentCoordinates: null, // 브라우저 위치와 확인된 지역명을 함께 저장합니다.
  activeRequestId: 0, // 늦게 도착한 이전 요청이 최신 화면을 덮어쓰지 않게 합니다.
  activeSearchId: 0 // 늦게 도착한 이전 검색 결과를 무시할 때 사용합니다.
}; // 앱 상태 초기화를 마칩니다.
function showStatus(message, kind = "info", retryAction = null) { // 상태 문구와 필요한 재시도 버튼을 표시합니다.
  elements.weatherStatus.replaceChildren(); // 이전 메시지와 재시도 버튼을 지웁니다.
  elements.weatherStatus.dataset.kind = kind; // 안내 문구의 종류에 따라 색상을 바꿉니다.
  elements.weatherStatus.append(document.createTextNode(message)); // 사용자에게 상태 설명을 텍스트로 표시합니다.
  if (retryAction) { // 다시 시도할 수 있는 동작이 있을 때만 버튼을 추가합니다.
    const retryButton = document.createElement("button"); // 안전한 재시도용 버튼을 만듭니다.
    retryButton.className = "status-action"; // 재시도 버튼에 링크처럼 보이는 스타일을 적용합니다.
    retryButton.type = "button"; // 양식 제출이 아닌 일반 버튼으로 동작하게 합니다.
    retryButton.textContent = "다시 시도"; // 버튼의 목적을 짧게 표시합니다.
    retryButton.addEventListener("click", retryAction, { once: true }); // 버튼을 누르면 지정된 동작을 한 번 실행합니다.
    elements.weatherStatus.append(retryButton); // 상태 문구 뒤에 재시도 버튼을 표시합니다.
  } // 재시도 버튼 처리 조건을 마칩니다.
} // 상태 안내 표시 함수를 마칩니다.
function clearStatus() { // 이전 요청 상태 안내를 화면에서 지웁니다.
  elements.weatherStatus.replaceChildren(); // 안내 메시지와 재시도 버튼을 모두 제거합니다.
  delete elements.weatherStatus.dataset.kind; // 이전 상태에 사용된 색상 종류를 지웁니다.
} // 상태 안내 초기화 함수를 마칩니다.
function describeWeatherCode(weatherCode, isDay = 1) { // WMO 기상 코드를 한국어 설명, 아이콘, 배경 종류(sky)로 변환합니다. isDay가 0이면 밤입니다.
  const isNight = isDay === 0; // 밤이면 해 대신 달 아이콘과 밤 배경을 씁니다.
  if (weatherCode === 0) return { description: "맑음", icon: isNight ? "🌙" : "☀️", sky: isNight ? "night" : "clear" }; // 코드 0은 맑은 날씨입니다.
  if (weatherCode === 1) return { description: "대체로 맑음", icon: isNight ? "🌙" : "🌤️", sky: isNight ? "night" : "clear" }; // 코드 1은 대체로 맑은 날씨입니다.
  if (weatherCode === 2) return { description: "구름 조금", icon: isNight ? "☁️" : "⛅", sky: isNight ? "night" : "cloudy" }; // 코드 2는 구름이 조금 있는 날씨입니다.
  if (weatherCode === 3) return { description: "흐림", icon: "☁️", sky: isNight ? "night" : "cloudy" }; // 코드 3은 흐린 날씨입니다.
  if ([45, 48].includes(weatherCode)) return { description: "안개", icon: "🌫️", sky: isNight ? "night" : "cloudy" }; // 코드 45와 48은 안개입니다.
  if ([51, 53, 55, 56, 57].includes(weatherCode)) return { description: "이슬비", icon: "🌦️", sky: "rain" }; // 코드 51~57은 이슬비입니다.
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(weatherCode)) return { description: "비", icon: "🌧️", sky: "rain" }; // 코드 61~67과 80~82는 비입니다.
  if ([71, 73, 75, 77, 85, 86].includes(weatherCode)) return { description: "눈", icon: "🌨️", sky: "snow" }; // 코드 71~77과 85~86은 눈입니다.
  if ([95, 96, 99].includes(weatherCode)) return { description: "뇌우", icon: "⛈️", sky: "rain" }; // 코드 95~99는 뇌우입니다.
  return { description: "날씨 정보 없음", icon: "🌡️", sky: "cloudy" }; // 알 수 없는 코드는 혼란을 주지 않도록 안내합니다.
} // 날씨 코드 변환 함수를 마칩니다.
function formatTemperature(value) { // 온도 숫자를 화면에 표시할 문자열로 만듭니다.
  if (!Number.isFinite(value)) return "정보 없음"; // 숫자가 아니거나 빠진 값은 명확히 표시합니다.
  return `${Math.round(value)}°`; // 소수점 이하를 반올림하고 섭씨 기호를 붙입니다.
} // 온도 표시 함수을 마칩니다.
function formatClock(dateTime) { // API 날짜와 시각에서 시:분만 가져옵니다.
  if (typeof dateTime !== "string" || !dateTime.includes("T")) return "--:--"; // 예상한 형식이 아니면 빈 시각을 안내합니다.
  return dateTime.split("T")[1].slice(0, 5); // 시각 부분을 24시간제 시:분 형식으로 반환합니다.
} // 시각 표시 함수를 마칩니다.
function createWeatherRequestUrl(latitude, longitude) { // 좌표로 현재 날씨와 오늘 예보를 요청할 주소를 만듭니다.
  const requestUrl = new URL(WEATHER_API_URL); // 날씨 API 주소를 URL 객체로 준비합니다.
  requestUrl.search = new URLSearchParams({ // 요청 파라미터를 안전하게 인코딩합니다.
    latitude: String(latitude), // 조회할 위도를 전달합니다.
    longitude: String(longitude), // 조회할 경도를 전달합니다.
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day", // 현재 기온과 체감 온도, 습도, 날씨, 풍속, 낮/밤 여부를 요청합니다.
    hourly: "temperature_2m,weather_code,is_day,precipitation_probability", // 시간별 기온과 날씨 상태, 낮/밤 여부, 비 올 확률을 요청합니다.
    daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max", // 날마다 대표 날씨, 최고·최저 기온, 일출·일몰, 비 올 확률, 자외선 지수를 요청합니다.
    forecast_days: "7", // 주간 날씨를 위해 오늘부터 7일 예보를 요청합니다.
    timezone: "auto", // 선택한 장소의 현지 시간대를 사용합니다.
    temperature_unit: "celsius", // 한국 사용자에게 익숙한 섭씨 온도를 사용합니다.
    wind_speed_unit: "kmh" // 풍속을 시속 킬로미터 단위로 사용합니다.
  }).toString(); // URL 파라미터를 문자열로 변환합니다.
  return requestUrl; // 완성한 날씨 API 주소를 반환합니다.
} // 날씨 요청 주소 생성 함수를 마칩니다.
async function fetchAirQuality(latitude, longitude) { // 좌표의 지금 미세먼지·초미세먼지 예측값을 가져옵니다.
  const requestUrl = new URL(AIR_QUALITY_API_URL); // 대기질 API 주소를 준비합니다.
  requestUrl.search = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude), current: "pm10,pm2_5", timezone: "auto" }).toString(); // 위치와 받을 항목(미세먼지·초미세먼지)을 붙입니다.
  try { // 대기질을 못 받아도 날씨는 보여 주도록 따로 처리합니다.
    const response = await fetch(requestUrl); // 대기질 자료를 요청합니다.
    if (!response.ok) throw new Error(`대기질 요청 실패 (${response.status})`); // 서버 오류면 예외를 냅니다.
    const airData = await response.json(); // JSON 자료를 읽습니다.
    return airData.current || null; // 지금 값만 돌려줍니다. (없으면 null)
  } catch (error) { // 네트워크나 응답 문제를 처리합니다.
    console.error("미세먼지 정보를 불러오지 못했습니다.", error); // 개발자 도구에 기록합니다.
    return null; // 값이 없다는 뜻으로 null을 돌려줍니다.
  } // 대기질 오류 처리를 마칩니다.
} // 대기질 요청 함수를 마칩니다.
function getDustGrade(value, limits) { // 미세먼지 숫자를 환경부 4단계 등급(좋음·보통·나쁨·매우나쁨)으로 바꿉니다.
  if (!Number.isFinite(value)) return { label: "정보 없음", level: "none" }; // 값이 없으면 정보 없음으로 표시합니다.
  if (value <= limits[0]) return { label: "좋음", level: "good" }; // 첫 기준 이하면 좋음입니다.
  if (value <= limits[1]) return { label: "보통", level: "normal" }; // 두 번째 기준 이하면 보통입니다.
  if (value <= limits[2]) return { label: "나쁨", level: "bad" }; // 세 번째 기준 이하면 나쁨입니다.
  return { label: "매우나쁨", level: "worst" }; // 그보다 높으면 매우나쁨입니다.
} // 미세먼지 등급 함수를 마칩니다.
function getUvGrade(value) { // 자외선 지수를 기상청 5단계 등급으로 바꿉니다.
  if (!Number.isFinite(value)) return { label: "정보 없음", level: "none" }; // 값이 없으면 정보 없음으로 표시합니다.
  if (value < 3) return { label: "낮음", level: "good" }; // 0~2는 낮음입니다.
  if (value < 6) return { label: "보통", level: "normal" }; // 3~5는 보통입니다.
  if (value < 8) return { label: "높음", level: "bad" }; // 6~7은 높음입니다.
  if (value < 11) return { label: "매우높음", level: "worst" }; // 8~10은 매우높음입니다.
  return { label: "위험", level: "worst" }; // 11 이상은 위험입니다.
} // 자외선 등급 함수를 마칩니다.
function showGrade(valueElement, gradeElement, valueText, grade) { // 값과 등급 배지를 한 번에 화면에 넣습니다.
  valueElement.textContent = valueText; // 숫자를 표시합니다.
  gradeElement.textContent = grade.label; // 등급 이름을 표시합니다.
  gradeElement.dataset.level = grade.level; // 등급에 맞는 색을 CSS(data-level)로 입힙니다.
} // 값·등급 표시 함수를 마칩니다.
function renderAirQuality(air, daily) { // 미세먼지·초미세먼지·자외선 칸을 채웁니다.
  const pm10 = air ? air.pm10 : NaN; // 미세먼지 값입니다. (없으면 NaN)
  const pm25 = air ? air.pm2_5 : NaN; // 초미세먼지 값입니다. (없으면 NaN)
  const uv = daily.uv_index_max ? daily.uv_index_max[0] : NaN; // 오늘 자외선 지수(최고)입니다.
  showGrade(elements.pm10Value, elements.pm10Grade, Number.isFinite(pm10) ? String(Math.round(pm10)) : "--", getDustGrade(pm10, [30, 80, 150])); // 미세먼지 기준: 30·80·150입니다.
  showGrade(elements.pm25Value, elements.pm25Grade, Number.isFinite(pm25) ? String(Math.round(pm25)) : "--", getDustGrade(pm25, [15, 35, 75])); // 초미세먼지 기준: 15·35·75입니다.
  showGrade(elements.uvValue, elements.uvGrade, Number.isFinite(uv) ? String(Math.round(uv)) : "--", getUvGrade(uv)); // 자외선 지수와 등급을 표시합니다.
} // 대기질 표시 함수를 마칩니다.
function getClothingTip(temperature) { // 하루 평균 기온에 맞는 옷차림을 골라 줍니다.
  if (temperature >= 28) return "민소매·반바지처럼 아주 가볍게 입으세요."; // 28도 이상은 한여름 옷차림입니다.
  if (temperature >= 23) return "반팔에 얇은 셔츠나 면바지가 좋아요."; // 23~27도는 반팔 옷차림입니다.
  if (temperature >= 20) return "얇은 긴팔이나 가디건을 챙기세요."; // 20~22도는 얇은 긴팔 옷차림입니다.
  if (temperature >= 17) return "맨투맨이나 얇은 니트가 알맞아요."; // 17~19도는 맨투맨 옷차림입니다.
  if (temperature >= 12) return "자켓이나 가디건을 걸치세요."; // 12~16도는 자켓 옷차림입니다.
  if (temperature >= 9) return "트렌치코트나 야상이 좋아요."; // 9~11도는 코트 전 단계 옷차림입니다.
  if (temperature >= 5) return "코트에 히트텍을 껴입으세요."; // 5~8도는 코트 옷차림입니다.
  return "패딩·목도리·장갑으로 따뜻하게 입으세요."; // 4도 이하는 한겨울 옷차림입니다.
} // 옷차림 팁 함수를 마칩니다.
function renderTips(data, air) { // 오늘 날씨를 보고 생활 팁 목록을 만듭니다.
  const daily = data.daily; // 날마다 예보 자료입니다. (0번이 오늘)
  const high = daily.temperature_2m_max[0]; // 오늘 최고 기온입니다.
  const low = daily.temperature_2m_min[0]; // 오늘 최저 기온입니다.
  const rainChance = daily.precipitation_probability_max ? daily.precipitation_probability_max[0] : NaN; // 오늘 비 올 확률(가장 높은 값)입니다.
  const tips = []; // 보여 줄 팁을 모을 목록입니다.
  if (Number.isFinite(high) && Number.isFinite(low)) { // 최고·최저 기온이 있으면 옷차림 팁을 만듭니다.
    tips.push({ icon: "👕", title: "옷차림", text: getClothingTip((high + low) / 2) }); // 하루 평균 기온으로 옷차림을 고릅니다.
    if (high - low >= 10) tips.push({ icon: "🌡️", title: "일교차", text: `아침저녁과 낮의 기온 차가 ${Math.round(high - low)}도예요. 겉옷을 챙기세요.` }); // 일교차가 10도 이상이면 알려 줍니다.
  } // 기온 팁을 마칩니다.
  const isRainingNow = describeWeatherCode(data.current.weather_code).sky === "rain"; // 지금 비가 오는지 확인합니다.
  if (isRainingNow) tips.push({ icon: "☔", title: "우산", text: "지금 비가 와요. 우산을 꼭 챙기세요." }); // 지금 비가 오면 우산을 권합니다.
  else if (rainChance >= 60) tips.push({ icon: "☔", title: "우산", text: `비 올 확률이 ${rainChance}%예요. 우산을 꼭 챙기세요.` }); // 확률이 높으면 꼭 챙기라고 합니다.
  else if (rainChance >= 30) tips.push({ icon: "🌂", title: "우산", text: `비 올 확률이 ${rainChance}%예요. 작은 우산이 있으면 좋아요.` }); // 확률이 중간이면 작은 우산을 권합니다.
  else if (Number.isFinite(rainChance)) tips.push({ icon: "🌂", title: "우산", text: "오늘은 우산이 필요 없을 것 같아요." }); // 확률이 낮으면 필요 없다고 알려 줍니다.
  const dust = getDustGrade(air ? air.pm2_5 : NaN, [15, 35, 75]); // 초미세먼지 등급을 확인합니다.
  if (dust.level === "bad" || dust.level === "worst") tips.push({ icon: "😷", title: "마스크", text: `초미세먼지가 ${dust.label}이에요. 마스크를 쓰세요.` }); // 나쁨 이상이면 마스크를 권합니다.
  const uvMax = daily.uv_index_max ? daily.uv_index_max[0] : NaN; // 오늘 자외선 지수(최고)입니다.
  if (uvMax >= 6) tips.push({ icon: "🧴", title: "자외선", text: "자외선이 강해요. 선크림을 바르세요." }); // 자외선이 높음 이상이면 선크림을 권합니다.
  elements.tipList.replaceChildren(); // 이전 장소의 팁을 지웁니다.
  tips.forEach((tip) => { // 팁 하나씩 목록 줄로 만듭니다.
    const item = document.createElement("li"); // 목록 한 줄을 만듭니다.
    const icon = document.createElement("span"); // 아이콘 칸을 만듭니다.
    icon.className = "tip-icon"; // 아이콘 스타일을 적용합니다.
    icon.setAttribute("aria-hidden", "true"); // 아이콘은 장식이라 스크린 리더에서 숨깁니다.
    icon.textContent = tip.icon; // 아이콘을 넣습니다.
    const title = document.createElement("strong"); // 팁 이름을 만듭니다.
    title.textContent = tip.title; // 팁 이름(옷차림·우산 등)을 넣습니다.
    const text = document.createElement("span"); // 팁 설명을 만듭니다.
    text.textContent = tip.text; // 팁 설명을 넣습니다.
    item.append(icon, title, text); // 아이콘·이름·설명을 한 줄에 넣습니다.
    elements.tipList.append(item); // 완성한 줄을 목록에 붙입니다.
  }); // 팁 목록 만들기를 마칩니다.
} // 생활 팁 표시 함수를 마칩니다.
function getDayLabel(dateText, index) { // "2026-12-08" 같은 날짜를 오늘·내일·요일로 바꿉니다.
  if (index === 0) return "오늘"; // 첫 날은 오늘입니다.
  if (index === 1) return "내일"; // 둘째 날은 내일입니다.
  const [year, month, day] = dateText.split("-").map(Number); // 연·월·일 숫자로 나눕니다.
  return `${WEEKDAY_NAMES[new Date(year, month - 1, day).getDay()]}요일`; // 그 날짜의 요일을 돌려줍니다.
} // 요일 이름 함수를 마칩니다.
function renderWeeklyForecast(daily) { // 7일 예보를 한 줄씩 보여 줍니다. (기온 막대 포함)
  elements.weeklyList.replaceChildren(); // 이전 장소의 주간 예보를 지웁니다.
  const lows = daily.temperature_2m_min.filter(Number.isFinite); // 7일 최저 기온 목록입니다.
  const highs = daily.temperature_2m_max.filter(Number.isFinite); // 7일 최고 기온 목록입니다.
  const weekLow = Math.min(...lows); // 일주일 중 가장 낮은 기온입니다. (막대 왼쪽 끝)
  const weekHigh = Math.max(...highs); // 일주일 중 가장 높은 기온입니다. (막대 오른쪽 끝)
  const range = Math.max(weekHigh - weekLow, 1); // 막대 전체 폭에 해당하는 기온 차입니다. (0으로 나누지 않게 최소 1)
  daily.time.forEach((dateText, index) => { // 날마다 한 줄씩 만듭니다.
    const low = daily.temperature_2m_min[index]; // 그날 최저 기온입니다.
    const high = daily.temperature_2m_max[index]; // 그날 최고 기온입니다.
    const weather = describeWeatherCode(daily.weather_code[index]); // 그날 대표 날씨 설명과 아이콘입니다.
    const rainChance = daily.precipitation_probability_max ? daily.precipitation_probability_max[index] : null; // 그날 비 올 확률입니다.
    const row = document.createElement("li"); // 한 줄(하루)을 만듭니다.
    row.className = "week-row"; // 주간 줄 스타일을 적용합니다.
    const dayLabel = document.createElement("span"); // 요일 칸을 만듭니다.
    dayLabel.className = "week-day"; // 요일 스타일을 적용합니다.
    dayLabel.textContent = getDayLabel(dateText, index); // 오늘·내일·요일을 넣습니다.
    const dateLabel = document.createElement("small"); // 날짜(월.일) 작은 글자를 만듭니다.
    dateLabel.textContent = `${Number(dateText.slice(5, 7))}.${Number(dateText.slice(8, 10))}`; // "12.8" 모양으로 넣습니다.
    dayLabel.append(dateLabel); // 요일 아래에 날짜를 붙입니다.
    const icon = document.createElement("span"); // 날씨 아이콘 칸을 만듭니다.
    icon.className = "week-icon"; // 아이콘 스타일을 적용합니다.
    icon.title = weather.description; // 마우스를 올리면 날씨 이름이 보입니다.
    icon.textContent = weather.icon; // 아이콘을 넣습니다.
    const weatherName = document.createElement("span"); // 스크린 리더용 날씨 이름입니다.
    weatherName.className = "visually-hidden"; // 화면에서는 숨깁니다.
    weatherName.textContent = weather.description; // 날씨 이름을 넣습니다.
    const rain = document.createElement("span"); // 비 올 확률 칸을 만듭니다.
    rain.className = "week-rain"; // 비 확률 스타일을 적용합니다.
    rain.textContent = rainChance >= 20 ? `💧${rainChance}%` : ""; // 20% 이상일 때만 보여 줍니다. (낮으면 빈칸)
    const lowLabel = document.createElement("span"); // 최저 기온 칸을 만듭니다.
    lowLabel.className = "week-low"; // 최저 기온 스타일(회색)을 적용합니다.
    lowLabel.textContent = formatTemperature(low); // 최저 기온을 넣습니다.
    const bar = document.createElement("span"); // 기온 막대 바탕을 만듭니다.
    bar.className = "week-bar"; // 막대 바탕 스타일을 적용합니다.
    bar.setAttribute("aria-hidden", "true"); // 숫자가 따로 있으므로 막대는 스크린 리더에서 숨깁니다.
    const fill = document.createElement("span"); // 그날 기온 범위를 칠할 막대를 만듭니다.
    fill.style.left = `${((low - weekLow) / range) * 100}%`; // 최저 기온 위치에서 시작합니다.
    fill.style.width = `${Math.max(((high - low) / range) * 100, 4)}%`; // 최고 기온까지 칠합니다. (너무 짧으면 최소 4%)
    bar.append(fill); // 칠한 막대를 바탕 안에 넣습니다.
    const highLabel = document.createElement("strong"); // 최고 기온 칸을 만듭니다.
    highLabel.className = "week-high"; // 최고 기온 스타일을 적용합니다.
    highLabel.textContent = formatTemperature(high); // 최고 기온을 넣습니다.
    row.append(dayLabel, icon, weatherName, rain, lowLabel, bar, highLabel); // 한 줄에 모든 칸을 순서대로 넣습니다.
    elements.weeklyList.append(row); // 완성한 줄을 목록에 붙입니다.
  }); // 7일 줄 만들기를 마칩니다.
} // 주간 예보 표시 함수를 마칩니다.
function rememberPlace(place) { // 검색해서 본 장소를 다음에 열 때 쓰려고 기억합니다.
  try { // 브라우저 저장소를 못 쓰는 경우(사생활 보호 모드 등)에도 멈추지 않게 합니다.
    localStorage.setItem(LAST_PLACE_KEY, JSON.stringify({ latitude: place.latitude, longitude: place.longitude, name: place.name, region: place.region })); // 좌표와 이름만 저장합니다.
  } catch (error) { // 저장 실패를 처리합니다.
    console.error("마지막 장소를 저장하지 못했습니다.", error); // 개발자 도구에 기록합니다.
  } // 저장 오류 처리를 마칩니다.
} // 장소 기억 함수를 마칩니다.
function getFallbackPlace() { // 위치를 모를 때 보여 줄 장소를 고릅니다. (마지막으로 본 장소 → 없으면 수원)
  try { // 저장된 값이 깨져 있어도 멈추지 않게 합니다.
    const saved = JSON.parse(localStorage.getItem(LAST_PLACE_KEY)); // 저장된 장소를 읽습니다.
    if (saved && Number.isFinite(saved.latitude) && Number.isFinite(saved.longitude) && saved.name) return saved; // 좌표와 이름이 있으면 그 장소를 씁니다.
  } catch (error) { // 읽기 실패를 처리합니다.
    console.error("마지막 장소를 읽지 못했습니다.", error); // 개발자 도구에 기록합니다.
  } // 읽기 오류 처리를 마칩니다.
  return DEFAULT_PLACE; // 저장된 장소가 없으면 기본 장소(수원)를 씁니다.
} // 대신 보여 줄 장소 함수를 마칩니다.
function validateWeatherResponse(data) { // 날씨 응답에 화면을 만들 필수 데이터가 있는지 확인합니다.
  return Boolean(data && data.current && data.daily && data.hourly); // 필요한 데이터가 빠졌으면 잘못된 응답으로 판단합니다.
} // 날씨 응답 검사 함수를 마칩니다.
function getLocationErrorMessage(error) { // 브라우저 위치 오류를 사용자가 이해하기 쉬운 안내로 변환합니다.
  if (error && error.code === 1) return "위치 권한이 허용되지 않았어요. 장소를 검색하거나 브라우저에서 위치 권한을 허용한 뒤 다시 시도해 주세요."; // 사용자가 위치 권한을 거부한 경우를 안내합니다.
  if (error && error.code === 2) return "현재 위치를 확인할 수 없어요. 장소를 검색하거나 위치 확인을 다시 시도해 주세요."; // 기기의 위치 정보를 사용할 수 없는 경우를 안내합니다.
  if (error && error.code === 3) return "위치 확인 시간이 초과되었어요. 장소를 검색하거나 다시 시도해 주세요."; // 위치 확인이 시간 초과된 경우를 안내합니다.
  return "이 브라우저에서는 위치를 확인할 수 없어요. 장소를 검색해 날씨를 확인해 주세요."; // 위치 기능이 없거나 보안 조건을 충족하지 못한 경우를 안내합니다.
} // 위치 오류 안내 함수를 마칩니다.
function getSearchResultRegion(place) { // 같은 이름의 장소를 구분할 지역과 국가를 구성합니다.
  const regionParts = [place.admin1, place.country].filter((part) => part && part !== place.name); // '서울특별시, 서울특별시'처럼 장소 이름과 같은 지역명은 빼고 고릅니다.
  return regionParts.join(", ") || "지역 정보 없음"; // 지역과 국가가 있으면 함께 보여 주고 없으면 안내합니다.
} // 검색 결과 지역명 생성 함수를 마칩니다.
function createSearchNames(searchTerm) { // 한글 도시 이름은 정식 이름(시·특별시·광역시·군)도 함께 검색할 수 있게 목록을 만듭니다.
  const isKoreanName = /^[가-힣\s]+$/.test(searchTerm); // 검색어가 한글로만 되어 있는지 확인합니다.
  const hasRegionEnding = /(시|군|구)$/.test(searchTerm); // 검색어가 이미 '시·군·구'로 끝나는지 확인합니다.
  if (!isKoreanName || hasRegionEnding) return [searchTerm]; // 영어 이름이거나 이미 정식 이름이면 입력한 그대로만 검색합니다.
  return [searchTerm, `${searchTerm}시`, `${searchTerm}특별시`, `${searchTerm}광역시`, `${searchTerm}군`]; // '서울'만 넣으면 결과가 없어서 '서울특별시' 같은 정식 이름도 함께 찾습니다.
} // 검색 이름 목록 함수를 마칩니다.
async function fetchPlaces(placeName) { // 이름 하나로 Open-Meteo에 장소 후보를 요청해 목록으로 돌려줍니다.
  const searchUrl = new URL(GEOCODING_API_URL); // 장소 검색 API 주소를 준비합니다.
  searchUrl.search = new URLSearchParams({ name: placeName, count: "6", language: "ko", format: "json" }).toString(); // 한국어 이름과 구분 정보가 포함된 검색을 요청합니다.
  const response = await fetch(searchUrl); // 장소 이름에 해당하는 후보를 요청합니다.
  if (!response.ok) throw new Error(`장소 검색 실패 (${response.status})`); // 서버의 실패 응답을 오류로 처리합니다.
  const searchData = await response.json(); // JSON 검색 결과를 읽습니다.
  return Array.isArray(searchData.results) ? searchData.results : []; // 결과가 없으면 빈 목록을 돌려줍니다.
} // 장소 후보 요청 함수를 마칩니다.
async function findCurrentLocationName(latitude, longitude) { // 위도와 경도로 현재 위치의 알아보기 쉬운 지역명을 조회합니다.
  const reverseUrl = new URL(REVERSE_GEOCODING_API_URL); // 역지오코딩 API 주소를 준비합니다.
  reverseUrl.search = new URLSearchParams({ format: "jsonv2", lat: String(latitude), lon: String(longitude), "accept-language": "ko" }).toString(); // 한국어 주소 정보와 좌표를 요청합니다.
  try { // 지역명 조회 실패가 날씨 조회를 막지 않도록 별도로 처리합니다.
    const response = await fetch(reverseUrl); // 현재 좌표의 주소 정보를 요청합니다.
    if (!response.ok) throw new Error(`지역명 요청 실패 (${response.status})`); // 서버가 오류 응답을 반환하면 예외를 발생시킵니다.
    const locationData = await response.json(); // JSON 주소 정보를 읽습니다.
    const address = locationData.address || {}; // 주소 상세 정보가 없는 응답도 안전하게 검사합니다.
    const locality = [address.city, address.town, address.village, address.municipality, address.county, address.state].find((part) => typeof part === "string" && part.length > 0); // 행정구역 중 표시할 지역명을 찾습니다.
    if (!locality) throw new Error("현재 위치의 지역명을 응답에서 찾을 수 없습니다."); // 지역명이 없으면 확인 실패를 알립니다.
    const region = [address.state, address.country].filter((part, index, parts) => part && part !== locality && parts.indexOf(part) === index).join(", "); // 지역 이름과 겹치지 않는 주·국가 정보를 구성합니다.
    return { name: locality, region, locationNameResolved: true }; // 확인된 지역명과 구분 정보를 반환합니다.
  } catch (error) { // 네트워크나 주소 응답 문제를 명시적으로 처리합니다.
    console.error("현재 위치 지역명을 확인하지 못했습니다.", error); // 지역명 조회 문제를 개발자 도구에 기록합니다.
    return { name: "현재 위치 (지역명 확인 불가)", region: "", locationNameResolved: false }; // 위치 날씨는 계속 조회하되 지역명 실패를 화면에 알립니다.
  } // 지역명 조회 오류 처리를 마칩니다.
} // 현재 위치 지역명 조회 함수를 마칩니다.
function renderWeather(data, air, placeName, isCurrentLocation) { // 날씨·대기질 응답을 화면의 현재 날씨와 예보 카드로 표시합니다.
  const current = data.current; // 현재 날씨 응답을 짧은 이름으로 보관합니다.
  const today = data.daily; // 오늘 예보 응답을 짧은 이름으로 보관합니다.
  const hourly = data.hourly; // 시간대별 예보 응답을 짧은 이름으로 보관합니다.
  const currentWeather = describeWeatherCode(current.weather_code, current.is_day); // 현재 날씨 코드와 낮/밤에 맞는 설명과 아이콘을 가져옵니다.
  const dailyWeather = describeWeatherCode(today.weather_code && today.weather_code[0]); // 오늘 대표 날씨 코드의 설명과 아이콘을 가져옵니다.
  elements.placeLabel.textContent = placeName; // 선택한 장소를 날씨 카드에 표시합니다.
  elements.updatedLabel.textContent = `현지 기준 ${formatClock(current.time)} 업데이트`; // 장소 현지 시각 기준으로 데이터 시간을 안내합니다.
  elements.currentIcon.textContent = currentWeather.icon; // 현재 날씨 아이콘을 업데이트합니다.
  elements.currentDescription.textContent = currentWeather.description; // 현재 날씨 상태 설명을 업데이트합니다.
  elements.currentTemperature.textContent = formatTemperature(current.temperature_2m); // 현재 기온과 섭씨 단위를 표시합니다.
  elements.feelsLike.textContent = formatTemperature(current.apparent_temperature); // 체감 온도를 표시합니다.
  elements.humidity.textContent = Number.isFinite(current.relative_humidity_2m) ? `${Math.round(current.relative_humidity_2m)}%` : "정보 없음"; // 상대 습도 또는 데이터 없음 안내를 표시합니다.
  elements.windSpeed.textContent = Number.isFinite(current.wind_speed_10m) ? `${Math.round(current.wind_speed_10m)} km/h` : "정보 없음"; // 풍속 또는 데이터 없음 안내를 표시합니다.
  elements.forecastDate.textContent = today.time && today.time[0] ? today.time[0].replaceAll("-", ".") : "오늘"; // API가 제공한 현지 날짜를 표시합니다.
  elements.dailyIcon.textContent = dailyWeather.icon; // 오늘 대표 날씨 아이콘을 표시합니다.
  elements.dailyDescription.textContent = dailyWeather.description; // 오늘 대표 날씨 설명을 표시합니다.
  elements.highTemperature.textContent = formatTemperature(today.temperature_2m_max && today.temperature_2m_max[0]); // 오늘 최고 기온을 표시합니다.
  elements.lowTemperature.textContent = formatTemperature(today.temperature_2m_min && today.temperature_2m_min[0]); // 오늘 최저 기온을 표시합니다.
  elements.sunriseTime.textContent = formatClock(today.sunrise && today.sunrise[0]); // 오늘 해돋이 시각을 표시합니다.
  elements.sunsetTime.textContent = formatClock(today.sunset && today.sunset[0]); // 오늘 해넘이 시각을 표시합니다.
  renderHourlyForecast(hourly, current.time); // 앞으로 24시간의 시간별 예보 카드를 표시합니다.
  renderTips(data, air); // 옷차림·우산·마스크 같은 생활 팁을 표시합니다.
  renderWeeklyForecast(today); // 7일 주간 날씨를 표시합니다.
  renderAirQuality(air, today); // 미세먼지·초미세먼지·자외선을 표시합니다.
  elements.weatherPanel.dataset.sky = currentWeather.sky; // 맑음·흐림·비·눈·밤에 맞게 대표 카드 배경색을 바꿉니다. (CSS의 data-sky)
  document.body.dataset.sky = currentWeather.sky; // 페이지 위쪽 배경도 날씨에 맞는 색으로 살짝 물들입니다.
  elements.quickPlaces.querySelectorAll("button").forEach((button) => { // 자주 찾는 도시 버튼마다
    button.classList.toggle("active", placeName.startsWith(button.dataset.name)); // 지금 보고 있는 도시 버튼만 강조합니다.
  }); // 도시 버튼 강조를 마칩니다.
  elements.weatherPanel.hidden = false; // 날씨 데이터가 있으므로 날씨 카드를 보여 줍니다.
  elements.weatherPanel.setAttribute("aria-busy", "false"); // 날씨 정보 갱신이 끝났음을 보조 기술에 알립니다.
  elements.emptyState.hidden = true; // 날씨가 표시되면 빈 상태 안내를 숨깁니다.
  elements.currentLocationButton.hidden = isCurrentLocation || !appState.currentCoordinates; // 현재 위치가 아닐 때만 돌아가기 버튼을 보여 줍니다.
} // 날씨 화면 표시 함수를 마칩니다.
function renderHourlyForecast(hourly, currentTime) { // 오늘 시간대별 예보를 현지 시간 순서로 표시합니다.
  elements.hourlyList.replaceChildren(); // 이전 장소의 시간별 예보를 제거합니다.
  if (!Array.isArray(hourly.time) || !hourly.time.length) { // 시간 자료가 없으면 명확하게 안내합니다.
    const emptyMessage = document.createElement("p"); // 시간별 정보가 없다는 문구를 만듭니다.
    emptyMessage.className = "search-feedback"; // 예보 영역에 맞는 보조 문구 스타일을 적용합니다.
    emptyMessage.textContent = "시간대별 예보 데이터가 없습니다."; // 빈 시간별 예보 상태를 알립니다.
    elements.hourlyList.append(emptyMessage); // 시간별 목록 안에 안내를 표시합니다.
    return; // 표시할 시간별 데이터가 없으므로 함수를 마칩니다.
  } // 시간별 데이터 유무 검사를 마칩니다.
  const currentHourText = typeof currentTime === "string" ? currentTime.slice(0, 13) : ""; // 현지 시각에서 "2026-12-08T10"처럼 날짜와 시까지만 가져옵니다.
  const startIndex = Math.max(hourly.time.findIndex((time) => time.slice(0, 13) === currentHourText), 0); // 지금 시각에 해당하는 칸의 번호를 찾습니다. (못 찾으면 처음부터)
  const forecastEntries = hourly.time.map((time, index) => ({ time, index })).slice(startIndex, startIndex + 24); // 지금부터 24시간만 고릅니다. (밤에도 내일 아침까지 보이게)
  if (!forecastEntries.length) { // 표시할 항목이 없으면 안내합니다.
    const emptyMessage = document.createElement("p"); // 예보가 남아 있지 않다는 문구를 만듭니다.
    emptyMessage.className = "search-feedback"; // 예보 안내 문구의 스타일을 적용합니다.
    emptyMessage.textContent = "시간대별 예보가 없습니다."; // 예보가 없음을 알립니다.
    elements.hourlyList.append(emptyMessage); // 시간별 목록 안에 안내를 표시합니다.
    return; // 표시할 항목이 없어 함수를 마칩니다.
  } // 시간별 예보 필터링 결과 검사를 마칩니다.
  forecastEntries.forEach(({ time, index }, order) => { // 24시간 예보를 순서대로 카드로 만듭니다. (order는 0부터 세는 순서)
    const hourCard = document.createElement("article"); // 시간별 날씨 카드 요소를 만듭니다.
    hourCard.className = "hour-card"; // 시간별 카드 스타일을 적용합니다.
    const timeLabel = document.createElement("span"); // 시간 텍스트 요소를 만듭니다.
    timeLabel.className = "hour-time"; // 시간 표시 스타일을 적용합니다.
    const hour = Number(time.slice(11, 13)); // 그 칸의 시(0~23)입니다.
    if (order === 0) timeLabel.textContent = "지금"; // 첫 칸은 '지금'입니다.
    else if (hour === 0) timeLabel.textContent = "내일 0시"; // 자정은 날짜가 바뀐다는 걸 알려 줍니다.
    else timeLabel.textContent = `${hour}시`; // 나머지는 시간으로 표시합니다.
    if (hour === 0 && order > 0) hourCard.classList.add("next-day"); // 내일이 시작되는 칸에 구분선을 넣습니다.
    const iconLabel = document.createElement("span"); // 시간별 날씨 아이콘 요소를 만듭니다.
    iconLabel.className = "hour-icon"; // 아이콘 스타일을 적용합니다.
    iconLabel.setAttribute("aria-hidden", "true"); // 날씨 설명이 별도로 있으므로 장식 아이콘을 스크린 리더에서 숨깁니다.
    const hourWeather = describeWeatherCode(hourly.weather_code && hourly.weather_code[index], hourly.is_day && hourly.is_day[index]); // 그 시간의 날씨 코드와 낮/밤으로 설명과 아이콘을 한 번에 가져옵니다.
    iconLabel.textContent = hourWeather.icon; // 시간별 날씨 아이콘을 표시합니다.
    const descriptionLabel = document.createElement("span"); // 시간별 날씨 설명 요소를 만듭니다.
    descriptionLabel.className = "hour-description"; // 날씨 설명 스타일을 적용합니다. (화면에서는 숨기고 스크린 리더가 읽습니다)
    descriptionLabel.textContent = hourWeather.description; // 시간별 날씨 상태를 한국어로 표시합니다.
    const temperatureLabel = document.createElement("strong"); // 시간별 기온 요소를 만듭니다.
    temperatureLabel.className = "hour-temperature"; // 시간별 기온 스타일을 적용합니다.
    temperatureLabel.textContent = formatTemperature(hourly.temperature_2m && hourly.temperature_2m[index]); // 시간별 기온을 표시합니다.
    const rainChance = hourly.precipitation_probability ? hourly.precipitation_probability[index] : null; // 그 시간의 비 올 확률입니다.
    const rainLabel = document.createElement("span"); // 비 올 확률 글자를 만듭니다.
    rainLabel.className = "hour-rain"; // 비 확률 스타일(파란 작은 글자)을 적용합니다.
    rainLabel.textContent = rainChance >= 20 ? `💧${rainChance}%` : ""; // 20% 이상일 때만 보여 줍니다.
    hourCard.append(timeLabel, iconLabel, descriptionLabel, temperatureLabel, rainLabel); // 시간과 날씨, 기온, 비 확률을 카드에 넣습니다.
    elements.hourlyList.append(hourCard); // 완성한 카드를 시간별 목록에 추가합니다.
  }); // 모든 시간별 예보 카드 생성을 마칩니다.
} // 시간별 예보 표시 함수를 마칩니다.
async function loadWeatherForPlace(place) { // 좌표와 장소 이름으로 날씨를 조회하고 화면을 갱신합니다.
  const requestId = ++appState.activeRequestId; // 이번 요청을 식별해 이전 요청과 구분합니다.
  const { latitude, longitude, name, region, isCurrentLocation, locationNameResolved = true, notice } = place; // 장소의 이름과 좌표 정보, 따로 보여 줄 안내(notice)를 꺼냅니다.
  const displayName = region ? `${name}, ${region}` : name; // 지역 구분 정보가 있으면 장소 이름 뒤에 붙입니다.
  elements.weatherPanel.setAttribute("aria-busy", "true"); // 날씨 조회가 진행 중임을 보조 기술에 알립니다.
  elements.emptyState.hidden = true; // 진행 중에는 빈 상태 안내 대신 상태 문구를 표시합니다.
  clearStatus(); // 이전 장소의 상태 안내를 지웁니다.
  showStatus(`${displayName} 날씨를 불러오고 있습니다.`); // 사용자가 진행 상태를 확인할 수 있게 합니다.
  try { // 네트워크 오류와 응답 오류를 분명한 안내로 처리합니다.
    const airPromise = fetchAirQuality(latitude, longitude); // 미세먼지 요청을 날씨 요청과 동시에 시작합니다. (기다리는 시간을 줄입니다)
    const response = await fetch(createWeatherRequestUrl(latitude, longitude)); // 해당 장소의 날씨와 7일 예보를 요청합니다.
    if (!response.ok) throw new Error(`날씨 요청 실패 (${response.status})`); // 서버가 오류 응답을 반환하면 예외를 발생시킵니다.
    const weatherData = await response.json(); // JSON 날씨 정보를 읽습니다.
    if (!validateWeatherResponse(weatherData)) throw new Error("날씨 응답에 필요한 정보가 없습니다."); // 불완전한 응답은 정상 데이터처럼 표시하지 않습니다.
    const airData = await airPromise; // 미세먼지 결과를 기다립니다. (실패하면 null이라 날씨는 그대로 보여 줍니다)
    if (requestId !== appState.activeRequestId) return; // 더 최신 요청이 시작되었다면 이전 결과를 무시합니다.
    renderWeather(weatherData, airData, displayName, isCurrentLocation); // 성공한 날씨·대기질 데이터를 화면에 표시합니다.
    if (!isCurrentLocation && !notice) rememberPlace(place); // 직접 고른 장소는 다음에 열 때 쓰려고 기억합니다.
    appState.shownPlace = isCurrentLocation ? null : { latitude, longitude, name, region: region || "" }; // ☆로 저장할 수 있게 지금 보는 장소를 기억합니다. (현재 위치는 저장하지 않음)
    updatePlaceStar(); // ☆ 버튼 모양을 맞춥니다.
    if (notice) { // 위치를 못 찾아 대신 보여 준 경우에는 그 이유를 알려 줍니다.
      showStatus(notice, "info", requestCurrentLocation); // 안내 문구와 '다시 시도'(내 위치 다시 찾기) 버튼을 보여 줍니다.
    } else if (isCurrentLocation && !locationNameResolved) { // 현재 위치의 지역명을 확인하지 못한 경우를 별도로 알립니다.
      showStatus("날씨는 표시했지만 현재 위치의 지역명을 확인하지 못했어요.", "info"); // 지역명 확인 실패와 날씨 표시 성공을 함께 안내합니다.
    } else { // 지역명을 확인했거나 검색 장소인 경우를 처리합니다.
      showStatus(`${displayName}의 오늘 날씨를 확인했어요.`, "success"); // 날씨를 성공적으로 불러왔음을 알립니다.
    } // 성공 상태 메시지 처리를 마칩니다.
  } catch (error) { // 네트워크나 응답 오류를 사용자에게 알립니다.
    if (requestId !== appState.activeRequestId) return; // 이전 요청의 오류가 최신 요청의 안내를 덮지 않게 합니다.
    elements.weatherPanel.setAttribute("aria-busy", "false"); // 날씨 요청이 종료되었음을 표시합니다.
    elements.emptyState.hidden = !elements.weatherPanel.hidden; // 아직 보여 준 날씨가 없으면 빈 화면 대신 안내를 다시 보여 줍니다.
    showStatus("날씨 정보를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.", "error", () => loadWeatherForPlace(place)); // 실패 이유와 재시도 동작을 제공합니다.
    console.error("날씨 정보를 불러오지 못했습니다.", error); // 문제를 개발자 도구에서도 진단할 수 있도록 기록합니다.
  } // 날씨 조회 오류 처리를 마칩니다.
} // 장소별 날씨 조회 함수를 마칩니다.
function requestCurrentLocation() { // 브라우저 위치 권한을 확인하고 현재 위치 날씨를 불러옵니다.
  if (!navigator.geolocation) { // 브라우저가 위치 기능을 제공하지 않는지 확인합니다.
    const fallback = getFallbackPlace(); // 대신 보여 줄 장소(마지막으로 본 곳 또는 수원)를 고릅니다.
    void loadWeatherForPlace({ ...fallback, isCurrentLocation: false, notice: `이 브라우저에서는 위치를 확인할 수 없어요. 대신 ${fallback.name} 날씨를 보여 드려요.` }); // 빈 화면 대신 그 장소 날씨를 보여 줍니다.
    return; // 위치 기능을 사용할 수 없어 함수를 마칩니다.
  } // 위치 기능 지원 확인을 마칩니다.
  showStatus("현재 위치를 확인하고 있어요. 브라우저의 위치 권한 요청을 확인해 주세요."); // 위치 조회가 시작되었음을 사용자에게 알립니다.
  navigator.geolocation.getCurrentPosition(async (position) => { // 사용자가 허용한 위치를 브라우저에서 안전하게 받습니다.
    const coordinates = { latitude: position.coords.latitude, longitude: position.coords.longitude }; // 위도와 경도를 날씨 조회에 사용할 객체로 준비합니다.
    const locationName = await findCurrentLocationName(coordinates.latitude, coordinates.longitude); // 현재 좌표를 알아보기 쉬운 지역명으로 변환합니다.
    appState.currentCoordinates = { ...coordinates, ...locationName }; // 검색 후 현재 위치로 돌아갈 수 있도록 좌표와 지역명을 기억합니다.
    elements.currentLocationButton.hidden = false; // 현재 위치 날씨를 다시 열 수 있게 복귀 버튼을 표시합니다.
    await loadWeatherForPlace({ ...coordinates, ...locationName, isCurrentLocation: true }); // 현재 위치의 지역명과 날씨, 오늘 예보를 조회합니다.
  }, (error) => { // 사용자가 거부하거나 위치 확인에 실패한 경우를 처리합니다.
    const fallback = getFallbackPlace(); // 대신 보여 줄 장소(마지막으로 본 곳 또는 수원)를 고릅니다.
    const reason = getLocationErrorMessage(error).split(".")[0]; // 실패 이유의 첫 문장만 씁니다.
    void loadWeatherForPlace({ ...fallback, isCurrentLocation: false, notice: `${reason}. 대신 ${fallback.name} 날씨를 보여 드려요.` }); // 빈 화면 대신 그 장소 날씨를 보여 주고 이유를 알립니다.
  },{ enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }); // 빠른 위치 확인과 12초 제한, 5분 캐시를 사용합니다.
} // 현재 위치 확인 함수를 마칩니다.
function renderSearchResults(places) { // 검색 결과를 구분 정보가 포함된 안전한 버튼으로 표시합니다.
  elements.searchResults.replaceChildren(); // 이전 검색 결과를 먼저 지웁니다.
  if (!places.length) { // 검색 결과가 하나도 없을 때 대체 방법을 안내합니다.
    const message = document.createElement("p"); // 결과 없음 안내 문구를 만듭니다.
    message.className = "search-feedback"; // 검색 안내에 맞는 스타일을 적용합니다.
    message.textContent = "검색 결과가 없어요. 다른 도시나 지역 이름을 입력해 주세요."; // 다른 검색어를 사용할 방법을 안내합니다.
    elements.searchResults.append(message); // 검색 결과 영역에 안내 문구를 표시합니다.
    return; // 표시할 결과가 없어 함수를 마칩니다.
  } // 검색 결과 유무 검사를 마칩니다.
  places.forEach((place) => { // 각 장소를 사용자가 고를 수 있는 버튼으로 만듭니다.
    const resultButton = document.createElement("button"); // 선택 가능한 검색 결과 버튼을 만듭니다.
    resultButton.className = "search-result-button"; // 검색 결과 버튼 스타일을 적용합니다.
    resultButton.type = "button"; // 결과를 선택해도 검색 양식이 재전송되지 않게 합니다.
    const nameLabel = document.createElement("span"); // 장소 이름 요소를 만듭니다.
    nameLabel.className = "result-name"; // 장소 이름 강조 스타일을 적용합니다.
    nameLabel.textContent = place.name; // API가 반환한 장소 이름을 텍스트로 표시합니다.
    const regionLabel = document.createElement("span"); // 지역과 국가 요소를 만듭니다.
    regionLabel.className = "result-region"; // 구분 정보를 보조 글자로 표시합니다.
    regionLabel.textContent = getSearchResultRegion(place); // 동일 이름의 장소를 구분하도록 지역과 국가를 표시합니다.
    resultButton.append(nameLabel, regionLabel); // 장소 이름과 구분 정보를 결과 버튼에 넣습니다.
    resultButton.addEventListener("click", () => { // 사용자가 결과를 선택하면 해당 장소 날씨를 불러옵니다.
      elements.searchResults.replaceChildren(); // 선택이 끝나면 검색 결과 목록을 정리합니다.
      elements.searchInput.value = place.name; // 입력창에 선택한 장소 이름을 남깁니다.
      void loadWeatherForPlace({ latitude: place.latitude, longitude: place.longitude, name: place.name, region: getSearchResultRegion(place), isCurrentLocation: false }); // 선택 장소의 좌표를 사용해 날씨를 조회합니다.
    }); // 결과 선택 이벤트를 등록합니다.
    elements.searchResults.append(resultButton); // 버튼을 결과 영역에 표시합니다.
  }); // 검색 결과 버튼 생성을 마칩니다.
} // 검색 결과 표시 함수를 마칩니다.
async function searchPlaces(searchTerm) { // 사용자가 입력한 장소 이름으로 위치 후보를 검색합니다.
  const searchId = ++appState.activeSearchId; // 검색 요청을 식별해 이전 결과와 구분합니다.
  elements.searchButton.disabled = true; // 중복 검색으로 결과가 섞이지 않도록 검색 버튼을 잠시 비활성화합니다.
  elements.searchResults.replaceChildren(); // 이전 결과를 지웁니다.
  const feedback = document.createElement("p"); // 검색 중임을 알리는 문구를 만듭니다.
  feedback.className = "search-feedback"; // 검색 안내 문구 스타일을 적용합니다.
  feedback.textContent = "장소를 검색하고 있어요."; // 진행 중인 검색을 사용자에게 알립니다.
  elements.searchResults.append(feedback); // 검색 중 상태를 표시합니다.
  try { // 네트워크 실패와 검색 응답 오류를 구분해 안내합니다.
    const resultLists = await Promise.all(createSearchNames(searchTerm).map(fetchPlaces)); // 입력한 이름과 정식 이름들로 동시에 검색합니다.
    const allPlaces = resultLists.flat(); // 여러 검색 결과를 한 목록으로 합칩니다.
    const uniquePlaces = allPlaces.filter((place, index) => allPlaces.findIndex((other) => other.id === place.id) === index); // 같은 장소가 두 번 나오지 않게 합니다.
    uniquePlaces.sort((first, second) => (second.population || 0) - (first.population || 0)); // 인구가 많은 큰 도시를 위에 놓습니다.
    if (searchId !== appState.activeSearchId) return; // 새로운 검색이 시작되었으면 이전 결과를 무시합니다.
    renderSearchResults(uniquePlaces.slice(0, 6)); // 장소 후보를 최대 6개까지 표시하거나 결과 없음 안내를 표시합니다.
  } catch (error) { // 연결 또는 검색 요청 오류를 표시합니다.
    if (searchId !== appState.activeSearchId) return; // 오래된 요청의 오류가 최근 결과를 지우지 않게 합니다.
    elements.searchResults.replaceChildren(); // 검색 중 안내를 제거합니다.
    const errorMessage = document.createElement("p"); // 오류 상태 안내 문구를 만듭니다.
    errorMessage.className = "search-feedback"; // 오류 안내에 검색 문구 스타일을 적용합니다.
    errorMessage.dataset.kind = "error"; // 오류 안내에 명확한 색상을 적용합니다.
    errorMessage.textContent = "장소를 검색하지 못했어요. 인터넷 연결을 확인하고 다시 검색해 주세요."; // 오류 원인과 재시도 방법을 알려 줍니다.
    elements.searchResults.append(errorMessage); // 검색 결과 위치에 오류 안내를 표시합니다.
    console.error("장소를 검색하지 못했습니다.", error); // 개발자가 검색 문제를 진단할 수 있도록 기록합니다.
  } finally { // 성공 또는 실패에 관계없이 검색 버튼 상태를 정리합니다.
    if (searchId === appState.activeSearchId) elements.searchButton.disabled = false; // 최신 검색이 끝났을 때 버튼을 다시 사용할 수 있게 합니다.
  } // 검색 버튼 상태 복구를 마칩니다.
} // 장소 검색 함수를 마칩니다.
elements.searchForm.addEventListener("submit", (event) => { // 입력한 장소를 검색하도록 양식 제출을 처리합니다.
  event.preventDefault(); // 브라우저가 페이지를 새로고침하지 않도록 막습니다.
  const searchTerm = elements.searchInput.value.trim(); // 앞뒤 공백을 제거한 검색어를 준비합니다.
  if (!searchTerm) { // 검색어가 비어 있는 경우 검색 요청을 보내지 않습니다.
    elements.searchInput.focus(); // 사용자가 검색어를 바로 입력하도록 입력창을 선택합니다.
    return; // 빈 검색어 처리를 마칩니다.
  } // 빈 검색어 검사를 마칩니다.
  void searchPlaces(searchTerm); // 장소 후보 검색을 시작합니다.
}); // 검색 양식 이벤트 등록을 마칩니다.
elements.currentLocationButton.addEventListener("click", () => { // 현재 위치로 돌아가기 버튼을 처리합니다.
  if (!appState.currentCoordinates) { // 아직 위치를 확인하지 못한 경우를 처리합니다.
    requestCurrentLocation(); // 브라우저에 현재 위치 확인을 다시 요청합니다.
    return; // 현재 위치 권한 요청을 마칩니다.
  } // 저장된 현재 위치 검사 조건을 마칩니다.
  void loadWeatherForPlace({ ...appState.currentCoordinates, isCurrentLocation: true }); // 저장된 좌표와 처음 확인한 지역명으로 현재 위치 날씨를 다시 표시합니다. ('내 현재 위치, 경기도'처럼 섞이지 않게)
}); // 현재 위치 복귀 버튼 이벤트 등록을 마칩니다.
elements.quickPlaces.addEventListener("click", (event) => { // 자주 찾는 도시 버튼을 누르면 바로 그 도시 날씨를 봅니다.
  const button = event.target.closest("button"); // 누른 버튼을 찾습니다. (버튼 사이 빈 곳이면 없음)
  if (!button) return; // 버튼이 아니면 아무것도 하지 않습니다.
  elements.searchResults.replaceChildren(); // 열려 있던 검색 결과를 닫습니다.
  elements.searchInput.value = button.dataset.name; // 입력창에 도시 이름을 넣어 둡니다.
  void loadWeatherForPlace({ latitude: Number(button.dataset.lat), longitude: Number(button.dataset.lon), name: button.dataset.name, region: button.dataset.region, isCurrentLocation: false }); // 버튼에 적어 둔 좌표로 날씨를 불러옵니다.
}); // 자주 찾는 도시 버튼 이벤트 등록을 마칩니다.
// ===== 내 도시 저장(☆) =====
const MY_PLACES_KEY = "haru-my-places"; // 저장한 도시 목록을 기억하는 이름(localStorage)입니다.
function loadMyPlaces() { // 저장한 도시 목록을 읽습니다.
  try { const list = JSON.parse(localStorage.getItem(MY_PLACES_KEY)); return Array.isArray(list) ? list : []; } catch (error) { return []; } // 못 읽으면 빈 목록입니다.
} // 읽기 함수를 마칩니다.
function samePlace(a, b) { // 두 장소가 같은지(좌표가 거의 같은지) 확인합니다.
  return Math.abs(a.latitude - b.latitude) < 0.01 && Math.abs(a.longitude - b.longitude) < 0.01; // 1km 정도 안이면 같은 곳으로 봅니다.
} // 비교 함수를 마칩니다.
function isDefaultPlace(place) { // 원래 있던 도시 버튼(서울·수원 등)인지 확인합니다.
  return [...elements.quickPlaces.querySelectorAll("button:not(.mine)")].some((button) => samePlace(place, { latitude: Number(button.dataset.lat), longitude: Number(button.dataset.lon) })); // 좌표가 같은 기본 버튼이 있으면 true입니다.
} // 기본 도시 확인 함수를 마칩니다.
function renderMyPlaces() { // 저장한 도시를 도시 버튼 줄 맨 앞에 그립니다.
  elements.quickPlaces.querySelectorAll(".mine").forEach((button) => button.remove()); // 예전에 그린 내 도시 버튼을 지웁니다.
  loadMyPlaces().slice().reverse().forEach((place) => { // 저장한 순서대로 앞에 오게 거꾸로 하나씩
    const button = document.createElement("button"); // 버튼을 만듭니다.
    button.type = "button"; // 일반 버튼입니다.
    button.className = "mine"; // 내 도시 표시 class입니다.
    button.textContent = `★ ${place.name}`; // 별과 도시 이름입니다.
    Object.assign(button.dataset, { name: place.name, region: place.region || "", lat: String(place.latitude), lon: String(place.longitude) }); // 누르면 쓸 좌표와 이름입니다.
    elements.quickPlaces.prepend(button); // 맨 앞에 붙입니다.
  }); // 버튼 만들기를 마칩니다.
} // 내 도시 그리기 함수를 마칩니다.
function updatePlaceStar() { // ☆ 버튼을 지금 장소에 맞춥니다.
  const place = appState.shownPlace; // 지금 보는 장소입니다.
  const canSave = Boolean(place) && !isDefaultPlace(place); // 현재 위치나 기본 도시는 저장할 필요가 없어서 숨깁니다.
  elements.placeStar.hidden = !canSave; // 저장할 수 없으면 숨깁니다.
  if (!canSave) return; // 숨겼으면 그만둡니다.
  const saved = loadMyPlaces().some((item) => samePlace(item, place)); // 이미 저장했는지입니다.
  elements.placeStar.textContent = saved ? "★" : "☆"; // 저장했으면 꽉 찬 별입니다.
  elements.placeStar.classList.toggle("on", saved); // 색을 바꾸는 class입니다.
  elements.placeStar.setAttribute("aria-pressed", String(saved)); // 눌림 상태입니다.
  elements.placeStar.setAttribute("aria-label", saved ? "자주 찾는 도시에서 빼기" : "이 장소를 자주 찾는 도시에 저장"); // 버튼 설명입니다.
} // ☆ 버튼 함수를 마칩니다.
elements.placeStar.addEventListener("click", () => { // ☆ 버튼을 누르면
  const place = appState.shownPlace; // 지금 보는 장소입니다.
  if (!place) return; // 장소가 없으면 그만둡니다.
  const list = loadMyPlaces(); // 지금 목록입니다.
  const index = list.findIndex((item) => samePlace(item, place)); // 목록에서 몇 번째인지입니다.
  if (index >= 0) list.splice(index, 1); // 있으면 뺍니다.
  else list.unshift(place); // 없으면 맨 앞에 넣습니다.
  try { localStorage.setItem(MY_PLACES_KEY, JSON.stringify(list.slice(0, 8))); } catch (error) { /* 저장하지 못해도 화면은 그대로입니다. */ } // 8곳까지 저장합니다.
  renderMyPlaces(); // 도시 버튼을 다시 그립니다.
  updatePlaceStar(); // ☆ 모양을 바꿉니다.
  elements.quickPlaces.querySelectorAll("button").forEach((button) => button.classList.toggle("active", samePlace(place, { latitude: Number(button.dataset.lat), longitude: Number(button.dataset.lon) }))); // 지금 도시 버튼을 강조합니다.
}); // ☆ 버튼 이벤트를 마칩니다.
renderMyPlaces(); // 처음 열 때 저장한 도시 버튼을 그립니다.

requestCurrentLocation(); // 페이지에 처음 들어오면 현재 위치 날씨 확인을 시작합니다.
