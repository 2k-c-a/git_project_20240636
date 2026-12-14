/**
 * js/arrows.js
 * 역할: 화살. 해골이 플레이어에게 쏘는 화살과, 플레이어가 활로 쏘는 화살을 날리고 맞았는지 검사한다.
 * 사용처: index.html 에서 <script src="js/arrows.js"> 로 불러온다.
 * 의존: config.js, scene.js, world.js, player.js, mobs.js (먼저 불러와야 함)
 */

// ===== 1. 화살 만들기 =====
// 날아가는 중인 화살 목록. 항목 = { mesh, velocity, owner, damage, secondsLeft }
const arrows = [];
// 화살 모양은 모두 같으므로 한 번만 만들어 함께 쓴다 (길이 방향 = z)
const ARROW_GEOMETRY = new THREE.BoxGeometry(0.06, 0.06, 0.7);
const ARROW_MATERIAL = new THREE.MeshLambertMaterial({ color: 0xc8c0b0 });

/**
 * 화살을 쏜다.
 * @param {THREE.Vector3} from - 출발 위치
 * @param {THREE.Vector3} direction - 날아갈 방향 (길이 1)
 * @param {number} speed - 속도 (초당 블록 수)
 * @param {string} owner - 'monster'(해골이 쏨 → 플레이어를 맞힘) 또는 'player'(플레이어가 쏨 → 몹을 맞힘)
 * @param {number} damage - 맞으면 깎는 체력
 */
function shootArrow(from, direction, speed, owner, damage) {
  const mesh = new THREE.Mesh(ARROW_GEOMETRY, ARROW_MATERIAL);
  mesh.position.copy(from);
  scene.add(mesh);
  arrows.push({
    mesh,
    velocity: direction.clone().multiplyScalar(speed),
    owner,
    damage,
    secondsLeft: CONFIG.ARROW_LIFETIME_SECONDS,
  });
}

/**
 * 화살 하나를 지운다.
 * @param {number} index - arrows 목록에서의 번호
 */
function removeArrow(index) {
  scene.remove(arrows[index].mesh);
  arrows.splice(index, 1);
}

// ===== 2. 날리기와 맞히기 =====
// 한 번에 검사하는 최대 이동 거리. 화살이 빨라서 한 프레임에 몸을 통과해 버리지 않게 잘게 나눈다
const ARROW_CHECK_STEP = 0.25;

/**
 * 모든 화살을 움직이고, 블록·플레이어·몹에 맞았는지 검사한다.
 * @param {number} dt - 흐른 시간(초)
 */
function updateArrows(dt) {
  // 뒤에서부터 돌아야 도중에 지워도 번호가 꼬이지 않는다
  for (let i = arrows.length - 1; i >= 0; i--) {
    const arrow = arrows[i];
    arrow.secondsLeft -= dt;
    if (arrow.secondsLeft <= 0) {
      removeArrow(i);
      continue;
    }
    // 중력: 화살은 날아가며 조금씩 아래로 휜다
    arrow.velocity.y -= CONFIG.ARROW_GRAVITY * dt;
    // 이번 프레임에 움직일 거리를 작은 걸음으로 나눠서 검사한다
    const stepCount = Math.max(1, Math.ceil((arrow.velocity.length() * dt) / ARROW_CHECK_STEP));
    let isHit = false;
    for (let step = 0; step < stepCount && !isHit; step++) {
      arrow.mesh.position.addScaledVector(arrow.velocity, dt / stepCount);
      isHit = checkArrowHit(arrow);
    }
    if (isHit) {
      removeArrow(i);
      continue;
    }
    // 화살이 날아가는 방향을 바라보게 돌린다 (모양의 길이 방향 z 를 속도 방향으로)
    arrow.mesh.lookAt(arrow.mesh.position.clone().add(arrow.velocity));
  }
}

/**
 * 화살이 지금 위치에서 무언가에 맞았는지 검사하고, 맞았으면 피해를 준다.
 * @returns {boolean} 맞았으면 true (화살이 사라진다)
 */
function checkArrowHit(arrow) {
  const position = arrow.mesh.position;
  // 블록에 꽂히면 그냥 사라진다
  if (isSolidBlock(getBlock(Math.floor(position.x), Math.floor(position.y), Math.floor(position.z)))) {
    return true;
  }
  if (arrow.owner === 'monster') {
    // 해골 화살 → 플레이어 (근처 동물이 대신 맞을 수도 있다)
    if (isPointInsideBody(position, state.player, 0.1)) {
      monsterAttacksPlayer(arrow.damage);
      return true;
    }
    return false;
  }
  // 플레이어 화살 → 몹 (타고 있는 말은 맞히지 않는다)
  for (const mob of mobs) {
    if (mob === state.riddenMob) continue;
    if (isPointInsideBody(position, mob.body, 0.15)) {
      // 화살이 날아온 쪽(속도의 반대쪽)에서 밀려나게 한다
      const attackerPosition = position.clone().sub(arrow.velocity);
      damageMob(mob, arrow.damage, attackerPosition, true);
      return true;
    }
  }
  return false;
}

/**
 * 점이 몸체 상자 안에 있는지 검사한다.
 * @param {number} margin - 상자를 이만큼 넓혀서 검사한다 (가는 화살이 너무 안 맞지 않게)
 */
function isPointInsideBody(point, body, margin) {
  const halfWidth = body.width / 2 + margin;
  return Math.abs(point.x - body.position.x) < halfWidth
    && Math.abs(point.z - body.position.z) < halfWidth
    && point.y > body.position.y - margin
    && point.y < body.position.y + body.height + margin;
}

// ===== 3. 플레이어가 활 쏘기 =====
/**
 * 플레이어가 바라보는 방향으로 화살을 쏜다. (오른쪽 클릭 + 활을 고른 상태)
 */
function shootPlayerArrow() {
  const direction = new THREE.Vector3();
  camera.getWorldDirection(direction); // 카메라가 바라보는 방향 (길이 1)
  // 눈 바로 앞에서 출발해야 내 몸에 걸리지 않는다
  const from = camera.position.clone().addScaledVector(direction, 0.6);
  shootArrow(from, direction, CONFIG.BOW_ARROW_SPEED, 'player', CONFIG.BOW_DAMAGE);
}
