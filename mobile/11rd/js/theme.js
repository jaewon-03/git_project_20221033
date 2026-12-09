// 다크 모드 버튼: 🌙/☀️ 버튼을 누르면 밝은 화면과 어두운 화면을 바꿉니다.
// 처음 화면 색은 <head>의 짧은 스크립트가 먼저 정하고(깜빡임 방지), 이 파일은 버튼만 맡습니다.
const themeButton = document.getElementById("themeToggle"); // 🌙/☀️ 버튼입니다.
const themeKey = themeButton.dataset.key; // 고른 값을 저장할 이름입니다. (페이지마다 다름)
const themeMeta = document.querySelector('meta[name="theme-color"]'); // 폰 브라우저 주소창 색 설정입니다.

function isDarkTheme() { // 지금 어두운 화면인지 알려 줍니다.
  return document.documentElement.dataset.theme === "dark"; // <html data-theme="dark">이면 어두운 화면입니다.
} // 확인 함수를 마칩니다.

function syncThemeButton() { // 지금 화면에 맞게 버튼 그림과 설명을 바꿉니다.
  const dark = isDarkTheme(); // 어두운 화면인지 확인합니다.
  const label = dark ? "밝은 화면으로 바꾸기" : "어두운 화면으로 바꾸기"; // 버튼을 누르면 일어날 일입니다.
  themeButton.querySelector("span").textContent = dark ? "☀️" : "🌙"; // 어두우면 해, 밝으면 달 그림입니다.
  themeButton.setAttribute("aria-label", label); // 화면 읽기 프로그램이 읽는 이름입니다.
  themeButton.title = label; // 마우스를 올리면 보이는 설명입니다.
  themeButton.setAttribute("aria-pressed", String(dark)); // 다크 모드가 켜져 있는지 알려 줍니다.
  if (themeMeta) themeMeta.setAttribute("content", dark ? themeButton.dataset.darkColor : themeButton.dataset.lightColor); // 주소창 색도 맞춥니다.
} // 버튼 맞추기 함수를 마칩니다.

function setTheme(theme, remember) { // 화면 색을 바꿉니다. remember가 true면 다음에 와도 기억합니다.
  document.documentElement.dataset.theme = theme; // CSS가 data-theme 값을 보고 색을 바꿉니다.
  if (remember) { // 버튼으로 직접 고른 경우에만
    try { localStorage.setItem(themeKey, theme); } catch (error) { /* 저장하지 못해도 지금 화면은 바뀝니다. */ } // 고른 값을 저장합니다.
  } // 저장을 마칩니다.
  syncThemeButton(); // 버튼 그림을 맞춥니다.
} // 화면 색 바꾸기 함수를 마칩니다.

themeButton.addEventListener("click", () => { // 버튼을 누르면
  setTheme(isDarkTheme() ? "light" : "dark", true); // 반대 색으로 바꾸고 기억합니다.
}); // 버튼 처리를 마칩니다.

if (themeButton.dataset.follow === "system" && window.matchMedia) { // 기기 설정을 따르는 페이지이면
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (event) => { // 기기의 다크 모드 설정이 바뀌면
    let saved = null; // 직접 고른 값입니다.
    try { saved = localStorage.getItem(themeKey); } catch (error) { saved = null; } // 저장한 값을 읽습니다.
    if (!saved) setTheme(event.matches ? "dark" : "light", false); // 직접 고른 적이 없을 때만 기기 설정을 따라갑니다.
  }); // 기기 설정 처리를 마칩니다.
} // 기기 설정 따르기를 마칩니다.

syncThemeButton(); // 처음 열었을 때 버튼 그림을 맞춥니다.
