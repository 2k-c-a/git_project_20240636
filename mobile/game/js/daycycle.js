/**
 * js/daycycle.js
 * 역할: 낮과 밤. 시각이 흐르면 해와 달이 하늘을 돌고, 하늘색·안개·빛 세기가 바뀐다. 밤에는 별이 뜬다.
 * 사용처: index.html 에서 <script src="js/daycycle.js"> 로 불러온다.
 * 의존: config.js, scene.js, world.js (먼저 불러와야 함)
 */

// ===== 1. 시각 =====
// 하루 중 지금 시각 (0 ~ 1). 0 = 해 뜸, 0.25 = 한낮, 0.5 = 해 짐, 0.75 = 한밤
state.timeOfDay = CONFIG.START_TIME_OF_DAY;
// 지금 낮 밝기 (0 = 깜깜한 밤, 1 = 환한 낮). updateDayCycle 이 매 프레임 계산한다
state.daylight = 1;
// 지난 프레임에 밤이었는가 (밤·낮이 바뀌는 순간에 알림을 띄우기 위해)
let wasNight = false;

/**
 * 해의 높이 (-1 ~ 1). 0보다 크면 해가 지평선 위에 있다.
 */
function getSunHeight() {
  return Math.sin(state.timeOfDay * Math.PI * 2);
}

/**
 * 지금이 밤인가? (해가 지평선 아래로 내려갔으면 밤)
 * 몬스터는 밤에만 나타난다.
 */
function isNight() {
  return getSunHeight() < -0.05;
}

/**
 * a 에서 b 사이에서 x 가 어디쯤인지 0 ~ 1 로 부드럽게 바꾼다. (밝기가 갑자기 바뀌지 않게)
 */
function smoothStep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// ===== 2. 해·달·별 만들기 =====
/**
 * 작은 픽셀 그림을 캔버스에 그려 텍스처로 만든다. (그림 파일 없이 코드로 그림)
 * @param {function(CanvasRenderingContext2D): void} draw - 16×16 칸에 그리는 함수
 */
function createPixelTexture(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  draw(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter; // 확대해도 또렷한 네모 픽셀
  texture.minFilter = THREE.NearestFilter;
  return texture;
}

// 해: 노란 네모 + 밝은 가운데
const sunTexture = createPixelTexture((context) => {
  context.fillStyle = '#ffcf3a';
  context.fillRect(1, 1, 14, 14);
  context.fillStyle = '#fff4a8';
  context.fillRect(4, 4, 8, 8);
});
// 달: 회백색 네모 + 어두운 구덩이 몇 개
const moonTexture = createPixelTexture((context) => {
  context.fillStyle = '#e6e9f2';
  context.fillRect(2, 2, 12, 12);
  context.fillStyle = '#b7bccb';
  for (const [x, y, size] of [[4, 4, 3], [9, 6, 2], [6, 10, 2], [11, 11, 1]]) context.fillRect(x, y, size, size);
});

/**
 * 하늘에 띄울 판(해·달)을 만든다. 안개·빛의 영향을 받지 않고 항상 같은 밝기로 보인다.
 */
function createSkyPlane(texture, size) {
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    fog: false,          // 멀리 있어도 안개에 묻히지 않게
    depthWrite: false,   // 하늘 뒤쪽에 있는 것처럼 (지형을 가리지 않게)
    transparent: true,   // 그림의 투명한 가장자리를 비워 둔다 (안 하면 검은 테두리가 보임)
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  mesh.renderOrder = -1; // 지형보다 먼저 그려서 지형 뒤에 있는 것처럼 보이게
  scene.add(mesh);
  return mesh;
}
const sunMesh = createSkyPlane(sunTexture, 40);
const moonMesh = createSkyPlane(moonTexture, 28);

/**
 * 별: 하늘 전체에 흩뿌린 작은 점들. 밤에만 보인다.
 */
function createStars() {
  const positions = [];
  for (let i = 0; i < CONFIG.STAR_COUNT; i++) {
    // 공 표면 위의 무작위 방향 (위쪽 하늘에 더 많이)
    const direction = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 1.2 - 0.2, Math.random() * 2 - 1).normalize();
    direction.multiplyScalar(CONFIG.SUN_DISTANCE * 1.1);
    positions.push(direction.x, direction.y, direction.z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false,
  });
  const stars = new THREE.Points(geometry, material);
  stars.renderOrder = -2;
  scene.add(stars);
  return stars;
}
const stars = createStars();

