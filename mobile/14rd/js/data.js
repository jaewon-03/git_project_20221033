// 경기 여행 가이드 - 데이터 파일입니다. 경기데이터드림 API를 부르고, 화면에서 쓰기 쉬운 모양으로 정리합니다.
// API 키는 js/config.js의 GG_API_KEY에 있습니다. (GitHub에는 올라가지 않는 파일)

const API_BASE = "https://openapi.gg.go.kr"; // 경기데이터드림 오픈API 기본 주소입니다.
const PAGE_SIZE = 1000; // 한 번에 받을 최대 개수입니다. (경기데이터드림 최대값)
const CACHE_MINUTES = 30; // 받은 데이터를 브라우저에 기억해 두는 시간(분)입니다.

const SIGUN_LIST = [ // 경기도 31개 시·군 이름입니다. (가나다순)
  "가평군", "고양시", "과천시", "광명시", "광주시", "구리시", "군포시", "김포시", // 1~8번째 시·군입니다.
  "남양주시", "동두천시", "부천시", "성남시", "수원시", "시흥시", "안산시", "안성시", // 9~16번째 시·군입니다.
  "안양시", "양주시", "양평군", "여주시", "연천군", "오산시", "용인시", "의왕시", // 17~24번째 시·군입니다.
  "의정부시", "이천시", "파주시", "평택시", "포천시", "하남시", "화성시" // 25~31번째 시·군입니다.
]; // 시·군 목록을 마칩니다.

const PLACE_GROUPS = { // 무장애 여행 정보의 큰 분류를 화면용 짧은 이름으로 바꾸는 표입니다.
  "인문(문화/예술/역사)": "문화·역사", // 긴 이름을 짧게 바꿉니다.
  "자연": "자연", // 그대로 씁니다.
  "레포츠": "레포츠", // 그대로 씁니다.
  "쇼핑": "쇼핑", // 그대로 씁니다.
  "음식": "음식", // 맛집 구역에서 씁니다.
  "숙박": "숙박" // 숙소 구역에서 씁니다.
}; // 분류 표를 마칩니다.

function hasApiKey() { // config.js가 있고 키가 들어 있는지 확인합니다.
  return typeof GG_API_KEY !== "undefined" && GG_API_KEY !== ""; // 키가 있으면 true입니다.
} // 키 확인 함수를 마칩니다.

function makeError(message, kind) { // 화면에 보여 줄 오류를 만듭니다.
  const error = new Error(message); // 오류 문구를 담습니다.
  error.kind = kind; // 오류 종류(key, network, api)를 붙입니다.
  return error; // 만든 오류를 돌려줍니다.
} // 오류 만들기 함수를 마칩니다.

async function callApi(service, page, extra) { // API 한 페이지를 불러옵니다. extra는 SIGUN_NM 같은 추가 조건입니다.
  const params = new URLSearchParams({ KEY: GG_API_KEY, Type: "json", pIndex: String(page), pSize: String(PAGE_SIZE), ...extra }); // 주소 뒤에 붙일 값들입니다.
  let response; // 서버 응답을 담을 변수입니다.
  try { // 인터넷 연결 오류를 잡습니다.
    response = await fetch(`${API_BASE}/${service}?${params}`); // API에 요청합니다.
  } catch (error) { // 연결 자체가 안 되면
    throw makeError("경기데이터드림에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.", "network"); // 연결 오류로 알립니다.
  } // 연결 확인을 마칩니다.
  if (!response.ok) throw makeError(`데이터 서버 오류 (${response.status})`, "api"); // 서버가 오류 번호를 주면 알립니다.
  const data = await response.json(); // 받은 JSON 글자를 객체로 바꿉니다.
  if (data.RESULT) { // 결과가 목록이 아니라 안내 문구만 오면 (키 오류, 결과 없음 등)
    if (data.RESULT.CODE === "INFO-200") return { rows: [], total: 0 }; // "데이터 없음"은 빈 목록으로 돌려줍니다.
    const isKeyError = /ERROR-29|ERROR-30|INFO-100/.test(data.RESULT.CODE); // 인증키 관련 오류인지 확인합니다.
    throw makeError(isKeyError ? "인증키가 올바르지 않아요. js/config.js의 키를 확인해 주세요." : data.RESULT.MESSAGE, isKeyError ? "key" : "api"); // 알맞은 문구로 알립니다.
  } // 안내 문구 처리를 마칩니다.
  const body = data[service]; // 결과는 서비스 이름 아래에 들어 있습니다.
  const total = body[0].head[0].list_total_count; // 전체 개수입니다.
  const rows = body[1] ? body[1].row : []; // 실제 목록입니다.
  return { rows: rows, total: total }; // 목록과 전체 개수를 돌려줍니다.
} // API 호출 함수를 마칩니다.

async function loadAllRows(service, maxPages) { // 여러 페이지에 나뉜 데이터를 모두 모아 옵니다.
  const first = await callApi(service, 1, {}); // 첫 페이지를 받습니다.
  const pageCount = Math.min(Math.ceil(first.total / PAGE_SIZE), maxPages || 5); // 받아야 할 페이지 수입니다. (너무 많지 않게 최대값을 둡니다)
  const others = []; // 나머지 페이지 요청을 담습니다.
  for (let page = 2; page <= pageCount; page += 1) others.push(callApi(service, page, {})); // 2페이지부터 동시에 요청합니다.
  const results = await Promise.all(others); // 모든 요청이 끝날 때까지 기다립니다.
  return results.reduce((all, result) => all.concat(result.rows), first.rows); // 모든 페이지 목록을 하나로 합칩니다.
} // 모든 페이지 불러오기 함수를 마칩니다.

