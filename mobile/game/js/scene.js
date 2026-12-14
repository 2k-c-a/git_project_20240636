/**
 * js/scene.js
 * 역할: 장면·카메라·렌더러·빛을 준비한다.
 * 사용처: index.html 에서 <script src="js/scene.js"> 로 불러온다.
 * 의존: config.js (먼저 불러와야 함)
 */

// ===== 1. 화면 준비 (장면 · 카메라 · 렌더러) =====
// 장면(scene): 물체들을 올려 두는 무대
const scene = new THREE.Scene();
// 배경을 하늘색으로 칠한다
scene.background = new THREE.Color(CONFIG.DAY_SKY_COLOR); // 낮·밤에 따라 daycycle.js 가 바꾼다

// 카메라: 플레이어의 눈. (시야각 75도, 화면 비율, 가장 가까운/먼 거리)
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
// NOTE: 'YXZ' 순서로 돌려야 좌우(Y)를 먼저 돌고 위아래(X)를 나중에 돌아서 화면이 기울지 않는다
camera.rotation.order = 'YXZ';

// 렌더러: 장면을 카메라로 찍어서 화면(canvas)에 그려 주는 도구
const renderer = new THREE.WebGLRenderer({ antialias: true });
// 그림판 크기를 브라우저 창 크기에 맞춘다
renderer.setSize(window.innerWidth, window.innerHeight);
// 만들어진 그림판(canvas)을 웹 페이지에 붙인다
document.body.appendChild(renderer.domElement);

// ===== 2. 빛 =====
// 은은한 전체 빛: 그림자 쪽도 너무 까맣지 않게 한다
const ambientLight = new THREE.AmbientLight(0xffffff, CONFIG.DAY_AMBIENT_LIGHT);
scene.add(ambientLight);
// 햇빛: 한 방향에서 비추어 면마다 밝기가 달라 입체감이 생긴다 (방향·세기는 daycycle.js 가 해 위치에 맞춰 바꾼다)
const sunLight = new THREE.DirectionalLight(0xffffff, CONFIG.SUN_LIGHT_INTENSITY);
sunLight.position.set(50, 100, 30);
scene.add(sunLight);
