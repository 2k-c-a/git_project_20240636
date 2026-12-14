/**
 * js/mobs.js
 * 역할: 몹(몬스터·중립 동물) 공통 시스템. 생성·정리, 움직임(추격·배회), 공격·맞기·쓰러짐,
 *       경험치·아이템 얻기, 말과 친해지기, 동물이 몬스터 공격을 대신 맞기,
 *       몬스터는 밤에만 나타나고 햇빛을 받으면 불탄다.
 * 사용처: index.html 에서 <script src="js/mobs.js"> 로 불러온다.
 * 의존: config.js, scene.js, world.js, player.js, mob-models.js, particles.js, daycycle.js (먼저 불러와야 함)
 */

// ===== 1. 몹 목록과 생성·정리 =====
// 지금 세상에 있는 몹 목록. 몹 하나 = createMob() 이 만든 객체
const mobs = [];
// 쓰러진 몹 대신 새로 나타날 예약 목록. 항목 = { category: 'monster' | 'animal', secondsLeft: 남은 시간 }
const pendingSpawns = [];

/**
 * category('monster' 또는 'animal') 안에서 spawnWeight 비율에 따라 몹 종류 하나를 고른다.
 * 예: 양 35, 소 35, 말 27, 천마 3 → 천마는 100번 중 약 3번
 * @returns {string} MOB_TYPES 의 키
 */
function pickMobType(category) {
  // 1) 이 category 에 속하는 몹 종류만 모으고, 비율(spawnWeight)을 모두 더한다
  const candidates = [];
  let totalWeight = 0;
  for (const mobType of Object.keys(MOB_TYPES)) {
    if (MOB_TYPES[mobType].category !== category) continue;
    candidates.push(mobType);
    totalWeight += MOB_TYPES[mobType].spawnWeight;
  }
  // 2) 0 ~ 전체 비율 사이의 수를 하나 뽑는다
  //    (눈금자 위에 종류마다 비율만큼 칸을 차지하게 줄 세우고, 뽑은 수가 어느 칸에 떨어지는지 본다)
  let roll = Math.random() * totalWeight;
  for (const mobType of candidates) {
    roll -= MOB_TYPES[mobType].spawnWeight;
    if (roll < 0) return mobType;
  }
  // 계산 오차로 끝까지 못 고른 경우 마지막 종류
  return candidates[candidates.length - 1];
}

/**
 * 몹 하나를 만들어 플레이어 근처에 세운다.
 * @param {string} mobType - MOB_TYPES 의 키
 * @returns {object} 만든 몹
 */
function createMob(mobType) {
  const info = MOB_TYPES[mobType];
  const mob = {
    type: mobType,
    info,                                 // 종류별 설정 (MOB_TYPES[type])
    body: createBody(new THREE.Vector3(), info.width, info.height), // 물리 몸체 (플레이어와 같은 방식)
    mesh: createMobMesh(mobType),         // 화면에 보이는 모양
    health: info.maxHealth,
    knockbackSeconds: 0,                  // 뒤로 밀려나는 남은 시간(초)
    hitFlashSeconds: 0,                   // 빨갛게 번쩍이는 남은 시간(초)
    sunSeconds: 0,                        // (몬스터) 햇빛을 받은 시간. 1초마다 피해를 입는다
    attackCooldownSeconds: 0,             // 다음 공격까지 남은 시간(초)
    wanderDirection: new THREE.Vector3(), // 동물이 어슬렁거리는 방향 (0 이면 가만히)
    wanderSeconds: 0,                     // 지금 방향으로 계속 걸을 남은 시간(초)
    isTamed: false,                       // (말 종류) 플레이어와 친해졌는가
    bondSeconds: 0,                       // (말 종류) 플레이어에게 붙어 있었던 시간(초)
  };
  scene.add(mob.mesh);
  placeMobNearPlayer(mob);
  mobs.push(mob);
  return mob;
}

/**
 * 몹을 세상에서 지우고 그래픽 메모리를 정리한다.
 */