function readCache(name) { // 브라우저에 기억해 둔 데이터를 꺼냅니다.
  try { // 저장소를 못 쓰는 환경(사생활 보호 모드 등)에 대비합니다.
    const saved = JSON.parse(sessionStorage.getItem(`gg-tour-${name}`)); // 저장한 글자를 객체로 바꿉니다.
    if (saved && Date.now() - saved.time < CACHE_MINUTES * 60 * 1000) return saved.items; // 기억한 지 30분이 안 됐으면 그대로 씁니다.
  } catch (error) { // 꺼내다 문제가 생기면
    return null; // 기억한 데이터가 없는 것으로 봅니다.
  } // 저장소 확인을 마칩니다.
  return null; // 기억한 데이터가 없거나 오래됐습니다.
} // 기억 꺼내기 함수를 마칩니다.

function writeCache(name, items) { // 정리한 데이터를 브라우저에 기억해 둡니다.
  try { // 저장 공간이 모자라도 페이지는 계속 동작하게 합니다.
    sessionStorage.setItem(`gg-tour-${name}`, JSON.stringify({ time: Date.now(), items: items })); // 시간과 함께 저장합니다.
  } catch (error) { // 저장하지 못하면
    // 다음에 다시 불러오면 되므로 그냥 넘어갑니다.
  } // 저장을 마칩니다.
} // 기억해 두기 함수를 마칩니다.

async function loadWithCache(name, loader) { // 기억한 데이터가 있으면 쓰고, 없으면 새로 불러와 기억합니다.
  const cached = readCache(name); // 먼저 기억한 데이터를 찾아봅니다.
  if (cached) return cached; // 있으면 바로 돌려줍니다.
  const items = await loader(); // 없으면 API에서 새로 불러옵니다.
  writeCache(name, items); // 다음을 위해 기억해 둡니다.
  return items; // 정리한 목록을 돌려줍니다.
} // 기억 사용 함수를 마칩니다.

function toNumber(value) { // 좌표 같은 값을 숫자로 바꿉니다.
  const number = Number(value); // 숫자로 바꿔 봅니다.
  return Number.isFinite(number) && number !== 0 ? number : null; // 정상 숫자가 아니면 null입니다.
} // 숫자 바꾸기 함수를 마칩니다.

function cleanText(value) { // 빈칸·"-" 같은 의미 없는 값을 정리합니다.
  const text = String(value ?? "").trim(); // 글자로 바꾸고 앞뒤 빈칸을 지웁니다.
  return text === "-" || text === "null" ? "" : text; // 의미 없는 값은 빈 글자로 바꿉니다.
} // 글자 정리 함수를 마칩니다.

function toHttps(url) { // http 주소를 https로 바꿉니다. (https 사이트에서 사진이 막히지 않게)
  const text = cleanText(url); // 먼저 정리합니다.
  return text.startsWith("http://") ? `https://${text.slice(7)}` : text; // http://로 시작하면 https://로 바꿉니다.
} // https 바꾸기 함수를 마칩니다.

function toLink(url) { // 홈페이지 주소를 누를 수 있는 링크 주소로 바꿉니다.
  const text = cleanText(url).split(/[\s+]/)[0]; // 주소가 여러 개 붙어 있으면 첫 번째만 씁니다.
  if (!text || !/[a-z0-9-]+\.[a-z]{2,}/i.test(text)) return ""; // 주소 모양이 아니면(예: "제작중") 링크를 만들지 않습니다.
  return /^https?:\/\//i.test(text) ? text : `https://${text.replace(/^https?:\/*/i, "")}`; // 앞에 http가 없으면 붙여 줍니다.
} // 링크 바꾸기 함수를 마칩니다.

function findSigun(text) { // 주소 글자에서 시·군 이름을 찾습니다.
  const address = cleanText(text); // 주소를 정리합니다.
  return SIGUN_LIST.find((sigun) => address.includes(sigun)) || ""; // 처음 맞는 시·군을 돌려줍니다.
} // 시·군 찾기 함수를 마칩니다.

const VENUE_SIGUN = { // 이름에 시·군이 없는 경기도 대표 문화시설과 그 위치입니다.
  "경기도미술관": "안산시", "경기창작캠퍼스": "안산시", "경기도박물관": "용인시", "경기도어린이박물관": "용인시", // 안산·용인의 도립 시설입니다.
  "백남준아트센터": "용인시", "실학박물관": "남양주시", "한강뮤지엄": "남양주시", "남한산성": "광주시", // 용인·남양주·광주의 시설입니다.
  "전곡선사박물관": "연천군", "경기아트센터": "수원시", "경기상상캠퍼스": "수원시", "경기북부어린이박물관": "동두천시" // 연천·수원·동두천의 시설입니다.
}; // 문화시설 위치 표를 마칩니다.

function guessSigun(texts) { // 주소가 없는 행사에서 기관·제목 글자로 시·군을 짐작합니다.
  const joined = texts.map(cleanText).join(" "); // 여러 글자를 하나로 합칩니다.
  const venue = Object.keys(VENUE_SIGUN).find((name) => joined.replace(/\s/g, "").includes(name)); // 띄어쓰기를 빼고 대표 문화시설 이름이 있는지 찾습니다.
  if (venue) return VENUE_SIGUN[venue]; // 있으면 그 시설의 시·군입니다.
  const full = findSigun(joined); // 먼저 "성남시"처럼 전체 이름을 찾습니다.
  if (full) return full; // 있으면 바로 돌려줍니다.
  const cleaned = joined.replace(/수원화성/g, "수원").replace(/광주광역시|고양이/g, ""); // "수원화성"의 "화성", 광주광역시, "고양이"는 헷갈리지 않게 미리 바꿉니다.
  return SIGUN_LIST.find((sigun) => cleaned.includes(sigun.slice(0, -1))) || ""; // "성남문화재단"처럼 짧은 이름(성남)이 있으면 그 시·군입니다.
} // 시·군 짐작 함수를 마칩니다.

