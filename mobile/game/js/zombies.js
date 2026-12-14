/**
 * js/zombies.js
 * 역할: 좀비 모양 만들기, 배치, 플레이어 추격, 공격받기·쓰러짐·다시 나타나기.
 * 사용처: index.html 에서 <script src="js/zombies.js"> 로 불러온다.
 * 의존: config.js, scene.js, world.js, player.js (먼저 불러와야 함)
 */

// ===== 1. 좀비 =====
// 지금 세상에 있는 좀비 목록. 각 좀비 = { body: 몸체(물리), mesh: 화면에 보이는 모양, health: 체력, ... }
const zombies = [];

// PERF: 좀비들은 모양이 같으므로 모양(geometry)은 하나씩만 만들어 모두 같이 쓴다
// NOTE: 몸통·머리 재질은 좀비마다 복사해서 쓴다. 같이 쓰면 한 마리를 때렸을 때 모두 빨개진다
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
  // 맞았을 때 이 좀비만 번쩍이도록 재질을 복사한다 (clone: 같은 설정의 새 재질)
  const bodyMaterial = ZOMBIE_PARTS.bodyMaterial.clone();
  const headMaterial = ZOMBIE_PARTS.headMaterial.clone();
  const body = new THREE.Mesh(ZOMBIE_PARTS.bodyGeometry, bodyMaterial);
  body.position.y = 0.65; // 몸통 높이의 절반 → 몸통 바닥이 발 위치
  const head = new THREE.Mesh(ZOMBIE_PARTS.headGeometry, headMaterial);
  head.position.y = 1.55; // 몸통(1.3) 위에 머리 절반(0.25)
  group.add(body, head);
  // 눈 두 개를 얼굴 앞면(+z)에 붙인다
  for (const eyeX of [-0.12, 0.12]) {
    const eye = new THREE.Mesh(ZOMBIE_PARTS.eyeGeometry, ZOMBIE_PARTS.eyeMaterial);
    eye.position.set(eyeX, 1.6, 0.26);
    group.add(eye);
  }
  // 번쩍임 효과에 쓸 재질을 기억해 둔다 (userData: Three.js 물체에 자유롭게 값을 붙여 두는 곳)
  group.userData.flashMaterials = [bodyMaterial, headMaterial];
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
  // 그 칸의 땅 위에 세운다. 나무나 플레이어가 쌓은 블록에 묻히면 빠져나올 때까지 한 칸씩 올린다
  // (아직 화면에 없는 청크일 수 있으므로 그 자리의 나무를 먼저 준비한다)
  generateTreesAround(getChunkCoordinate(x), getChunkCoordinate(z));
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
      health: CONFIG.ZOMBIE_MAX_HEALTH, // 남은 체력
      isDead: false,                   // 쓰러져서 다시 나타나기를 기다리는 중인가
      respawnSeconds: 0,               // 다시 나타나기까지 남은 시간(초)
      knockbackSeconds: 0,             // 뒤로 밀려나는 남은 시간(초)
      hitFlashSeconds: 0,              // 빨갛게 번쩍이는 남은 시간(초)
    };
    scene.add(zombie.mesh);
    respawnZombie(zombie);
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
    // 쓰러진 좀비는 기다렸다가 다시 나타난다
    if (zombie.isDead) {
      zombie.respawnSeconds -= dt;
      if (zombie.respawnSeconds <= 0) respawnZombie(zombie);
      continue;
    }
    updateHitFlash(zombie, dt);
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
    let speed = distance > CONFIG.ZOMBIE_STOP_DISTANCE ? CONFIG.ZOMBIE_SPEED : 0;
    if (zombie.knockbackSeconds > 0) {
      // 맞고 밀려나는 중에는 걷지 않고 밀려난 속도를 그대로 둔다
      zombie.knockbackSeconds -= dt;
      speed = 0;
    } else {
      body.velocity.x = direction.x * speed;
      body.velocity.z = direction.z * speed;
    }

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

// ===== 2. 좀비 공격받기 =====
/**
 * 좀비를 처음 상태(체력 가득, 보이는 상태)로 플레이어 근처에 다시 세운다.
 * @param {object} zombie
 */
