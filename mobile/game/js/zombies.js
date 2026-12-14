/**
 * js/zombies.js
 * 역할: 좀비 모양 만들기, 배치, 플레이어 추격.
 * 사용처: index.html 에서 <script src="js/zombies.js"> 로 불러온다.
 * 의존: config.js, scene.js, world.js, player.js (먼저 불러와야 함)
 */

// ===== 1. 좀비 =====
// 지금 세상에 있는 좀비 목록. 각 좀비 = { body: 몸체(물리), mesh: 화면에 보이는 모양 }
const zombies = [];

// PERF: 좀비들은 모양·재질이 같으므로 하나씩만 만들어 모두 같이 쓴다
// 좀비 모양 (직접 디자인한 단순한 상자 인형): 몸통 + 머리 + 눈 두 개
const ZOMBIE_PARTS = {
  bodyGeometry: new THREE.BoxGeometry(0.6, 1.3, 0.4),
  headGeometry: new THREE.BoxGeometry(0.5, 0.5, 0.5),
  eyeGeometry: new THREE.BoxGeometry(0.1, 0.08, 0.02),
  bodyMaterial: new THREE.MeshLambertMaterial({ color: 0x3b6e5a }),
  headMaterial: new THREE.MeshLambertMaterial({ color: 0x6fa36a }),
  eyeMaterial: new THREE.MeshBasicMaterial({ color: 0xff3030 }), // Basic: 빛과 상관없이 밝게 보여 어둠 속에서도 눈이 빛남
};

/**
 * 좀비 한 마리의 모양(Group)을 만든다. 발 위치가 (0, 0, 0)이고 얼굴은 +z 쪽을 본다.
 * @returns {THREE.Group}
 */
function createZombieMesh() {
  // Group: 여러 Mesh 를 하나로 묶어 함께 움직이게 하는 상자
  const group = new THREE.Group();
  const body = new THREE.Mesh(ZOMBIE_PARTS.bodyGeometry, ZOMBIE_PARTS.bodyMaterial);
  body.position.y = 0.65; // 몸통 높이의 절반 → 몸통 바닥이 발 위치
  const head = new THREE.Mesh(ZOMBIE_PARTS.headGeometry, ZOMBIE_PARTS.headMaterial);
  head.position.y = 1.55; // 몸통(1.3) 위에 머리 절반(0.25)
  group.add(body, head);
  // 눈 두 개를 얼굴 앞면(+z)에 붙인다
  for (const eyeX of [-0.12, 0.12]) {
    const eye = new THREE.Mesh(ZOMBIE_PARTS.eyeGeometry, ZOMBIE_PARTS.eyeMaterial);
    eye.position.set(eyeX, 1.6, 0.26);
    group.add(eye);
  }
  return group;
}

/**
 * 좀비를 플레이어 주변의 무작위 위치(땅 위)로 보낸다.
 * @param {{body: object, mesh: THREE.Group}} zombie
 */
function placeZombieNearPlayer(zombie) {
  const player = state.player;
  // 무작위 방향과 거리
  const angle = Math.random() * Math.PI * 2;
  const minDistance = CONFIG.ZOMBIE_SPAWN_MIN_DISTANCE;
  const distance = minDistance + Math.random() * (CONFIG.ZOMBIE_SPAWN_MAX_DISTANCE - minDistance);
  const x = Math.floor(player.position.x + Math.cos(angle) * distance);
  const z = Math.floor(player.position.z + Math.sin(angle) * distance);
  // 그 칸의 땅 위에 세운다. 플레이어가 쌓은 블록에 묻히면 빠져나올 때까지 한 칸씩 올린다
  const body = zombie.body;
  body.position.set(x + 0.5, getTerrainHeight(x, z), z + 0.5);
  while (isBodyColliding(body) && body.position.y < WORLD_HEIGHT_LIMIT) {
    body.position.y += 1;
  }
  body.velocity.set(0, 0, 0);
  zombie.mesh.position.copy(body.position);
}

/**
 * 설정한 수만큼 좀비를 만든다. (게임 시작 시 한 번)
 */
function initZombies() {
  for (let i = 0; i < CONFIG.ZOMBIE_COUNT; i++) {
    const zombie = {
      // 몸 크기는 플레이어와 같게 → 플레이어가 지나가는 곳은 좀비도 지나간다
      body: createBody(new THREE.Vector3(), CONFIG.PLAYER_WIDTH, CONFIG.PLAYER_HEIGHT),
      mesh: createZombieMesh(),
    };
    placeZombieNearPlayer(zombie);
    scene.add(zombie.mesh);
    zombies.push(zombie);
  }
}

/**
 * 좀비들을 플레이어 쪽으로 걷게 한다. (중력·충돌은 플레이어와 같은 updateBody 사용)
 * @param {number} dt - 흐른 시간(초)
 */
function updateZombies(dt) {
  const playerPosition = state.player.position;
  for (const zombie of zombies) {
    const body = zombie.body;
    // 플레이어까지의 가로 방향 (높이 차이는 무시)
    const toPlayer = new THREE.Vector3(playerPosition.x - body.position.x, 0, playerPosition.z - body.position.z);
    const distance = toPlayer.length();

    // 너무 멀어지거나 세상 밖으로 떨어진 좀비는 근처로 다시 보낸다 (좀비 수가 늘지 않게 재사용)
    if (distance > CONFIG.ZOMBIE_DESPAWN_DISTANCE || body.position.y < CONFIG.FALL_LIMIT_Y) {
      placeZombieNearPlayer(zombie);
      continue;
    }

    // 플레이어 쪽으로 걷는다 (아주 가까우면 멈춤)
    const direction = toPlayer.normalize();
    const speed = distance > CONFIG.ZOMBIE_STOP_DISTANCE ? CONFIG.ZOMBIE_SPEED : 0;
    body.velocity.x = direction.x * speed;
    body.velocity.z = direction.z * speed;

    const oldX = body.position.x;
    const oldZ = body.position.z;
    updateBody(body, dt);
    // 걸으려 했는데 거의 못 움직였으면 블록에 막힌 것 → 땅에 있을 때 점프해서 넘어간다
    const movedDistance = Math.hypot(body.position.x - oldX, body.position.z - oldZ);
    const isBlocked = speed > 0 && movedDistance < speed * dt * 0.5;
    if (isBlocked && body.isOnGround) {
      body.velocity.y = CONFIG.JUMP_POWER;
    }

    // 화면 속 모양을 몸체 위치로 옮기고, 얼굴(+z)이 플레이어를 보게 돌린다
    zombie.mesh.position.copy(body.position);
    zombie.mesh.rotation.y = Math.atan2(direction.x, direction.z);
  }
}
