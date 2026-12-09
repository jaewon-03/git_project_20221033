// 별빛무비 기능: 바닐라 자바스크립트만 사용합니다. (외부 라이브러리 없음, 찜한 영화만 이 브라우저에 저장)
// ----- 자료 기준 날짜 -----
const CHART_DATE_TEXT = "2026년 11월 16일 CGV 무비차트 기준 (예매율·관람 등급)"; // 무비차트 숫자를 가져온 날짜와 출처입니다.
const BOX_OFFICE_DATE_TEXT = "2026년 11월 15일(일) 기준 · 영화진흥위원회 통합전산망(KOBIS)"; // 박스오피스 숫자를 가져온 날짜와 출처입니다.
const RECENT_DATE_TEXT = "2026년 8월 16일 ~ 11월 15일 기간별 박스오피스 기준 · 영화진흥위원회(KOBIS), 관객 많은 순"; // 최근 개봉작 숫자를 가져온 기간과 출처입니다.
const CGV_CHART_URL = "https://cgv.co.kr/cnm/cgvChart/movieChart"; // CGV 무비차트 주소입니다. (영화마다 예매 버튼이 있습니다)
const CGV_SEARCH_URL = "https://cgv.co.kr/tme/itgrSrch"; // CGV 통합 검색 주소입니다. (주소로 검색어를 넘길 수 없어서, 누를 때 영화 이름을 복사해 둡니다)
const MEGABOX_SEARCH_URL = "https://www.megabox.co.kr/movie?searchText="; // 메가박스 영화 검색 주소입니다. 뒤에 영화 이름을 붙이면 그 영화가 나옵니다.
const WIKI_SUMMARY_URL = "https://ko.wikipedia.org/api/rest_v1/page/summary/"; // 위키백과 공개 API 주소입니다. (키·회원가입 없이 무료)
const EN_WIKI_API_URL = "https://en.wikipedia.org/w/api.php"; // 영어 위키백과 공개 API 주소입니다. (포스터 사진용, 키·회원가입 없이 무료)
const KOBIS_API_URL = "https://www.kobis.or.kr/kobisopenapi/webservice/rest"; // 영화진흥위원회(KOBIS) 오픈API 주소입니다. (박스오피스·영화 상세정보)
const kobisKey = typeof KOBIS_API_KEY === "string" ? KOBIS_API_KEY.trim() : ""; // js/config.js에 적은 KOBIS 키입니다. (파일이 없거나 비어 있으면 빈 글자 → 아래 고정 자료를 씁니다)
const tmdbKey = typeof TMDB_API_KEY === "string" ? TMDB_API_KEY.trim() : ""; // js/config.js에 적은 TMDB 키입니다. (포스터·줄거리에 씁니다. 없으면 위키백과 → 색 포스터)
const BOX_TYPES = { // 박스오피스 종류별 설정입니다.
  daily: { title: "일별 박스오피스", audienceLabel: "어제 관객", heroLabel: "어제 박스오피스" }, // 어제 하루 순위입니다.
  weekly: { title: "주간 박스오피스", audienceLabel: "주간 관객", heroLabel: "지난주 박스오피스" }, // 지난주(월~일) 순위입니다.
  weekend: { title: "주말 박스오피스", audienceLabel: "주말 관객", heroLabel: "지난 주말 박스오피스" } // 지난 주말(금~일) 순위입니다.
}; // 박스오피스 종류 설정을 마칩니다.
const KOBIS_COLORS = [["#7a1f2b", "#1a0b10"], ["#2b4fa8", "#0d1838"], ["#1f6f78", "#071f24"], ["#6a3fb5", "#1c1240"], ["#8a5a2b", "#24150a"]]; // 포스터 자료가 없는 영화에 순서대로 칠할 색입니다.

// ----- 영화 자료 (숫자는 위 날짜 기준 실제 자료, 색·아이콘은 포스터 대신 직접 고른 것) -----
// status: now(현재 상영작) / soon(상영 예정작), rate: 예매율(%), audience: 누적 관객(명), openDate: 개봉일, wiki: 위키백과 문서 이름(없으면 null), enWiki: 영어 위키백과 문서 이름(포스터 사진용), posterUrl: KOBIS 영화정보의 포스터 주소(위키백과에 포스터가 없을 때)
const movies = [ // 영화 목록입니다.
  { id: 1, title: "폴2: 데드포인트", age: "15", status: "now", rate: 4.9, audience: 140037, openDate: "2026-11-11", icon: "🧗", color1: "#7a1f2b", color2: "#1a0b10", wiki: null, enWiki: "Fall 2: Deadpoint" }, // 현재 상영작입니다.
  { id: 2, title: "극장판 치이카와: 인어 섬의 비밀", age: "ALL", status: "now", rate: 4.7, audience: 2949096, openDate: "2026-09-30", icon: "🧜", color1: "#4fb3d9", color2: "#163e66", wiki: "극장판 치이카와: 인어 섬의 비밀", posterUrl: "https://www.kobis.or.kr/common/mast/movie/2026/08/thumb_x192/thn_9ea8c9b1c2c04a9dbd6c6d34e58456e8.jpg" }, // 현재 상영작입니다.
  { id: 3, title: "듄", age: "12", status: "now", rate: 4.3, audience: 1691824, openDate: "2026-11-11", reopen: true, icon: "🏜️", color1: "#c9822b", color2: "#3b1f08", wiki: "듄 (2021년 영화)" }, // 재개봉한 현재 상영작입니다.
  { id: 4, title: "명탐정 코난: 30호 살인 사건", age: "12", status: "now", rate: 2.3, audience: 173355, openDate: "2026-11-05", icon: "🔍", color1: "#2b4fa8", color2: "#0d1838", wiki: null, posterUrl: "https://www.kobis.or.kr/common/mast/movie/2026/10/thumb_x192/thn_3336b74f51a946babe62ed76c3f57a73.jpg" }, // 현재 상영작입니다.
  { id: 5, title: "최종면접", age: "15", status: "now", rate: 1.9, audience: 283290, openDate: "2026-11-04", icon: "💼", color1: "#4a4f5c", color2: "#14161b", wiki: null, enWiki: "Final Interview" }, // 현재 상영작입니다.
  { id: 6, title: "라라랜드", age: "12", status: "now", rate: 1.6, audience: 3861037, openDate: "2026-11-11", reopen: true, icon: "🎹", color1: "#6a3fb5", color2: "#1c1240", wiki: null, enWiki: "La La Land" }, // 재개봉한 현재 상영작입니다.
  { id: 7, title: "오디세이", age: "15", status: "now", rate: 0.9, audience: 12360000, openDate: null, icon: "⛵", color1: "#1f6f78", color2: "#071f24", wiki: "오디세이 (영화)" }, // 현재 상영작입니다. (개봉일 자료 없음)
  { id: 8, title: "하트 오브 비스트", age: "12", status: "now", rate: 0.8, audience: 452535, openDate: "2026-10-28", icon: "🐾", color1: "#3d6b35", color2: "#0f1f0c", wiki: "하트 오브 비스트", enWiki: "Heart of the Beast" }, // 현재 상영작입니다.
  { id: 9, title: "와일드 호스 나인", age: "15", status: "now", rate: 0.7, audience: 39000, openDate: "2026-11-04", icon: "🐎", color1: "#8a5a2b", color2: "#24150a", wiki: "와일드 호스 나인", enWiki: "Wild Horse Nine" }, // 현재 상영작입니다.
  { id: 10, title: "극장판 체인소 맨: 레제편", age: "15", status: "now", rate: 0.4, audience: 3471000, openDate: null, icon: "🪚", color1: "#b8461b", color2: "#2a0d05", wiki: "극장판 체인소 맨: 레제편" }, // 현재 상영작입니다. (개봉일 자료 없음)
  { id: 11, title: "극장판 마카앤로니: 기억탐험 대소동!", age: "ALL", status: "now", rate: 0.4, audience: 25481, openDate: "2026-11-14", icon: "🧸", color1: "#e88a3c", color2: "#5a2a0c", wiki: null, posterUrl: "https://www.kobis.or.kr/common/mast/movie/2026/10/thumb_x192/thn_334a56af5ecf4c5db6737765c4e42a74.jpg" }, // 현재 상영작입니다.
  { id: 12, title: "스크루지: 크리스마스 캐럴", age: "12", status: "now", rate: 0.3, audience: 19794, openDate: "2026-11-11", icon: "🎄", color1: "#1e6b46", color2: "#3a0d12", wiki: "스크루지: 크리스마스 캐럴 (2026년 영화)", enWiki: "Ebenezer (2026 film)" }, // 현재 상영작입니다.
  { id: 13, title: "프레셔", age: "12", status: "now", rate: 0.3, audience: 21000, openDate: "2026-11-11", icon: "⏱️", color1: "#3a3f8f", color2: "#0e1030", wiki: null, enWiki: "Pressure (2026 film)" }, // 현재 상영작입니다.
  { id: 14, title: "임영웅│아임 히어로 더 스타디움 2", age: "ALL", status: "soon", rate: 43.6, audience: 0, openDate: "2026-11-18", icon: "🎤", color1: "#2f7de1", color2: "#0b2350", wiki: null }, // 상영 예정작입니다.
  { id: 15, title: "폭설", age: "15", status: "soon", rate: 10.7, audience: 0, openDate: "2026-11-18", icon: "❄️", color1: "#8fb3d9", color2: "#1d2f4a", wiki: null }, // 상영 예정작입니다. (같은 이름 문서가 이 영화인지 확인되지 않아 연결하지 않음)
  { id: 16, title: "헝거게임: 50번째 추첨의 날", age: "15", status: "soon", rate: 6.1, audience: 0, openDate: "2026-11-18", icon: "🏹", color1: "#9c6b1e", color2: "#2a1a05", wiki: "헝거게임 50번째 추첨의 날", enWiki: "The Hunger Games: Sunrise on the Reaping" }, // 상영 예정작입니다.
  { id: 17, title: "아름다운 초저녁달", age: "12", status: "soon", rate: 2.3, audience: 0, openDate: "2026-11-18", icon: "🌙", color1: "#5d4a9c", color2: "#171030", wiki: null }, // 상영 예정작입니다.
  { id: 18, title: "슬픈 열대", age: "19", status: "soon", rate: 1.6, audience: 0, openDate: "2026-11-25", icon: "🌴", color1: "#2e7d4f", color2: "#08200f", wiki: "슬픈 열대 (영화)", enWiki: "Tristes Tropiques (film)" }, // 상영 예정작입니다.
  { id: 19, title: "원스", age: "ALL", status: "soon", rate: 0.7, audience: 0, openDate: "2026-11-18", reopen: true, icon: "🎸", color1: "#b5653a", color2: "#2b140a", wiki: "원스 (영화)" }, // 재개봉 예정작입니다.
  { id: 20, title: "암살자(들)", age: null, status: "recent", rate: null, audience: 3487292, openDate: "2026-09-23", icon: "🎬", color1: "#5b3f8f", color2: "#16102a", wiki: null, enWiki: "The Assassin(s)" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 21, title: "스파이더맨: 브랜드 뉴 데이", age: null, status: "recent", rate: null, audience: 9056980, openDate: "2026-07-29", icon: "🎬", color1: "#8f3f3f", color2: "#2a1010", wiki: null, enWiki: "Spider-Man: Brand New Day" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 22, title: "타짜: 벨제붑의 노래", age: "19", status: "recent", rate: null, audience: 2079144, openDate: "2026-09-23", icon: "🎬", color1: "#3f6f8f", color2: "#0f1f2a", wiki: null, enWiki: "Tazza: The Song of Beelzebub" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 23, title: "옵세션", age: null, status: "recent", rate: null, audience: 975796, openDate: "2026-09-02", icon: "🎬", color1: "#6f8f3f", color2: "#1c2a0f", wiki: null, enWiki: "Obsession (2025 film)" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 24, title: "인턴", age: null, status: "recent", rate: null, audience: 917470, openDate: "2026-09-16", icon: "🎬", color1: "#8f6f3f", color2: "#2a1f0f", wiki: null, enWiki: null }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 25, title: "사랑의 하츄핑: 고래보석의 전설", age: null, status: "recent", rate: null, audience: 879015, openDate: "2026-08-05", icon: "🎬", color1: "#3f8f7a", color2: "#0f2a24", wiki: null, enWiki: null }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 26, title: "명탐정 코난: 하이웨이의 타천사", age: null, status: "recent", rate: null, audience: 434941, openDate: "2026-08-12", icon: "🎬", color1: "#5b3f8f", color2: "#16102a", wiki: null, enWiki: "Detective Conan: Fallen Angel of the Highway" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 27, title: "오케이 마담2", age: null, status: "recent", rate: null, audience: 349024, openDate: "2026-08-12", icon: "🎬", color1: "#8f3f3f", color2: "#2a1010", wiki: null, enWiki: "Okay! Madam 2" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 28, title: "경주기행", age: null, status: "recent", rate: null, audience: 345517, openDate: "2026-08-26", icon: "🎬", color1: "#3f6f8f", color2: "#0f1f2a", wiki: null, enWiki: "The Journey to Gyeongju" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 29, title: "부활남: 더 레드", age: null, status: "recent", rate: null, audience: 335457, openDate: "2026-09-30", icon: "🎬", color1: "#6f8f3f", color2: "#1c2a0f", wiki: null, enWiki: null }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 30, title: "가능한 사랑", age: null, status: "recent", rate: null, audience: 230477, openDate: "2026-09-23", icon: "🎬", color1: "#8f6f3f", color2: "#2a1f0f", wiki: null, enWiki: "Possible Love" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 31, title: "레지던트 이블: 0번째 밤", age: null, status: "recent", rate: null, audience: 223064, openDate: "2026-09-17", icon: "🎬", color1: "#3f8f7a", color2: "#0f2a24", wiki: null, enWiki: null }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 32, title: "룩백", age: null, status: "recent", rate: null, audience: 167203, openDate: "2026-10-08", icon: "🎬", color1: "#5b3f8f", color2: "#16102a", wiki: null, enWiki: "Look Back (2026 film)" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 33, title: "실낙원", age: null, status: "recent", rate: null, audience: 160187, openDate: "2026-10-21", icon: "🎬", color1: "#8f3f3f", color2: "#2a1010", wiki: null, enWiki: "Paradise Lost (2026 film)" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 34, title: "인시디어스: 그들이 넘어왔다", age: null, status: "recent", rate: null, audience: 158936, openDate: "2026-08-20", icon: "🎬", color1: "#3f6f8f", color2: "#0f1f2a", wiki: null, enWiki: "Insidious: Out of the Further" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 35, title: "호프", age: null, status: "recent", rate: null, audience: 4600295, openDate: "2026-07-15", icon: "🎬", color1: "#6f8f3f", color2: "#1c2a0f", wiki: null, enWiki: "Hope (2026 film)" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 36, title: "오크 스트리트의 마지막 날", age: null, status: "recent", rate: null, audience: 136765, openDate: "2026-08-26", icon: "🎬", color1: "#8f6f3f", color2: "#2a1f0f", wiki: null, enWiki: null }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 37, title: "클레이페이스", age: null, status: "recent", rate: null, audience: 126555, openDate: "2026-10-21", icon: "🎬", color1: "#3f8f7a", color2: "#0f2a24", wiki: null, enWiki: "Clayface (film)" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 38, title: "퍼피 구조대: 더 다이노 무비", age: null, status: "recent", rate: null, audience: 111755, openDate: "2026-08-13", icon: "🎬", color1: "#5b3f8f", color2: "#16102a", wiki: null, enWiki: "Paw Patrol: The Dino Movie" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 39, title: "수능, 출제의 비밀", age: null, status: "recent", rate: null, audience: 108926, openDate: "2026-10-28", icon: "🎬", color1: "#8f3f3f", color2: "#2a1010", wiki: null, enWiki: null }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 40, title: "디거", age: null, status: "recent", rate: null, audience: 107518, openDate: "2026-10-03", icon: "🎬", color1: "#3f6f8f", color2: "#0f1f2a", wiki: null, enWiki: null }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 41, title: "비광", age: null, status: "recent", rate: null, audience: 102947, openDate: "2026-09-02", icon: "🎬", color1: "#6f8f3f", color2: "#1c2a0f", wiki: null, enWiki: "Portrait of a Family (2026 film)" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 42, title: "더 드라마", age: null, status: "recent", rate: null, audience: 91491, openDate: "2026-09-09", icon: "🎬", color1: "#8f6f3f", color2: "#2a1f0f", wiki: null, enWiki: "The Drama (film)" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 43, title: "여전히 찬란하게", age: null, status: "recent", rate: null, audience: 76240, openDate: "2026-10-21", icon: "🎬", color1: "#3f8f7a", color2: "#0f2a24", wiki: null, enWiki: null }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 44, title: "웨일폴: 고래에 먹힌 남자", age: null, status: "recent", rate: null, audience: 75491, openDate: "2026-10-14", icon: "🎬", color1: "#5b3f8f", color2: "#16102a", wiki: null, enWiki: "Whalefall (film)" }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 45, title: "전자오락수호대", age: null, status: "recent", rate: null, audience: 75457, openDate: "2026-10-14", icon: "🎬", color1: "#8f3f3f", color2: "#2a1010", wiki: null, enWiki: null }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 46, title: "극장판 마법소녀 마도카☆마기카〈발푸르기스의 회천〉", age: null, status: "recent", rate: null, audience: 68042, openDate: "2026-11-04", icon: "🎬", color1: "#3f6f8f", color2: "#0f1f2a", wiki: null, enWiki: null }, // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
  { id: 47, title: "모자 쓴 고양이", age: null, status: "recent", rate: null, audience: 52675, openDate: "2026-11-06", icon: "🎬", color1: "#6f8f3f", color2: "#1c2a0f", wiki: null, enWiki: "The Cat in the Hat (2026 film)" } // 최근 3개월 개봉작입니다. (KOBIS 기간별 박스오피스)
]; // 영화 목록을 마칩니다.

