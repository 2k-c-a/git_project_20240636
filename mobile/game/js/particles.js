/**
 * js/particles.js
 * 역할: 블록을 부수거나 좀비를 쓰러뜨릴 때 튀는 파편.
 * 사용처: index.html 에서 <script src="js/particles.js"> 로 불러온다.
 * 의존: config.js, scene.js (먼저 불러와야 함)
 */

// ===== 1. 파편 =====
// 지금 날아다니는 파편 목록
const particles = [];
// PERF: 파편 모양은 모두 같으므로 하나만 만들어 같이 쓴다
const particleGeometry = new THREE.BoxGeometry(CONFIG.PARTICLE_SIZE, CONFIG.PARTICLE_SIZE, CONFIG.PARTICLE_SIZE);
// 색깔별 파편 재질 (한 번 만든 재질은 다시 쓴다). 키: 색 숫자 (예: 0x5fa83a)
const particleMaterialByColor = new Map();

/**
 * 색에 맞는 파편 재질을 돌려준다.
 * @param {number} color - 색 (예: 0x5fa83a)
 */
function getParticleMaterial(color) {
  if (!particleMaterialByColor.has(color)) {
    particleMaterialByColor.set(color, new THREE.MeshLambertMaterial({ color }));
  }
  return particleMaterialByColor.get(color);
}

/**
 * 한 점에서 같은 색 파편을 사방으로 튀긴다. (블록 파괴·좀비 처치에 같이 쓴다)
 * @param {THREE.Vector3} center - 파편이 튀어 나오는 점
 * @param {number} color - 파편 색
 */
function spawnParticles(center, color) {
  const material = getParticleMaterial(color);
  for (let i = 0; i < CONFIG.PARTICLE_COUNT; i++) {
    const mesh = new THREE.Mesh(particleGeometry, material);
    mesh.position.copy(center);
    scene.add(mesh);
    // 옆으로는 아무 방향, 위로는 조금 더 세게 튀도록 무작위 속도를 준다
    const speed = CONFIG.PARTICLE_SPEED;
    const velocity = new THREE.Vector3(
      (Math.random() - 0.5) * 2 * speed,
      Math.random() * speed,
      (Math.random() - 0.5) * 2 * speed
    );
    particles.push({ mesh, velocity, ageSeconds: 0 });
  }
}

/**
 * 부서진 블록 자리에서 그 블록 색의 파편을 튀긴다.
 * @param {number[]} blockPosition - [x, y, z] 부서진 블록 좌표
 * @param {string|null} blockType - 부서진 블록 종류
 */
function spawnBreakParticles(blockPosition, blockType) {
  if (blockType === null) return;
  // 블록 한가운데(+0.5)에서 시작
  const center = new THREE.Vector3(blockPosition[0] + 0.5, blockPosition[1] + 0.5, blockPosition[2] + 0.5);
  spawnParticles(center, BLOCK_TYPES[blockType].color);
}

/**
 * 파편을 움직이고, 오래된 파편은 지운다.
 * @param {number} dt - 흐른 시간(초)
 */
function updateParticles(dt) {
  // NOTE: 배열에서 지우면서 돌 때는 뒤에서부터 돌아야 순서가 꼬이지 않는다
  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.ageSeconds += dt;
    if (particle.ageSeconds >= CONFIG.PARTICLE_LIFETIME_SECONDS) {
      // 장면에서 빼고 목록에서도 지운다 (모양·재질은 다른 파편과 같이 쓰므로 dispose 하지 않는다)
      scene.remove(particle.mesh);
      particles.splice(i, 1);
      continue;
    }
    // 파편에도 중력을 준다 (블록 충돌은 계산하지 않음: 1초 뒤 사라지므로 단순하게)
    particle.velocity.y -= CONFIG.GRAVITY * dt;
    particle.mesh.position.addScaledVector(particle.velocity, dt);
  }
}