function removeMob(mob) {
  scene.remove(mob.mesh);
  disposeMobMesh(mob.mesh);
  const index = mobs.indexOf(mob);
  if (index !== -1) mobs.splice(index, 1);
}

/**
 * 몹이 나타날 자리 (x, z) 를 플레이어 주변에서 고른다. 물 위는 피한다 (최대 10번 다시 고름).
 * @returns {number[]} [x, z] 블록 좌표
 */
function pickSpawnColumn() {
  const player = state.player;
  const minDistance = CONFIG.MOB_SPAWN_MIN_DISTANCE;
  let x = 0;
  let z = 0;
  for (let attempt = 0; attempt < 10; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const distance = minDistance + Math.random() * (CONFIG.MOB_SPAWN_MAX_DISTANCE - minDistance);
    x = Math.floor(player.position.x + Math.cos(angle) * distance);
    z = Math.floor(player.position.z + Math.sin(angle) * distance);
    if (getTerrainHeight(x, z) >= CONFIG.WATER_LEVEL) break; // 땅이면 이 자리로
  }
  return [x, z];
}

/**
 * 몹을 플레이어 주변의 무작위 위치(땅 위)로 보낸다.
 */
function placeMobNearPlayer(mob) {
  const [x, z] = pickSpawnColumn();
  // 아직 화면에 없는 청크일 수 있으므로 그 자리의 나무를 먼저 준비한다
  generateTreesAround(getChunkCoordinate(x), getChunkCoordinate(z));
  // 땅 위에 세우고, 나무나 쌓은 블록에 묻히면 빠져나올 때까지 한 칸씩 올린다
  const body = mob.body;
  body.position.set(x + 0.5, getTerrainHeight(x, z), z + 0.5);
  while (isBodyColliding(body) && body.position.y < WORLD_HEIGHT_LIMIT) {
    body.position.y += 1;
  }
  body.velocity.set(0, 0, 0);
  mob.mesh.position.copy(body.position);
}

/**
 * 처음 시작할 때 동물을 설정한 수만큼 만든다. 몬스터는 밤이면 바로, 낮이면 밤이 된 뒤에 나타난다.
 */
function initMobs() {
  if (isNight()) {
    for (let i = 0; i < CONFIG.MONSTER_COUNT; i++) createMob(pickMobType('monster'));
  }
  for (let i = 0; i < CONFIG.ANIMAL_COUNT; i++) createMob(pickMobType('animal'));
}

/**
 * 밤에는 몬스터 수가 MONSTER_COUNT 가 되도록 몇 초 뒤에 나타날 몬스터를 예약한다.
 * (밤이 되는 순간 한꺼번에 튀어나오지 않고 1~5초에 걸쳐 하나씩 나타난다)
 */
function updateMonsterPopulation() {
  if (!isNight()) return;
  const aliveCount = mobs.filter((mob) => mob.info.category === 'monster').length;
  const waitingCount = pendingSpawns.filter((spawn) => spawn.category === 'monster').length;
  for (let i = aliveCount + waitingCount; i < CONFIG.MONSTER_COUNT; i++) {
    pendingSpawns.push({ category: 'monster', secondsLeft: 1 + Math.random() * 4 });
  }
}

// ===== 2. 매 프레임 움직이기 =====
/**
 * 모든 몹을 한 프레임만큼 움직이고, 공격·친해지기를 처리한다.
 * @param {number} dt - 흐른 시간(초)
 */
