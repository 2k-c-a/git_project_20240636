/**
 * js/particles.js
 * 역할: 블록을 부술 때 튀는 파편.
 * 사용처: index.html 에서 <script src="js/particles.js"> 로 불러온다.
 * 의존: config.js, scene.js (먼저 불러와야 함)
 */

// ===== 1. 파괴 파편 =====
// 지금 날아다니는 파편 목록
const particles = [];
// PERF: 파편 모양은 모두 같으므로 하나만 만들어 같이 쓴다
const particleGeometry = new THREE.BoxGeometry(CONFIG.PARTICLE_SIZE, CONFIG.PARTICLE_SIZE, CONFIG.PARTICLE_SIZE);
// 블록 종류별 파편 재질 (한 번 만든 재질은 다시 쓴다). 키: 블록 종류
const particleMaterialByBlockType = {};

/**
 * 블록 종류에 맞는 색의 파편 재질을 돌려준다.
 */
function getParticleMaterial(blockType) {
  if (particleMaterialByBlockType[blockType] === undefined) {
    particleMaterialByBlockType[blockType] = new THREE.MeshLambertMaterial({ color: BLOCK_TYPES[blockType].color });
  }
  return particleMaterialByBlockType[blockType];
}

/**
 * 부서진 블록 자리에서 같은 색 파편을 사방으로 튀긴다.
 * @param {number[]} blockPosition - [x, y, z] 부서진 블록 좌표
 * @param {string|null} blockType - 부서진 블록 종류
 */
function spawnBreakParticles(blockPosition, blockType) {
  if (blockType === null) return;
  const material = getParticleMaterial(blockType);
  for (let i = 0; i < CONFIG.PARTICLE_COUNT; i++) {
    const mesh = new THREE.Mesh(particleGeometry, material);
    // 블록 한가운데(+0.5)에서 시작
    mesh.position.set(blockPosition[0] + 0.5, blockPosition[1] + 0.5, blockPosition[2] + 0.5);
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