function toDate(value) { // "20261218" 같은 글자를 날짜로 바꿉니다.
  const text = cleanText(value).replace(/\D/g, ""); // 숫자만 남깁니다.
  if (text.length < 8) return null; // 8자리가 아니면 날짜가 아닙니다.
  return new Date(Number(text.slice(0, 4)), Number(text.slice(4, 6)) - 1, Number(text.slice(6, 8))); // 연·월·일로 날짜를 만듭니다.
} // 날짜 바꾸기 함수를 마칩니다.

function isOpenBusiness(state) { // 영업 상태 글자가 "영업 중"인지 확인합니다.
  const text = cleanText(state); // 상태 글자를 정리합니다.
  return /영업|운영|정상/.test(text) && !/폐업|취소|말소|휴업/.test(text); // 영업·운영·정상이고 폐업·취소가 아니면 true입니다.
} // 영업 확인 함수를 마칩니다.

function addressOf(row) { // 도로명 주소가 있으면 도로명, 없으면 지번 주소를 씁니다.
  return cleanText(row.REFINE_ROADNM_ADDR) || cleanText(row.REFINE_LOTNO_ADDR); // 둘 중 있는 주소를 돌려줍니다.
} // 주소 고르기 함수를 마칩니다.

function basePlace(row, id) { // 여러 데이터에 공통인 위치 정보를 만듭니다.
  const address = addressOf(row); // 주소입니다.
  return { // 공통 정보를 돌려줍니다.
    id: id, // 상세 창을 열 때 찾을 고유 번호입니다.
    address: address, // 주소입니다.
    sigun: cleanText(row.SIGUN_NM) || findSigun(address), // 시·군 이름입니다. (없으면 주소에서 찾습니다)
    lat: toNumber(row.REFINE_WGS84_LAT), // 위도입니다.
    lng: toNumber(row.REFINE_WGS84_LOGT) // 경도입니다.
  }; // 공통 정보를 마칩니다.
} // 공통 위치 정보 함수를 마칩니다.

async function loadTourInfo() { // 경기도 무장애 여행 정보(사진 있는 관광지·음식점·숙소)를 불러옵니다.
  return loadWithCache("tourinfo", async () => { // 30분 동안 기억해 둡니다.
    const rows = await loadAllRows("NothgObstclTourInfo"); // 모든 페이지를 받습니다.
    return rows.map((row, index) => ({ // 화면용 모양으로 바꿉니다.
      ...basePlace(row, `tour-${index}`), // 위치 정보를 넣습니다.
      title: cleanText(row.CNTNTS_TITLE), // 장소 이름입니다.
      group: PLACE_GROUPS[row.LGCLAS_CD_NM] || "기타", // 큰 분류(짧은 이름)입니다.
      type: cleanText(row.MDCLASS_CD_NM), // 중간 분류(예: 휴양관광지)입니다.
      detail: cleanText(row.SMCLAS_CD_NM), // 작은 분류(예: 수목원)입니다.
      tel: cleanText(row.TELNO_INFO), // 전화번호입니다.
      image: toHttps(row.ORGINL_REPRSNT_IMAGE_COURS), // 큰 사진 주소입니다.
      thumb: toHttps(row.THUMB_REPRSNT_IMAGE_COURS), // 작은 사진 주소입니다.
      source: "경기도 무장애 여행 정보" // 데이터 출처입니다.
    })).filter((place) => place.title); // 이름이 없는 것은 뺍니다.
  }); // 기억 사용을 마칩니다.
} // 무장애 여행 정보 함수를 마칩니다.

function eventKey(title) { // 행사 이름을 비교하기 쉽게 바꿉니다. (연도·회차·띄어쓰기를 뺍니다)
  return String(title || "").replace(/20\d\d년?/g, "").replace(/제?\d+회/g, "").replace(/[^0-9a-zA-Z가-힣]/g, "").toLowerCase(); // 예: "2026년 제8회 운정호수공원 불꽃축제" → "운정호수공원불꽃축제"
} // 이름 바꾸기 함수를 마칩니다.

function datesOverlap(a, b) { // 두 행사의 기간이 겹치는지 확인합니다. (같은 해 같은 행사인지 보려고)
  const aBegin = toDate(a.begin) || toDate(a.end); // 첫 행사의 시작일입니다.
  const bBegin = toDate(b.begin) || toDate(b.end); // 둘째 행사의 시작일입니다.
  const aEnd = toDate(a.end); // 첫 행사의 종료일입니다.
  const bEnd = toDate(b.end); // 둘째 행사의 종료일입니다.
  return Boolean(aBegin && bBegin && aEnd && bEnd && aBegin <= bEnd && bBegin <= aEnd); // 기간이 하루라도 겹치면 true입니다.
} // 기간 확인 함수를 마칩니다.

function mergeSameEvents(festivals, events) { // 축제 자료와 행사 자료에 같이 올라온 행사를 하나로 합칩니다.
  const used = new Set(); // 축제에 합쳐서 따로 보여 주지 않을 행사 번호입니다.
  const result = festivals.map((festival) => { // 축제를 하나씩 봅니다.
    const key = eventKey(festival.title); // 비교용 이름입니다.
    const same = events.find((event) => !used.has(event.id) && key && eventKey(event.title) === key && datesOverlap(festival, event)); // 이름이 같고 기간이 겹치는 행사를 찾습니다.
    if (!same) return festival; // 없으면 그대로 둡니다.
    used.add(same.id); // 찾은 행사는 따로 보여 주지 않습니다.
    return { // 둘을 합친 행사입니다. (주소·좌표는 축제 자료, 사진·시간·요금은 행사 자료)
      ...festival, // 축제 자료를 바탕으로 합니다.
      image: festival.image || same.image, // 축제 자료에는 사진이 없어서 행사 자료의 포스터를 씁니다.
      time: festival.time || same.time, // 시간 안내입니다.
      fee: festival.fee || same.fee, // 요금 안내입니다.
      link: festival.link || same.link, // 자세히 보기 주소입니다.
      sigun: festival.sigun || same.sigun, // 시·군입니다.
      source: `${festival.source} · ${same.source}` // 두 출처를 같이 적습니다.
    }; // 합친 행사를 마칩니다.
  }); // 축제 보기를 마칩니다.
  return result.concat(events.filter((event) => !used.has(event.id))); // 합치지 않은 행사를 뒤에 붙입니다.
} // 행사 합치기 함수를 마칩니다.