function updateMobs(dt) {
  updateMonsterPopulation();
  updatePendingSpawns(dt);
  // NOTE: 도중에 몹이 지워질 수 있으므로 목록을 복사([...mobs])해서 돈다
  for (const mob of [...mobs]) {
    if (mob === state.riddenMob) continue; // 타고 있는 말은 riding.js 가 움직인다
    updateHitFlash(mob, dt);
    mob.attackCooldownSeconds = Math.max(0, mob.attackCooldownSeconds - dt);

    const toPlayer = getHorizontalVectorToPlayer(mob);
    const distance = toPlayer.length();
    if (distance > CONFIG.MOB_DESPAWN_DISTANCE || mob.body.position.y < CONFIG.FALL_LIMIT_Y) {
      // 친해진 말은 사라지지 않고 그 자리에서 기다린다 (멀리 있는 동안은 움직이지 않음)
      if (mob.isTamed && mob.body.position.y >= CONFIG.FALL_LIMIT_Y) continue;
      // 너무 멀어진 몹은 지우고 같은 종류(category)의 새 몹을 근처에 만든다
      removeMob(mob);
      createMob(pickMobType(mob.info.category));
      continue;
    }

    if (mob.info.category === 'monster') {
      updateMonster(mob, toPlayer, distance, dt);
    } else {
      updateAnimal(mob, toPlayer, distance, dt);
    }
  }
}

/**
 * 몹에서 플레이어까지의 가로 방향 벡터 (높이 차이는 무시).
 */
function getHorizontalVectorToPlayer(mob) {
  const playerPosition = state.player.position;
  return new THREE.Vector3(playerPosition.x - mob.body.position.x, 0, playerPosition.z - mob.body.position.z);
}

/**
 * 몹을 주어진 방향·속도로 걷게 하고(중력·충돌 포함), 화면 속 모양을 맞춘다.
 * @param {object} mob
 * @param {THREE.Vector3} moveDirection - 걸을 방향 (길이 1 또는 0)
 * @param {number} speed - 걷는 속도
 * @param {THREE.Vector3|null} faceDirection - 바라볼 방향. null 이면 지금 방향 유지
 * @param {number} dt
 */
function moveMob(mob, moveDirection, speed, faceDirection, dt) {
  const body = mob.body;
  if (mob.knockbackSeconds > 0) {
    // 맞고 밀려나는 중에는 스스로 걷지 않고 밀려난 속도를 그대로 둔다
    mob.knockbackSeconds -= dt;
    speed = 0;
  } else {
    body.velocity.x = moveDirection.x * speed;
    body.velocity.z = moveDirection.z * speed;
  }
  // 물에 빠지면 수면으로 떠오른다 (몸 가운데가 물속이면 위로)
  if (isBodyInWater(body, 0.5)) body.velocity.y = Math.max(body.velocity.y, 2);
  const oldX = body.position.x;
  const oldZ = body.position.z;
  updateBody(body, dt);
  // 걸으려 했는데 거의 못 움직였으면 블록에 막힌 것 → 땅에 있을 때 점프해서 넘어간다
  const movedDistance = Math.hypot(body.position.x - oldX, body.position.z - oldZ);
  const isBlocked = speed > 0 && movedDistance < speed * dt * 0.5;
  if (isBlocked && body.isOnGround) {
    body.velocity.y = mob.info.jumpPower ?? CONFIG.JUMP_POWER; // ?? : 값이 없으면 오른쪽 기본값
  }
  mob.mesh.position.copy(body.position);
  // 얼굴(+z)이 바라볼 방향으로 돌린다
  if (faceDirection !== null && faceDirection.lengthSq() > 0) {
    mob.mesh.rotation.y = Math.atan2(faceDirection.x, faceDirection.z);
  }
}

// ===== 3. 몬스터 =====
/**
 * 몬스터: 플레이어를 쫓아가 근접 공격하거나(좀비·거미), 거리를 두고 화살을 쏜다(해골).
 * NOTE: 몬스터는 중립 동물을 노리지 않는다. 플레이어만 쫓는다
 */