// ===== 3. 매 프레임 갱신 =====
// 색을 섞을 때 쓰는 색 객체 (매 프레임 새로 만들지 않도록 한 번만 만든다)
const DAY_SKY = new THREE.Color(CONFIG.DAY_SKY_COLOR);
const NIGHT_SKY = new THREE.Color(CONFIG.NIGHT_SKY_COLOR);
const SUNSET_SKY = new THREE.Color(CONFIG.SUNSET_SKY_COLOR);
const skyColor = new THREE.Color();

/**
 * 시각을 흘려보내고 해·달·별·하늘색·빛을 맞춘다.
 * @param {number} dt - 흐른 시간(초). 일시정지 중에는 0 을 넘겨 시간이 멈춘다
 */
function updateDayCycle(dt) {
  state.timeOfDay = (state.timeOfDay + dt / CONFIG.DAY_LENGTH_SECONDS) % 1;
  const angle = state.timeOfDay * Math.PI * 2;
  const sunHeight = Math.sin(angle);
  // 해가 지평선 조금 아래(-0.15)부터 조금 위(0.2)까지 올라오는 동안 밝아진다
  state.daylight = smoothStep(-0.15, 0.2, sunHeight);

  // 해는 동쪽(+x)에서 떠서 서쪽(-x)으로 진다. 달은 항상 해의 반대편
  const sunDirection = new THREE.Vector3(Math.cos(angle), sunHeight, 0.25).normalize();
  placeSkyPlane(sunMesh, sunDirection);
  placeSkyPlane(moonMesh, sunDirection.clone().negate());
  stars.position.copy(camera.position);
  stars.material.opacity = 1 - state.daylight;
  stars.visible = state.daylight < 0.95;

  // 하늘색: 밤 → 낮으로 섞고, 해가 지평선 근처면 노을색을 더 섞는다
  skyColor.copy(NIGHT_SKY).lerp(DAY_SKY, state.daylight);
  const sunsetAmount = Math.max(0, 1 - Math.abs(sunHeight) / 0.25) * 0.55;
  skyColor.lerp(SUNSET_SKY, sunsetAmount);
  scene.background.copy(skyColor);
  scene.fog.color.copy(skyColor); // 안개도 하늘색과 같아야 지형 끝이 하늘에 자연스럽게 녹는다

  // 빛: 낮에는 해에서, 밤에는 달에서 비춘다
  ambientLight.intensity = CONFIG.NIGHT_AMBIENT_LIGHT
    + (CONFIG.DAY_AMBIENT_LIGHT - CONFIG.NIGHT_AMBIENT_LIGHT) * state.daylight;
  if (sunHeight > 0) {
    sunLight.position.copy(sunDirection).multiplyScalar(100);
    sunLight.intensity = CONFIG.SUN_LIGHT_INTENSITY * state.daylight;
    sunLight.color.set(0xffffff);
  } else {
    sunLight.position.copy(sunDirection).negate().multiplyScalar(100);
    sunLight.intensity = CONFIG.MOON_LIGHT_INTENSITY;
    sunLight.color.set(0xaab8ff); // 푸르스름한 달빛
  }

  announceDayChange();
}

/**
 * 해·달 판을 카메라에서 direction 방향으로 멀리 두고, 카메라를 바라보게 한다.
 */
function placeSkyPlane(mesh, direction) {
  mesh.position.copy(camera.position).addScaledVector(direction, CONFIG.SUN_DISTANCE);
  mesh.lookAt(camera.position);
}

/**
 * 밤이 되거나 아침이 되는 순간 알림을 띄운다.
 */
function announceDayChange() {
  const night = isNight();
  if (night === wasNight) return;
  wasNight = night;
  showMessage(night ? '밤이 되었습니다. 몬스터가 나타납니다!' : '아침이 되었습니다. 햇빛을 받은 몬스터는 불탑니다', 3);
}