async function loadEvents() { // 축제(문화축제 현황)와 공연·전시·행사(문화 행사 현황)를 합쳐서 불러옵니다.
  return loadWithCache("events-v4", async () => { // 30분 동안 기억해 둡니다.
    const [festivalResult, eventResult] = await Promise.all([ // 두 API를 동시에 부릅니다.
      callApi("CultureFestival", 1, {}), // 문화축제 현황입니다. (전체 200건 정도라 한 페이지면 충분)
      callApi("GGCULTUREVENTSTUS", 1, {}) // 문화 행사 현황입니다. (최신 글이 첫 페이지에 있어서 한 페이지만 받습니다)
    ]); // 동시 요청을 마칩니다.
    const festivals = festivalResult.rows.map((row, index) => ({ // 축제를 화면용 모양으로 바꿉니다.
      ...basePlace(row, `festival-${index}`), // 위치 정보를 넣습니다.
      title: cleanText(row.FASTVL_NM), // 축제 이름입니다.
      category: "축제", // 종류입니다.
      begin: cleanText(row.FASTVL_BEGIN_DE), // 시작일입니다.
      end: cleanText(row.FASTVL_END_DE), // 종료일입니다.
      place: cleanText(row.OPENMEET_PLC), // 열리는 곳입니다.
      host: cleanText(row.PROMOTER_INST_NM) || cleanText(row.MNGT_INST_NM), // 주최 기관입니다.
      summary: cleanText(row.FASTVL_CONT), // 축제 내용입니다.
      tel: cleanText(row.MNGT_INST_TELNO), // 문의 전화입니다.
      link: toLink(row.HMPG_ADDR), // 홈페이지입니다.
      image: "", // 축제 데이터에는 사진이 없습니다.
      source: "문화축제 현황(제공표준)" // 데이터 출처입니다.
    })); // 축제 바꾸기를 마칩니다.
    const events = eventResult.rows.map((row, index) => ({ // 공연·전시·행사를 화면용 모양으로 바꿉니다.
      id: `event-${index}`, // 고유 번호입니다.
      title: cleanText(row.TITLE), // 행사 이름입니다.
      category: cleanText(row.CATEGORY_NM) || "행사", // 종류(공연, 전시, 행사, 교육)입니다.
      begin: cleanText(row.BEGIN_DE), // 시작일입니다.
      end: cleanText(row.END_DE) || cleanText(row.BEGIN_DE), // 종료일입니다. (없으면 시작일과 같다고 봅니다)
      place: cleanText(row.HOST_INST_NM) || cleanText(row.INST_NM), // 주최·장소입니다.
      host: cleanText(row.INST_NM), // 정보를 올린 기관입니다.
      time: cleanText(row.EVENT_TM_INFO), // 시간 안내입니다.
      fee: cleanText(row.PARTCPT_EXPN_INFO), // 요금 안내입니다.
      tel: cleanText(row.TELNO_INFO), // 문의 전화입니다.
      link: toLink(row.HMPG_URL) || toLink(row.URL), // 자세히 보기 주소입니다.
      image: toHttps(row.IMAGE_URL), // 포스터 사진입니다.
      sigun: guessSigun([row.HOST_INST_NM, row.INST_NM, row.TITLE]), // 주최 기관·올린 기관·제목 순서로 시·군 이름을 찾아 둡니다.
      address: "", // 주소는 없습니다.
      lat: null, // 좌표가 없습니다.
      lng: null, // 좌표가 없습니다.
      source: "경기도 문화 행사 현황" // 데이터 출처입니다.
    })); // 행사 바꾸기를 마칩니다.
    const merged = mergeSameEvents(festivals, events); // 두 자료에 같이 있는 행사를 하나로 합칩니다.
    return merged.filter((item) => item.title && toDate(item.end)); // 이름과 날짜가 있는 것만 돌려줍니다.
  }); // 기억 사용을 마칩니다.
} // 축제·행사 함수를 마칩니다.