function respawnZombie(zombie) {
  zombie.health = CONFIG.ZOMBIE_MAX_HEALTH;
  zombie.isDead = false;
  zombie.respawnSeconds = 0;
  zombie.knockbackSeconds = 0;
  zombie.hitFlashSeconds = 0;
  setZombieFlash(zombie, false);
  zombie.mesh.visible = true;
  placeZombieNearPlayer(zombie);
}

/**
 * 조준점 방향(광선)으로 도달 거리 안에서 가장 먼저 닿는 좀비를 찾는다.
 * NOTE: getTargetBlock() 이 raycaster 를 카메라 방향으로 맞춘 뒤에 불러야 한다
 * @returns {{zombie: object, distance: number} | null}
 */
function getAimedZombie() {
  // 살아 있는 좀비의 모양만 검사한다 (true: Group 안의 몸통·머리까지 검사)
  const aliveMeshes = zombies.filter((zombie) => !zombie.isDead).map((zombie) => zombie.mesh);
  const hits = raycaster.intersectObjects(aliveMeshes, true);
  if (hits.length === 0) return null;
  // 닿은 것은 몸통·머리 같은 부품이므로, 부품을 담은 Group(=좀비 mesh)으로 좀비를 찾는다
  const zombie = zombies.find((candidate) => candidate.mesh === hits[0].object.parent);
  return { zombie, distance: hits[0].distance };
}

/**
 * 좀비를 때린다: 체력을 깎고, 뒤로 밀어내고, 빨갛게 번쩍이게 한다. 체력이 0이면 쓰러진다.
 * @param {object} zombie
 */
function hitZombie(zombie) {
  zombie.health -= CONFIG.PLAYER_ATTACK_DAMAGE;
  if (zombie.health <= 0) {
    killZombie(zombie);
    return;
  }
  // 플레이어 반대쪽(가로 방향)으로 밀어내고 살짝 띄운다
  const awayFromPlayer = new THREE.Vector3(
    zombie.body.position.x - state.player.position.x,
    0,
    zombie.body.position.z - state.player.position.z
  ).normalize();
  zombie.body.velocity.x = awayFromPlayer.x * CONFIG.ZOMBIE_KNOCKBACK_SPEED;
  zombie.body.velocity.z = awayFromPlayer.z * CONFIG.ZOMBIE_KNOCKBACK_SPEED;
  zombie.body.velocity.y = CONFIG.JUMP_POWER / 2;
  zombie.knockbackSeconds = CONFIG.ZOMBIE_KNOCKBACK_SECONDS;
  zombie.hitFlashSeconds = CONFIG.ZOMBIE_HIT_FLASH_SECONDS;
  setZombieFlash(zombie, true);
}

/**
 * 좀비를 쓰러뜨린다: 파편을 튀기고 숨긴 뒤, 일정 시간 후 다시 나타나게 한다.
 * @param {object} zombie
 */
function killZombie(zombie) {
  // 몸 가운데쯤에서 몸통 색 파편을 튀긴다
  const center = zombie.body.position.clone();
  center.y += zombie.body.height / 2;
  spawnParticles(center, ZOMBIE_PARTS.bodyMaterial.color.getHex());
  zombie.isDead = true;
  zombie.mesh.visible = false;
  zombie.respawnSeconds = CONFIG.ZOMBIE_RESPAWN_SECONDS;
}

/**
 * 번쩍임 시간이 끝나면 원래 색으로 되돌린다.
 */
function updateHitFlash(zombie, dt) {
  if (zombie.hitFlashSeconds <= 0) return;
  zombie.hitFlashSeconds -= dt;
  if (zombie.hitFlashSeconds <= 0) setZombieFlash(zombie, false);
}

/**
 * 좀비를 빨갛게 빛나게 하거나(true) 원래대로(false) 한다.
 * emissive: 빛과 상관없이 스스로 내는 색. 검은색(0x000000)이면 효과 없음
 */
function setZombieFlash(zombie, isFlashing) {
  const flashColor = isFlashing ? 0xaa0000 : 0x000000;
  for (const material of zombie.mesh.userData.flashMaterials) material.emissive.setHex(flashColor);
}
