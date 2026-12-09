import { INNER_TRACK_TILES, OUTER_TRACK_TILES } from '/shared/constants.js';
import { playTone } from './audio.js';

let scene, camera, renderer, raycaster, mouse;
let tileMeshes = [];
let playerTokens3D = [];
let floatingReactions = [];
let cameraAngle = Math.PI / 4;
let cameraZoom = 1.0;
let cameraMode = 'iso';
let ultraHdEnabled = true;
let isDragging = false;
let prevMouse = { x: 0, y: 0 };

let latestPlayers = [];
let latestCurrentIdx = 0;
let latestMyPlayerId = null;
const hopAnimByPlayerId = new Map();

export function getInnerTileCoords(idx) {
  const half = 12.6;
  const step = (half * 2) / 9;
  const side = Math.floor(idx / 9);
  const offset = idx % 9;
  if (side === 0) return { x: half - offset * step, z: half };
  if (side === 1) return { x: -half, z: half - offset * step };
  if (side === 2) return { x: -half + offset * step, z: -half };
  return { x: half, z: -half + offset * step };
}

export function getOuterTileCoords(idx) {
  const half = 20.4;
  const step = (half * 2) / 6;
  const side = Math.floor(idx / 6);
  const offset = idx % 6;
  if (side === 0) return { x: half - offset * step, z: half };
  if (side === 1) return { x: -half, z: half - offset * step };
  if (side === 2) return { x: -half + offset * step, z: -half };
  return { x: half, z: -half + offset * step };
}

function getTileCoord(track, pos) {
  return track === 'OUTER' ? getOuterTileCoords(pos) : getInnerTileCoords(pos);
}

function createTileLabelTexture(tile, isOuter = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const hexColor = '#' + tile.color.toString(16).padStart(6, '0');

  const bgGrad = ctx.createLinearGradient(0, 0, 0, 1024);
  if (isOuter) {
    bgGrad.addColorStop(0, '#0f172a');
    bgGrad.addColorStop(1, '#1e293b');
  } else {
    bgGrad.addColorStop(0, '#ffffff');
    bgGrad.addColorStop(1, '#fef3c7');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  ctx.lineWidth = 56;
  ctx.strokeStyle = hexColor;
  ctx.strokeRect(28, 28, 968, 968);

  ctx.lineWidth = 8;
  ctx.strokeStyle = isOuter ? '#facc15' : '#0f172a';
  ctx.strokeRect(64, 64, 896, 896);

  ctx.fillStyle = hexColor;
  ctx.fillRect(56, 56, 912, 176);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 84px "Be Vietnam Pro", -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((isOuter ? 'CAO TỐC #' : 'Ô SỐ #') + (tile.idx + 1), 512, 146);

  ctx.beginPath();
  ctx.arc(512, 470, 175, 0, Math.PI * 2);
  ctx.fillStyle = isOuter ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = hexColor;
  ctx.stroke();

  ctx.font = '240px sans-serif';
  ctx.fillText(tile.icon, 512, 485);

  ctx.fillStyle = isOuter ? '#ffffff' : '#0f172a';
  ctx.font = '800 86px "Be Vietnam Pro", -apple-system, sans-serif';
  const words = tile.name.split(' ');
  let line1 = '';
  let line2 = '';
  words.forEach(w => {
    if ((line1 + ' ' + w).trim().length <= 13) line1 = (line1 + ' ' + w).trim();
    else line2 = (line2 + ' ' + w).trim();
  });
  ctx.fillText(line1, 512, 745);
  if (line2) {
    ctx.font = '700 78px "Be Vietnam Pro", -apple-system, sans-serif';
    ctx.fillText(line2.slice(0, 18), 512, 855);
  }

  const tex = new THREE.CanvasTexture(canvas);
  const maxAniso = (renderer && renderer.capabilities) ? renderer.capabilities.getMaxAnisotropy() : 16;
  tex.anisotropy = Math.max(8, maxAniso);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createPlayerNameSprite(p, isActive, myPlayerId) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  const hexColor = '#' + (p.color || 0x38bdf8).toString(16).padStart(6, '0');
  ctx.fillStyle = isActive ? '#f59e0b' : 'rgba(15, 23, 42, 0.92)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(16, 16, 480, 128, 48);
  else ctx.fillRect(16, 16, 480, 128);
  ctx.fill();

  ctx.lineWidth = 10;
  ctx.strokeStyle = isActive ? '#ffffff' : hexColor;
  ctx.stroke();

  ctx.fillStyle = isActive ? '#0f172a' : '#ffffff';
  ctx.font = '800 50px "Be Vietnam Pro", -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = p.id === myPlayerId
    ? `${p.avatar} BẠN (${p.name.slice(0, 10)})`
    : `${p.avatar} ${p.name.slice(0, 15)}`;
  ctx.fillText(label, 256, 80);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.4, 1.06, 1);
  sprite.position.set(0, 2.35, 0);
  return sprite;
}