async function loadStays() { // 숙소(관광펜션, 한옥체험, 캠핑장)를 불러옵니다.
  return loadWithCache("stays", async () => { // 30분 동안 기억해 둡니다.
    const [pensions, hanoks, camps] = await Promise.all([ // 세 API를 동시에 부릅니다.
      loadAllRows("TourismPension"), // 관광 펜션업체 현황입니다.
      loadAllRows("Korhouexprn"), // 한옥체험업 현황입니다.
      loadAllRows("CAMPGRD") // 야영(캠핑)장 시설 현황입니다.
    ]); // 동시 요청을 마칩니다.
    const pensionItems = pensions.filter((row) => isOpenBusiness(row.BSN_STATE_NM)).map((row, index) => ({ // 영업 중인 펜션만 바꿉니다.
      ...basePlace(row, `pension-${index}`), // 위치 정보를 넣습니다.
      title: cleanText(row.BIZPLC_NM), // 펜션 이름입니다.
      kind: "펜션", // 종류입니다.
      tel: cleanText(row.LOCPLC_FACLT_TELNO), // 전화번호입니다.
      info: cleanText(row.ENG_CMPNM_NM) ? `영문 이름: ${cleanText(row.ENG_CMPNM_NM)}` : "", // 추가 정보입니다.
      source: "관광 펜션업체 현황" // 데이터 출처입니다.
    })); // 펜션 바꾸기를 마칩니다.
    const hanokItems = hanoks.filter((row) => isOpenBusiness(row.BSN_STATE_NM)).map((row, index) => ({ // 영업 중인 한옥만 바꿉니다.
      ...basePlace(row, `hanok-${index}`), // 위치 정보를 넣습니다.
      title: cleanText(row.BIZPLC_NM), // 한옥 이름입니다.
      kind: "한옥", // 종류입니다.
      tel: cleanText(row.LOCPLC_FACLT_TELNO), // 전화번호입니다.
      info: row.ROOM_CNT ? `객실 ${row.ROOM_CNT}개` : "", // 객실 수입니다.
      source: "한옥체험업 현황" // 데이터 출처입니다.
    })); // 한옥 바꾸기를 마칩니다.
    const campItems = camps.map((row, index) => ({ // 캠핑장을 바꿉니다.
      ...basePlace(row, `camp-${index}`), // 위치 정보를 넣습니다.
      title: cleanText(row.FACLT_NM), // 캠핑장 이름입니다.
      kind: "캠핑", // 종류입니다.
      tel: cleanText(row.FACLT_TELNO) || cleanText(row.MANAGE_INST_TELNO), // 전화번호입니다. (없으면 관리 기관 번호)
      fee: cleanText(row.CHRG_INFO), // 요금입니다.
      time: cleanText(row.OPERT_TM_INFO), // 운영 시간입니다.
      info: [cleanText(row.FACLT_DIV_NM), row.ACEPTNC_POSBL_PSN_CNT ? `최대 ${row.ACEPTNC_POSBL_PSN_CNT}명` : "", cleanText(row.CONVNCE_FACLT_INFO)].filter(Boolean).join(" · "), // 종류·인원·편의시설입니다.
      source: "야영(캠핑)장 시설 현황" // 데이터 출처입니다.
    })); // 캠핑장 바꾸기를 마칩니다.
    return pensionItems.concat(hanokItems, campItems).filter((item) => item.title); // 모두 합쳐서 돌려줍니다.
  }); // 기억 사용을 마칩니다.
} // 숙소 함수를 마칩니다.

async function loadTours() { // 시군별 시티투어 코스를 불러옵니다.
  return loadWithCache("tours", async () => { // 30분 동안 기억해 둡니다.
    const rows = await loadAllRows("SiGunCityTourOperationStaus"); // 모든 코스를 받습니다.
    return rows.map((row, index) => ({ // 화면용 모양으로 바꿉니다.
      id: `tour-course-${index}`, // 고유 번호입니다.
      sigun: cleanText(row.SIGUN_NM), // 운영하는 시·군입니다.
      title: cleanText(row.CITYTOUR_COURSE_NM), // 코스 이름입니다.
      days: cleanText(row.CITYTOUR_OPERATE_DE_INFO), // 운행일입니다.
      boarding: cleanText(row.CITYTOUR_BRDNG_PLC), // 타는 곳입니다.
      fee: cleanText(row.USE_CHRG), // 요금입니다.
      tel: cleanText(row.CONTCT_NO), // 문의 전화입니다.
      link: toLink(row.HMPG_ADDR), // 홈페이지(예약)입니다.
      stops: cleanText(row.OPERATE_COURSE_INFO).split(/\s*(?:→|->|-)\s*/).map(cleanText).filter(Boolean) // 코스를 → 기준으로 나눠 목록으로 만듭니다.
    })).filter((tour) => tour.title); // 이름이 없는 것은 뺍니다.
  }); // 기억 사용을 마칩니다.
} // 시티투어 함수를 마칩니다.

async function loadRestaurants() { // 경기도 지정 관광식당을 불러옵니다.
  return loadWithCache("restaurants", async () => { // 30분 동안 기억해 둡니다.
    const rows = await loadAllRows("TourismRestaurant"); // 모든 관광식당을 받습니다.
    return rows.filter((row) => isOpenBusiness(row.BSN_STATE_NM)).map((row, index) => ({ // 영업 중인 곳만 바꿉니다.
      ...basePlace(row, `restaurant-${index}`), // 위치 정보를 넣습니다.
      title: cleanText(row.BIZPLC_NM), // 식당 이름입니다.
      group: "음식", // 분류입니다.
      type: "관광식당", // 지정 종류입니다.
      detail: "경기도 지정 관광식당", // 설명입니다.
      tel: cleanText(row.LOCPLC_FACLT_TELNO), // 전화번호입니다.
      image: "", // 사진은 없습니다.
      thumb: "", // 사진은 없습니다.
      source: "관광식당 현황" // 데이터 출처입니다.
    })).filter((item) => item.title); // 이름이 없는 것은 뺍니다.
  }); // 기억 사용을 마칩니다.
} // 관광식당 함수를 마칩니다.

const TOUR_API_BASE = "https://apis.data.go.kr/B551011"; // 한국관광공사 API(공공데이터포털) 기본 주소입니다.
const GG_CAMP_CENTER = { lat: 37.55, lng: 127.15, radius: 80000 }; // 고캠핑에서 경기도 캠핑장을 모을 원(가운데 좌표, 반지름 80km)입니다.

function hasTourKey() { // 한국관광공사 키가 config.js에 있는지 확인합니다.
  return typeof TOUR_API_KEY !== "undefined" && TOUR_API_KEY !== ""; // 키가 있으면 true입니다. (없어도 페이지는 동작하고 사진만 빠집니다)
} // 관광공사 키 확인 함수를 마칩니다.

async function callTourApi(path, extra) { // 한국관광공사 API를 부르고 목록(item 배열)을 돌려줍니다.
  const params = new URLSearchParams({ serviceKey: TOUR_API_KEY, MobileOS: "ETC", MobileApp: "GGTourGuide", _type: "json", ...extra }); // 필수 값(키, 기기 종류, 앱 이름, JSON)과 추가 조건입니다.
  const response = await fetch(`${TOUR_API_BASE}/${path}?${params}`); // API에 요청합니다.
  const data = await response.json(); // JSON을 객체로 바꿉니다.
  if (data.OpenAPI_ServiceResponse) throw makeError("한국관광공사 인증키를 확인해 주세요.", "tourkey"); // 키 오류는 이 모양으로 옵니다.
  if (!data.response || data.response.header.resultCode !== "0000") throw makeError("한국관광공사 데이터를 불러오지 못했어요.", "api"); // 그 밖의 오류입니다.
  const items = data.response.body.items; // 목록 부분입니다.
  return items && items.item ? [].concat(items.item) : []; // 결과가 1개면 배열이 아닐 수 있어서 배열로 맞춥니다.
} // 관광공사 API 호출 함수를 마칩니다.

