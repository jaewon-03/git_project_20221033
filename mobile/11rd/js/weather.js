"use strict"; // 예기치 않은 변수 사용을 엄격하게 검사합니다.
const WEATHER_API_URL = "https://api.open-meteo.com/v1/forecast"; // Open-Meteo 날씨 API 주소를 설정합니다.
const GEOCODING_API_URL = "https://geocoding-api.open-meteo.com/v1/search"; // Open-Meteo 장소 검색 API 주소를 설정합니다.
const REVERSE_GEOCODING_API_URL = "https://nominatim.openstreetmap.org/reverse"; // 현재 좌표의 지역명을 찾는 OpenStreetMap API 주소를 설정합니다.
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
  hourlyList: document.querySelector("#hourly-list") // 시간대별 예보 카드를 표시할 요소를 찾습니다.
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
    hourly: "temperature_2m,weather_code,is_day", // 시간별 기온과 날씨 상태, 낮/밤 여부를 요청합니다.
    daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset", // 오늘 대표 날씨와 최고·최저 기온, 일출·일몰을 요청합니다.
    forecast_days: "1", // 오늘 하루 예보만 요청합니다.
    timezone: "auto", // 선택한 장소의 현지 시간대를 사용합니다.
    temperature_unit: "celsius", // 한국 사용자에게 익숙한 섭씨 온도를 사용합니다.
    wind_speed_unit: "kmh" // 풍속을 시속 킬로미터 단위로 사용합니다.
  }).toString(); // URL 파라미터를 문자열로 변환합니다.
  return requestUrl; // 완성한 날씨 API 주소를 반환합니다.
} // 날씨 요청 주소 생성 함수를 마칩니다.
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
function renderWeather(data, placeName, isCurrentLocation) { // 날씨 응답을 화면의 현재 날씨와 예보 카드로 표시합니다.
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
  renderHourlyForecast(hourly, current.time); // 오늘 남은 시간의 시간별 예보 카드를 표시합니다.
  elements.weatherPanel.dataset.sky = currentWeather.sky; // 맑음·흐림·비·눈·밤에 맞게 대표 카드 배경색을 바꿉니다. (CSS의 data-sky)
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
  const currentHour = typeof currentTime === "string" ? Number(currentTime.slice(11, 13)) : -1; // 현지 시각에서 현재 시(hour)를 확인합니다.
  const forecastEntries = hourly.time.map((time, index) => ({ time, index })).filter((entry) => entry.time && entry.time.slice(0, 10) === hourly.time[0].slice(0, 10) && Number(entry.time.slice(11, 13)) >= currentHour); // 오늘 날짜이면서 현재 시각 이후인 항목만 시간 순서대로 선택합니다.
  if (!forecastEntries.length) { // 오늘 남은 시간에 표시할 항목이 없으면 안내합니다.
    const emptyMessage = document.createElement("p"); // 예보가 남아 있지 않다는 문구를 만듭니다.
    emptyMessage.className = "search-feedback"; // 예보 안내 문구의 스타일을 적용합니다.
    emptyMessage.textContent = "오늘 남은 시간의 시간대별 예보가 없습니다."; // 오늘의 남은 예보가 없음을 알립니다.
    elements.hourlyList.append(emptyMessage); // 시간별 목록 안에 안내를 표시합니다.
    return; // 표시할 항목이 없어 함수를 마칩니다.
  } // 시간별 예보 필터링 결과 검사를 마칩니다.
  forecastEntries.forEach(({ time, index }) => { // 남은 시간별 예보를 순서대로 카드로 만듭니다.
    const hourCard = document.createElement("article"); // 시간별 날씨 카드 요소를 만듭니다.
    hourCard.className = "hour-card"; // 시간별 카드 스타일을 적용합니다.
    const timeLabel = document.createElement("span"); // 시간 텍스트 요소를 만듭니다.
    timeLabel.className = "hour-time"; // 시간 표시 스타일을 적용합니다.
    timeLabel.textContent = Number(time.slice(11, 13)) === currentHour ? "지금" : `${time.slice(11, 13)}시`; // 현재 시각은 '지금', 이후는 시간 단위로 표시합니다.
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
    hourCard.append(timeLabel, iconLabel, descriptionLabel, temperatureLabel); // 시간과 날씨, 기온을 카드에 넣습니다.
    elements.hourlyList.append(hourCard); // 완성한 카드를 시간별 목록에 추가합니다.
  }); // 모든 시간별 예보 카드 생성을 마칩니다.
} // 시간별 예보 표시 함수를 마칩니다.
async function loadWeatherForPlace(place) { // 좌표와 장소 이름으로 날씨를 조회하고 화면을 갱신합니다.
  const requestId = ++appState.activeRequestId; // 이번 요청을 식별해 이전 요청과 구분합니다.
  const { latitude, longitude, name, region, isCurrentLocation, locationNameResolved = true } = place; // 장소의 이름과 좌표 정보를 꺼냅니다.
  const displayName = region ? `${name}, ${region}` : name; // 지역 구분 정보가 있으면 장소 이름 뒤에 붙입니다.
  elements.weatherPanel.setAttribute("aria-busy", "true"); // 날씨 조회가 진행 중임을 보조 기술에 알립니다.
  elements.emptyState.hidden = true; // 진행 중에는 빈 상태 안내 대신 상태 문구를 표시합니다.
  clearStatus(); // 이전 장소의 상태 안내를 지웁니다.
  showStatus(`${displayName} 날씨를 불러오고 있습니다.`); // 사용자가 진행 상태를 확인할 수 있게 합니다.
  try { // 네트워크 오류와 응답 오류를 분명한 안내로 처리합니다.
    const response = await fetch(createWeatherRequestUrl(latitude, longitude)); // 해당 장소의 날씨와 오늘 예보를 요청합니다.
    if (!response.ok) throw new Error(`날씨 요청 실패 (${response.status})`); // 서버가 오류 응답을 반환하면 예외를 발생시킵니다.
    const weatherData = await response.json(); // JSON 날씨 정보를 읽습니다.
    if (!validateWeatherResponse(weatherData)) throw new Error("날씨 응답에 필요한 정보가 없습니다."); // 불완전한 응답은 정상 데이터처럼 표시하지 않습니다.
    if (requestId !== appState.activeRequestId) return; // 더 최신 요청이 시작되었다면 이전 결과를 무시합니다.
    renderWeather(weatherData, displayName, isCurrentLocation); // 성공한 날씨 데이터를 화면에 표시합니다.
    if (isCurrentLocation && !locationNameResolved) { // 현재 위치의 지역명을 확인하지 못한 경우를 별도로 알립니다.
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
    showStatus(getLocationErrorMessage(null)); // 검색을 대안으로 안내합니다.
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
    showStatus(getLocationErrorMessage(error), "error", requestCurrentLocation); // 실패 이유와 다시 시도할 방법을 알려 줍니다.
  }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }); // 빠른 위치 확인과 12초 제한, 5분 캐시를 사용합니다.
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
requestCurrentLocation(); // 페이지에 처음 들어오면 현재 위치 날씨 확인을 시작합니다.