function buildVietnameseDioramaProps() {
  const dioramaGroup = new THREE.Group();

  const houseConfigs = [
    { x: -6.5, z: -6.5, w: 2.2, h: 3.4, d: 2.2, wall: 0xfde047, roof: 0xdc2626 },
    { x: -4.1, z: -6.5, w: 2.0, h: 4.2, d: 2.2, wall: 0xfef08a, roof: 0x0284c7 },
    { x: -1.8, z: -6.5, w: 2.2, h: 3.0, d: 2.2, wall: 0xfdba74, roof: 0xdc2626 },
    { x: -6.5, z: -3.8, w: 2.2, h: 3.8, d: 2.0, wall: 0xfde047, roof: 0x16a34a },
    { x:  5.8, z:  5.8, w: 2.4, h: 3.5, d: 2.2, wall: 0xfde68a, roof: 0xdc2626 },
    { x:  3.2, z:  5.8, w: 2.1, h: 4.4, d: 2.2, wall: 0xfed7aa, roof: 0xea580c }
  ];

  houseConfigs.forEach(hc => {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(hc.w, hc.h, hc.d),
      new THREE.MeshStandardMaterial({ color: hc.wall, roughness: 0.7 })
    );
    body.position.set(hc.x, hc.h / 2 + 0.35, hc.z);
    body.castShadow = true;
    body.receiveShadow = true;
    dioramaGroup.add(body);

    const shutter = new THREE.Mesh(
      new THREE.BoxGeometry(hc.w * 0.6, 0.9, hc.d + 0.08),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 })
    );
    shutter.position.set(hc.x, hc.h * 0.62 + 0.35, hc.z);
    dioramaGroup.add(shutter);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(hc.w * 0.82, 1.1, 4),
      new THREE.MeshStandardMaterial({ color: hc.roof, roughness: 0.6 })
    );
    roof.position.set(hc.x, hc.h + 0.9, hc.z);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    dioramaGroup.add(roof);
  });

  const marketHall = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 2.2, 5.2),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 })
  );
  marketHall.position.set(0, 1.45, 0);
  marketHall.castShadow = true;
  dioramaGroup.add(marketHall);

  const marketRoof = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 1.6, 4),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 })
  );
  marketRoof.position.set(0, 3.35, 0);
  marketRoof.rotation.y = Math.PI / 4;
  dioramaGroup.add(marketRoof);

  const clockTower = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 2.6, 1.7),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 })
  );
  clockTower.position.set(0, 3.4, 2.1);
  clockTower.castShadow = true;
  dioramaGroup.add(clockTower);

  const towerRoof = new THREE.Mesh(
    new THREE.ConeGeometry(1.4, 1.1, 4),
    new THREE.MeshStandardMaterial({ color: 0x991b1b })
  );
  towerRoof.position.set(0, 5.25, 2.1);
  towerRoof.rotation.y = Math.PI / 4;
  dioramaGroup.add(towerRoof);

  const towerGlassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    metalness: 0.7,
    roughness: 0.2
  });
  const sky1 = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 7.5, 16), towerGlassMat);
  sky1.position.set(6.0, 4.1, -5.8);
  sky1.castShadow = true;
  dioramaGroup.add(sky1);

  const helipad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.2, 0.2, 16),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.5 })
  );
  helipad.position.set(4.8, 6.0, -5.8);
  dioramaGroup.add(helipad);

  const treePositions = [
    [-7.5, 4.5], [-4.5, 7.0], [7.2, -1.5], [-2.0, 6.8], [6.8, 2.0], [-7.2, 1.0]
  ];
  treePositions.forEach(([tx, tz]) => {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 1.1, 8),
      new THREE.MeshStandardMaterial({ color: 0x78350f })
    );
    trunk.position.set(tx, 0.85, tz);
    dioramaGroup.add(trunk);

    const foliage = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 })
    );
    foliage.position.set(tx, 1.9, tz);
    foliage.castShadow = true;
    dioramaGroup.add(foliage);
  });

  scene.add(dioramaGroup);
}