// ----- 박스오피스 자료 (KOBIS 2026-11-15 일별 박스오피스 1~10위) -----
// change: 전날보다 오른(+) / 내린(-) 순위, dayAudience: 그날 관객 수, share: 매출 점유율(%), movieId: 위 영화 목록의 번호(없으면 null)
const boxOffice = [ // 박스오피스 순위 목록입니다.
  { rank: 1, title: "극장판 치이카와: 인어 섬의 비밀", openDate: "2026-09-30", dayAudience: 46032, share: 19.6, totalAudience: 2949096, change: 0, movieId: 2 }, // 1위입니다.
  { rank: 2, title: "폴2: 데드포인트", openDate: "2026-11-11", dayAudience: 39938, share: 17.4, totalAudience: 140037, change: 0, movieId: 1 }, // 2위입니다.
  { rank: 3, title: "최종면접", openDate: "2026-11-04", dayAudience: 23894, share: 10.9, totalAudience: 283290, change: 0, movieId: 5 }, // 3위입니다.
  { rank: 4, title: "명탐정 코난: 30호 살인 사건", openDate: "2026-11-05", dayAudience: 13006, share: 5.7, totalAudience: 173355, change: 1, movieId: 4 }, // 4위입니다.
  { rank: 5, title: "극장판 마카앤로니: 기억탐험 대소동!", openDate: "2026-11-14", dayAudience: 12473, share: 4.9, totalAudience: 25481, change: 2, movieId: 11 }, // 5위입니다.
  { rank: 6, title: "라라랜드", openDate: "2016-12-07", dayAudience: 12361, share: 5.7, totalAudience: 3861037, change: 0, movieId: 6 }, // 6위입니다.
  { rank: 7, title: "하트 오브 비스트", openDate: "2026-10-28", dayAudience: 12028, share: 5.2, totalAudience: 452535, change: -3, movieId: 8 }, // 7위입니다.
  { rank: 8, title: "듄", openDate: "2021-10-20", dayAudience: 6030, share: 4.9, totalAudience: 1691824, change: 2, movieId: 3 }, // 8위입니다.
  { rank: 9, title: "모자 쓴 고양이", openDate: "2026-11-06", dayAudience: 6022, share: 2.4, totalAudience: 52675, change: 0, movieId: 47 }, // 9위입니다. (최근 개봉작 목록에 있음)
  { rank: 10, title: "스크루지: 크리스마스 캐럴", openDate: "2026-11-11", dayAudience: 4605, share: 2.0, totalAudience: 19794, change: 1, movieId: 12 } // 10위입니다.
]; // 박스오피스 목록을 마칩니다.

// ----- 화면 요소 -----
const menuButton = document.getElementById("menuButton"); // 햄버거 메뉴 버튼을 가져옵니다.
const mainMenu = document.getElementById("mainMenu"); // 메뉴 목록을 가져옵니다.
const heroSlides = document.getElementById("heroSlides"); // 배너 슬라이드를 넣을 곳을 가져옵니다.
const heroDots = document.getElementById("heroDots"); // 배너 점을 넣을 곳을 가져옵니다.
const tabButtons = document.querySelectorAll("#chart .tab"); // 현재 상영작 / 상영 예정작 탭 버튼들을 가져옵니다. (박스오피스 버튼은 빼고 무비차트 것만)
const movieSearch = document.getElementById("movieSearch"); // 영화 이름 검색칸을 가져옵니다.
const sortSelect = document.getElementById("sortSelect"); // 정렬 선택 목록을 가져옵니다.
const ageFilter = document.getElementById("ageFilter"); // 등급 거르기 버튼 묶음을 가져옵니다.
const resultCount = document.getElementById("resultCount"); // 몇 편인지 보여 줄 곳을 가져옵니다.
const movieList = document.getElementById("movieList"); // 영화 카드를 넣을 곳을 가져옵니다.
const boxOfficeBody = document.getElementById("boxOfficeBody"); // 박스오피스 표 내용을 넣을 곳을 가져옵니다.
const movieDialog = document.getElementById("movieDialog"); // 영화 상세 정보 창을 가져옵니다.
const wikiText = document.getElementById("wikiText"); // 위키백과 소개 글을 넣을 곳을 가져옵니다.

// ----- 화면 상태 -----
let currentStatus = "now"; // 지금 고른 탭입니다. (now 또는 soon)
let currentAge = "all"; // 지금 고른 등급 거르기입니다. (all이면 모두)
const periodSelect = document.getElementById("periodSelect"); // 개봉 시기(전체·최근 1개월·최근 3개월) 선택 목록을 가져옵니다.

// 개봉 시기 확인: 고른 기간(오늘부터 30일·90일 전) 안에 개봉한 영화인지 확인합니다. (상영 예정작은 항상 통과)
function isInPeriod(movie) { // movie는 영화 정보입니다.
  const periodDays = Number(periodSelect.value); // 고른 기간(일 수)입니다. 0이면 전체입니다.
  if (periodDays === 0 || movie.status === "soon") return true; // 전체를 골랐거나 아직 개봉 전이면 통과입니다.
  if (!movie.openDate) return false; // 개봉일 자료가 없으면 기간 안인지 알 수 없어 뺍니다.
  const startDay = new Date(); // 오늘 날짜를 만듭니다.
  startDay.setDate(startDay.getDate() - periodDays); // 오늘에서 고른 일 수만큼 뺀 날짜를 기준일로 합니다.
  return new Date(`${movie.openDate}T00:00:00`) >= startDay; // 기준일 이후에 개봉했으면 통과입니다.
} // 개봉 시기 확인 함수를 마칩니다.
let currentSlide = 0; // 지금 보이는 배너 번호입니다.
let slideTimer = null; // 배너 자동 넘김 타이머입니다.
let openedMovieId = null; // 지금 상세 창에 열린 영화 번호입니다. (늦게 온 위키 글이 다른 영화 창에 들어가지 않게 씁니다)
const wikiCache = {}; // 한 번 불러온 위키백과 글을 기억해 두는 곳입니다. (같은 영화를 다시 열 때 다시 요청하지 않게)
let boxType = "daily"; // 지금 고른 박스오피스 종류입니다. (daily·weekly·weekend)
let currentBoxRows = boxOffice; // 지금 표에 보이는 박스오피스 줄들입니다. (처음에는 고정 자료)
const boxCache = {}; // 한 번 받은 박스오피스를 종류별로 기억해 둡니다.
const movieInfoCache = {}; // 한 번 받은 KOBIS 영화 상세정보를 영화 코드별로 기억해 둡니다.

// 등급 표시: 등급 글자로 색이 들어간 작은 표시(HTML)를 만듭니다.
function makeAgeBadge(age) { // age는 "ALL", "12", "15", "19" 중 하나입니다. (모르면 null)
  if (!age) return ""; // 등급 자료가 없는 영화는 표시를 넣지 않습니다.
  const className = age === "ALL" ? "age-all" : `age-${age}`; // 등급에 맞는 색 class 이름을 정합니다.
  const label = age === "ALL" ? "전체" : age; // 표시에 쓸 짧은 글자입니다.
  const fullName = { ALL: "전체 관람가", 12: "12세 관람가", 15: "15세 관람가", 19: "청소년 관람불가" }[age]; // 스크린 리더가 읽을 전체 이름입니다.
  return `<span class="badge ${className}" title="${fullName}" aria-label="${fullName}">${label}</span>`; // 등급 표시 HTML을 돌려줍니다.
} // 등급 표시 함수를 마칩니다.

// 관객 수 글자: 1만 명이 넘으면 '294.9만명', 아니면 '8,481명'처럼 줄여 씁니다.
function formatAudience(count) { // count는 관객 수(숫자)입니다.
  if (count >= 10000) return `${(count / 10000).toFixed(1).replace(/\.0$/, "")}만명`; // 1만 이상은 만 단위로 소수 첫째 자리까지 씁니다.
  return `${count.toLocaleString("ko-KR")}명`; // 1만 미만은 쉼표를 넣어 그대로 씁니다.
} // 관객 수 글자 함수를 마칩니다.

// 글자 안전하게 바꾸기: 밖에서 받은 영화 이름 속 <, >, & 같은 글자가 HTML로 해석되지 않게 바꿉니다.
function escapeHtml(text) { // text는 화면에 넣을 글자입니다.
  return String(text).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]); // 특수 글자를 HTML용 글자로 바꿔 돌려줍니다.
} // 글자 바꾸기 함수를 마칩니다.

// 날짜 글자: "2026-11-18"을 "2026.11.18"로 바꿉니다.
function formatDate(dateText) { // dateText는 "연-월-일" 글자입니다.
  return dateText ? dateText.replaceAll("-", ".") : "정보 없음"; // 날짜가 없으면 '정보 없음'을 돌려줍니다.
} // 날짜 글자 함수를 마칩니다.

