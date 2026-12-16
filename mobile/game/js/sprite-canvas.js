/**
 * sprite-canvas.js
 * 역할: 물건 그림을 그릴 16×16 그림판과 색을 준비한다.
 * 사용처: tool-drawings.js·goods-drawings.js가 그림을 그릴 때 쓴다.
 */


export const SPRITE_SIZE = 16;             // 물건 그림 크기 (16×16 픽셀)

// ----- 픽셀 그림: 16×16 칸에 색을 찍어 만든다 -----
export const COLORS = {                    // 그림에 쓰는 색 (직접 정함)
  outline: '#2b2b30',               // 테두리
  wood: '#8a5a2e',                  // 나무 손잡이
  woodDark: '#5c3a1c',              // 어두운 나무
  guard: '#c99a3c',                 // 칼 손잡이 막이 (황동색)
  string: '#e8e4d8',                // 활시위
};

/**
 * 빈 16×16 그림(칸마다 색 또는 null)을 만들고, 점·선을 찍는 도구를 준다.
 * @returns {{grid: (string|null)[][], dot: function, line: function}}
 */
export function createSprite() {
  const grid = Array.from({ length: SPRITE_SIZE }, () => Array(SPRITE_SIZE).fill(null)); // 모두 투명
  const dot = (x, y, color) => {                                                // 점 하나
    if (x >= 0 && x < SPRITE_SIZE && y >= 0 && y < SPRITE_SIZE) grid[y][x] = color; // 그림 안이면 칠합니다.
  };
  const line = (x0, y0, x1, y1, color) => {                                     // 두 점을 잇는 선
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));               // 찍을 점 수
    for (let i = 0; i <= steps; i++) {                                          // 점마다
      const progress = steps === 0 ? 0 : i / steps;                                    // 0~1 진행
      dot(Math.round(x0 + (x1 - x0) * progress), Math.round(y0 + (y1 - y0) * progress), color); // 가장 가까운 칸에 찍습니다.
    }
  };
  return { grid, dot, line };                                                   // 그림판과 그리는 도구
}