function updateMonster(mob, toPlayer, distance, dt) {
  // 낮에 하늘이 뚫린 곳에 있으면 불탄다 (쓰러지면 더 할 일 없음)
  if (updateSunBurn(mob, dt)) return;
  const towardPlayer = toPlayer.clone().normalize();
  let moveDirection = towardPlayer;
  let speed = distance > CONFIG.MOB_STOP_DISTANCE ? mob.info.speed : 0;

  if (mob.info.attack === 'ranged') {
    // 해골: 너무 멀거나 블록에 가려 안 보이면 다가가고, 너무 가까우면 물러나고, 알맞으면 멈춰서 쏜다
    const keepDistance = mob.info.keepDistance;
    if (distance > keepDistance || !canSkeletonSeePlayer(mob)) {
      moveDirection = towardPlayer;
    } else if (distance < keepDistance - 3) {
      moveDirection = towardPlayer.clone().negate();
    } else {
      speed = 0;
    }
  }
  moveMob(mob, moveDirection, speed, towardPlayer, dt);

  if (mob.info.attack === 'melee') {
    tryMeleeAttack(mob, distance);
  } else {
    tryShootAtPlayer(mob, distance);
  }
}

/**
 * 햇빛 피해: 낮 밝기가 충분하고 머리 위가 뚫려 있으면 1초마다 SUN_DAMAGE_PER_SECOND 씩 잃는다.
 * (나무 그늘·동굴·지붕 아래에 있으면 타지 않는다)
 * @returns {boolean} 불타서 쓰러졌으면 true
 */
function updateSunBurn(mob, dt) {
  if (state.daylight < CONFIG.SUN_DAMAGE_MIN_DAYLIGHT || !isUnderOpenSky(mob)) {
    mob.sunSeconds = 0;
    return false;
  }
  mob.sunSeconds += dt;
  if (mob.sunSeconds < 1) return false;
  mob.sunSeconds -= 1;
  // 주황 불꽃 파편
  const center = mob.body.position.clone();
  center.y += mob.info.height * 0.7;
  spawnParticles(center, 0xff8a1f);
  mob.health -= CONFIG.SUN_DAMAGE_PER_SECOND;
  if (mob.health <= 0) {
    killMob(mob, false); // 햇빛에 쓰러지면 경험치는 없다
    return true;
  }
  mob.hitFlashSeconds = CONFIG.MOB_HIT_FLASH_SECONDS;
  setMobFlash(mob.mesh, true);
  return false;
}

/**
 * 몹의 머리 위로 하늘까지 막힌 블록이 하나도 없는가?
 */
function isUnderOpenSky(mob) {
  const x = Math.floor(mob.body.position.x);
  const z = Math.floor(mob.body.position.z);
  const headY = Math.floor(mob.body.position.y + mob.info.height);
  for (let y = headY; y < WORLD_HEIGHT_LIMIT; y++) {
    if (isOpaqueBlock(getBlock(x, y, z))) return false;
  }
  return true;
}

/**
 * 근접 몬스터가 플레이어에게 닿았으면 공격한다.
 */
function tryMeleeAttack(mob, distance) {
  if (mob.attackCooldownSeconds > 0) return;
  // 두 몸의 반지름 합 + 약간의 여유보다 가까우면 닿은 것
  const touchDistance = (mob.info.width + CONFIG.PLAYER_WIDTH) / 2 + 0.2;
  const heightDifference = Math.abs(mob.body.position.y - state.player.position.y);
  if (distance < touchDistance && heightDifference < CONFIG.PLAYER_HEIGHT) {
    monsterAttacksPlayer(mob.info.damage);
    mob.attackCooldownSeconds = CONFIG.MONSTER_ATTACK_COOLDOWN_SECONDS;
  }
}

/**
 * 해골이 플레이어를 볼 수 있고 사거리 안이면 화살을 쏜다.
 */
function tryShootAtPlayer(mob, distance) {
  if (mob.attackCooldownSeconds > 0 || distance > mob.info.shootRange) return;
  if (!canSkeletonSeePlayer(mob)) return; // 블록에 가려 있으면 쏘지 않는다
  const from = getSkeletonShootPosition(mob);
  const target = getPlayerChestPosition();

  // 화살은 날아가는 동안 중력으로 내려가므로, 그만큼 조금 위를 겨눈다
  const delta = target.clone().sub(from);
  const flightSeconds = Math.hypot(delta.x, delta.z) / mob.info.arrowSpeed;
  delta.y += 0.5 * CONFIG.ARROW_GRAVITY * flightSeconds * flightSeconds;
  const direction = delta.normalize();
  // 너무 정확하지 않게 방향을 살짝 흔든다
  direction.x += (Math.random() - 0.5) * 0.06;
  direction.y += (Math.random() - 0.5) * 0.06;
  direction.normalize();
  shootArrow(from, direction, mob.info.arrowSpeed, 'monster', mob.info.damage);
  mob.attackCooldownSeconds = mob.info.shootCooldownSeconds;
}