// 개봉까지 남은 날: 오늘과 개봉일을 비교해 "D-2", "D-DAY", 또는 지났으면 빈 글자를 돌려줍니다.
function getDday(dateText) { // dateText는 개봉일 글자입니다.
  if (!dateText) return ""; // 개봉일이 없으면 빈 글자입니다.
  const today = new Date(); // 오늘 날짜를 만듭니다.
  today.setHours(0, 0, 0, 0); // 시각은 빼고 날짜만 비교하도록 0시로 맞춥니다.
  const openDay = new Date(`${dateText}T00:00:00`); // 개봉일 0시를 만듭니다.
  const daysLeft = Math.round((openDay - today) / 86400000); // 남은 날 수를 계산합니다. (하루 = 86,400,000ms)
  if (daysLeft > 0) return `D-${daysLeft}`; // 아직 남았으면 D-숫자입니다.
  if (daysLeft === 0) return "D-DAY"; // 오늘이 개봉일이면 D-DAY입니다.
  return ""; // 이미 개봉했으면 빈 글자입니다.
} // 남은 날 함수를 마칩니다.

// 메가박스 검색 주소: 영화 이름 중 앞부분(콜론·세로줄 앞)으로 메가박스에서 찾는 주소를 만듭니다.
function makeMegaboxUrl(movie) { // movie는 영화 정보입니다.
  const searchWord = movie.title.split(/[:│]/)[0].trim(); // '폴2: 데드포인트' → '폴2'처럼 극장마다 다른 부제 표기를 빼고 찾습니다.
  return MEGABOX_SEARCH_URL + encodeURIComponent(searchWord); // 한글을 주소에 넣을 수 있게 바꿔 붙입니다.
} // 메가박스 주소 함수를 마칩니다.

// 포스터 HTML: 그림 대신 영화 색, 아이콘, 제목으로 포스터를 만듭니다.
function makePosterHtml(movie, rankText, extraClass = "", idText = "") { // movie는 영화 정보, rankText는 순위(없으면 빈 글자), extraClass·idText는 상세 창에서 쓸 class와 id입니다.
  const rankHtml = rankText ? `<span class="rank">${rankText}</span>` : ""; // 순위가 있을 때만 순위 숫자를 넣습니다.
  const imageClass = movie.imageUrl ? " has-image" : ""; // 위키백과 사진이 있으면 사진 포스터 class를 붙입니다.
  const imageStyle = movie.imageUrl ? ` --image:url('${movie.imageUrl}');` : ""; // 사진 주소를 CSS 변수로 넘깁니다.
  const idHtml = idText ? ` id="${idText}"` : ""; // id가 필요할 때만 넣습니다.
  return `<div class="poster ${extraClass}${imageClass}"${idHtml} data-poster="${movie.id}" style="--color1:${movie.color1}; --color2:${movie.color2};${imageStyle}">${rankHtml}<span class="poster-icon" aria-hidden="true">${movie.icon}</span><span class="poster-title">${escapeHtml(movie.title)}</span></div>`; // 포스터 HTML을 돌려줍니다.
} // 포스터 HTML 함수를 마칩니다.

// 위키백과 요약 가져오기: 문서 이름으로 공개 API에 요청하고, 한 번 받은 글은 기억해 둡니다.
async function fetchWikiSummary(wikiName) { // wikiName은 위키백과 문서 이름입니다.
  if (!wikiCache[wikiName]) { // 아직 불러온 적이 없으면
    const response = await fetch(WIKI_SUMMARY_URL + encodeURIComponent(wikiName)); // 위키백과 요약 API에 요청합니다.
    if (!response.ok) throw new Error(`위키백과 응답 오류 (${response.status})`); // 실패 응답이면 오류로 처리합니다.
    wikiCache[wikiName] = await response.json(); // 받은 글을 기억해 둡니다.
  } // 요청을 마칩니다.
  return wikiCache[wikiName]; // 기억해 둔 글을 돌려줍니다.
} // 위키백과 요약 가져오기 함수를 마칩니다.

// 포스터 사진 붙이기: 영화에 사진 주소를 기억하고, 이미 화면에 있는 그 영화 포스터를 사진으로 바꿉니다.
function applyPosterImage(movie, imageUrl) { // movie는 영화 정보, imageUrl은 사진 주소입니다.
  movie.imageUrl = imageUrl; // 사진 주소를 영화 정보에 기억합니다. (목록을 다시 그릴 때도 쓰게)
  document.querySelectorAll(`[data-poster="${movie.id}"]`).forEach((poster) => { // 화면에 있는 이 영화 포스터를 모두 찾습니다.
    poster.classList.add("has-image"); // 사진 포스터 class를 붙입니다.
    poster.style.setProperty("--image", `url('${imageUrl}')`); // 사진 주소를 CSS 변수로 넘깁니다.
  }); // 화면 포스터 바꾸기를 마칩니다.
  document.querySelectorAll(`[data-hero-movie="${movie.id}"]`).forEach((slide) => { // 이 영화 배너가 있으면
    slide.classList.add("has-image"); // 배너에도 사진 배경 class를 붙입니다.
    slide.style.setProperty("--image", `url('${imageUrl}')`); // 배너 배경 사진 주소를 넘깁니다.
  }); // 배너 바꾸기를 마칩니다.
} // 포스터 사진 붙이기 함수를 마칩니다.

// 포스터 사진 불러오기: 영어 위키백과(포스터가 더 많음)에서 한 번에 받고, 없으면 한국어 위키백과 사진을 씁니다. (없으면 색 포스터 그대로)
async function loadPosterImages() { // 페이지가 열릴 때 한 번 실행합니다.
  movies.filter((movie) => movie.posterUrl).forEach((movie) => applyPosterImage(movie, movie.posterUrl)); // 포스터 주소(KOBIS)를 직접 적어 둔 영화는 그 사진을 먼저 붙입니다.
  const englishMovies = movies.filter((movie) => movie.enWiki && !movie.imageUrl); // 아직 사진이 없고 영어 위키백과 문서 이름이 있는 영화만 고릅니다.
  try { // 실패해도 페이지가 멈추지 않게 합니다.
    const titles = englishMovies.map((movie) => movie.enWiki).join("|"); // 문서 이름들을 | 로 이어 한 번에 요청합니다.
    const response = await fetch(`${EN_WIKI_API_URL}?action=query&prop=pageimages&piprop=thumbnail&pithumbsize=400&pilicense=any&format=json&origin=*&titles=${encodeURIComponent(titles)}`); // 영어 위키백과 공개 API에 대표 사진을 요청합니다. (origin=*: 다른 사이트에서 부를 수 있게)
    const data = await response.json(); // 받은 자료를 읽습니다.
    Object.values(data.query.pages).forEach((page) => { // 문서마다 확인합니다.
      const movie = englishMovies.find((item) => item.enWiki === page.title); // 문서 이름으로 영화를 찾습니다.
      if (movie && page.thumbnail) applyPosterImage(movie, page.thumbnail.source); // 사진이 있으면 포스터를 사진으로 바꿉니다.
    }); // 문서 확인을 마칩니다.
  } catch (error) { // 요청이 실패하면
    console.error(error); // 개발자 도구에만 남기고 색 포스터를 그대로 둡니다.
  } // 오류 처리를 마칩니다.
  movies.filter((movie) => movie.wiki && !movie.imageUrl).forEach(async (movie) => { // 아직 사진이 없고 한국어 문서가 있는 영화만 하나씩 요청합니다.
    try { // 하나가 실패해도 다른 영화는 계속 불러오게 합니다.
      const summary = await fetchWikiSummary(movie.wiki); // 한국어 위키백과 요약을 받습니다.
      if (summary.thumbnail) applyPosterImage(movie, summary.thumbnail.source); // 사진이 있으면 포스터를 사진으로 바꿉니다.
    } catch (error) { // 요청이 실패하면
      console.error(error); // 개발자 도구에만 남기고 색 포스터를 그대로 둡니다.
    } // 오류 처리를 마칩니다.
  }); // 영화별 요청을 마칩니다.
} // 포스터 사진 불러오기 함수를 마칩니다.

// 예매율 순위: 같은 탭(현재/예정/최근) 안에서 몇 위인지 구합니다. 예매율이 같으면 누적 관객이 많은 영화가 앞서서 순위가 겹치지 않습니다.
function getRateRank(movie) { // movie는 영화 정보입니다.
  if (liveChart && movie.status === "now" && movie.liveRank) return movie.liveRank; // 실시간 차트에서는 어제 박스오피스 순위입니다.
  const sameTab = movies.filter((other) => other.status === movie.status); // 같은 탭의 영화만 고릅니다.
  sameTab.sort((a, b) => (b.rate || 0) - (a.rate || 0) || b.audience - a.audience || a.id - b.id); // 예매율 → 누적 관객 → 번호 순으로 줄 세웁니다. (최근 개봉작은 예매율이 없어 관객 순)
  return sameTab.indexOf(movie) + 1; // 줄에서 몇 번째인지가 내 순위입니다.
} // 예매율 순위 함수를 마칩니다.

// 메뉴 열고 닫기: 태블릿·폰에서 햄버거 버튼을 누르면 메뉴 판을 펼치거나 접습니다.
function toggleMenu() { // 버튼을 누를 때마다 실행됩니다.
  const isOpen = mainMenu.classList.toggle("open"); // open class를 붙였다 뗐다 하고, 지금 열렸는지 받아 둡니다.
  menuButton.textContent = isOpen ? "✕" : "☰"; // 열렸으면 닫기(✕), 닫혔으면 햄버거(☰) 모양으로 바꿉니다.
  menuButton.setAttribute("aria-expanded", String(isOpen)); // 스크린 리더에 메뉴가 열렸는지 알려 줍니다.
  menuButton.setAttribute("aria-label", isOpen ? "메뉴 닫기" : "메뉴 열기"); // 버튼 설명도 상태에 맞게 바꿉니다.
} // 메뉴 열고 닫기 함수를 마칩니다.

// 고정 배너 자료: 현재 상영작 예매율 1~3위로 배너에 넣을 자료를 만듭니다. (KOBIS 키가 없을 때 씁니다)
function makeStaticHeroItems() { // 처음 열 때 한 번 실행합니다.
  const heroMovies = movies.filter((movie) => movie.status === "now").sort((first, second) => second.rate - first.rate).slice(0, 3); // 현재 상영작을 예매율 순으로 3편 고릅니다.
  return heroMovies.map((movie, index) => ({ movie, rankText: `현재 상영작 예매율 ${index + 1}위`, stats: [`예매율 ${movie.rate}%`, `누적 ${formatAudience(movie.audience)}`, `${movie.reopen ? "재개봉" : "개봉"} ${formatDate(movie.openDate)}`] })); // 영화, 순위 글자, 알약 글자 3개를 묶어 돌려줍니다.
} // 고정 배너 자료 함수를 마칩니다.

// 배너 만들기: 받은 자료(영화 3편)로 배너 슬라이드와 점을 만듭니다. (다시 부르면 새로 그립니다)
function renderHero(heroItems) { // heroItems는 { movie, rankText, stats } 목록입니다.
  heroSlides.innerHTML = ""; // 이전 배너를 지웁니다.
  heroDots.innerHTML = ""; // 이전 점을 지웁니다.
  heroItems.forEach(({ movie, rankText, stats }, index) => { // 3편을 하나씩 배너로 만듭니다.
    const slide = document.createElement("div"); // 배너 한 장을 만듭니다.
    slide.className = "hero-slide"; // 배너 모양 class를 붙입니다.
    slide.style.setProperty("--color1", movie.color1); // 영화의 첫 번째 색을 CSS 변수로 넘깁니다.
    slide.style.setProperty("--color2", movie.color2); // 영화의 두 번째 색을 CSS 변수로 넘깁니다.
    slide.dataset.heroMovie = movie.id; // 나중에 포스터 사진이 오면 이 배너도 바꾸려고 영화 번호를 적어 둡니다.
    if (movie.imageUrl) { slide.classList.add("has-image"); slide.style.setProperty("--image", `url('${movie.imageUrl}')`); } // 포스터 사진이 있으면 배너 배경으로 깝니다.
    slide.innerHTML = `<div class="hero-text"> <!-- 배너 글자 영역입니다. -->
      <p class="hero-rank">${rankText}</p> <!-- 몇 위인지 보여 줍니다. -->
      ${makeAgeBadge(movie.age)}<h2>${escapeHtml(movie.title)}</h2> <!-- 등급과 제목입니다. -->
      <ul class="hero-stats">${stats.map((text) => `<li>${text}</li>`).join("")}</ul> <!-- 알약 모양 정보 3개입니다. -->
      <div class="hero-buttons"><button class="button primary" type="button" data-detail="${movie.id}">상세정보</button><a class="button" href="${CGV_SEARCH_URL}" target="_blank" rel="noopener" data-cgv-title="${escapeHtml(movie.title)}">CGV<span class="long-label"> 예매</span> ↗</a><a class="button" href="${makeMegaboxUrl(movie)}" target="_blank" rel="noopener">메가박스<span class="long-label"> 예매</span> ↗</a></div> <!-- 상세정보 버튼과 극장 예매 링크입니다. -->
    </div> <!-- 배너 글자 영역을 마칩니다. -->
    <div class="hero-poster" aria-hidden="true">${makePosterHtml(movie, "")}</div>`; // 오른쪽에 포스터를 넣고 배너 HTML을 마칩니다.
    heroSlides.append(slide); // 배너를 화면에 붙입니다.
    const dot = document.createElement("button"); // 배너 점 버튼을 만듭니다.
    dot.className = "hero-dot"; // 점 모양 class를 붙입니다.
    dot.type = "button"; // 일반 버튼으로 만듭니다.
    dot.setAttribute("aria-label", `${index + 1}번째 배너 보기`); // 스크린 리더용 설명을 붙입니다.
    dot.addEventListener("click", () => { showSlide(index); restartAutoSlide(); }); // 점을 누르면 그 배너로 가고 자동 넘김을 다시 시작합니다.
    heroDots.append(dot); // 점을 화면에 붙입니다.
  }); // 배너 만들기를 마칩니다.
  showSlide(0); // 첫 번째 배너를 보여 줍니다.
} // 배너 만들기 함수를 마칩니다.