function stayKindFromCode(code) { // 관광공사 숙박 분류 코드(lclsSystm3)를 화면의 숙소 종류로 바꿉니다.
  if (/^AC0302/.test(code)) return "한옥"; // AC0302는 한옥입니다.
  if (/^AC03/.test(code)) return "펜션"; // 나머지 AC03은 펜션·풀빌라입니다.
  if (/^AC05/.test(code)) return "캠핑"; // AC05는 캠핑·글램핑입니다.
  if (/^(AC01|AC02|AC04|VE05)/.test(code)) return "호텔·리조트"; // 호텔·콘도·모텔·리조트입니다.
  return "기타"; // 게스트하우스·유스호스텔 등입니다.
} // 숙소 종류 바꾸기 함수를 마칩니다.

async function loadTourStays() { // 한국관광공사 국문 관광정보에서 경기도 숙소(사진 있음)를 불러옵니다.
  return loadWithCache("tourstays", async () => { // 30분 동안 기억해 둡니다.
    const items = await callTourApi("KorService2/searchStay2", { lDongRegnCd: "41", numOfRows: "1000", pageNo: "1" }); // 41은 경기도 법정동 코드입니다.
    return items.map((item, index) => ({ // 화면용 모양으로 바꿉니다.
      id: `kto-stay-${index}`, // 고유 번호입니다.
      title: cleanText(item.title), // 숙소 이름입니다.
      kind: stayKindFromCode(item.lclsSystm3), // 숙소 종류입니다.
      address: cleanText(item.addr1), // 주소입니다.
      sigun: findSigun(item.addr1), // 주소에서 시·군을 찾습니다.
      lat: toNumber(item.mapy), // 위도입니다. (mapy가 위도)
      lng: toNumber(item.mapx), // 경도입니다. (mapx가 경도)
      tel: cleanText(item.tel), // 전화번호입니다.
      image: toHttps(item.firstimage), // 큰 사진입니다.
      thumb: toHttps(item.firstimage2) || toHttps(item.firstimage), // 작은 사진입니다.
      source: "한국관광공사 국문 관광정보", // 데이터 출처입니다.
      provider: "한국관광공사" // 제공 기관입니다.
    })).filter((stay) => stay.title); // 이름이 없는 것은 뺍니다.
  }); // 기억 사용을 마칩니다.
} // 관광공사 숙소 함수를 마칩니다.

async function loadCamps() { // 고캠핑에서 경기도 캠핑장(사진·소개·예약 주소)을 불러옵니다.
  return loadWithCache("gocamping", async () => { // 30분 동안 기억해 둡니다. (원본이 커서 꼭 필요한 값만 남깁니다)
    const items = await callTourApi("GoCamping/locationBasedList", { mapX: String(GG_CAMP_CENTER.lng), mapY: String(GG_CAMP_CENTER.lat), radius: String(GG_CAMP_CENTER.radius), numOfRows: "3000", pageNo: "1" }); // 경기도 가운데에서 80km 안의 캠핑장입니다.
    return items.filter((item) => item.doNm === "경기도").map((item, index) => ({ // 경기도만 남겨 화면용 모양으로 바꿉니다.
      id: `gocamp-${index}`, // 고유 번호입니다.
      title: cleanText(item.facltNm), // 캠핑장 이름입니다.
      kind: "캠핑", // 종류입니다.
      address: cleanText(item.addr1), // 주소입니다.
      sigun: cleanText(item.sigunguNm) || findSigun(item.addr1), // 시·군입니다.
      lat: toNumber(item.mapY), // 위도입니다.
      lng: toNumber(item.mapX), // 경도입니다.
      tel: cleanText(item.tel), // 전화번호입니다.
      summary: cleanText(item.lineIntro), // 한 줄 소개입니다.
      info: [cleanText(item.induty), cleanText(item.sbrsCl)].filter(Boolean).join(" · "), // 업종(일반야영장, 글램핑 등)과 부대시설입니다.
      link: toLink(item.resveUrl) || toLink(item.homepage), // 예약 또는 홈페이지 주소입니다.
      image: toHttps(item.firstImageUrl), // 대표 사진입니다.
      thumb: toHttps(item.firstImageUrl), // 카드에도 같은 사진을 씁니다.
      source: "한국관광공사 고캠핑", // 데이터 출처입니다.
      provider: "한국관광공사" // 제공 기관입니다.
    })).filter((camp) => camp.title); // 이름이 없는 것은 뺍니다.
  }); // 기억 사용을 마칩니다.
} // 고캠핑 함수를 마칩니다.

const PHOTO_CACHE_DAYS = 7; // 이름으로 찾은 사진을 브라우저에 기억해 두는 날수입니다.
const photoRequests = new Map(); // 같은 이름을 동시에 두 번 찾지 않게, 진행 중인 검색을 담아 둡니다.