/** 해골이 화살을 쏘는 위치 (어깨 높이) */
function getSkeletonShootPosition(mob) {
  const position = mob.body.position.clone();
  position.y += 1.5;
  return position;
}

/** 해골이 노리는 곳 (플레이어 가슴 높이) */
function getPlayerChestPosition() {
  const position = state.player.position.clone();
  position.y += 1.2;
  return position;
}

/**
 * 해골과 플레이어 사이가 블록에 가리지 않았는지 확인한다.
 */
function canSkeletonSeePlayer(mob) {
  return hasLineOfSight(getSkeletonShootPosition(mob), getPlayerChestPosition());
}

/**
 * 두 점 사이에 블록이 없는지 확인한다. (0.25칸 간격으로 선 위의 점을 검사 → 블록 모서리도 잘 걸러진다)
 */
function hasLineOfSight(from, to) {
  const delta = to.clone().sub(from);
  const stepCount = Math.ceil(delta.length() / 0.25);
  for (let i = 1; i < stepCount; i++) {
    const point = from.clone().addScaledVector(delta, i / stepCount);
    if (isSolidBlock(getBlock(Math.floor(point.x), Math.floor(point.y), Math.floor(point.z)))) return false;
  }
  return true;
}

/**
 * 몬스터의 공격이 플레이어에게 들어온다.
 * 플레이어 가까이에 중립 동물이 있으면 SHIELD_CHANCE 확률로 그 동물이 대신 맞는다.
 * @param {number} damage - 피해량
 */
function monsterAttacksPlayer(damage) {
  const shieldAnimal = findNearestAnimalNearPlayer(CONFIG.SHIELD_DISTANCE);
  if (shieldAnimal !== null && Math.random() < CONFIG.SHIELD_CHANCE) {
    // 공격한 몬스터가 아니라 "플레이어 쪽에서" 밀려난 것처럼 보이게 플레이어 위치 기준으로 밀어낸다
    damageMob(shieldAnimal, damage, state.player.position, false);
    return;
  }
  tryDamagePlayer(damage);
}

/**
 * 플레이어와 maxDistance 안에 있는 가장 가까운 중립 동물을 찾는다. (타고 있는 말도 포함)
 * @returns {object|null}
 */
function findNearestAnimalNearPlayer(maxDistance) {
  let nearest = null;
  let nearestDistance = maxDistance;
  for (const mob of mobs) {
    if (mob.info.category !== 'animal') continue;
    const distance = mob.body.position.distanceTo(state.player.position);
    if (distance < nearestDistance) {
      nearest = mob;
      nearestDistance = distance;
    }
  }
  return nearest;
}

// ===== 4. 중립 동물 =====
/**
 * 동물: 공격하지 않고 어슬렁거린다. 말 종류는 플레이어가 딱 붙어 있으면 친해진다.
 */
function updateAnimal(mob, toPlayer, distance, dt) {
  const isBonding = mob.info.isRideable && !mob.isTamed && distance < CONFIG.BOND_DISTANCE;
  if (isBonding || mob.isTamed) {
    // 친해지는 중이거나 친해진 말은 제자리에서 플레이어를 바라보며 기다린다
    moveMob(mob, new THREE.Vector3(), 0, toPlayer, dt);
  } else {
    // 몇 초마다 새 방향을 고르거나 잠시 멈춘다
    mob.wanderSeconds -= dt;
    if (mob.wanderSeconds <= 0) {
      mob.wanderSeconds = 2 + Math.random() * 4;
      if (Math.random() < 0.5) {
        mob.wanderDirection.set(0, 0, 0); // 잠시 쉬기
      } else {
        const angle = Math.random() * Math.PI * 2;
        mob.wanderDirection.set(Math.cos(angle), 0, Math.sin(angle));
      }
    }
    const isWalking = mob.wanderDirection.lengthSq() > 0;
    moveMob(mob, mob.wanderDirection, isWalking ? mob.info.speed : 0, isWalking ? mob.wanderDirection : null, dt);
  }
  updateBonding(mob, distance, dt);
}