// 배너 보여 주기: index 번째 배너와 점만 active로 표시합니다.
function showSlide(index) { // index는 보여 줄 배너 번호입니다.
  const slides = heroSlides.querySelectorAll(".hero-slide"); // 배너 목록을 가져옵니다.
  const dots = heroDots.querySelectorAll(".hero-dot"); // 점 목록을 가져옵니다.
  currentSlide = (index + slides.length) % slides.length; // 끝에서 다음은 처음으로, 처음에서 이전은 끝으로 돌아가게 번호를 맞춥니다.
  slides.forEach((slide, slideIndex) => slide.classList.toggle("active", slideIndex === currentSlide)); // 지금 번호 배너만 보이게 합니다.
  dots.forEach((dot, dotIndex) => dot.classList.toggle("active", dotIndex === currentSlide)); // 지금 번호 점만 강조합니다.
} // 배너 보여 주기 함수를 마칩니다.

// 배너 자동 넘김: 6초마다 다음 배너로 넘깁니다. 버튼을 누르면 시간을 처음부터 다시 셉니다.
function restartAutoSlide() { // 처음 열 때와 배너를 직접 넘길 때 실행합니다.
  clearInterval(slideTimer); // 이전 타이머를 멈춥니다.
  slideTimer = setInterval(() => showSlide(currentSlide + 1), 6000); // 6초(6000ms)마다 다음 배너를 보여 줍니다.
} // 자동 넘김 함수를 마칩니다.

// 정렬 비교: 고른 정렬 방식에 맞게 두 영화의 앞뒤를 정합니다. (sort에 넘기는 함수)
function compareMovies(first, second) { // first, second는 비교할 두 영화입니다.
  const sortType = sortSelect.value; // 고른 정렬 방식입니다.
  if (sortType === "audience") return second.audience - first.audience; // 누적 관객이 많은 영화를 앞에 둡니다.
  if (sortType === "name") return first.title.localeCompare(second.title, "ko"); // 가나다 순서로 둡니다.
  if (sortType === "date") { // 개봉일순이면
    const firstDate = first.openDate || "0000"; // 개봉일이 없는 영화는 맨 뒤로 가게 아주 옛날로 칩니다.
    const secondDate = second.openDate || "0000"; // 두 번째 영화도 같은 방식으로 정합니다.
    return currentStatus === "now" ? secondDate.localeCompare(firstDate) : firstDate.localeCompare(secondDate); // 상영작은 최근 개봉 먼저, 예정작은 가까운 개봉 먼저입니다.
  } // 개봉일순을 마칩니다.
  if (currentStatus === "recent") return second.audience - first.audience; // 최근 개봉작은 예매율이 없으니 누적 관객순으로 둡니다.
  if (liveChart && currentStatus === "soon") return (first.openDate || "").localeCompare(second.openDate || ""); // 실시간 예정작은 개봉일이 가까운 순서입니다.
  return getRateRank(first) - getRateRank(second); // 기본(예매율순)은 순위 숫자 순서대로 둡니다. (예매율이 같으면 관객 많은 영화 먼저)
} // 정렬 비교 함수를 마칩니다.

// 무비차트 그리기: 탭, 검색어, 등급, 정렬에 맞는 영화만 카드로 보여 줍니다.
// ----- 찜한 영화 (보고 싶어요) -----
const LIKE_KEY = "starlight-liked"; // 찜한 영화 이름을 저장하는 이름(localStorage)입니다.
let likeOnly = false; // '찜한 영화'만 보기를 켰는지입니다.
function loadLikes() { // 찜한 영화 이름 목록을 읽습니다.
  try { const list = JSON.parse(localStorage.getItem(LIKE_KEY)); return Array.isArray(list) ? list : []; } catch (error) { return []; } // 못 읽으면 빈 목록입니다.
} // 찜 읽기 함수를 마칩니다.
function isLiked(movie) { // 이 영화를 찜했는지 확인합니다.
  return loadLikes().includes(normalizeTitle(movie.title)); // 띄어쓰기·기호를 뺀 이름으로 비교합니다.
} // 찜 확인 함수를 마칩니다.
function toggleLike(movie) { // 찜하기·찜 취소를 바꿉니다.
  const key = normalizeTitle(movie.title); // 저장할 이름입니다.
  const list = loadLikes(); // 지금 목록입니다.
  const liked = !list.includes(key); // 바꾼 뒤 찜 상태입니다.
  const next = liked ? [key].concat(list).slice(0, 100) : list.filter((item) => item !== key); // 넣거나 뺍니다. (100편까지)
  try { localStorage.setItem(LIKE_KEY, JSON.stringify(next)); } catch (error) { /* 저장하지 못해도 화면은 바뀝니다. */ } // 저장합니다.
  showToast(liked ? `'${movie.title}' 찜했어요` : "찜을 취소했어요"); // 알려 줍니다.
  return liked; // 바뀐 상태를 돌려줍니다.
} // 찜 바꾸기 함수를 마칩니다.
function likeButtonHtml(movie, extraClass) { // 하트 버튼 HTML을 만듭니다.
  const liked = isLiked(movie); // 찜 상태입니다.
  return `<button type="button" class="like-button ${extraClass}${liked ? " on" : ""}" data-like="${movie.id}" aria-pressed="${liked}" aria-label="${escapeHtml(movie.title)} ${liked ? "찜 취소" : "찜하기"}">${liked ? "♥" : "♡"}</button>`; // 찜했으면 꽉 찬 하트입니다.
} // 하트 버튼 함수를 마칩니다.
function handleLikeClick(event) { // 하트 버튼이나 '찜한 영화' 버튼을 누르면 실행합니다.
  if (event.target.closest("#likeFilter")) { // '찜한 영화'만 보기 버튼이면
    likeOnly = !likeOnly; // 켜고 끕니다.
    event.target.closest("#likeFilter").classList.toggle("active", likeOnly); // 버튼을 강조합니다.
    event.target.closest("#likeFilter").setAttribute("aria-pressed", String(likeOnly)); // 화면 읽기 프로그램에도 알립니다.
    renderChart(); // 목록을 다시 그립니다.
    return; // 마칩니다.
  } // 찜 보기 처리를 마칩니다.
  const button = event.target.closest("[data-like]"); // 누른 하트 버튼입니다.
  if (!button) return; // 하트가 아니면 그만둡니다.
  const movie = movies.find((item) => item.id === Number(button.dataset.like)); // 그 영화입니다.
  if (!movie) return; // 영화를 못 찾으면 그만둡니다.
  const liked = toggleLike(movie); // 찜 상태를 바꿉니다.
  document.querySelectorAll(`[data-like="${movie.id}"]`).forEach((item) => { // 화면에 있는 이 영화의 하트를 모두 바꿉니다.
    item.classList.toggle("on", liked); // 색을 바꿉니다.
    item.setAttribute("aria-pressed", String(liked)); // 눌림 상태입니다.
    item.textContent = item.classList.contains("like-wide") ? (liked ? "♥ 찜함" : "♡ 찜하기") : (liked ? "♥" : "♡"); // 하트 모양(긴 버튼은 글자도)을 바꿉니다.
  }); // 하트 바꾸기를 마칩니다.
  if (likeOnly && !liked) renderChart(); // '찜한 영화'만 보는 중에 취소했으면 목록에서 뺍니다.
} // 찜 버튼 처리 함수를 마칩니다.

function renderChart() { // 탭·검색·정렬·등급이 바뀔 때마다 실행합니다.
  const keyword = movieSearch.value.trim().replace(/\s/g, ""); // 검색어에서 띄어쓰기를 모두 뺍니다. ('라라 랜드'도 찾게)
  const shownMovies = movies.filter((movie) => { // 조건에 맞는 영화만 고릅니다.
    const matchStatus = movie.status === currentStatus; // 고른 탭의 영화인지 확인합니다.
    const matchAge = currentAge === "all" || movie.age === currentAge; // 고른 등급인지 확인합니다.
    const matchKeyword = movie.title.replace(/\s/g, "").includes(keyword); // 이름에 검색어가 들어 있는지 확인합니다.
    const matchPeriod = isInPeriod(movie); // 고른 개봉 시기(최근 1개월·3개월) 안에 개봉했는지 확인합니다.
    const matchLike = !likeOnly || isLiked(movie); // '찜한 영화'만 보기면 찜한 영화인지 확인합니다.
    return matchStatus && matchAge && matchKeyword && matchPeriod && matchLike; // 다섯 조건을 모두 만족해야 보여 줍니다.
  }).sort(compareMovies); // 고른 정렬 방식으로 줄을 세웁니다.
  resultCount.textContent = `${shownMovies.length}편`; // 몇 편인지 씁니다.
  if (shownMovies.length === 0) { // 맞는 영화가 없으면
    movieList.innerHTML = likeOnly ? `<p class="empty-message">이 탭에 찜한 영화가 없어요. 포스터의 ♡를 눌러 찜해 보세요.</p>` : `<p class="empty-message">조건에 맞는 영화가 없어요. 검색어나 등급을 바꿔 보세요.</p>`; // 안내 글을 보여 줍니다.
    return; // 카드는 만들지 않습니다.
  } // 결과 없음 처리를 마칩니다.
  movieList.innerHTML = shownMovies.map((movie) => { // 영화마다 카드 HTML을 만들어 이어 붙입니다.
    const dday = getDday(movie.openDate); // 개봉까지 남은 날을 구합니다.
    let infoLine = `예매율 <strong>${movie.rate}%</strong> · 누적 <strong>${formatAudience(movie.audience)}</strong>`; // 현재 상영작은 예매율과 누적 관객을 씁니다.
    if (movie.status === "soon") infoLine = `예매율 <strong>${movie.rate}%</strong> · ${formatDate(movie.openDate)} ${movie.reopen ? "재개봉" : "개봉"} <span class="dday">${dday}</span>`; // 예정작은 예매율, 개봉일, D-day를 씁니다.
    if (movie.status === "recent") infoLine = `누적 <strong>${formatAudience(movie.audience)}</strong> · ${formatDate(movie.openDate)} 개봉`; // 최근 개봉작은 누적 관객과 개봉일을 씁니다.
    if (liveChart && movie.status === "now") infoLine = `어제 <strong>${formatAudience(movie.dayAudience)}</strong> · 누적 <strong>${formatAudience(movie.audience)}</strong>`; // 실시간 상영작은 어제 관객과 누적 관객을 씁니다.
    if (liveChart && movie.status === "soon") infoLine = `${formatDate(movie.openDate)} 개봉 <span class="dday">${dday}</span>${movie.genre ? ` · ${escapeHtml(movie.genre)}` : ""}`; // 실시간 예정작은 개봉일·D-day·장르를 씁니다.
    const rankText = liveChart && movie.status === "soon" ? "" : getRateRank(movie); // 실시간 예정작은 순위 숫자를 넣지 않습니다. (예매율 자료가 없어서)
    let moveHtml = ""; // 포스터 오른쪽 위 순위 변동 표시입니다. (실시간 상영작만)
    if (liveChart && movie.status === "now" && movie.rankMove === "NEW") moveHtml = `<span class="rank-move new">NEW</span>`; // 새로 순위에 든 영화입니다.
    else if (liveChart && movie.status === "now" && movie.rankMove > 0) moveHtml = `<span class="rank-move up">▲${movie.rankMove}</span>`; // 순위가 오른 영화입니다.
    else if (liveChart && movie.status === "now" && movie.rankMove < 0) moveHtml = `<span class="rank-move down">▼${-movie.rankMove}</span>`; // 순위가 내린 영화입니다.
    return `<article class="movie-card"> <!-- 영화 카드 하나를 시작합니다. -->
      <button class="poster-button" type="button" data-detail="${movie.id}" aria-label="${escapeHtml(movie.title)} 상세정보">${makePosterHtml(movie, rankText)}${moveHtml}</button>${likeButtonHtml(movie, "")} <!-- 포스터를 누르면 상세 창이 열리고, 오른쪽 위 하트로 찜합니다. -->
      <p class="movie-name">${makeAgeBadge(movie.age)}<span>${escapeHtml(movie.title)}</span></p> <!-- 관람 등급과 영화 이름입니다. -->
      <p class="movie-info">${infoLine}</p> <!-- 예매율·누적 관객·개봉일 정보 줄입니다. -->
      <div class="card-links"><a href="${CGV_SEARCH_URL}" target="_blank" rel="noopener" data-cgv-title="${escapeHtml(movie.title)}">CGV ↗</a><a href="${makeMegaboxUrl(movie)}" target="_blank" rel="noopener">메가박스 ↗</a></div> <!-- 극장 예매 링크 두 개입니다. -->
    </article>`; // 영화 카드를 마치고 HTML 글자로 돌려줍니다.
  }).join(""); // 카드 HTML들을 하나로 합쳐 화면에 넣습니다.
} // 무비차트 그리기 함수를 마칩니다.