async function findPhotosByName(title) { // 관광공사에서 이름이 똑같은 장소 목록(사진·관광공사 번호)을 찾습니다. (사진이 없을 때, 상세 창을 열 때 부릅니다)
  const cacheKey = `gg-tour-photo3-${title}`; // 장소마다 찾은 결과를 기억할 이름입니다. (관광공사 번호를 함께 담으면서 이름을 바꿨습니다)
  try { // 저장소를 못 쓰는 환경에 대비합니다.
    const saved = JSON.parse(localStorage.getItem(cacheKey)); // 전에 찾은 결과입니다.
    if (saved && Date.now() - saved.time < PHOTO_CACHE_DAYS * 86400000) return saved.list; // 7일이 안 지났으면 그대로 씁니다. (API를 아끼려고)
  } catch (error) { /* 기억한 값이 없는 것으로 봅니다. */ } // 기억 확인을 마칩니다.
  if (photoRequests.has(title)) return photoRequests.get(title); // 이미 찾는 중이면 그 결과를 같이 기다립니다.
  const plain = (text) => String(text || "").replace(/\([^)]*\)|\[[^\]]*\]/g, "").replace(/\s/g, ""); // 괄호 부분과 띄어쓰기를 빼고 비교합니다. (예: "국립수목원(광릉숲)" → "국립수목원")
  const keyword = title.replace(/\([^)]*\)|\[[^\]]*\]/g, "").trim() || title; // 검색어도 괄호 부분을 뺍니다.
  const request = callTourApi("KorService2/searchKeyword2", { keyword: keyword, numOfRows: "20", pageNo: "1" }).then((items) => { // 이름으로 검색합니다.
    const list = items.filter((item) => plain(item.title) === plain(title)).map((item) => ({ // 이름이 똑같은 것만 남깁니다. (사진이 없어도 소개·이용 안내를 보려고 남깁니다)
      contentId: item.contentid, // 관광공사 장소 번호입니다. (상세 정보를 부를 때 씁니다)
      contentTypeId: item.contenttypeid, // 관광공사 장소 종류 번호입니다. (12 관광지, 39 음식점 등)
      image: toHttps(item.firstimage), // 큰 사진입니다.
      thumb: toHttps(item.firstimage2) || toHttps(item.firstimage), // 작은 사진입니다.
      lat: toNumber(item.mapy), // 위도입니다. (같은 이름의 다른 장소를 거르려고)
      lng: toNumber(item.mapx) // 경도입니다.
    })); // 사진 목록을 마칩니다.
    try { localStorage.setItem(cacheKey, JSON.stringify({ time: Date.now(), list: list })); } catch (error) { /* 기억하지 못해도 괜찮습니다. */ } // 결과를 기억합니다.
    return list; // 사진 목록을 돌려줍니다.
  }).finally(() => photoRequests.delete(title)); // 검색이 끝나면 진행 중 목록에서 뺍니다.
  photoRequests.set(title, request); // 진행 중으로 표시합니다.
  return request; // 검색 결과(약속)를 돌려줍니다.
} // 이름으로 사진 찾기 함수를 마칩니다.

const KTO_TYPE_NAMES = { 12: "관광지", 14: "문화시설", 15: "축제·행사", 25: "여행 코스", 28: "레포츠", 32: "숙박", 38: "쇼핑", 39: "음식점" }; // 관광공사 장소 종류 번호를 이름으로 바꾸는 표입니다.

const KTO_INTRO_FIELDS = { // 장소 종류마다 "이용 안내"에서 보여 줄 값입니다. [그림, 이름, 데이터 칸 이름]
  12: [["🕒", "이용 시간", "usetime"], ["🚫", "쉬는 날", "restdate"], ["🅿️", "주차", "parking"], ["☎️", "문의", "infocenter"], ["🎒", "체험", "expguide"], ["👶", "유모차", "chkbabycarriage"], ["🐶", "반려동물", "chkpet"]], // 관광지입니다.
  14: [["🕒", "이용 시간", "usetimeculture"], ["🚫", "쉬는 날", "restdateculture"], ["💳", "요금", "usefee"], ["⏱️", "관람 시간", "spendtime"], ["🅿️", "주차", "parkingculture"], ["☎️", "문의", "infocenterculture"]], // 문화시설(박물관·미술관)입니다.
  15: [["🕒", "공연 시간", "playtime"], ["💳", "요금", "usetimefestival"], ["📍", "행사 장소", "eventplace"], ["⏱️", "관람 시간", "spendtimefestival"]], // 축제·행사입니다.
  28: [["🕒", "이용 시간", "usetimeleports"], ["🚫", "쉬는 날", "restdateleports"], ["💳", "요금", "usefeeleports"], ["🅿️", "주차", "parkingleports"], ["☎️", "문의", "infocenterleports"]], // 레포츠입니다.
  32: [["🔑", "입실", "checkintime"], ["🚪", "퇴실", "checkouttime"], ["🛏️", "객실 수", "roomcount"], ["🛎️", "부대시설", "subfacility"], ["🅿️", "주차", "parkinglodging"], ["☎️", "문의", "infocenterlodging"]], // 숙박입니다.
  38: [["🕒", "영업 시간", "opentime"], ["🚫", "쉬는 날", "restdateshopping"], ["🛍️", "파는 것", "saleitem"], ["🅿️", "주차", "parkingshopping"], ["☎️", "문의", "infocentershopping"]], // 쇼핑입니다.
  39: [["🕒", "영업 시간", "opentimefood"], ["🚫", "쉬는 날", "restdatefood"], ["⭐", "대표 메뉴", "firstmenu"], ["📋", "메뉴", "treatmenu"], ["🥡", "포장", "packing"], ["🅿️", "주차", "parkingfood"], ["☎️", "문의", "infocenterfood"]] // 음식점입니다.
}; // 이용 안내 표를 마칩니다.

const ktoRequests = new Map(); // 관광공사 상세 요청을 기억해 둡니다. (같은 장소 창을 다시 열면 다시 부르지 않게)

function cachedTourApi(path, extra) { // 관광공사 API를 부르되, 같은 요청은 한 번만 부릅니다.
  const key = `${path}?${new URLSearchParams(extra)}`; // 요청을 구분하는 이름입니다.
  if (!ktoRequests.has(key)) { // 처음 부르는 요청이면
    ktoRequests.set(key, callTourApi(path, extra).catch((error) => { ktoRequests.delete(key); throw error; })); // 부르고 기억합니다. (실패하면 다음에 다시 부를 수 있게 지웁니다)
  } // 처음 요청 처리를 마칩니다.
  return ktoRequests.get(key); // 기억한 요청(약속)을 돌려줍니다.
} // 기억하는 API 호출 함수를 마칩니다.