/**
 * 말 종류: 플레이어가 BOND_DISTANCE 안에 BOND_SECONDS 동안 계속 붙어 있으면 친해진다.
 * 떨어지면 처음부터 다시 센다.
 */
function updateBonding(mob, distance, dt) {
  if (!mob.info.isRideable || mob.isTamed) return;
  const heightDifference = Math.abs(mob.body.position.y - state.player.position.y);
  if (distance >= CONFIG.BOND_DISTANCE || heightDifference > 1.5) {
    mob.bondSeconds = 0;
    return;
  }
  mob.bondSeconds += dt;
  const percent = Math.min(100, Math.floor((mob.bondSeconds / CONFIG.BOND_SECONDS) * 100));
  showMessage(`친해지는 중... ${percent}%`, 0.3);
  if (mob.bondSeconds >= CONFIG.BOND_SECONDS) {
    mob.isTamed = true;
    addSaddle(mob.mesh); // 친해진 표시로 안장을 얹는다
    const heartPosition = mob.body.position.clone();
    heartPosition.y += mob.info.height + 0.3;
    spawnParticles(heartPosition, 0xff6fa8); // 분홍 파편 = 하트 대신
    showMessage('친해졌습니다! 가까이에서 F 키로 타고 내립니다', 3);
  }
}

// ===== 5. 맞기·쓰러지기 =====
/**
 * 조준점 방향(광선)으로 도달 거리 안에서 가장 먼저 닿는 몹을 찾는다. (타고 있는 말은 제외)
 * NOTE: getTargetBlock() 이 raycaster 를 카메라 방향으로 맞춘 뒤에 불러야 한다
 * @returns {{mob: object, distance: number} | null}
 */
function getAimedMob() {
  const targetMeshes = mobs.filter((mob) => mob !== state.riddenMob).map((mob) => mob.mesh);
  // true: 그룹 안의 부품(몸통·머리 등)까지 검사
  const hits = raycaster.intersectObjects(targetMeshes, true);
  if (hits.length === 0) return null;
  // 닿은 것은 부품이므로, 부품을 담은 그룹(=몹의 mesh)으로 몹을 찾는다
  const mob = mobs.find((candidate) => candidate.mesh === hits[0].object.parent);
  return mob === undefined ? null : { mob, distance: hits[0].distance };
}

/**
 * 몹에게 피해를 준다: 체력을 깎고, 뒤로 밀어내고, 빨갛게 번쩍이게 한다. 0 이하가 되면 쓰러진다.
 * @param {object} mob
 * @param {number} damage - 피해량
 * @param {THREE.Vector3} attackerPosition - 공격이 날아온 곳 (이 반대쪽으로 밀려난다)
 * @param {boolean} isByPlayer - 플레이어가 때렸는가 (경험치·아이템은 플레이어가 쓰러뜨렸을 때만)
 */
function damageMob(mob, damage, attackerPosition, isByPlayer) {
  mob.health -= damage;
  if (mob.health <= 0) {
    killMob(mob, isByPlayer);
    return;
  }
  // 공격한 쪽의 반대 방향(가로)으로 밀어내고 살짝 띄운다
  const awayDirection = new THREE.Vector3(
    mob.body.position.x - attackerPosition.x,
    0,
    mob.body.position.z - attackerPosition.z
  ).normalize();
  mob.body.velocity.x = awayDirection.x * CONFIG.MOB_KNOCKBACK_SPEED;
  mob.body.velocity.z = awayDirection.z * CONFIG.MOB_KNOCKBACK_SPEED;
  mob.body.velocity.y = CONFIG.JUMP_POWER / 2;
  mob.knockbackSeconds = CONFIG.MOB_KNOCKBACK_SECONDS;
  mob.hitFlashSeconds = CONFIG.MOB_HIT_FLASH_SECONDS;
  setMobFlash(mob.mesh, true);
  // 말과 친해지는 중이었다면 놀라서 처음부터 다시
  mob.bondSeconds = 0;
}