function build3DBoardDiorama() {
  tileMeshes = [];

  const waterMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(36, 36, 0.4, 64),
    new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.2, metalness: 0.3 })
  );
  waterMesh.position.set(0, -0.55, 0);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  const outerBase = new THREE.Mesh(
    new THREE.BoxGeometry(45.5, 0.5, 45.5),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
  );
  outerBase.position.set(0, -0.25, 0);
  outerBase.receiveShadow = true;
  scene.add(outerBase);

  const canal = new THREE.Mesh(
    new THREE.BoxGeometry(34.2, 0.55, 34.2),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25, metalness: 0.2 })
  );
  canal.position.set(0, -0.18, 0);
  scene.add(canal);

  const innerBase = new THREE.Mesh(
    new THREE.BoxGeometry(28.8, 0.65, 28.8),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 })
  );
  innerBase.position.set(0, -0.1, 0);
  innerBase.receiveShadow = true;
  scene.add(innerBase);

  const courtyard = new THREE.Mesh(
    new THREE.BoxGeometry(21.2, 0.7, 21.2),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 })
  );
  courtyard.position.set(0, -0.02, 0);
  courtyard.receiveShadow = true;
  scene.add(courtyard);

  INNER_TRACK_TILES.forEach(tile => {
    const pos = getInnerTileCoords(tile.idx);
    const isCorner = (tile.idx % 9 === 0);
    const w = isCorner ? 2.65 : 2.35;
    const h = isCorner ? 0.55 : 0.42;
    const tex = createTileLabelTexture(tile, false);
    const mats = [
      new THREE.MeshStandardMaterial({ color: tile.color }),
      new THREE.MeshStandardMaterial({ color: tile.color }),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ color: 0x334155 }),
      new THREE.MeshStandardMaterial({ color: tile.color }),
      new THREE.MeshStandardMaterial({ color: tile.color })
    ];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mats);
    mesh.position.set(pos.x, h / 2 + 0.2, pos.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { tile, track: 'INNER' };
    scene.add(mesh);
    tileMeshes.push(mesh);
  });

  OUTER_TRACK_TILES.forEach(tile => {
    const pos = getOuterTileCoords(tile.idx);
    const isDream = tile.type === 'FT_DREAM';
    const w = isDream ? 3.8 : 3.2;
    const h = isDream ? 0.75 : 0.52;
    const tex = createTileLabelTexture(tile, true);
    const sideColor = isDream ? 0xf59e0b : 0x0284c7;
    const mats = [
      new THREE.MeshStandardMaterial({ color: sideColor, metalness: 0.4, roughness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: sideColor, metalness: 0.4, roughness: 0.3 }),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: 0x0f172a }),
      new THREE.MeshStandardMaterial({ color: sideColor, metalness: 0.4, roughness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: sideColor, metalness: 0.4, roughness: 0.3 })
    ];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mats);
    mesh.position.set(pos.x, h / 2 + 0.05, pos.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { tile, track: 'OUTER' };
    scene.add(mesh);
    tileMeshes.push(mesh);
  });

  buildVietnameseDioramaProps();
}

function handleTileHover(e) {
  if (!raycaster || !camera) return;
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);
  const intersects = raycaster.intersectObjects(tileMeshes);
  const tooltip = document.getElementById('tile-tooltip');
  if (!tooltip) return;
  if (intersects.length > 0) {
    const { tile, track } = intersects[0].object.userData;
    tooltip.classList.remove('hidden');
    tooltip.style.left = Math.min(window.innerWidth - 280, e.clientX + 16) + 'px';
    tooltip.style.top = Math.min(window.innerHeight - 130, e.clientY + 16) + 'px';
    document.getElementById('tt-title').textContent = `${tile.icon} ${tile.name} (Ô #${tile.idx + 1})`;
    document.getElementById('tt-track').textContent = track === 'OUTER' ? '🌟 Vòng ngoài: Đường Cao Tốc Tự Do' : '🏙️ Vòng trong: Vòng Xoáy Cơm Áo';
    document.getElementById('tt-desc').textContent = tile.desc;
  } else {
    tooltip.classList.add('hidden');
  }
}