function plainText(html) { // 관광공사 글자에 섞인 HTML 태그(<br>, <a> 등)를 빼고 보통 글자로 바꿉니다.
  const withLines = String(html || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, ""); // 줄바꿈 태그는 줄바꿈으로, 나머지 태그는 지웁니다.
  const box = document.createElement("textarea"); // &amp; 같은 특수 글자를 풀려고 입력칸을 하나 만듭니다. (화면에는 넣지 않습니다)
  box.innerHTML = withLines; // 넣으면 특수 글자가 풀립니다. (textarea 안에서는 태그가 실행되지 않습니다)
  return box.value.replace(/\n{3,}/g, "\n\n").trim(); // 빈 줄이 너무 많으면 줄이고 앞뒤 빈칸을 뺍니다.
} // 태그 빼기 함수를 마칩니다.

function firstUrl(html) { // 홈페이지 칸(HTML)에서 첫 번째 인터넷 주소를 꺼냅니다.
  const match = String(html || "").match(/https?:\/\/[^\s"'<>]+/); // http로 시작하는 주소를 찾습니다.
  return match ? match[0] : ""; // 찾으면 주소, 없으면 빈 글자입니다.
} // 주소 꺼내기 함수를 마칩니다.

async function loadKtoDetail(contentId, contentTypeId) { // 관광공사에서 장소 소개·이용 안내·사진을 한꺼번에 불러옵니다.
  const [common, intro, images] = await Promise.all([ // 세 가지를 동시에 부릅니다.
    cachedTourApi("KorService2/detailCommon2", { contentId: contentId }).catch(() => []), // 소개·홈페이지입니다. (실패하면 빈 목록)
    cachedTourApi("KorService2/detailIntro2", { contentId: contentId, contentTypeId: contentTypeId }).catch(() => []), // 이용 시간·쉬는 날·주차 등입니다.
    cachedTourApi("KorService2/detailImage2", { contentId: contentId, imageYN: "Y" }).catch(() => []) // 사진 여러 장입니다.
  ]); // 동시 요청을 마칩니다.
  const info = common[0] || {}; // 소개 부분입니다.
  const extra = intro[0] || {}; // 이용 안내 부분입니다.
  const rows = (KTO_INTRO_FIELDS[contentTypeId] || []).map(([emoji, label, field]) => [emoji, label, plainText(extra[field])]) // 종류에 맞는 칸을 꺼냅니다.
    .filter(([, , value]) => value && value !== "0" && value !== "없음"); // 값이 비었거나 의미 없으면 뺍니다.
  return { // 화면에서 쓰기 좋은 모양으로 돌려줍니다.
    overview: plainText(info.overview), // 장소 소개 글입니다.
    homepage: firstUrl(info.homepage), // 홈페이지 주소입니다.
    tel: plainText(info.tel), // 전화번호입니다.
    rows: rows, // 이용 안내 줄들입니다.
    photos: images.map((photo) => ({ image: toHttps(photo.originimgurl), thumb: toHttps(photo.smallimageurl) || toHttps(photo.originimgurl) })).filter((photo) => photo.image).slice(0, 8) // 사진은 8장까지입니다.
  }; // 결과를 마칩니다.
} // 관광공사 상세 함수를 마칩니다.

async function loadNearbyKto(lat, lng, contentTypeId) { // 좌표 근처(5km 안)의 관광공사 장소를 가까운 순으로 불러옵니다.
  const items = await cachedTourApi("KorService2/locationBasedList2", { mapX: lng.toFixed(5), mapY: lat.toFixed(5), radius: "5000", arrange: "S", contentTypeId: String(contentTypeId), numOfRows: "12", pageNo: "1" }); // S는 사진 있는 곳만 거리순으로 받습니다.
  return items.map((item) => ({ // 화면용 모양으로 바꿉니다. (상세 창도 열 수 있게 다른 장소와 같은 모양)
    id: `kto-${item.contentid}`, // 고유 번호입니다.
    title: cleanText(item.title), // 장소 이름입니다.
    group: KTO_TYPE_NAMES[item.contenttypeid] || "관광지", // 종류 이름입니다.
    address: cleanText(item.addr1), // 주소입니다.
    sigun: findSigun(item.addr1), // 시·군입니다.
    lat: toNumber(item.mapy), // 위도입니다.
    lng: toNumber(item.mapx), // 경도입니다.
    tel: cleanText(item.tel), // 전화번호입니다.
    image: toHttps(item.firstimage), // 큰 사진입니다.
    thumb: toHttps(item.firstimage2) || toHttps(item.firstimage), // 작은 사진입니다.
    distance: Number(item.dist) || 0, // 기준 좌표에서 떨어진 거리(m)입니다.
    contentId: item.contentid, // 관광공사 장소 번호입니다.
    contentTypeId: item.contenttypeid, // 관광공사 장소 종류 번호입니다.
    source: "한국관광공사 국문 관광정보", // 데이터 출처입니다.
    provider: "한국관광공사" // 제공 기관입니다.
  })).filter((item) => item.title); // 이름이 없는 것은 뺍니다.
} // 근처 장소 함수를 마칩니다.

async function loadWeather(lat, lng) { // Open-Meteo에서 지금 날씨를 불러옵니다. (키가 필요 없습니다)
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code,wind_speed_10m&timezone=Asia%2FSeoul`; // 날씨 요청 주소입니다.
  const response = await fetch(url); // 날씨를 요청합니다.
  if (!response.ok) throw makeError("날씨를 불러오지 못했어요.", "api"); // 실패하면 알립니다.
  const data = await response.json(); // JSON을 객체로 바꿉니다.
  return data.current; // 지금 날씨 부분만 돌려줍니다.
} // 날씨 함수를 마칩니다.
