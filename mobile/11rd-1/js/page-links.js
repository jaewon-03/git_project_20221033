// ===== 다른 페이지 메뉴 =====
// 5개 실습 페이지(음식추천·날씨·영화·버스·관광)를 서로 잇는 메뉴입니다.
// "다른 페이지" 버튼을 누르면 나머지 4개 페이지 목록이 펼쳐지고, 다시 누르거나 바깥을 누르면 접힙니다.

const pageLinksButton = document.getElementById("pageLinksButton"); // "다른 페이지" 버튼입니다.
const pageLinksList = document.getElementById("pageLinksList"); // 버튼 아래로 펼쳐지는 페이지 목록입니다.

function setPageLinksOpen(open) { // 목록을 열거나(true) 닫는(false) 함수입니다.
  pageLinksList.hidden = !open; // 열 때는 보이게, 닫을 때는 숨깁니다.
  pageLinksButton.setAttribute("aria-expanded", String(open)); // 화면 읽기 프로그램에 열림 상태를 알려 줍니다.
} // 열기·닫기 함수를 마칩니다.

pageLinksButton.addEventListener("click", function () { // 버튼을 누르면
  setPageLinksOpen(pageLinksList.hidden); // 닫혀 있으면 열고, 열려 있으면 닫습니다.
}); // 버튼 누름 처리를 마칩니다.

document.addEventListener("click", function (event) { // 화면 아무 곳이나 누르면
  if (!event.target.closest("#pageLinks")) { // 메뉴 바깥을 누른 경우에만
    setPageLinksOpen(false); // 목록을 닫습니다.
  } // 조건을 마칩니다.
}); // 바깥 누름 처리를 마칩니다.

document.addEventListener("keydown", function (event) { // 키보드를 누르면
  if (event.key === "Escape" && !pageLinksList.hidden) { // Esc 키이고 목록이 열려 있으면
    setPageLinksOpen(false); // 목록을 닫고
    pageLinksButton.focus(); // 버튼으로 돌아갑니다.
  } // 조건을 마칩니다.
}); // 키보드 처리를 마칩니다.
