/**
 * js/noise.js
 * 역할: 지형 모양을 만드는 난수·심플렉스 노이즈 함수.
 * 사용처: index.html 에서 <script src="js/noise.js"> 로 불러온다.
 * 의존: 없음 (먼저 불러와야 함)
 */

// ===== 1. 지형 생성 (심플렉스 노이즈) =====
/**
 * 씨앗값으로 항상 같은 순서의 난수를 만드는 함수를 돌려준다. (mulberry32 방식)
 * @param {number} seed - 씨앗값
 * @returns {function(): number} 호출할 때마다 0 이상 1 미만의 수를 돌려주는 함수
 */
function createRandom(seed) {
  let value = seed;
  /**
   * 다음 난수 하나를 돌려준다. (호출할 때마다 value 가 바뀌어 다른 수가 나온다)
   * @returns {number} 0 이상 1 미만
   */
  return function getNextRandom() {
    // 비트 연산으로 값을 마구 섞는다 (원리는 몰라도 된다: "섞는 공식"이라고 생각하자)
    value = (value + 0x6d2b79f5) | 0;
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 2D 심플렉스 노이즈 함수를 만든다.
 * 노이즈: 가까운 좌표끼리는 비슷한 값, 먼 좌표는 다른 값을 주는 "부드러운 난수".
 * 이 값을 땅 높이로 쓰면 자연스러운 산과 계곡이 생긴다.
 * (Stefan Gustavson 의 공개 알고리즘을 따라 직접 구현 — 외부 라이브러리 없음)
 * NOTE: 이 함수 안쪽은 수학 공식이라 한 줄씩 이해하지 않아도 괜찮다.
 *       "좌표를 넣으면 부드럽게 변하는 -1 ~ 1 값이 나온다"는 결과만 알면 게임을 고칠 수 있다.
 * @param {number} seed - 씨앗값
 * @returns {function(number, number): number} (x, z) 를 넣으면 -1 ~ 1 값을 돌려주는 함수
 */
function createNoise2D(seed) {
  const random = createRandom(seed);
  // 0~255 를 씨앗값에 따라 섞은 표 (각 격자점의 기울기를 고르는 데 쓴다)
  const shuffled = [];
  for (let i = 0; i < 256; i++) shuffled.push(i);
  for (let i = 255; i > 0; i--) {
    const swapIndex = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[i]];
  }
  // 범위를 넘지 않게 두 번 이어 붙인다 (512칸)
  const permutation = new Uint8Array(512);
  for (let i = 0; i < 512; i++) permutation[i] = shuffled[i & 255];

  // 격자점에서 고를 수 있는 기울기 방향 8가지
  const GRADIENTS = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
  // 정사각형 격자 ↔ 삼각형 격자 변환 상수
  const SKEW = 0.5 * (Math.sqrt(3) - 1);
  const UNSKEW = (3 - Math.sqrt(3)) / 6;

  /**
   * 삼각형 꼭짓점 하나가 이 위치에 주는 영향을 계산한다.
   * @param {number} gradientIndex - 이 꼭짓점에서 쓸 기울기 번호
   * @param {number} x - 꼭짓점에서 이 위치까지의 x 거리
   * @param {number} y - 꼭짓점에서 이 위치까지의 y 거리
   * @returns {number} 영향의 크기 (꼭짓점에서 멀면 0)
   */
  function getCornerValue(gradientIndex, x, y) {
    let falloff = 0.5 - x * x - y * y; // 꼭짓점에서 멀수록 작아진다
    if (falloff < 0) return 0;         // 너무 멀면 영향 없음
    falloff *= falloff;
    const gradient = GRADIENTS[gradientIndex % 8];
    return falloff * falloff * (gradient[0] * x + gradient[1] * y);
  }

  /**
   * (xInput, yInput) 위치의 노이즈 값을 구한다.
   * @returns {number} 대략 -1 ~ 1
   */
  return function noise2D(xInput, yInput) {
    // 1) 이 점이 들어 있는 삼각형을 찾는다
    const skewAmount = (xInput + yInput) * SKEW;
    const cellX = Math.floor(xInput + skewAmount);
    const cellY = Math.floor(yInput + skewAmount);
    const unskewAmount = (cellX + cellY) * UNSKEW;
    const x0 = xInput - (cellX - unskewAmount);
    const y0 = yInput - (cellY - unskewAmount);
    const stepX = x0 > y0 ? 1 : 0;
    const stepY = x0 > y0 ? 0 : 1;
    const x1 = x0 - stepX + UNSKEW;
    const y1 = y0 - stepY + UNSKEW;
    const x2 = x0 - 1 + 2 * UNSKEW;
    const y2 = y0 - 1 + 2 * UNSKEW;
    // 2) 세 꼭짓점의 영향을 더한다
    const ix = cellX & 255;
    const iy = cellY & 255;
    const total =
      getCornerValue(permutation[ix + permutation[iy]], x0, y0) +
      getCornerValue(permutation[ix + stepX + permutation[iy + stepY]], x1, y1) +
      getCornerValue(permutation[ix + 1 + permutation[iy + 1]], x2, y2);
    // 3) 결과가 대략 -1 ~ 1 이 되도록 늘린다
    return 70 * total;
  };
}