function setupMouseControls() {
  const dom = renderer.domElement;
  dom.addEventListener('mousedown', (e) => {
    isDragging = true;
    prevMouse = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('mouseup', () => { isDragging = false; });
  window.addEventListener('mousemove', (e) => {
    if (isDragging) {
      const dx = e.clientX - prevMouse.x;
      cameraAngle -= dx * 0.0065;
      prevMouse = { x: e.clientX, y: e.clientY };
    }
    handleTileHover(e);
  });
  dom.addEventListener('wheel', (e) => {
    cameraZoom = Math.min(1.65, Math.max(0.55, cameraZoom + e.deltaY * 0.0008));
  }, { passive: true });
}

export function init3DScene() {
  if (typeof THREE === 'undefined') return;
  const container = document.getElementById('canvas-container');
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1120);
  scene.fog = new THREE.FogExp2(0x0b1120, 0.0085);

  camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 250);
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', precision: 'highp' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  const targetPR = ultraHdEnabled ? Math.max(2.0, Math.min((window.devicePixelRatio || 1) * 1.5, 3.0)) : 1.25;
  renderer.setPixelRatio(targetPR);
  if (THREE.ACESFilmicToneMapping !== undefined) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  raycaster = new THREE.Raycaster();
  mouse = new THREE.Vector2();

  const ambientLight = new THREE.AmbientLight(0xfff7ed, 0.78);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(0xfef08a, 1.15);
  sunLight.position.set(28, 45, 24);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 120;
  const d = 35;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
  rimLight.position.set(-30, 20, -25);
  scene.add(rimLight);

  build3DBoardDiorama();
  setupMouseControls();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  animate3D();
}

export function sync3DTokens(players, currentPlayerIndex, myPlayerId) {
  if (!scene || !players) return;
  latestPlayers = players;
  latestCurrentIdx = currentPlayerIndex;
  latestMyPlayerId = myPlayerId;

  playerTokens3D.forEach(m => scene.remove(m));
  playerTokens3D = [];

  const offsets = [
    { dx: -0.55, dz: -0.55 },
    { dx:  0.55, dz: -0.55 },
    { dx: -0.55, dz:  0.55 },
    { dx:  0.55, dz:  0.55 }
  ];

  players.forEach((p, idx) => {
    const group = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.68, 0.35, 20),
      new THREE.MeshStandardMaterial({ color: p.color || 0x38bdf8, metalness: 0.35, roughness: 0.3 })
    );
    base.castShadow = true;
    group.add(base);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.50, 1.1, 20),
      new THREE.MeshStandardMaterial({ color: p.color || 0x38bdf8, metalness: 0.25, roughness: 0.35 })
    );
    body.position.y = 0.7;
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 20, 20),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
    );
    head.position.y = 1.45;
    head.castShadow = true;
    group.add(head);

    if (idx === currentPlayerIndex) {
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 0.98, 24),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = -0.12;
      group.add(halo);
    }

    const nameSprite = createPlayerNameSprite(p, idx === currentPlayerIndex, myPlayerId);
    group.add(nameSprite);

    const activeHop = hopAnimByPlayerId.get(p.id);
    const coord = getTileCoord(p.track, p.pos);
    const off = offsets[idx % 4];
    const yBase = p.track === 'OUTER' ? 0.85 : 0.92;
    if (activeHop && activeHop.curPos) {
      group.position.set(activeHop.curPos.x, activeHop.curPos.y, activeHop.curPos.z);
    } else {
      group.position.set(coord.x + off.dx, yBase, coord.z + off.dz);
    }

    scene.add(group);
    playerTokens3D.push(group);
  });
}

export function playStepPathAnimation(anim, stepDelayMs, onDone) {
  if (!anim || !anim.stepPath || anim.stepPath.length === 0) {
    if (onDone) onDone();
    return;
  }

  const offsets = [
    { dx: -0.55, dz: -0.55 },
    { dx:  0.55, dz: -0.55 },
    { dx: -0.55, dz:  0.55 },
    { dx:  0.55, dz:  0.55 }
  ];
  const off = offsets[(anim.playerIndex || 0) % 4];
  let prevTrack = anim.startTrack;
  let prevPos = anim.startPos;
  let idx = 0;

  function stepNext() {
    if (idx >= anim.stepPath.length) {
      hopAnimByPlayerId.delete(anim.playerId);
      if (onDone) onDone();
      return;
    }
    const target = anim.stepPath[idx++];
    const fromC = getTileCoord(prevTrack, prevPos);
    const toC = getTileCoord(target.track, target.pos);
    prevTrack = target.track;
    prevPos = target.pos;

    hopAnimByPlayerId.set(anim.playerId, {
      fromX: fromC.x + off.dx,
      fromZ: fromC.z + off.dz,
      toX: toC.x + off.dx,
      toZ: toC.z + off.dz,
      yBase: target.track === 'OUTER' ? 0.85 : 0.92,
      startTime: performance.now(),
      duration: Math.max(20, stepDelayMs * 0.92),
      curPos: null
    });

    playTone(400 + idx * 35, 0.06, 'sine', 0.09);
    setTimeout(stepNext, stepDelayMs);
  }

  stepNext();
}