// 탭 바꾸기: 누른 탭을 강조하고 그 탭의 영화 목록을 보여 줍니다.
function changeTab(event) { // event는 탭 클릭 정보입니다.
  currentStatus = event.currentTarget.dataset.status; // 누른 탭의 종류(now/soon)를 기억합니다.
  tabButtons.forEach((tab) => { // 모든 탭을 하나씩 확인합니다.
    const isActive = tab === event.currentTarget; // 누른 탭인지 확인합니다.
    tab.classList.toggle("active", isActive); // 누른 탭만 강조합니다.
    tab.setAttribute("aria-selected", String(isActive)); // 스크린 리더에 고른 탭을 알려 줍니다.
  }); // 탭 확인을 마칩니다.
  document.getElementById("chartDate").textContent = chartDateText(); // 탭에 맞는 자료 기준 날짜를 씁니다.
  renderChart(); // 목록을 다시 그립니다.
} // 탭 바꾸기 함수를 마칩니다.

// 등급 거르기: 누른 등급 버튼을 강조하고 목록을 다시 그립니다.
function changeAge(event) { // event는 클릭 정보입니다.
  const chip = event.target.closest(".chip"); // 누른 곳에서 등급 버튼을 찾습니다.
  if (chip === null) return; // 버튼 사이 빈 곳을 누르면 아무것도 하지 않습니다.
  currentAge = chip.dataset.age; // 고른 등급을 기억합니다.
  ageFilter.querySelectorAll(".chip").forEach((button) => button.classList.toggle("active", button === chip)); // 누른 버튼만 강조합니다.
  renderChart(); // 목록을 다시 그립니다.
} // 등급 거르기 함수를 마칩니다.

// 박스오피스 표 그리기: 순위, 변동, 관객 수, 점유율 막대, 누적 관객을 표로 보여 줍니다.
function renderBoxOffice(rows) { // rows는 보여 줄 순위 줄 목록입니다.
  currentBoxRows = rows; // 지금 보이는 줄을 기억합니다. (상세 창에서 순위를 찾을 때 씁니다)
  const audienceLabel = BOX_TYPES[boxType].audienceLabel; // 관객 칸 이름입니다. (어제·주간·주말 관객)
  document.getElementById("boxAudienceHead").textContent = audienceLabel; // 표 제목 칸 이름도 바꿉니다.
  const maxShare = Math.max(...rows.map((item) => item.share)); // 가장 큰 점유율을 구합니다. (막대 길이의 기준)
  boxOfficeBody.innerHTML = rows.map((item) => { // 순위마다 표 한 줄을 만듭니다.
    let changeHtml = `<span class="change same">-</span>`; // 기본은 변동 없음(-)입니다.
    if (item.change > 0) changeHtml = `<span class="change up">▲${item.change}</span>`; // 순위가 오르면 빨간 ▲입니다.
    if (item.change < 0) changeHtml = `<span class="change down">▼${-item.change}</span>`; // 순위가 내리면 파란 ▼입니다.
    if (item.isNew) changeHtml = `<span class="change new">NEW</span>`; // 새로 순위에 들어온 영화는 NEW입니다.
    const titleHtml = item.movieId ? `<button class="box-title" type="button" data-detail="${item.movieId}">${escapeHtml(item.title)}</button>` : `<strong>${escapeHtml(item.title)}</strong>`; // 상세 정보가 있는 영화만 누를 수 있는 버튼으로 만듭니다.
    return `<tr> <!-- 표 한 줄을 시작합니다. -->
      <td class="box-rank">${item.rank}${changeHtml}</td> <!-- 순위와 변동입니다. -->
      <td>${titleHtml}<span class="box-open">개봉 ${formatDate(item.openDate)}</span></td> <!-- 영화 이름과 개봉일입니다. -->
      <td data-label="${audienceLabel}">${item.dayAudience.toLocaleString("ko-KR")}명</td> <!-- 그 기간 관객 수입니다. -->
      <td data-label="점유율"><div class="share"><div class="share-bar"><span style="width:${(item.share / maxShare) * 100}%"></span></div>${item.share}%</div></td> <!-- 매출 점유율 막대와 숫자입니다. -->
      <td data-label="누적">${formatAudience(item.totalAudience)}</td> <!-- 누적 관객입니다. -->
    </tr>`; // 표 한 줄을 마치고 HTML 글자로 돌려줍니다.
  }).join(""); // 표 줄들을 하나로 합쳐 화면에 넣습니다.
} // 박스오피스 표 그리기 함수를 마칩니다.

// 날짜를 KOBIS 모양으로: 오늘에서 daysAgo일 전 날짜를 "20261207" 글자로 만듭니다.
function makeKobisDate(daysAgo) { // daysAgo는 며칠 전인지입니다.
  const day = new Date(); // 오늘 날짜를 만듭니다.
  day.setDate(day.getDate() - daysAgo); // 그만큼 뒤로 갑니다.
  return `${day.getFullYear()}${String(day.getMonth() + 1).padStart(2, "0")}${String(day.getDate()).padStart(2, "0")}`; // 연·월·일을 붙여 돌려줍니다. (월·일은 두 자리)
} // KOBIS 날짜 함수를 마칩니다.

// KOBIS 날짜 글자 읽기: "20261207"을 "12월 7일(월)"처럼 바꿉니다.
function readKobisDate(text) { // text는 "연월일" 8자리 글자입니다.
  const day = new Date(Number(text.slice(0, 4)), Number(text.slice(4, 6)) - 1, Number(text.slice(6, 8))); // 날짜로 바꿉니다.
  return `${day.getMonth() + 1}월 ${day.getDate()}일(${"일월화수목금토"[day.getDay()]})`; // 월·일·요일 글자를 돌려줍니다.
} // KOBIS 날짜 읽기 함수를 마칩니다.

// KOBIS 요청: 주소 뒤 경로와 조건으로 요청하고, 키 오류 같은 실패도 오류로 처리합니다.
async function fetchKobis(path, params) { // path는 "/boxoffice/..." 같은 경로, params는 조건입니다.
  const query = new URLSearchParams({ key: kobisKey, ...params }); // 키와 조건을 주소 뒤에 붙일 모양으로 만듭니다.
  const response = await fetch(`${KOBIS_API_URL}${path}?${query}`); // KOBIS에 요청합니다.
  if (!response.ok) throw new Error(`KOBIS 응답 오류 (${response.status})`); // 실패 응답이면 오류로 처리합니다.
  const data = await response.json(); // 받은 자료를 읽습니다.
  if (data.faultInfo) throw new Error(`KOBIS 오류: ${data.faultInfo.message}`); // 키가 틀리는 등 KOBIS가 오류를 알려 오면 오류로 처리합니다.
  return data; // 자료를 돌려줍니다.
} // KOBIS 요청 함수를 마칩니다.

// 이름 비교용 글자: 띄어쓰기와 기호를 빼서 '폴2: 데드포인트'와 '폴2 데드포인트'를 같은 이름으로 봅니다.
function normalizeTitle(title) { // title은 영화 이름입니다.
  return title.replace(/[\s:：·│|,.!?~\-()（）〈〉<>「」\[\]]/g, "").toLowerCase(); // 공백과 기호를 지우고 소문자로 바꿉니다.
} // 이름 비교 함수를 마칩니다.

// KOBIS 영화를 목록에 연결: 이미 있는 영화면 KOBIS 코드를 붙이고, 없으면 새 영화로 목록에 더합니다. (상세 창에서 쓰려고)
function linkKobisMovie(item, index) { // item은 KOBIS 박스오피스 한 줄, index는 순서입니다.
  const found = movies.find((movie) => normalizeTitle(movie.title) === normalizeTitle(item.movieNm)); // 같은 이름의 영화를 찾습니다.
  if (found) { // 이미 있는 영화면
    found.kobisCd = item.movieCd; // KOBIS 영화 코드를 붙입니다.
    found.audience = Math.max(found.audience, Number(item.audiAcc)); // 누적 관객을 새 숫자로 맞춥니다. (줄어들지는 않게)
    return found; // 그 영화를 돌려줍니다.
  } // 찾은 경우를 마칩니다.
  const id = Number(item.movieCd); // KOBIS 영화 코드를 번호로 씁니다. (고정 자료 번호 1~47과 겹치지 않음)
  let movie = movies.find((other) => other.id === id); // 전에 더해 둔 영화인지 확인합니다.
  if (!movie) { // 처음 보는 영화면
    const [color1, color2] = KOBIS_COLORS[index % KOBIS_COLORS.length]; // 순서대로 포스터 색을 고릅니다.
    movie = { id, title: item.movieNm, age: null, status: "box", rate: null, audience: 0, openDate: item.openDt || null, icon: "🎬", color1, color2, wiki: null, kobisCd: item.movieCd }; // 새 영화 정보를 만듭니다. (status "box": 무비차트 탭에는 안 나옴)
    movies.push(movie); // 영화 목록에 더합니다.
  } // 새 영화 만들기를 마칩니다.
  movie.audience = Number(item.audiAcc); // 누적 관객을 최신 숫자로 맞춥니다.
  return movie; // 영화를 돌려줍니다.
} // KOBIS 영화 연결 함수를 마칩니다.

// 박스오피스 불러오기: 고른 종류(어제·지난주·지난 주말) 순위를 KOBIS에서 받아 표와 배너를 바꿉니다.
async function loadBoxOffice(type) { // type은 daily·weekly·weekend 중 하나입니다.
  boxType = type; // 고른 종류를 기억합니다.
  document.getElementById("boxTitle").textContent = BOX_TYPES[type].title; // 제목을 바꿉니다.
  document.querySelectorAll(".box-tab").forEach((tab) => { // 종류 버튼을 하나씩 확인합니다.
    const isActive = tab.dataset.box === type; // 고른 버튼인지 확인합니다.
    tab.classList.toggle("active", isActive); // 고른 버튼만 강조합니다.
    tab.setAttribute("aria-pressed", String(isActive)); // 스크린 리더에 눌린 버튼을 알려 줍니다.
  }); // 버튼 확인을 마칩니다.
  const dateLabel = document.getElementById("boxOfficeDate"); // 기준 날짜 글자 자리입니다.
  if (!kobisKey) { // KOBIS 키가 없으면
    renderBoxOffice(boxOffice); // 고정 자료(11월 15일)를 보여 줍니다.
    dateLabel.textContent = type === "daily" ? BOX_OFFICE_DATE_TEXT : `${BOX_OFFICE_DATE_TEXT} (KOBIS 키가 없어 일별 자료만 있어요)`; // 고정 자료 날짜를 알려 줍니다.
    return; // 요청하지 않고 마칩니다.
  } // 키 없음 처리를 마칩니다.
  dateLabel.textContent = "영화진흥위원회에서 최신 순위를 불러오고 있어요…"; // 불러오는 중이라고 알려 줍니다.
  try { // 인터넷·키 오류가 나도 페이지가 멈추지 않게 합니다.
    if (!boxCache[type]) { // 아직 받은 적이 없으면
      const isDaily = type === "daily"; // 일별인지 확인합니다.
      const path = isDaily ? "/boxoffice/searchDailyBoxOfficeList.json" : "/boxoffice/searchWeeklyBoxOfficeList.json"; // 일별·주간 주소를 고릅니다.
      const params = isDaily ? { targetDt: makeKobisDate(1) } : { targetDt: makeKobisDate(7), weekGb: type === "weekly" ? "0" : "1" }; // 일별은 어제, 주간은 일주일 전 날짜(지난주)로 묻습니다. (weekGb 0: 월~일, 1: 금~일)
      const data = await fetchKobis(path, params); // KOBIS에 요청합니다.
      const result = data.boxOfficeResult; // 결과 부분입니다.
      const list = result.dailyBoxOfficeList || result.weeklyBoxOfficeList || []; // 순위 목록입니다.
      if (!list.length) throw new Error("박스오피스 목록이 비어 있어요."); // 목록이 비면 오류로 처리합니다.
      const [start, end] = result.showRange.split("~"); // 기간 "시작~끝"을 나눕니다.
      const rangeText = start === end ? readKobisDate(start) : `${readKobisDate(start)} ~ ${readKobisDate(end)}`; // 하루면 날짜 하나, 아니면 기간으로 씁니다.
      boxCache[type] = { // 받은 자료를 화면에 쓸 모양으로 바꿔 기억합니다.
        rangeText, // 기간 글자입니다.
        rows: list.map((item, index) => ({ // 순위 줄마다 바꿉니다.
          rank: Number(item.rank), // 순위입니다.
          title: item.movieNm, // 영화 이름입니다.
          openDate: item.openDt || null, // 개봉일입니다.
          dayAudience: Number(item.audiCnt), // 그 기간 관객 수입니다.
          share: Number(item.salesShare), // 매출 점유율입니다.
          totalAudience: Number(item.audiAcc), // 누적 관객입니다.
          change: Number(item.rankInten), // 순위 변동입니다.
          isNew: item.rankOldAndNew === "NEW", // 새로 들어왔는지입니다.
          movieId: linkKobisMovie(item, index).id // 상세 창에 쓸 영화 번호입니다.
        })) // 순위 줄 바꾸기를 마칩니다.
      }; // 기억하기를 마칩니다.
    } // 요청을 마칩니다.
    if (boxType !== type) return; // 기다리는 동안 다른 종류를 골랐으면 이 결과는 그리지 않습니다.
    renderBoxOffice(boxCache[type].rows); // 표를 그립니다.
    dateLabel.textContent = `${boxCache[type].rangeText} 기준 · 영화진흥위원회 통합전산망(KOBIS) 오픈API`; // 기준 날짜를 씁니다.
    if (type === "daily") renderHero(makeBoxHeroItems(type)); // 어제 순위면 배너도 1~3위로 바꿉니다. (표 종류를 바꿀 때 배너가 바뀌지 않게 어제만)
  } catch (error) { // 요청이 실패하면
    console.error(error); // 개발자 도구에 오류를 남깁니다.
    if (boxType !== type) return; // 다른 종류를 골랐으면 아무것도 하지 않습니다.
    renderBoxOffice(boxOffice); // 고정 자료로 대신 보여 줍니다.
    dateLabel.textContent = `최신 순위를 불러오지 못해 ${BOX_OFFICE_DATE_TEXT} 자료를 보여 드려요.`; // 실패를 알려 줍니다.
  } // 오류 처리를 마칩니다.
} // 박스오피스 불러오기 함수를 마칩니다.