/**
 * 몹을 쓰러뜨린다: 파편을 튀기고 지운 뒤, 잠시 후 같은 category 의 새 몹이 나타나게 예약한다.
 * 플레이어가 몬스터를 쓰러뜨렸으면 경험치와 (해골이면) 활을 얻는다.
 */
function killMob(mob, isByPlayer) {
  const center = mob.body.position.clone();
  center.y += mob.info.height / 2;
  spawnParticles(center, mob.info.particleColor);
  if (mob === state.riddenMob) dismountMob(); // 타고 있던 말이 쓰러지면 내린다
  removeMob(mob);
  pendingSpawns.push({ category: mob.info.category, secondsLeft: CONFIG.MOB_RESPAWN_SECONDS });

  if (!isByPlayer || mob.info.category !== 'monster') return;
  addXp(mob.info.xp);
  // 아이템 떨어뜨리기 (해골 → 활). 바로 인벤토리에 들어온다
  if (mob.info.drop && Math.random() < mob.info.dropChance) {
    giveDropToPlayer(mob.info.drop);
  }
}

/**
 * 몹이 떨어뜨린 아이템을 인벤토리에 넣는다.
 */
function giveDropToPlayer(itemType) {
  if (itemType === 'bow') {
    // 활 하나 = 화살 BOW_USES 발. 칸의 숫자가 남은 화살 수
    let addedCount = 0;
    for (let i = 0; i < CONFIG.BOW_USES; i++) {
      if (addItemToInventory('bow')) addedCount++;
    }
    if (addedCount > 0) showMessage(`활을 얻었습니다! (화살 ${addedCount}발, 오른쪽 클릭으로 쏘기)`, 3);
    else showMessage('인벤토리가 가득 차서 활을 줍지 못했습니다', 2);
  }
}

/**
 * 쓰러진 몹 대신 나타날 예약 시간을 줄이고, 시간이 되면 새 몹을 만든다.
 */
function updatePendingSpawns(dt) {
  for (let i = pendingSpawns.length - 1; i >= 0; i--) {
    // 낮에는 몬스터 예약을 버린다 (밤이 되면 updateMonsterPopulation 이 다시 채운다)
    if (pendingSpawns[i].category === 'monster' && !isNight()) {
      pendingSpawns.splice(i, 1);
      continue;
    }
    pendingSpawns[i].secondsLeft -= dt;
    if (pendingSpawns[i].secondsLeft <= 0) {
      createMob(pickMobType(pendingSpawns[i].category));
      pendingSpawns.splice(i, 1);
    }
  }
}

/**
 * 번쩍임 시간이 끝나면 원래 색으로 되돌린다.
 */
function updateHitFlash(mob, dt) {
  if (mob.hitFlashSeconds <= 0) return;
  mob.hitFlashSeconds -= dt;
  if (mob.hitFlashSeconds <= 0) setMobFlash(mob.mesh, false);
}

/**
 * 게임을 다시 시작할 때: 몬스터는 플레이어 새 위치 근처로 다시 보내고 체력을 채운다.
 * (동물과 친해진 말은 그대로 둔다)
 */
function resetMonstersForRestart() {
  for (const mob of mobs) {
    if (mob.info.category !== 'monster') continue;
    mob.health = mob.info.maxHealth;
    mob.attackCooldownSeconds = CONFIG.MONSTER_ATTACK_COOLDOWN_SECONDS;
    placeMobNearPlayer(mob);
  }
}