export function spawn3DEmojiReaction(playerIndex, emoji) {
  if (!scene || !playerTokens3D[playerIndex]) return;
  const tok = playerTokens3D[playerIndex];

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#facc15';
  ctx.stroke();
  ctx.font = '132px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 128, 136);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.4, 2.4, 1);
  sprite.position.set(tok.position.x, tok.position.y + 3.2, tok.position.z);
  scene.add(sprite);

  floatingReactions.push({
    sprite,
    startY: tok.position.y + 3.2,
    startTime: performance.now(),
    duration: 2400
  });
}

export function setCameraMode(mode) {
  cameraMode = mode;
  ['iso', 'follow', 'top'].forEach(m => {
    const btn = document.getElementById('cam-' + m);
    if (!btn) return;
    if (m === mode) {
      btn.className = 'px-1.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold transition whitespace-nowrap';
    } else {
      btn.className = 'px-1.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold transition whitespace-nowrap';
    }
  });
}

export function toggleUltraHD() {
  ultraHdEnabled = !ultraHdEnabled;
  if (renderer) {
    const targetPR = ultraHdEnabled ? Math.max(2.0, Math.min((window.devicePixelRatio || 1) * 1.5, 3.0)) : 1.25;
    renderer.setPixelRatio(targetPR);
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  return ultraHdEnabled;
}

function animate3D() {
  if (!renderer || !scene || !camera) return;
  requestAnimationFrame(animate3D);
  const t = performance.now() * 0.001;

  latestPlayers.forEach((pl, idx) => {
    const tok = playerTokens3D[idx];
    if (!tok) return;
    const hop = hopAnimByPlayerId.get(pl.id);
    const yBase = pl.track === 'OUTER' ? 0.85 : 0.92;
    if (hop) {
      const elapsed = performance.now() - hop.startTime;
      const prog = Math.min(1, elapsed / Math.max(16, hop.duration));
      const smooth = prog * prog * (3 - 2 * prog);
      const curX = hop.fromX + (hop.toX - hop.fromX) * smooth;
      const curZ = hop.fromZ + (hop.toZ - hop.fromZ) * smooth;
      const hopY = hop.yBase + Math.sin(prog * Math.PI) * 1.45;
      tok.position.set(curX, hopY, curZ);
      tok.rotation.z = Math.sin(prog * Math.PI * 2) * 0.14;
      hop.curPos = { x: curX, y: hopY, z: curZ };
      if (prog >= 1) {
        tok.rotation.z = 0;
      }
    } else if (idx === latestCurrentIdx) {
      tok.position.y = yBase + Math.abs(Math.sin(t * 4.2)) * 0.38;
    }
  });

  for (let i = floatingReactions.length - 1; i >= 0; i--) {
    const fr = floatingReactions[i];
    const prog = (performance.now() - fr.startTime) / fr.duration;
    if (prog >= 1) {
      scene.remove(fr.sprite);
      fr.sprite.material.map?.dispose();
      fr.sprite.material.dispose();
      floatingReactions.splice(i, 1);
    } else {
      fr.sprite.position.y = fr.startY + prog * 3.0;
      fr.sprite.material.opacity = prog > 0.7 ? (1 - prog) / 0.3 : 1;
    }
  }

  if (cameraMode === 'iso') {
    const dist = 37 * cameraZoom;
    const height = 27 * cameraZoom;
    camera.position.x = Math.cos(cameraAngle) * dist;
    camera.position.z = Math.sin(cameraAngle) * dist;
    camera.position.y = height;
    camera.lookAt(0, 0.5, 0);
  } else if (cameraMode === 'top') {
    camera.position.set(0, 48 * cameraZoom, 0.01);
    camera.lookAt(0, 0, 0);
  } else if (cameraMode === 'follow' && playerTokens3D[latestCurrentIdx]) {
    const curTok = playerTokens3D[latestCurrentIdx];
    const targetX = curTok.position.x;
    const targetZ = curTok.position.z;
    camera.position.x += (targetX + Math.cos(cameraAngle) * 14 - camera.position.x) * 0.08;
    camera.position.z += (targetZ + Math.sin(cameraAngle) * 14 - camera.position.z) * 0.08;
    camera.position.y += (12 * cameraZoom - camera.position.y) * 0.08;
    camera.lookAt(targetX, 1.0, targetZ);
  }

  renderer.render(scene, camera);
}