// 박스오피스 배너 자료: 받은 순위 1~3위로 배너에 넣을 자료를 만듭니다.
function makeBoxHeroItems(type) { // type은 박스오피스 종류입니다.
  return boxCache[type].rows.slice(0, 3).map((row) => { // 1~3위만 고릅니다.
    const movie = movies.find((item) => item.id === row.movieId); // 순위에 연결된 영화 정보를 찾습니다.
    return { movie, rankText: `${BOX_TYPES[type].heroLabel} ${row.rank}위`, stats: [`${BOX_TYPES[type].audienceLabel} ${formatAudience(row.dayAudience)}`, `누적 ${formatAudience(row.totalAudience)}`, `개봉 ${formatDate(row.openDate)}`] }; // 영화, 순위 글자, 알약 글자를 묶어 돌려줍니다.
  }); // 1~3위 자료 만들기를 마칩니다.
} // 박스오피스 배너 자료 함수를 마칩니다.

// 관람 등급 글자 바꾸기: KOBIS의 "15세이상관람가" 같은 글자를 등급 표시용 "15"로 바꿉니다.
function readWatchGrade(gradeName) { // gradeName은 KOBIS 관람 등급 이름입니다.
  if (!gradeName) return null; // 없으면 모름(null)입니다.
  if (gradeName.includes("전체")) return "ALL"; // 전체관람가입니다.
  if (gradeName.includes("청소년")) return "19"; // 청소년관람불가입니다.
  const age = gradeName.match(/\d+/); // 글자 속 숫자(12·15)를 찾습니다.
  return age ? age[0] : null; // 숫자가 있으면 그 숫자, 없으면 모름입니다.
} // 관람 등급 글자 함수를 마칩니다.

// KOBIS 영화 코드 찾기: 코드가 없는 영화는 이름으로 검색해서 코드를 찾습니다.
async function findKobisCode(movie) { // movie는 영화 정보입니다.
  if (movie.kobisCd) return movie.kobisCd; // 이미 코드가 있으면 그대로 씁니다.
  const data = await fetchKobis("/movie/searchMovieList.json", { movieNm: movie.title.split(/[:│]/)[0].trim(), itemPerPage: "20" }); // 이름 앞부분으로 영화 목록을 검색합니다.
  const list = data.movieListResult.movieList || []; // 검색된 영화 목록입니다.
  const openText = (movie.openDate || "").replaceAll("-", ""); // 개봉일을 "20261111" 모양으로 바꿉니다.
  const exact = list.filter((item) => normalizeTitle(item.movieNm) === normalizeTitle(movie.title)); // 이름이 똑같은 영화만 고릅니다.
  const best = exact.find((item) => item.openDt === openText) || exact[0]; // 개봉일까지 같은 영화를 먼저, 없으면 이름만 같은 첫 영화를 고릅니다.
  movie.kobisCd = best ? best.movieCd : ""; // 찾은 코드를 기억합니다. (못 찾으면 빈 글자)
  return movie.kobisCd; // 코드를 돌려줍니다.
} // KOBIS 코드 찾기 함수를 마칩니다.

// KOBIS 상세정보 불러오기: 감독·출연·장르·상영시간·국가·관람 등급을 정보 표에 더합니다.
async function loadKobisInfo(movie) { // movie는 영화 정보입니다.
  const infoTable = document.getElementById("dialogTable"); // 정보 표입니다.
  if (!kobisKey) return; // 키가 없으면 아무것도 하지 않습니다.
  const loadingRow = document.createElement("tr"); // '불러오는 중' 줄을 만듭니다.
  loadingRow.innerHTML = `<th>감독·출연</th><td class="muted-cell">영화진흥위원회에서 불러오는 중…</td>`; // 불러오는 중이라고 씁니다.
  infoTable.append(loadingRow); // 표 끝에 붙입니다.
  try { // 오류가 나도 창이 멈추지 않게 합니다.
    const code = await findKobisCode(movie); // 영화 코드를 찾습니다.
    if (!code) throw new Error("KOBIS에서 이 영화를 찾지 못했어요."); // 못 찾으면 오류로 처리합니다.
    if (!movieInfoCache[code]) movieInfoCache[code] = (await fetchKobis("/movie/searchMovieInfo.json", { movieCd: code })).movieInfoResult.movieInfo; // 처음이면 상세정보를 받아 기억합니다.
    if (openedMovieId !== movie.id) return; // 기다리는 동안 다른 영화 창을 열었으면 쓰지 않습니다.
    const info = movieInfoCache[code]; // 상세정보입니다.
    const names = (list, key, limit) => list.slice(0, limit).map((item) => item[key]).join(", "); // 목록에서 이름만 골라 쉼표로 잇는 작은 함수입니다.
    const rows = []; // 더할 [이름, 값] 줄 목록입니다.
    if (info.directors.length) rows.push(["감독", names(info.directors, "peopleNm", 3)]); // 감독이 있으면 더합니다. (최대 3명)
    if (info.actors.length) rows.push(["출연", names(info.actors, "peopleNm", 5) + (info.actors.length > 5 ? " 외" : "")]); // 배우가 있으면 더합니다. (최대 5명)
    if (info.genres.length) rows.push(["장르", names(info.genres, "genreNm", 4)]); // 장르가 있으면 더합니다.
    if (info.showTm) rows.push(["상영시간", `${info.showTm}분`]); // 상영시간이 있으면 더합니다.
    if (info.nations.length) rows.push(["제작국가", names(info.nations, "nationNm", 3)]); // 제작국가가 있으면 더합니다.
    if (info.audits.length) rows.push(["관람 등급", info.audits[info.audits.length - 1].watchGradeNm]); // 관람 등급이 있으면 더합니다. (가장 최근 심의)
    loadingRow.remove(); // '불러오는 중' 줄을 지웁니다.
    rows.forEach(([name, value]) => { // 줄마다
      const row = document.createElement("tr"); // 표 한 줄을 만듭니다.
      row.innerHTML = `<th>${name}</th><td>${escapeHtml(value)}</td>`; // 이름과 값을 넣습니다. (받은 글자는 안전하게 바꿔서)
      infoTable.append(row); // 표 끝에 붙입니다.
    }); // 줄 더하기를 마칩니다.
    if (!movie.age && info.audits.length) { // 등급을 몰랐던 영화면
      movie.age = readWatchGrade(info.audits[info.audits.length - 1].watchGradeNm); // 등급을 기억합니다.
      document.getElementById("dialogBadge").insertAdjacentHTML("afterbegin", makeAgeBadge(movie.age)); // 창 위쪽에 등급 표시를 더합니다.
    } // 등급 처리를 마칩니다.
  } catch (error) { // 실패하면
    console.error(error); // 개발자 도구에 남깁니다.
    if (openedMovieId === movie.id) loadingRow.querySelector("td").textContent = "감독·출연 정보를 불러오지 못했어요."; // 같은 창이면 실패를 알려 줍니다.
  } // 오류 처리를 마칩니다.
} // KOBIS 상세정보 함수를 마칩니다.

// 상세 창 열기: 영화 번호로 정보를 찾아 상세 창을 채우고 엽니다.
function openMovieDialog(movieId) { // movieId는 영화 번호입니다.
  const movie = movies.find((item) => item.id === movieId); // 번호로 영화 정보를 찾습니다.
  if (!movie) return; // 없는 번호면 아무것도 하지 않습니다.
  openedMovieId = movieId; // 지금 열린 영화 번호를 기억합니다.
  const boxItem = currentBoxRows.find((item) => item.movieId === movieId); // 지금 보이는 박스오피스 순위에 있는지 찾습니다.
  const dday = getDday(movie.openDate); // 개봉까지 남은 날을 구합니다.
  document.getElementById("dialogPoster").outerHTML = makePosterHtml(movie, "", "dialog-poster", "dialogPoster"); // 포스터를 이 영화 것으로 바꿉니다. (사진이 있으면 사진으로)
  const statusText = { now: "현재 상영중", soon: `상영 예정 <span class="dday">${dday}</span>`, recent: "최근 3개월 개봉작", box: "박스오피스 순위 영화", old: "박스오피스 순위 영화" }[movie.status]; // 상영 상태 글자를 고릅니다.
  document.getElementById("dialogBadge").innerHTML = `${makeAgeBadge(movie.age)}${statusText}`; // 등급과 상영 상태를 씁니다.
  document.getElementById("dialogTitle").textContent = movie.title; // 제목을 씁니다.
  const rows = [[movie.reopen ? "재개봉일" : "개봉일", formatDate(movie.openDate)]]; // 정보 표에 넣을 [이름, 값] 목록입니다. 먼저 개봉일 줄을 넣습니다.
  if (movie.rate !== null) rows.push(["예매율", `${movie.rate}% (${movie.status === "now" ? "현재 상영작" : "상영 예정작"} ${getRateRank(movie)}위)`]); // 예매율 자료가 있으면 예매율과 순위 줄을 더합니다.
  if (movie.status === "recent") rows.push(["관객 순위", `최근 3개월 개봉작 중 ${getRateRank(movie)}위`]); // 최근 개봉작은 관객 순위 줄을 더합니다.
  if (movie.audience > 0) rows.push(["누적 관객", formatAudience(movie.audience)]); // 관객 자료가 있으면 누적 관객 줄을 더합니다.
  if (boxItem) rows.push([BOX_TYPES[boxType].title.replace(" 박스오피스", " 순위"), `${boxItem.rank}위 (${BOX_TYPES[boxType].audienceLabel} ${boxItem.dayAudience.toLocaleString("ko-KR")}명)`]); // 박스오피스에 있으면 순위 줄을 더합니다. (일별·주간·주말에 맞게)
  document.getElementById("dialogTable").innerHTML = rows.map(([name, value]) => `<tr><th>${name}</th><td>${value}</td></tr>`).join(""); // 정보 표를 채웁니다.
  document.getElementById("dialogLinks").innerHTML = likeButtonHtml(movie, "button like-wide").replace(/>[♥♡]</, isLiked(movie) ? ">♥ 찜함<" : ">♡ 찜하기<") + `<a class="button primary" href="${CGV_SEARCH_URL}" target="_blank" rel="noopener" data-cgv-title="${escapeHtml(movie.title)}">CGV에서 예매 ↗</a><a class="button" href="${makeMegaboxUrl(movie)}" target="_blank" rel="noopener">메가박스에서 예매 ↗</a>`; // 극장 예매 링크를 넣습니다.
  loadWikiSummary(movie); // 위키백과 소개 글을 불러옵니다.
  loadKobisInfo(movie); // 영화진흥위원회에서 감독·출연·장르를 불러옵니다. (키가 있을 때만)
  movieDialog.showModal(); // 상세 창을 화면 가운데에 띄웁니다.
} // 상세 창 열기 함수를 마칩니다.

// 위키백과 소개 불러오기: 공개 API로 영화 문서의 첫 문단을 가져와 보여 줍니다. (키·회원가입 없음)
async function loadWikiSummary(movie) { // movie는 영화 정보입니다. (줄거리는 TMDB 한국어 줄거리를 먼저, 없으면 위키백과 소개)
  if (tmdbKey && !movie.overview && !movie.tmdbChecked) { // TMDB 키가 있고 아직 이 영화 줄거리를 찾아보지 않았으면
    wikiText.textContent = "줄거리를 불러오고 있어요…"; // 불러오는 중이라고 알려 줍니다.
    movie.tmdbChecked = true; // 다시 열 때 또 요청하지 않게 표시합니다.
    const posterUrl = await findTmdbPoster(movie).catch(() => null); // TMDB에서 이 영화를 찾습니다. (찾으면 movie.overview가 채워짐)
    if (posterUrl && !movie.imageUrl) applyPosterImage(movie, posterUrl); // 포스터가 아직 없었으면 포스터도 붙입니다.
    if (openedMovieId !== movie.id) return; // 기다리는 동안 다른 영화 창을 열었으면 그만둡니다.
  } // TMDB 찾기를 마칩니다.
  if (tmdbKey && !movie.overview && movie.tmdbId && !movie.wiki && movie.englishOverview === undefined) { // 한국어 줄거리도 위키백과도 없지만 TMDB에서 영화는 찾았으면
    wikiText.textContent = "줄거리를 불러오고 있어요…"; // 불러오는 중이라고 알려 줍니다.
    try { // 실패해도 창이 멈추지 않게 합니다.
      const response = await fetch(`https://api.themoviedb.org/3/movie/${movie.tmdbId}?api_key=${tmdbKey}&language=en-US`); // 영어 줄거리를 요청합니다.
      movie.englishOverview = response.ok ? (await response.json()).overview || "" : ""; // 영어 줄거리를 기억합니다. (없으면 빈 글자)
    } catch (error) { // 요청이 실패하면
      movie.englishOverview = ""; // 없는 것으로 기억합니다.
    } // 오류 처리를 마칩니다.
    if (openedMovieId !== movie.id) return; // 다른 영화 창을 열었으면 그만둡니다.
  } // 영어 줄거리 받기를 마칩니다.
  if (!movie.overview && !movie.wiki && movie.englishOverview) { // 영어 줄거리만 있으면
    wikiText.textContent = movie.englishOverview; // 영어 줄거리를 보여 줍니다.
    wikiText.insertAdjacentHTML("beforeend", ' <span class="muted-cell">(한국어 줄거리가 아직 없어 영어 줄거리를 보여 드려요 · TMDB)</span>'); // 왜 영어인지와 출처를 붙입니다.
    return; // 마칩니다.
  } // 영어 줄거리 처리를 마칩니다.
  if (movie.overview) { // TMDB 한국어 줄거리가 있으면
    wikiText.textContent = movie.overview; // 줄거리를 보여 줍니다. (글자로만 넣습니다)
    wikiText.insertAdjacentHTML("beforeend", ' <span class="muted-cell">(줄거리: TMDB)</span>'); // 출처를 붙입니다.
    if (movie.wiki) { // 위키백과 문서도 있으면
      const wikiLink = document.createElement("a"); // '위키백과에서 더 보기' 링크를 만듭니다.
      wikiLink.href = `https://ko.wikipedia.org/wiki/${encodeURIComponent(movie.wiki)}`; // 한국어 위키백과 문서 주소입니다.
      wikiLink.target = "_blank"; // 새 탭에서 엽니다.
      wikiLink.rel = "noopener"; // 새 탭이 이 페이지를 건드리지 못하게 합니다.
      wikiLink.textContent = " 위키백과에서 더 보기 ↗"; // 링크 글자입니다.
      wikiText.append(wikiLink); // 줄거리 뒤에 붙입니다.
    } // 위키백과 링크를 마칩니다.
    return; // 마칩니다.
  } // TMDB 줄거리 처리를 마칩니다.
  if (!movie.wiki) { // TMDB 줄거리도 위키백과 문서도 없으면
    wikiText.textContent = "아직 줄거리 정보가 없어요. 극장 사이트에서 확인해 주세요."; // 안내 글을 보여 줍니다.
    return; // 요청하지 않고 마칩니다.
  } // 문서 없음 처리를 마칩니다.
  wikiText.textContent = "위키백과에서 소개를 불러오고 있어요…"; // 불러오는 중이라고 알려 줍니다.
  try { // 인터넷 오류가 나도 페이지가 멈추지 않게 합니다.
    const summary = await fetchWikiSummary(movie.wiki); // 위키백과 요약을 받습니다. (한 번 받은 글은 다시 요청하지 않음)
    if (openedMovieId !== movie.id) return; // 기다리는 동안 다른 영화 창을 열었으면 이 글은 쓰지 않습니다.
    wikiText.textContent = summary.extract || "소개 글이 비어 있어요."; // 첫 문단을 글자로만 넣습니다. (HTML이 섞여 들어오지 않게 textContent)
    const moreLink = document.createElement("a"); // '더 보기' 링크를 만듭니다.
    moreLink.href = summary.content_urls.desktop.page; // 위키백과 문서 주소를 넣습니다.
    moreLink.target = "_blank"; // 새 탭에서 엽니다.
    moreLink.rel = "noopener"; // 새 탭이 이 페이지를 건드리지 못하게 합니다.
    moreLink.textContent = " 위키백과에서 더 보기 ↗"; // 링크 글자입니다.
    wikiText.append(moreLink); // 소개 글 뒤에 링크를 붙입니다.
  } catch (error) { // 요청이 실패하면
    if (openedMovieId !== movie.id) return; // 다른 영화 창이면 아무것도 하지 않습니다.
    wikiText.textContent = "소개를 불러오지 못했어요. 인터넷 연결을 확인해 주세요."; // 실패 안내를 보여 줍니다.
    console.error(error); // 개발자 도구에 오류를 남깁니다.
  } // 오류 처리를 마칩니다.
} // 위키백과 소개 함수를 마칩니다.

// 짧은 알림: 화면 아래에 글자를 2.5초 동안 띄웁니다.
let toastTimer = null; // 알림을 숨길 타이머입니다.
function showToast(message) { // message는 보여 줄 글자입니다.
  let toast = document.getElementById("toast"); // 알림 상자를 찾습니다.
  if (!toast) { // 없으면 처음 한 번 만듭니다.
    toast = document.createElement("div"); // 알림 상자를 만듭니다.
    toast.id = "toast"; // CSS에서 찾을 이름입니다.
    toast.className = "toast"; // 알림 모양 class입니다.
    toast.setAttribute("role", "status"); // 스크린 리더가 읽어 주게 합니다.
  } // 만들기를 마칩니다.
  (movieDialog.open ? movieDialog : document.body).append(toast); // 상세 창이 열려 있으면 창 안에, 아니면 페이지에 붙입니다. (창 뒤에 가려지지 않게)
  toast.textContent = message; // 글자를 넣습니다.
  toast.classList.add("show"); // 보이게 합니다.
  clearTimeout(toastTimer); // 이전 타이머를 멈춥니다.
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2500); // 2.5초 뒤 숨깁니다.
} // 알림 함수를 마칩니다.

// 글자 복사: 보이지 않는 입력칸에 글자를 넣고 복사합니다. (클릭하는 순간 바로 되고, 결과를 true/false로 돌려줍니다)
function copyText(text) { // text는 복사할 글자입니다.
  const box = document.createElement("textarea"); // 잠깐 쓸 입력칸을 만듭니다.
  box.value = text; // 복사할 글자를 넣습니다.
  box.setAttribute("readonly", ""); // 폰 키보드가 올라오지 않게 합니다.
  box.style.cssText = "position:fixed; top:0; left:0; opacity:0;"; // 화면에 보이지 않게 합니다.
  (movieDialog.open ? movieDialog : document.body).append(box); // 상세 창이 열려 있으면 창 안에 붙입니다. (창 밖은 선택이 안 됨)
  box.select(); // 글자를 모두 선택합니다.
  let copied = false; // 복사 성공 여부입니다.
  try { copied = document.execCommand("copy"); } catch (error) { copied = false; } // 선택한 글자를 복사합니다.
  box.remove(); // 입력칸을 지웁니다.
  if (!copied && navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {}); // 실패하면 새 방식으로 한 번 더 시도합니다.
  return copied; // 결과를 돌려줍니다.
} // 글자 복사 함수를 마칩니다.

// CGV 버튼 처리: CGV는 주소로 영화를 바로 열 수 없어서, 누르면 영화 이름(부제 앞부분)을 복사하고 CGV 검색 화면을 엽니다.
function handleCgvClick(event) { // event는 클릭 정보입니다.
  const link = event.target.closest("[data-cgv-title]"); // 누른 곳에서 CGV 링크를 찾습니다.
  if (!link) return; // CGV 링크가 아니면 그만둡니다.
  const searchText = link.dataset.cgvTitle.split(/[:：]/)[0].trim(); // "헥스: 마녀왕국" → "헥스"처럼 부제를 뺍니다. (CGV는 전체 제목으로는 잘 못 찾음)
  const copied = copyText(searchText); // 영화 이름을 복사합니다. (성공하면 true)
  showToast(copied ? `'${searchText}' 복사됨 · CGV 검색칸에 붙여넣으세요` : `CGV에서 '${searchText}'을(를) 검색하세요`); // 복사 결과에 맞게 알려 줍니다. (링크는 그대로 새 탭으로 열림)
} // CGV 버튼 처리 함수를 마칩니다.

// 상세 버튼 처리: data-detail이 붙은 곳(포스터, 배너 버튼, 표 제목)을 누르면 상세 창을 엽니다.
function handleDetailClick(event) { // event는 클릭 정보입니다.
  const detailButton = event.target.closest("[data-detail]"); // 누른 곳에서 영화 번호가 있는 요소를 찾습니다.
  if (detailButton) openMovieDialog(Number(detailButton.dataset.detail)); // 찾았으면 그 영화의 상세 창을 엽니다.
} // 상세 버튼 처리 함수를 마칩니다.

// ----- 실시간 무비차트 (KOBIS 키가 있을 때) -----
let liveChart = false; // KOBIS 최신 자료로 무비차트를 바꿨는지입니다. (false면 11월 고정 자료)
const posterRequests = {}; // 영화마다 포스터 찾기를 한 번만 하려고 기억합니다.

// 날짜 글자 바꾸기: KOBIS "20261216"을 "2026-12-16"으로 바꿉니다. (이미 "-"가 있으면 그대로)
function toDashDate(text) { // text는 KOBIS 날짜 글자입니다.
  if (!text) return null; // 없으면 null입니다.
  return text.includes("-") ? text : `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6, 8)}`; // 연-월-일 모양으로 돌려줍니다.
} // 날짜 글자 바꾸기 함수를 마칩니다.

// 무비차트 기준 글자: 탭과 자료(고정·실시간)에 맞는 기준 날짜와 출처를 돌려줍니다.
function chartDateText() { // 탭을 바꾸거나 실시간 자료가 오면 실행합니다.
  if (currentStatus === "recent") return RECENT_DATE_TEXT; // 최근 개봉작은 고정 자료입니다.
  if (!liveChart) return CHART_DATE_TEXT; // 실시간 자료가 없으면 고정 자료 날짜입니다.
  if (currentStatus === "soon") return "앞으로 60일 안에 개봉하는 영화 · 영화진흥위원회(KOBIS) 오픈API"; // 예정작 기준입니다.
  return `${boxCache.daily.rangeText} 박스오피스 순위 · 영화진흥위원회(KOBIS) 오픈API`; // 상영작은 어제 순위 기준입니다.
} // 기준 글자 함수를 마칩니다.

// 영화 정보 더 받기: KOBIS 상세정보에서 등급·영어 이름·장르를 채웁니다. (포스터 찾기와 등급 거르기에 씁니다)
async function fillMovieInfo(movie) { // movie는 영화 정보입니다.
  if (!movie.kobisCd) return; // 코드가 없으면 그만둡니다.
  try { // 하나가 실패해도 다른 영화는 계속하게 합니다.
    if (!movieInfoCache[movie.kobisCd]) movieInfoCache[movie.kobisCd] = (await fetchKobis("/movie/searchMovieInfo.json", { movieCd: movie.kobisCd })).movieInfoResult.movieInfo; // 상세정보를 받아 기억합니다.
    const info = movieInfoCache[movie.kobisCd]; // 상세정보입니다.
    if (!movie.age && info.audits.length) movie.age = readWatchGrade(info.audits[info.audits.length - 1].watchGradeNm); // 등급을 모르면 채웁니다.
    if (!movie.enName) movie.enName = info.movieNmEn; // 영어 이름을 채웁니다.
    if (!movie.prdtYear) movie.prdtYear = info.prdtYear; // 제작 연도를 채웁니다. (포스터를 고를 때 씁니다)
    if (!movie.genre && info.genres.length) movie.genre = info.genres.slice(0, 2).map((item) => item.genreNm).join("·"); // 장르를 두 개까지 채웁니다.
  } catch (error) { // 실패하면
    console.error(error); // 개발자 도구에만 남깁니다.
  } // 오류 처리를 마칩니다.
} // 영화 정보 더 받기 함수를 마칩니다.

// TMDB에서 포스터 찾기: 한국어 제목으로 먼저, 없으면 영어 제목으로 찾고, 연도가 맞는 영화의 포스터와 한국어 줄거리를 씁니다.
async function findTmdbPoster(movie) { // movie는 영화 정보입니다.
  const year = Number(movie.prdtYear) || Number((movie.openDate || "").slice(0, 4)); // 비교할 연도입니다. (제작 연도, 없으면 개봉 연도. 재개봉 영화도 맞게)
  const yearOf = (item) => Number((item.release_date || "").slice(0, 4)); // 결과의 개봉 연도입니다.
  const search = async (text) => { // 제목 하나로 TMDB에서 찾는 작은 함수입니다.
    const query = new URLSearchParams({ api_key: tmdbKey, query: text, language: "ko-KR", region: "KR", include_adult: "false" }); // 검색 조건입니다. (결과 글자는 한국어로)
    const response = await fetch(`https://api.themoviedb.org/3/search/movie?${query}`); // TMDB 영화 검색입니다.
    if (!response.ok) throw new Error(`TMDB 응답 오류 (${response.status})`); // 실패 응답이면 오류로 처리합니다.
    const results = (await response.json()).results || []; // 검색 결과입니다.
    return results.find((item) => item.poster_path && (!year || Math.abs(yearOf(item) - year) <= 1)) || (year ? null : results.find((item) => item.poster_path)); // 연도가 1년 안인 첫 결과입니다.
  }; // 검색 함수를 마칩니다.
  let best = await search(movie.title.replace(/[│|]/g, " ")); // 한국어 제목으로 찾습니다.
  if (!best && movie.enName) best = await search(movie.enName); // 없으면 영어 제목으로 찾습니다. (재개봉 옛 영화 등)
  if (!best && movie.enName && movie.enName.includes(":")) best = await search(movie.enName.split(":")[0]); // 그래도 없으면 콜론 앞부분만으로 찾습니다. (": Director's Cut" 같은 부제를 빼고)
  if (!best) return null; // 없으면 null입니다.
  if (best.overview && !movie.overview) movie.overview = best.overview; // 한국어 줄거리를 기억합니다. (상세 창에서 씁니다)
  movie.tmdbId = best.id; // TMDB 영화 번호를 기억합니다. (한국어 줄거리가 없을 때 영어 줄거리를 받으려고)
  return `https://image.tmdb.org/t/p/w342${best.poster_path}`; // 포스터 주소입니다. (폭 342px)
} // TMDB 포스터 함수를 마칩니다.

// 위키백과에서 포스터 찾기: 영어 이름으로 찾되, 문서 제목·설명이 맞을 때만 씁니다. (엉뚱한 사진을 막으려고)
async function findWikiPoster(movie) { // movie는 영화 정보입니다.
  if (!movie.enName) return null; // 영어 이름이 없으면 찾지 않습니다.
  const words = (text) => text.toLowerCase().replace(/\([^)]*\)/g, "").split(/[^a-z0-9]+/).filter((word) => word && !["the", "a", "an", "of", "film", "movie"].includes(word)); // 비교할 낱말만 남깁니다.
  const nameWords = words(movie.enName); // 영어 이름 낱말입니다.
  const baseYear = Number(movie.prdtYear) || Number((movie.openDate || "").slice(0, 4)); // 비교할 연도입니다. (제작 연도, 없으면 개봉 연도)
  const params = new URLSearchParams({ action: "query", generator: "search", gsrsearch: `${movie.enName} film`, gsrlimit: "3", prop: "pageimages|description", piprop: "thumbnail", pithumbsize: "400", pilicense: "any", format: "json", origin: "*" }); // 검색 조건입니다.
  const data = await (await fetch(`${EN_WIKI_API_URL}?${params}`)).json(); // 영어 위키백과에서 찾습니다.
  const pages = Object.values((data.query && data.query.pages) || {}).sort((a, b) => a.index - b.index); // 검색 순서대로 놓습니다.
  const page = pages.find((item) => { // 맞는 문서를 고릅니다.
    const titleWords = words(item.title); // 문서 제목 낱말입니다.
    const same = titleWords.filter((word) => nameWords.includes(word)).length; // 겹치는 낱말 수입니다.
    const years = `${item.title} ${item.description || ""}`.match(/(19|20)\d{2}/g) || []; // 문서 제목·설명에 적힌 연도들입니다.
    const yearOk = !baseYear || !years.length || years.some((text) => Math.abs(Number(text) - baseYear) <= 1); // 연도가 적혀 있으면 제작 연도와 1년 안이어야 합니다. (같은 이름의 다른 영화를 막으려고)
    return item.thumbnail && /film/i.test(item.description || "") && yearOk && titleWords.length && same / Math.max(titleWords.length, nameWords.length) >= 0.6; // 사진이 있고, 영화 문서이고, 연도·이름이 맞아야 합니다.
  }); // 문서 고르기를 마칩니다.
  return page ? page.thumbnail.source : null; // 사진 주소(없으면 null)입니다.
} // 위키백과 포스터 함수를 마칩니다.

// 포스터 채우기: TMDB(키가 있으면) → 위키백과 순서로 찾고, 둘 다 없으면 색 포스터 그대로 둡니다.
function loadMoviePoster(movie) { // movie는 영화 정보입니다.
  if (movie.imageUrl || posterRequests[movie.id]) return; // 이미 사진이 있거나 찾는 중이면 그만둡니다.
  posterRequests[movie.id] = (async () => { // 한 번만 찾도록 기억합니다.
    let url = null; // 찾은 포스터 주소입니다.
    if (tmdbKey) url = await findTmdbPoster(movie).catch(() => null); // TMDB에서 먼저 찾습니다.
    if (!url) url = await findWikiPoster(movie).catch(() => null); // 없으면 위키백과에서 찾습니다.
    if (url) applyPosterImage(movie, url); // 찾았으면 포스터를 사진으로 바꿉니다.
  })(); // 찾기를 시작합니다.
} // 포스터 채우기 함수를 마칩니다.

// 개봉 예정작 받기: KOBIS 영화 목록에서 앞으로 60일 안에 개봉하는 장편 영화를 고릅니다.
async function loadUpcomingMovies() { // 실시간 차트를 만들 때 한 번 실행합니다.
  const thisYear = new Date().getFullYear(); // 올해입니다.
  const today = makeKobisDate(0); // 오늘 "연월일"입니다.
  const lastDay = makeKobisDate(-60); // 60일 뒤 "연월일"입니다.
  const pages = await Promise.all([1, 2, 3].map((page) => fetchKobis("/movie/searchMovieList.json", { openStartDt: String(thisYear), openEndDt: String(thisYear + 1), itemPerPage: "100", curPage: String(page) }).catch(() => null))); // 최근 등록된 영화 300편을 한꺼번에 받습니다.
  const seen = new Set(); // 같은 영화를 두 번 넣지 않게 기억합니다.
  return pages.filter(Boolean).flatMap((data) => data.movieListResult.movieList || []) // 세 쪽을 하나로 합칩니다.
    .filter((item) => item.prdtStatNm === "개봉예정" && item.typeNm === "장편" && item.openDt >= today && item.openDt <= lastDay && !/성인물/.test(item.genreAlt)) // 60일 안 개봉 예정 장편만 남깁니다.
    .filter((item) => !seen.has(item.movieCd) && seen.add(item.movieCd)) // 겹치는 영화를 뺍니다.
    .sort((a, b) => a.openDt.localeCompare(b.openDt)) // 개봉일이 가까운 순서로 놓습니다.
    .slice(0, 20); // 20편까지입니다.
} // 개봉 예정작 함수를 마칩니다.

// 실시간 무비차트 만들기: 어제 박스오피스 1~10위를 "현재 상영작"으로, KOBIS 개봉 예정작을 "상영 예정작"으로 바꿉니다.
async function loadLiveChart() { // 어제 박스오피스를 받은 뒤 실행합니다.
  if (!kobisKey || !boxCache.daily) return; // 키가 없거나 순위를 못 받았으면 고정 자료를 그대로 둡니다.
  let upcoming = []; // 개봉 예정작입니다.
  try { upcoming = await loadUpcomingMovies(); } catch (error) { console.error(error); } // 실패하면 예정작 없이 진행합니다.
  movies.forEach((movie) => { if (movie.status === "now" || movie.status === "soon") movie.status = "old"; }); // 11월 고정 상영작·예정작은 숨깁니다. (순위에 있는 영화는 아래에서 다시 살립니다)
  const nowMovies = boxCache.daily.rows.map((row) => { // 어제 순위 줄마다
    const movie = movies.find((item) => item.id === row.movieId); // 연결된 영화입니다.
    movie.status = "now"; // 현재 상영작으로 놓습니다.
    movie.liveRank = row.rank; // 어제 순위입니다.
    movie.rankMove = row.isNew ? "NEW" : row.change; // 그 전날보다 순위가 얼마나 바뀌었는지입니다. (새로 들면 NEW)
    movie.dayAudience = row.dayAudience; // 어제 관객 수입니다.
    movie.audience = row.totalAudience; // 누적 관객입니다.
    movie.openDate = movie.openDate || toDashDate(row.openDate); // 개봉일이 없으면 채웁니다.
    return movie; // 영화를 돌려줍니다.
  }); // 상영작 만들기를 마칩니다.
  const soonMovies = upcoming.filter((item) => !movies.some((movie) => movie.kobisCd === item.movieCd && movie.status === "now")).map((item, index) => { // 상영작과 겹치지 않는 예정작마다
    const id = Number(item.movieCd); // KOBIS 코드를 번호로 씁니다.
    let movie = movies.find((other) => other.id === id || normalizeTitle(other.title) === normalizeTitle(item.movieNm)); // 이미 있는 영화인지 확인합니다.
    if (!movie) { // 처음 보는 영화면
      const [color1, color2] = KOBIS_COLORS[(index + 2) % KOBIS_COLORS.length]; // 색 포스터 색을 고릅니다.
      movie = { id, title: item.movieNm, age: null, rate: null, audience: 0, icon: "🎬", color1, color2, wiki: null }; // 새 영화 정보입니다.
      movies.push(movie); // 목록에 더합니다.
    } // 새 영화 만들기를 마칩니다.
    Object.assign(movie, { status: "soon", rate: null, reopen: false, kobisCd: item.movieCd, openDate: toDashDate(item.openDt), enName: movie.enName || item.movieNmEn, prdtYear: item.prdtYear, genre: item.genreAlt.split(",").slice(0, 2).join("·") }); // 예정작 정보로 맞춥니다.
    return movie; // 영화를 돌려줍니다.
  }); // 예정작 만들기를 마칩니다.
  liveChart = true; // 실시간 차트로 바꿨다고 표시합니다.
  sortSelect.querySelector('option[value="rate"]').textContent = "순위순"; // 예매율 대신 순위(예정작은 개봉일)로 정렬합니다.
  document.getElementById("chartDate").textContent = chartDateText(); // 기준 글자를 바꿉니다.
  renderChart(); // 무비차트를 다시 그립니다.
  await Promise.all(nowMovies.map(fillMovieInfo)); // 상영작 등급·영어 이름을 채웁니다.
  nowMovies.concat(soonMovies).forEach(loadMoviePoster); // 포스터를 찾습니다. (찾는 대로 바뀝니다)
  renderChart(); // 등급이 채워졌으니 다시 그립니다.
  if (boxType === "daily") renderHero(makeBoxHeroItems("daily")); // 배너에도 등급을 반영합니다.
} // 실시간 무비차트 함수를 마칩니다.

// ----- 이벤트 연결 -----
menuButton.addEventListener("click", toggleMenu); // 햄버거 버튼을 누르면 메뉴를 열고 닫습니다.
mainMenu.addEventListener("click", () => { if (mainMenu.classList.contains("open")) toggleMenu(); }); // 메뉴 항목을 누르면 열린 메뉴를 닫습니다.
document.getElementById("heroPrev").addEventListener("click", () => { showSlide(currentSlide - 1); restartAutoSlide(); }); // 이전 화살표를 누르면 이전 배너를 보여 줍니다.
document.getElementById("heroNext").addEventListener("click", () => { showSlide(currentSlide + 1); restartAutoSlide(); }); // 다음 화살표를 누르면 다음 배너를 보여 줍니다.
tabButtons.forEach((tab) => tab.addEventListener("click", changeTab)); // 탭을 누르면 목록을 바꿉니다.
movieSearch.addEventListener("input", renderChart); // 검색어를 칠 때마다 목록을 걸러 줍니다.
sortSelect.addEventListener("change", renderChart); // 정렬을 바꾸면 목록을 다시 세웁니다.
periodSelect.addEventListener("change", renderChart); // 개봉 시기를 바꾸면 목록을 다시 거릅니다.
ageFilter.addEventListener("click", changeAge); // 등급 버튼을 누르면 목록을 거릅니다.
document.addEventListener("click", handleDetailClick); // 페이지 어디서든 상세 버튼을 누르면 상세 창을 엽니다.
document.addEventListener("click", handleCgvClick); // CGV 예매 링크를 누르면 영화 이름을 복사합니다.
document.addEventListener("click", handleLikeClick); // 하트나 '찜한 영화' 버튼을 누르면 찜을 바꾸거나 거릅니다.
document.querySelectorAll(".box-tab").forEach((tab) => tab.addEventListener("click", () => loadBoxOffice(tab.dataset.box))); // 어제·지난주·지난 주말 버튼을 누르면 그 순위를 불러옵니다.
document.getElementById("dialogClose").addEventListener("click", () => movieDialog.close()); // 닫기 버튼을 누르면 상세 창을 닫습니다.
movieDialog.addEventListener("click", (event) => { if (event.target === movieDialog) movieDialog.close(); }); // 창 바깥 어두운 곳을 누르면 상세 창을 닫습니다.
movieDialog.addEventListener("close", () => { openedMovieId = null; }); // 창이 닫히면 열린 영화 번호를 지웁니다. (Esc 키로 닫아도 실행)

// ----- 처음 화면 그리기 -----
document.getElementById("chartDate").textContent = CHART_DATE_TEXT; // 무비차트 기준 날짜를 씁니다.
renderHero(makeStaticHeroItems()); // 배너를 만듭니다. (KOBIS 순위를 받으면 그 1~3위로 바뀝니다)
restartAutoSlide(); // 배너 자동 넘김을 시작합니다.
renderChart(); // 처음에는 현재 상영작을 예매율순으로 보여 줍니다.
loadBoxOffice("daily").then(loadLiveChart); // 어제 박스오피스를 불러오고, 받으면 무비차트도 최신 자료로 바꿉니다. (키가 없으면 고정 자료)
loadPosterImages(); // 위키백과에 사진이 있는 영화는 사진 포스터로 바꿉니다.
