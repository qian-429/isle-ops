/* =========================================================
   孤岛行动 · ISLE OPS
   A PUBG-inspired browser battle-royale FPS demo.
   Three.js r128 (vendored locally), no build step.
   ========================================================= */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var DEBUG = new URLSearchParams(location.search).has("debug");
  var godMode = DEBUG;

  var canvas = $("game-canvas");
  var loading = $("loading");
  var webglError = $("webgl-error");
  var hud = $("hud");
  var startScreen = $("start-screen");
  var pauseScreen = $("pause-screen");
  var endScreen = $("end-screen");
  var startButton = $("start-button");
  var resumeButton = $("resume-button");
  var restartButton = $("restart-button");
  var againButton = $("again-button");
  var endTitleButton = $("end-title-button");
  var sensitivityInput = $("sensitivity");
  var sensitivityValue = $("sensitivity-value");
  var healthBar = $("health-bar");
  var healthText = $("health-text");
  var armorBar = $("armor-bar");
  var armorText = $("armor-text");
  var medkitCount = $("medkit-count");
  var weaponName = $("weapon-name");
  var ammoMag = $("ammo-mag");
  var ammoReserve = $("ammo-reserve");
  var reloadHint = $("reload-hint");
  var weaponSlots = Array.prototype.slice.call(document.querySelectorAll(".slot"));
  var aliveCountEl = $("alive-count");
  var killCountEl = $("kill-count");
  var zoneTimerEl = $("zone-timer");
  var lootPrompt = $("loot-prompt");
  var lootName = $("loot-name");
  var dropHint = $("drop-hint");
  var zoneWarning = $("zone-warning");
  var killFeed = $("kill-feed");
  var crosshair = $("crosshair");
  var hitmarker = $("hitmarker");
  var damageVignette = $("damage-vignette");
  var blueVignette = $("blue-vignette");
  var compassCanvas = $("compass");
  var compassCtx = compassCanvas.getContext("2d");
  var minimapCanvas = $("minimap");
  var minimapCtx = minimapCanvas.getContext("2d");
  var endKicker = $("end-kicker");
  var endTitle = $("end-title");
  var endSubtitle = $("end-subtitle");
  var endPlacement = $("end-placement");
  var endKills = $("end-kills");
  var endAccuracy = $("end-accuracy");
  var endTime = $("end-time");

  if (!window.THREE) {
    webglError.classList.remove("hidden");
    loading.classList.add("is-hidden");
    return;
  }

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: "high-performance" });
  } catch (err) {
    webglError.classList.remove("hidden");
    loading.classList.add("is-hidden");
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x7f9187, 0.0034);
  scene.background = new THREE.Color(0x7f9187);

  var camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.08, 950);
  camera.rotation.order = "YXZ";
  scene.add(camera);

  var clock = new THREE.Clock();
  var blockerRaycaster = new THREE.Raycaster();
  var shootRaycaster = new THREE.Raycaster();

  // ---------- config ----------
  var EYE = 1.7;
  var PLAYER_RADIUS = 0.35;
  var PLAYER_FOV = 75;
  var WORLD_RADIUS = 145;
  var ZONE_START_RADIUS = 150;
  var WATER_LEVEL = -1.8;
  var ROAD_X = -10;
  var ROAD_HALF = 5.2;
  var ROAD_Z_MIN = -122;
  var ROAD_Z_MAX = 122;
  var BOT_COUNT = 15;
  var GRAVITY = 22;
  var JUMP_VELOCITY = 6.4;
  var WALK_SPEED = 4.2;
  var SPRINT_SPEED = 6.6;
  var CROUCH_SPEED = 2.3;
  var AIM_SPEED = 2.8;
  var ZONE_PHASES = [
    { wait: 30, shrink: 30, radius: 105 },
    { wait: 20, shrink: 25, radius: 70 },
    { wait: 15, shrink: 20, radius: 40 },
    { wait: 10, shrink: 15, radius: 16 }
  ];

  var HOUSE_DATA = [
    { x: 35, z: -25, w: 9, d: 7 },
    { x: -45, z: 30, w: 9, d: 7 },
    { x: 15, z: 55, w: 9, d: 7 },
    { x: -20, z: -60, w: 9, d: 7 },
    { x: -85, z: -20, w: 9, d: 7 },
    { x: 70, z: 60, w: 9, d: 7 }
  ];

  var SPAWN_POINTS = [
    { x: 0, z: 90 },
    { x: 80, z: 40 },
    { x: -90, z: 20 },
    { x: 30, z: -80 },
    { x: 60, z: 15 },
    { x: 100, z: -50 }
  ];

  var LOOT_INFO = {
    rifle: { name: "AR-47 突击步枪", color: 0xff9a3c, label: "突击步枪" },
    shotgun: { name: "S12 霰弹枪", color: 0xffc857, label: "霰弹枪" },
    ammo: { name: "弹药箱", color: 0xffdf6e, label: "弹药" },
    medkit: { name: "医疗包", color: 0x5ee3c4, label: "医疗包" },
    armor: { name: "防弹衣", color: 0x58a8ff, label: "防弹衣" }
  };

  var WEAPONS = {
    rifle: {
      id: "rifle", slot: 1, name: "AR-47 突击步枪", short: "AR",
      damage: 28, rate: 0.11, magSize: 30, reserveMax: 180,
      spread: 0.017, range: 145, auto: true, reloadTime: 1.6,
      pellets: 1, recoil: 0.018, aimFov: 55,
      owned: false, mag: 0, reserve: 0
    },
    pistol: {
      id: "pistol", slot: 2, name: "P92 手枪", short: "P92",
      damage: 22, rate: 0.34, magSize: 12, reserveMax: 96,
      spread: 0.012, range: 100, auto: false, reloadTime: 1.05,
      pellets: 1, recoil: 0.022, aimFov: 64,
      owned: true, mag: 12, reserve: 48
    },
    shotgun: {
      id: "shotgun", slot: 3, name: "S12 霰弹枪", short: "S12",
      damage: 13, rate: 0.78, magSize: 6, reserveMax: 48,
      spread: 0.07, range: 52, auto: false, reloadTime: 1.9,
      pellets: 8, recoil: 0.055, aimFov: 67,
      owned: false, mag: 0, reserve: 0
    }
  };

  // ---------- terrain ----------
  var FLAT_ZONES = [];
  HOUSE_DATA.forEach(function (h) { FLAT_ZONES.push({ x: h.x, z: h.z, r: 11, y: 2.0 }); });
  SPAWN_POINTS.forEach(function (s) { FLAT_ZONES.push({ x: s.x, z: s.z, r: 5.5, y: rawHeight(s.x, s.z) }); });
  FLAT_ZONES.push({ x: 0, z: 0, r: 7.5, y: 2.0 });

  function rawHeight(x, z) {
    var r = Math.hypot(x, z);
    var h = 1.2 + Math.sin(x * 0.03) * 1.6 + Math.cos(z * 0.035) * 1.3 + Math.sin((x + z) * 0.02) * 1.0;
    if (r > 145) h -= (r - 145) * 0.18;
    return h;
  }

  function groundHeight(x, z) {
    var h = rawHeight(x, z);
    for (var i = 0; i < FLAT_ZONES.length; i++) {
      var zone = FLAT_ZONES[i];
      var d = Math.hypot(x - zone.x, z - zone.z);
      if (d < zone.r) {
        var t = Math.min(1, Math.max(0, (d - zone.r * 0.55) / (zone.r * 0.45)));
        h = zone.y * (1 - t) + h * t;
      }
    }
    return h;
  }

  // ---------- state ----------
  var state = "menu";
  var gameTime = 0;
  var kills = 0;
  var shotsFired = 0;
  var shotsHit = 0;
  var aliveBots = 0;
  var currentWeapon = "pistol";
  var yaw = 0;
  var pitch = 0;
  var recoilPitch = 0;
  var recoilYaw = 0;
  var recoilKick = 0;
  var aimAmount = 0;
  var bobTime = 0;
  var fireCooldown = 0;
  var isReloading = false;
  var reloadTimer = 0;
  var isDropping = false;
  var dropTimer = 0;
  var isFiring = false;
  var isAiming = false;
  var isSprinting = false;
  var mouseRight = false;
  var damageFlash = 0;
  var hitmarkerTimer = 0;
  var crosshairTimer = 0;
  var flashAmount = 0;
  var zoneDamageTimer = 0;
  var lootPromptTarget = null;
  var menuAngle = 0;
  var sensitivity = 1.0;
  var towerBeacon = null;
  var towerLight = null;
  var sunLight = null;
  var zoneGroundLine = null;
  var gunRoot = null;
  var flashSprite = null;
  var pistolGroup = null;
  var rifleGroup = null;
  var shotgunGroup = null;
  var zoneWall = null;
  var zoneWallWire = null;
  var audioCtx = null;
  var noiseBuffer = null;

  var keys = {};
  var player = {
    x: 0, z: 90, y: 0, vy: 0, grounded: true,
    health: 100, armor: 0, medkits: 1, crouch: 0, alive: true, spawn: null
  };

  var boxColliders = [];
  var circleColliders = [];
  var blockers = [];
  var shootables = [];
  var treePositions = [];
  var lootSpots = [];
  var bots = [];
  var lootList = [];
  var tracers = [];
  var tracerIndex = 0;

  var zone = {
    phase: 0, state: "waiting", timer: ZONE_PHASES[0].wait,
    radius: ZONE_START_RADIUS, center: { x: 0, z: 0 },
    startRadius: ZONE_START_RADIUS, startCenter: { x: 0, z: 0 },
    targetRadius: ZONE_PHASES[0].radius, targetCenter: { x: 0, z: 0 }
  };

  // ---------- materials ----------
  var MAT = {
    wall: new THREE.MeshStandardMaterial({ color: 0x8d826d, roughness: 0.96, metalness: 0.0 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x3c3d39, roughness: 0.92, metalness: 0.0 }),
    floor: new THREE.MeshStandardMaterial({ color: 0x5c5343, roughness: 1.0, metalness: 0.0 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x6d4a2e, roughness: 0.92, metalness: 0.0 }),
    path: new THREE.MeshStandardMaterial({ color: 0x7a7b6f, roughness: 1.0, metalness: 0.0 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x4b3424, roughness: 1.0, metalness: 0.0 }),
    leafA: new THREE.MeshStandardMaterial({ color: 0x2f4a2c, roughness: 1.0, metalness: 0.0 }),
    leafB: new THREE.MeshStandardMaterial({ color: 0x3d5a33, roughness: 1.0, metalness: 0.0 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x6d706b, roughness: 1.0, metalness: 0.0, flatShading: true }),
    water: new THREE.MeshStandardMaterial({ color: 0x1b4b59, roughness: 0.28, metalness: 0.18, transparent: true, opacity: 0.9 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x4b5150, roughness: 0.55, metalness: 0.65 }),
    red: new THREE.MeshStandardMaterial({ color: 0xb74332, roughness: 0.6, metalness: 0.2 }),
    white: new THREE.MeshStandardMaterial({ color: 0xd8d3c5, roughness: 0.7, metalness: 0.1 }),
    botBody: new THREE.MeshStandardMaterial({ color: 0x4a5139, roughness: 0.95, metalness: 0.0 }),
    botHead: new THREE.MeshStandardMaterial({ color: 0xc9a07b, roughness: 0.9, metalness: 0.0 }),
    botHelmet: new THREE.MeshStandardMaterial({ color: 0x2f392b, roughness: 0.85, metalness: 0.1 }),
    botLeg: new THREE.MeshStandardMaterial({ color: 0x313a30, roughness: 0.95, metalness: 0.0 }),
    botGun: new THREE.MeshStandardMaterial({ color: 0x1d2223, roughness: 0.55, metalness: 0.55 }),
    botDark: new THREE.MeshStandardMaterial({ color: 0x242b26, roughness: 0.9, metalness: 0.0 }),
    hitbox: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false })
  };

  // ---------- helpers ----------
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function formatTime(sec) {
    sec = Math.max(0, Math.ceil(sec));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }
  function nearSpawn(x, z, radius) {
    for (var i = 0; i < SPAWN_POINTS.length; i++) {
      if (Math.hypot(x - SPAWN_POINTS[i].x, z - SPAWN_POINTS[i].z) < radius) return true;
    }
    return false;
  }
  function isInsideHouse(x, z, margin) {
    for (var i = 0; i < HOUSE_DATA.length; i++) {
      var h = HOUSE_DATA[i];
      if (Math.abs(x - h.x) < h.w / 2 + margin && Math.abs(z - h.z) < h.d / 2 + margin) return true;
    }
    return false;
  }
  function isOnRoad(x, z, radius) {
    return Math.abs(x - ROAD_X) < ROAD_HALF + radius && z > ROAD_Z_MIN - radius && z < ROAD_Z_MAX + radius;
  }
  function isOnHousePath(x, z, radius) {
    for (var i = 0; i < HOUSE_DATA.length; i++) {
      var h = HOUSE_DATA[i];
      if (Math.abs(x - h.x) < 1.2 + radius && z > h.z + h.d / 2 - 0.5 && z < h.z + h.d / 2 + 6.5 + radius) return true;
    }
    return false;
  }
  function addBoxCollider(x, z, w, d) {
    boxColliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  }
  function addCircleCollider(x, z, r) {
    circleColliders.push({ x: x, z: z, r: r });
  }
  function collides(x, z, radius) {
    if (Math.hypot(x, z) > WORLD_RADIUS) return true;
    if (groundHeight(x, z) < WATER_LEVEL + 0.2) return true;
    for (var i = 0; i < boxColliders.length; i++) {
      var b = boxColliders[i];
      if (x > b.minX - radius && x < b.maxX + radius && z > b.minZ - radius && z < b.maxZ + radius) return true;
    }
    for (var j = 0; j < circleColliders.length; j++) {
      var c = circleColliders[j];
      if (Math.hypot(x - c.x, z - c.z) < c.r + radius) return true;
    }
    return false;
  }
  function tryMove(entity, dx, dz, radius) {
    var nx = entity.x + dx;
    if (!collides(nx, entity.z, radius)) entity.x = nx;
    var nz = entity.z + dz;
    if (!collides(entity.x, nz, radius)) entity.z = nz;
  }
  function randomFreeSpot(rMin, rMax, radius, avoidSpawns) {
    for (var i = 0; i < 260; i++) {
      var a = Math.random() * Math.PI * 2;
      var r = Math.sqrt(Math.random()) * rMax;
      if (r < rMin) continue;
      var x = Math.cos(a) * r;
      var z = Math.sin(a) * r;
      if (collides(x, z, radius)) continue;
      if (isOnRoad(x, z, radius)) continue;
      if (isOnHousePath(x, z, radius)) continue;
      if (avoidSpawns && nearSpawn(x, z, 5)) continue;
      if (isInsideHouse(x, z, 1.2)) continue;
      return { x: x, z: z };
    }
    return { x: 0, z: 90 };
  }
  function addBox(w, h, d, x, y, z, mat, opts) {
    opts = opts || {};
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (opts.collider) addBoxCollider(x, z, w, d);
    if (opts.blocker) blockers.push(mesh);
    return mesh;
  }

  // ---------- world ----------
  function createSky() {
    var geo = new THREE.SphereGeometry(720, 32, 18);
    var mat = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: new THREE.Color(0x14303b) },
        bottomColor: { value: new THREE.Color(0xd9925c) },
        offset: { value: 130 },
        exponent: { value: 0.62 }
      },
      vertexShader: [
        "varying vec3 vWorldPosition;",
        "void main() {",
        "  vec4 worldPosition = modelMatrix * vec4(position, 1.0);",
        "  vWorldPosition = worldPosition.xyz;",
        "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform vec3 topColor;",
        "uniform vec3 bottomColor;",
        "uniform float offset;",
        "uniform float exponent;",
        "varying vec3 vWorldPosition;",
        "void main() {",
        "  float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;",
        "  gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);",
        "}"
      ].join("\n"),
      side: THREE.BackSide,
      depthWrite: false
    });
    var sky = new THREE.Mesh(geo, mat);
    sky.frustumCulled = false;
    scene.add(sky);
  }

  function createTerrainTexture() {
    var c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    var ctx = c.getContext("2d");
    ctx.fillStyle = "#3f5a38";
    ctx.fillRect(0, 0, 512, 512);
    for (var i = 0; i < 1300; i++) {
      var x = Math.random() * 512;
      var y = Math.random() * 512;
      var r = Math.random() * 26 + 3;
      var roll = Math.random();
      ctx.fillStyle = roll < 0.5 ? "rgba(53,80,45,0.16)" : (roll < 0.82 ? "rgba(102,112,66,0.12)" : "rgba(112,91,56,0.10)");
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(11, 11);
    tex.anisotropy = 4;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createTerrain() {
    var geo = new THREE.PlaneGeometry(360, 360, 90, 90);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    var colors = [];
    var c1 = new THREE.Color(0x2d4732);
    var c2 = new THREE.Color(0x4a5f3d);
    var c3 = new THREE.Color(0x67553b);
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i);
      var z = pos.getZ(i);
      var h = groundHeight(x, z);
      pos.setY(i, h);
      var t = clamp((h + 1) / 7, 0, 1);
      var col = c1.clone().lerp(c2, t);
      if (h > 3.4) col.lerp(c3, clamp((h - 3.4) / 2.5, 0, 1));
      var n = 0.93 + 0.07 * Math.sin(x * 0.7 + z * 0.9);
      colors.push(col.r * n, col.g * n, col.b * n);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    var mat = new THREE.MeshStandardMaterial({
      map: createTerrainTexture(),
      color: 0xffffff,
      roughness: 1.0,
      metalness: 0.0
    });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  function createWater() {
    var geo = new THREE.PlaneGeometry(900, 900);
    geo.rotateX(-Math.PI / 2);
    var mesh = new THREE.Mesh(geo, MAT.water);
    mesh.position.y = -1.8;
    scene.add(mesh);
  }

  function addWall(x, y, z, w, t, h) {
    return addBox(w, h, t, x, y, z, MAT.wall, { collider: true, blocker: true });
  }

  function createHouse(cx, cz, w, d) {
    var y = 2.0;
    var h = 3.2;
    var t = 0.3;

    // floor and roof
    addBox(w + 0.4, 0.12, d + 0.4, cx, y + 0.06, cz, MAT.floor, {});
    addBox(w + 0.6, 0.22, d + 0.6, cx, y + h + 0.11, cz, MAT.roof, {});

    // north, west, east walls
    addWall(cx, y + h / 2, cz - d / 2, w, t, h);
    addWall(cx - w / 2, y + h / 2, cz, t, d, h);
    addWall(cx + w / 2, y + h / 2, cz, t, d, h);

    // south wall with a doorway
    var door = 1.7;
    var side = (w - door) / 2;
    addWall(cx - (door / 2 + side / 2), y + h / 2, cz + d / 2, side, t, h);
    addWall(cx + (door / 2 + side / 2), y + h / 2, cz + d / 2, side, t, h);

    // loot positions inside the house
    lootSpots.push({ x: cx + 0.8, z: cz - 1.4 });
    lootSpots.push({ x: cx - 2.1, z: cz + 1.5 });

    // a short concrete path from the south doorway
    var path = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 6.0), MAT.path);
    path.position.set(cx, 2.03, cz + d / 2 + 3.0);
    path.receiveShadow = true;
    scene.add(path);
  }

  function createRoad() {
    var width = 10;
    var length = ROAD_Z_MAX - ROAD_Z_MIN;
    var geo = new THREE.PlaneGeometry(width, length, 4, 82);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i) + ROAD_X;
      var z = pos.getZ(i);
      var y = groundHeight(x, z) + 0.045;
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    var roadMat = new THREE.MeshStandardMaterial({ color: 0x6b6f65, roughness: 1.0, metalness: 0.0 });
    var road = new THREE.Mesh(geo, roadMat);
    road.receiveShadow = true;
    scene.add(road);

    var dashMat = new THREE.MeshStandardMaterial({ color: 0xc7b56a, roughness: 0.9, metalness: 0.0 });
    for (var z = ROAD_Z_MIN + 7; z < ROAD_Z_MAX - 7; z += 12) {
      var y2 = groundHeight(ROAD_X, z) + 0.075;
      var dash = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 4.0), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(ROAD_X, y2, z);
      dash.receiveShadow = true;
      scene.add(dash);
    }
  }

  function createCrate(x, z, size) {
    var s = size || rand(1.05, 1.45);
    var y = groundHeight(x, z) + s / 2;
    addBox(s, s, s, x, y, z, MAT.wood, { collider: true, blocker: true });
    // a darker lid line
    addBox(s * 0.86, 0.06, s * 0.86, x, y + s / 2 + 0.02, z, MAT.roof, {});
  }

  function createTree(x, z) {
    var scale = rand(0.82, 1.25);
    var group = new THREE.Group();
    var baseY = groundHeight(x, z);
    group.position.set(x, baseY, z);

    var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * scale, 0.3 * scale, 3 * scale, 6), MAT.trunk);
    trunk.position.y = 1.5 * scale;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    var leafA = new THREE.Mesh(new THREE.ConeGeometry(1.45 * scale, 3.2 * scale, 7), MAT.leafA);
    leafA.position.y = 4.05 * scale;
    leafA.castShadow = true;
    leafA.receiveShadow = true;
    group.add(leafA);

    var leafB = new THREE.Mesh(new THREE.ConeGeometry(0.95 * scale, 2.3 * scale, 7), MAT.leafB);
    leafB.position.y = 5.55 * scale;
    leafB.castShadow = true;
    leafB.receiveShadow = true;
    group.add(leafB);

    scene.add(group);
    blockers.push(trunk);
    addCircleCollider(x, z, 0.48 * scale);
    treePositions.push({ x: x, z: z });
  }

  function createRock(x, z) {
    var scale = rand(0.7, 2.1);
    var mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), MAT.rock);
    mesh.scale.set(scale, scale * rand(0.55, 1.0), scale);
    mesh.position.set(x, groundHeight(x, z) + scale * 0.32, z);
    mesh.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    blockers.push(mesh);
    addCircleCollider(x, z, scale * 0.78);
  }

  function createTower() {
    var base = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.85, 0.8, 12), MAT.metal);
    base.position.set(0, 2.4, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    scene.add(base);
    blockers.push(base);
    addCircleCollider(0, 0, 1.75);

    for (var i = 0; i < 5; i++) {
      var seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.25, 3, 7),
        i % 2 === 0 ? MAT.red : MAT.white
      );
      seg.position.set(0, 4.4 + i * 3, 0);
      seg.castShadow = true;
      seg.receiveShadow = true;
      scene.add(seg);
    }

    towerBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
    towerBeacon.position.set(0, 18.35, 0);
    scene.add(towerBeacon);

    towerLight = new THREE.PointLight(0xff3b30, 0.6, 36);
    towerLight.position.set(0, 18.35, 0);
    scene.add(towerLight);
  }

  function createZoneVisual() {
    var wallGeo = new THREE.CylinderGeometry(1, 1, 44, 96, 1, true);
    var mat = new THREE.MeshBasicMaterial({
      color: 0x2f8fff, transparent: true, opacity: 0.07,
      side: THREE.DoubleSide, depthWrite: false
    });
    zoneWall = new THREE.Mesh(wallGeo, mat);
    zoneWall.position.y = 12;
    zoneWall.renderOrder = 2;
    scene.add(zoneWall);

    var wireMat = new THREE.MeshBasicMaterial({
      color: 0x62b6ff, transparent: true, opacity: 0.13,
      side: THREE.DoubleSide, depthWrite: false, wireframe: true
    });
    zoneWallWire = new THREE.Mesh(wallGeo.clone(), wireMat);
    zoneWallWire.position.y = 12;
    zoneWallWire.renderOrder = 2;
    scene.add(zoneWallWire);

    var lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(128 * 3), 3));
    var lineMat = new THREE.LineBasicMaterial({
      color: 0x80e5ff, transparent: true, opacity: 0.9, depthWrite: false
    });
    zoneGroundLine = new THREE.LineLoop(lineGeo, lineMat);
    zoneGroundLine.frustumCulled = false;
    zoneGroundLine.visible = false;
    scene.add(zoneGroundLine);

    updateZoneVisual();
    zoneWall.visible = false;
    zoneWallWire.visible = false;
  }

  function updateZoneVisual() {
    if (!zoneWall || !zoneWallWire) return;
    zoneWall.position.set(zone.center.x, 12, zone.center.z);
    zoneWall.scale.set(zone.radius, 1, zone.radius);
    zoneWallWire.position.set(zone.center.x, 12, zone.center.z);
    zoneWallWire.scale.set(zone.radius, 1, zone.radius);

    if (zoneGroundLine) {
      var pos = zoneGroundLine.geometry.attributes.position;
      for (var i = 0; i < 128; i++) {
        var angle = i / 128 * Math.PI * 2;
        var x = zone.center.x + Math.cos(angle) * zone.radius;
        var z = zone.center.z + Math.sin(angle) * zone.radius;
        pos.setXYZ(i, x, groundHeight(x, z) + 0.18, z);
      }
      pos.needsUpdate = true;
    }
  }

  // ---------- gun view model ----------
  function gunMaterial(color, metalness, roughness) {
    return new THREE.MeshStandardMaterial({
      color: color, metalness: metalness, roughness: roughness,
      depthTest: false, depthWrite: false, fog: false
    });
  }

  function gunPart(parent, w, h, d, x, y, z, mat, rx, ry, rz) {
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    if (rx) mesh.rotation.x = rx;
    if (ry) mesh.rotation.y = ry;
    if (rz) mesh.rotation.z = rz;
    mesh.renderOrder = 999;
    parent.add(mesh);
    return mesh;
  }

  function createGun() {
    gunRoot = new THREE.Group();
    gunRoot.position.set(0.28, -0.22, -0.55);
    gunRoot.rotation.set(-0.03, 0.09, 0);
    gunRoot.scale.setScalar(0.86);
    camera.add(gunRoot);

    var metal = gunMaterial(0x1b2022, 0.35, 0.68);
    var dark = gunMaterial(0x0e1213, 0.2, 0.8);
    var wood = gunMaterial(0x4a2e1a, 0.05, 0.9);
    var olive = gunMaterial(0x353d2b, 0.05, 0.92);
    var accent = gunMaterial(0x7c5c2c, 0.25, 0.65);

    // pistol
    pistolGroup = new THREE.Group();
    gunPart(pistolGroup, 0.06, 0.09, 0.28, 0, 0.02, 0, metal);
    gunPart(pistolGroup, 0.065, 0.035, 0.3, 0, 0.072, 0, dark);
    gunPart(pistolGroup, 0.024, 0.024, 0.13, 0, 0.06, -0.19, dark);
    gunPart(pistolGroup, 0.05, 0.15, 0.06, 0, -0.1, 0.055, dark, 0.18);
    gunPart(pistolGroup, 0.03, 0.012, 0.07, 0, -0.035, -0.02, dark);
    gunPart(pistolGroup, 0.012, 0.02, 0.055, 0, 0.102, 0.03, accent);
    gunRoot.add(pistolGroup);

    // rifle
    rifleGroup = new THREE.Group();
    gunPart(rifleGroup, 0.075, 0.1, 0.55, 0, 0, 0, metal);
    gunPart(rifleGroup, 0.06, 0.12, 0.25, 0, -0.02, 0.37, olive);
    gunPart(rifleGroup, 0.025, 0.025, 0.4, 0, 0.02, -0.46, dark);
    gunPart(rifleGroup, 0.085, 0.075, 0.25, 0, 0, -0.35, olive);
    gunPart(rifleGroup, 0.05, 0.18, 0.08, 0, -0.14, 0.07, dark, -0.14);
    gunPart(rifleGroup, 0.05, 0.12, 0.06, 0, -0.1, 0.2, dark, 0.14);
    gunPart(rifleGroup, 0.035, 0.04, 0.1, 0, 0.08, 0.02, accent);
    gunPart(rifleGroup, 0.03, 0.035, 0.12, 0, 0.07, -0.38, dark);
    gunRoot.add(rifleGroup);

    // shotgun
    shotgunGroup = new THREE.Group();
    gunPart(shotgunGroup, 0.08, 0.1, 0.5, 0, 0, 0, metal);
    gunPart(shotgunGroup, 0.07, 0.12, 0.28, 0, -0.02, 0.37, wood);
    gunPart(shotgunGroup, 0.035, 0.035, 0.42, 0, 0.055, -0.46, dark);
    gunPart(shotgunGroup, 0.085, 0.07, 0.18, 0, -0.04, -0.36, olive);
    gunPart(shotgunGroup, 0.03, 0.03, 0.36, 0, -0.035, -0.43, dark);
    gunPart(shotgunGroup, 0.015, 0.02, 0.08, 0, 0.105, 0.02, accent);
    gunRoot.add(shotgunGroup);

    gunRoot.visible = false;
    updateWeaponVisual();
  }

  function updateWeaponVisual() {
    if (!pistolGroup) return;
    pistolGroup.visible = currentWeapon === "pistol";
    rifleGroup.visible = currentWeapon === "rifle";
    shotgunGroup.visible = currentWeapon === "shotgun";
  }

  function createFlash() {
    var c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    var ctx = c.getContext("2d");
    var g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,235,1)");
    g.addColorStop(0.18, "rgba(255,220,150,0.95)");
    g.addColorStop(0.45, "rgba(255,160,60,0.55)");
    g.addColorStop(1, "rgba(255,120,20,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    var tex = new THREE.CanvasTexture(c);
    var mat = new THREE.SpriteMaterial({
      map: tex, color: 0xffc56a, transparent: true, opacity: 0,
      depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    flashSprite = new THREE.Sprite(mat);
    flashSprite.position.set(0.25, -0.16, -0.95);
    flashSprite.scale.set(0.36, 0.36, 1);
    flashSprite.renderOrder = 1000;
    flashSprite.visible = false;
    camera.add(flashSprite);
  }

  // ---------- loot ----------
  function createLoot(type, x, z) {
    var info = LOOT_INFO[type];
    var group = new THREE.Group();
    var y = groundHeight(x, z);
    group.position.set(x, y, z);

    var crateMat = new THREE.MeshStandardMaterial({
      color: info.color, emissive: info.color, emissiveIntensity: 0.32,
      roughness: 0.55, metalness: 0.25
    });
    var crate = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.35, 0.65), crateMat);
    crate.position.y = 0.2;
    crate.castShadow = true;
    group.add(crate);

    var beamMat = new THREE.MeshBasicMaterial({
      color: info.color, transparent: true, opacity: 0.34,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 2.4, 6), beamMat);
    beam.position.y = 1.45;
    group.add(beam);

    var ringMat = new THREE.MeshBasicMaterial({
      color: info.color, transparent: true, opacity: 0.5,
      side: THREE.DoubleSide, depthWrite: false
    });
    var ring = new THREE.Mesh(new THREE.RingGeometry(0.43, 0.58, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    group.add(ring);

    scene.add(group);
    var loot = { type: type, group: group, x: x, z: z, beam: beam, ring: ring };
    lootList.push(loot);
    return loot;
  }

  function removeLoot(loot) {
    if (!loot) return;
    scene.remove(loot.group);
    var idx = lootList.indexOf(loot);
    if (idx >= 0) lootList.splice(idx, 1);
    if (lootPromptTarget === loot) {
      lootPromptTarget = null;
      lootPrompt.classList.add("hidden");
    }
  }

  function spawnLoot() {
    var pool = [
      "rifle", "rifle", "rifle", "rifle",
      "shotgun", "shotgun", "shotgun", "shotgun",
      "ammo", "ammo", "ammo", "ammo", "ammo", "ammo",
      "medkit", "medkit", "medkit", "medkit",
      "armor", "armor", "armor", "armor"
    ];
    shuffle(pool);
    for (var i = 0; i < lootSpots.length; i++) {
      var type = pool[i % pool.length];
      createLoot(type, lootSpots[i].x, lootSpots[i].z);
    }
  }

  // ---------- bots ----------
  function createBotBar() {
    var c = document.createElement("canvas");
    c.width = 64;
    c.height = 8;
    var ctx = c.getContext("2d");
    ctx.fillStyle = "rgba(0,0,0,0.75)";
    ctx.fillRect(0, 0, 64, 8);
    ctx.fillStyle = "#7be495";
    ctx.fillRect(1, 1, 62, 6);
    var tex = new THREE.CanvasTexture(c);
    var mat = new THREE.SpriteMaterial({
      map: tex, transparent: true, depthWrite: false, depthTest: true, fog: false
    });
    var sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.25, 0.16, 1);
    sprite.position.y = 2.2;
    sprite.renderOrder = 6;
    return sprite;
  }

  function updateBotBar(bot) {
    if (!bot || !bot.bar) return;
    var c = bot.bar.material.map.image;
    var ctx = c.getContext("2d");
    ctx.clearRect(0, 0, 64, 8);
    ctx.fillStyle = "rgba(0,0,0,0.75)";
    ctx.fillRect(0, 0, 64, 8);
    var w = Math.max(0, Math.min(62, 62 * bot.hp / 100));
    ctx.fillStyle = bot.hp > 45 ? "#7be495" : "#ff8a6a";
    ctx.fillRect(1, 1, w, 6);
    bot.bar.material.map.needsUpdate = true;
  }

  function createBot(index, x, z) {
    var group = new THREE.Group();
    var y = groundHeight(x, z);
    group.position.set(x, y, z);

    var body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.32), MAT.botBody);
    body.position.y = 1.15;
    body.castShadow = true;
    group.add(body);

    var head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), MAT.botHead);
    head.position.y = 1.65;
    head.castShadow = true;
    group.add(head);

    var helmet = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.34), MAT.botHelmet);
    helmet.position.y = 1.82;
    helmet.castShadow = true;
    group.add(helmet);

    var legL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.7, 0.2), MAT.botLeg);
    legL.position.set(-0.16, 0.45, 0);
    legL.castShadow = true;
    group.add(legL);

    var legR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.7, 0.2), MAT.botLeg);
    legR.position.set(0.16, 0.45, 0);
    legR.castShadow = true;
    group.add(legR);

    var armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.16), MAT.botDark);
    armL.position.set(-0.4, 1.15, 0.04);
    armL.castShadow = true;
    group.add(armL);

    var armR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.16), MAT.botDark);
    armR.position.set(0.4, 1.15, 0.04);
    armR.castShadow = true;
    group.add(armR);

    var gun = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.52), MAT.botGun);
    gun.position.set(0.26, 1.2, 0.35);
    gun.castShadow = true;
    group.add(gun);

    var backpack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, 0.18), MAT.botDark);
    backpack.position.set(0, 1.18, -0.24);
    backpack.castShadow = true;
    group.add(backpack);

    var shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.52, 12),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.24, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    group.add(shadow);

    var bar = createBotBar();
    group.add(bar);

    var hitbox = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.85, 0.65), MAT.hitbox);
    hitbox.position.y = 0.95;
    group.add(hitbox);

    scene.add(group);

    var bot = {
      index: index,
      name: "敌人 " + String(index + 1).padStart(2, "0"),
      x: x, z: z, y: y,
      hp: 100, alive: true,
      group: group, hitbox: hitbox, bar: bar,
      legL: legL, legR: legR,
      speed: rand(2.25, 3.05),
      nextLOS: 0, los: false, nextShot: rand(1.0, 2.8), nextMelee: rand(0.6, 1.6),
      nextWander: 0, wanderTarget: null, state: "wander",
      strafeDir: Math.random() < 0.5 ? 1 : -1
    };
    hitbox.userData.bot = bot;
    group.userData.bot = bot;
    bots.push(bot);
    shootables.push(hitbox);
    return bot;
  }

  function spawnBots() {
    for (var i = 0; i < BOT_COUNT; i++) {
      var best = null;
      for (var tries = 0; tries < 80; tries++) {
        var candidate = randomFreeSpot(14, 120, 0.65, true);
        if (Math.hypot(candidate.x - player.x, candidate.z - player.z) > 30) {
          best = candidate;
          break;
        }
      }
      if (!best) best = randomFreeSpot(14, 110, 0.65, true);
      createBot(i, best.x, best.z);
      aliveBots++;
    }
  }

  function terrainBlocksLine(ax, ay, az, bx, by, bz) {
    for (var i = 1; i < 7; i++) {
      var t = i / 7;
      var x = ax + (bx - ax) * t;
      var y = ay + (by - ay) * t;
      var z = az + (bz - az) * t;
      if (groundHeight(x, z) > y) return true;
    }
    return false;
  }

  function hasLOS(bot) {
    var ox = bot.x;
    var oy = bot.y + 1.5;
    var oz = bot.z;
    var tx = player.x;
    var ty = player.y + EYE - player.crouch;
    var tz = player.z;
    var dx = tx - ox, dy = ty - oy, dz = tz - oz;
    var dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < 0.5) return true;
    if (terrainBlocksLine(ox, oy, oz, tx, ty, tz)) return false;
    blockerRaycaster.set(new THREE.Vector3(ox, oy, oz), new THREE.Vector3(dx, dy, dz).normalize());
    blockerRaycaster.far = dist - 0.35;
    return blockerRaycaster.intersectObjects(blockers, false).length === 0;
  }

  function shootBot(bot, dist) {
    var chance = clamp(0.14 + 0.32 * (1 - dist / 55), 0.08, 0.46);
    if (isSprinting) chance *= 0.62;
    if (player.crouch > 0.3) chance *= 0.8;
    var dmg = rand(5, 10);
    var rot = bot.group.rotation.y;
    var from = new THREE.Vector3(
      bot.x + Math.sin(rot) * 0.42,
      bot.y + 1.35,
      bot.z + Math.cos(rot) * 0.42
    );
    var to = new THREE.Vector3(player.x, player.y + EYE - player.crouch, player.z);
    if (Math.random() < chance) {
      applyPlayerDamage(dmg);
    } else {
      to.x += rand(-1.4, 1.4);
      to.y += rand(-0.8, 1.2);
      to.z += rand(-1.4, 1.4);
    }
    spawnTracer(from, to, 0xff5a4a, 0.78, 0.1);
    playBotShot();
    bot.nextShot = gameTime + rand(0.9, 1.7);
  }

  function updateBots(dt) {
    if (state !== "playing") return;
    var now = gameTime;
    var playerAlive = player.alive && !isDropping;

    for (var i = 0; i < bots.length; i++) {
      var bot = bots[i];
      if (!bot.alive) continue;

      var dx = player.x - bot.x;
      var dz = player.z - bot.z;
      var dist = Math.hypot(dx, dz);
      var outside = Math.hypot(bot.x - zone.center.x, bot.z - zone.center.z) > zone.radius;

      if (now > bot.nextLOS) {
        bot.nextLOS = now + 0.38;
        bot.los = playerAlive && dist < 64 && hasLOS(bot);
      }

      var targetX = bot.x;
      var targetZ = bot.z;
      var faceX = dx;
      var faceZ = dz;
      var moving = false;

      if (outside) {
        bot.state = "zone";
        targetX = zone.center.x;
        targetZ = zone.center.z;
        faceX = targetX - bot.x;
        faceZ = targetZ - bot.z;
        moving = true;
      } else if (playerAlive && ((bot.los && dist < 58) || dist < 13)) {
        bot.state = "combat";
        faceX = dx;
        faceZ = dz;
        if (dist > 12) {
          targetX = player.x;
          targetZ = player.z;
        } else {
          var ang = Math.atan2(dx, dz) + Math.PI / 2 * bot.strafeDir;
          targetX = bot.x + Math.sin(ang) * 5;
          targetZ = bot.z + Math.cos(ang) * 5;
        }
        moving = true;
        if (bot.los && dist < 2.6) {
          if (now > bot.nextMelee) {
            applyPlayerDamage(rand(5, 9));
            bot.nextMelee = now + rand(1.0, 1.6);
          }
        } else if (bot.los && dist < 48 && now > bot.nextShot) {
          shootBot(bot, dist);
        }
        if (Math.random() < 0.008) bot.strafeDir = -bot.strafeDir;
      } else {
        bot.state = "wander";
        if (!bot.wanderTarget || now > bot.nextWander || Math.hypot(bot.wanderTarget.x - bot.x, bot.wanderTarget.z - bot.z) < 2) {
          bot.wanderTarget = randomFreeSpot(0, 120, 0.6, false);
          bot.nextWander = now + rand(4, 9);
        }
        targetX = bot.wanderTarget.x;
        targetZ = bot.wanderTarget.z;
        faceX = targetX - bot.x;
        faceZ = targetZ - bot.z;
        moving = true;
      }

      var mx = targetX - bot.x;
      var mz = targetZ - bot.z;
      var ml = Math.hypot(mx, mz);
      if (moving && ml > 0.12) {
        mx /= ml;
        mz /= ml;
        var step = bot.speed * dt;
        var beforeX = bot.x;
        var beforeZ = bot.z;
        tryMove(bot, mx * step, mz * step, 0.4);
        if (Math.hypot(bot.x - beforeX, bot.z - beforeZ) < 0.0008 && bot.state !== "combat") {
          bot.wanderTarget = null;
        }
      }

      bot.y = groundHeight(bot.x, bot.z);
      bot.group.position.set(bot.x, bot.y, bot.z);
      if (Math.hypot(faceX, faceZ) > 0.05) {
        bot.group.rotation.y = Math.atan2(faceX, faceZ);
      }

      if (moving) {
        var swing = Math.sin(now * 9 + bot.index * 0.7) * 0.42;
        bot.legL.rotation.x = swing;
        bot.legR.rotation.x = -swing;
      } else {
        bot.legL.rotation.x *= 0.85;
        bot.legR.rotation.x *= 0.85;
      }

      bot.bar.visible = dist < 56;
    }
  }

  function killBot(bot, cause, byPlayer) {
    if (!bot.alive) return;
    bot.alive = false;
    aliveBots--;
    bot.group.visible = false;
    var idx = shootables.indexOf(bot.hitbox);
    if (idx >= 0) shootables.splice(idx, 1);

    if (byPlayer) {
      kills++;
      addFeed("你淘汰了 <strong>" + bot.name + "</strong>", "is-kill");
      if (Math.random() < 0.42) {
        var types = ["ammo", "medkit", "armor"];
        createLoot(types[Math.floor(Math.random() * types.length)], bot.x, bot.z);
      }
    } else {
      addFeed(bot.name + " 被安全区淘汰", "is-zone");
    }

    updateHUD();
    if (player.alive && aliveBots === 0 && state === "playing") {
      win();
    }
  }

  function applyBotDamage(bot, dmg) {
    if (!bot.alive) return;
    bot.hp -= dmg;
    updateBotBar(bot);
    if (bot.hp <= 0) killBot(bot, "player", true);
  }

  // ---------- player damage / end ----------
  function applyPlayerDamage(amount) {
    if (state !== "playing" || !player.alive || godMode) return;
    var dmg = amount;
    if (player.armor > 0) {
      var absorbed = Math.min(player.armor, dmg * 0.55);
      player.armor -= absorbed;
      dmg -= absorbed;
    }
    player.health -= dmg;
    damageFlash = Math.min(1, damageFlash + 0.4 + dmg / 80);
    playHurt();
    updateHUD();
    if (player.health <= 0) die();
  }

  function die() {
    if (state !== "playing") return;
    player.alive = false;
    showEnd(false);
  }

  function win() {
    if (state !== "playing") return;
    showEnd(true);
  }

  function showEnd(isWin) {
    state = isWin ? "won" : "dead";
    isFiring = false;
    mouseRight = false;
    isReloading = false;
    reloadHint.classList.add("hidden");
    gunRoot.visible = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock();

    hud.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    startScreen.classList.add("hidden");
    endScreen.classList.remove("hidden");
    endScreen.classList.toggle("is-win", isWin);
    endScreen.classList.toggle("is-lose", !isWin);
    endKicker.textContent = isWin ? "MISSION COMPLETE" : "ELIMINATED";
    endTitle.textContent = isWin ? "最后生还者" : "你被淘汰了";
    endSubtitle.textContent = isWin ? "你活到了最后。" : "下一次，活到最后。";
    endPlacement.textContent = "#" + (isWin ? 1 : aliveBots + 1);
    endKills.textContent = String(kills);
    endAccuracy.textContent = (shotsFired > 0 ? Math.round(shotsHit / shotsFired * 100) : 0) + "%";
    endTime.textContent = formatTime(gameTime);
    blueVignette.classList.remove("is-active");
    zoneWarning.classList.add("hidden");
    dropHint.classList.add("hidden");
    lootPrompt.classList.add("hidden");
    hitmarker.classList.remove("is-active");
    crosshair.classList.remove("firing");
  }

  // ---------- audio ----------
  function initAudio() {
    if (audioCtx) {
      if (audioCtx.state === "suspended") audioCtx.resume();
      return;
    }
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (err) {
      audioCtx = null;
    }
  }

  function getNoiseBuffer() {
    if (!audioCtx) return null;
    if (!noiseBuffer) {
      var length = Math.floor(audioCtx.sampleRate * 0.35);
      noiseBuffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      var data = noiseBuffer.getChannelData(0);
      for (var i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }
    return noiseBuffer;
  }

  function noiseBurst(duration, volume, cutoff) {
    if (!audioCtx) return;
    var now = audioCtx.currentTime;
    var src = audioCtx.createBufferSource();
    src.buffer = getNoiseBuffer();
    var filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff || 1200;
    var gain = audioCtx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  function tone(freq, duration, type, volume, slideTo) {
    if (!audioCtx) return;
    var now = audioCtx.currentTime;
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playShot() {
    noiseBurst(0.13, 0.34, 1800);
    tone(115, 0.1, "sine", 0.22, 50);
  }

  function playBotShot() {
    noiseBurst(0.1, 0.12, 900);
    tone(80, 0.08, "sine", 0.08, 40);
  }

  function playHit() { tone(1280, 0.055, "triangle", 0.075, 1700); }

  function playEmpty() { tone(220, 0.035, "square", 0.03, 160); }

  function playReload() {
    noiseBurst(0.04, 0.08, 2600);
    window.setTimeout(function () { noiseBurst(0.05, 0.09, 2200); }, 280);
  }

  function playPickup() {
    tone(660, 0.08, "sine", 0.07, 880);
    window.setTimeout(function () { tone(990, 0.1, "sine", 0.055, 1320); }, 85);
  }

  function playHurt() {
    noiseBurst(0.2, 0.2, 320);
    tone(58, 0.16, "sine", 0.14, 30);
  }

  // ---------- tracers ----------
  function createTracers() {
    for (var i = 0; i < 34; i++) {
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
      var mat = new THREE.LineBasicMaterial({
        color: 0xffd27a, transparent: true, opacity: 0.9,
        depthWrite: false, blending: THREE.AdditiveBlending, fog: false
      });
      var line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      scene.add(line);
      tracers.push({ line: line, life: 0, maxLife: 0.1, baseOpacity: 0.9 });
    }
  }

  function spawnTracer(from, to, color, opacity, life) {
    if (!tracers.length) return;
    var t = tracers[tracerIndex++ % tracers.length];
    var pos = t.line.geometry.attributes.position;
    pos.setXYZ(0, from.x, from.y, from.z);
    pos.setXYZ(1, to.x, to.y, to.z);
    pos.needsUpdate = true;
    t.line.material.color.setHex(color);
    t.line.material.opacity = opacity;
    t.line.visible = true;
    t.life = life;
    t.maxLife = life;
    t.baseOpacity = opacity;
  }

  function updateTracers(dt) {
    for (var i = 0; i < tracers.length; i++) {
      var t = tracers[i];
      if (!t.line.visible) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.line.visible = false;
      } else {
        t.line.material.opacity = t.baseOpacity * (t.life / t.maxLife);
      }
    }
  }

  // ---------- weapons / firing ----------
  function resetWeapons() {
    for (var id in WEAPONS) {
      var w = WEAPONS[id];
      w.owned = id === "pistol";
      w.mag = id === "pistol" ? w.magSize : 0;
      w.reserve = id === "pistol" ? 48 : 0;
    }
    currentWeapon = "pistol";
    isReloading = false;
    reloadTimer = 0;
    fireCooldown = 0;
    updateWeaponVisual();
  }

  function getWeapon() { return WEAPONS[currentWeapon]; }

  function switchWeapon(id) {
    if (state !== "playing" || isDropping) return;
    if (!WEAPONS[id] || !WEAPONS[id].owned) {
      addFeed("还没有找到这把武器", "is-zone");
      return;
    }
    if (currentWeapon === id) return;
    currentWeapon = id;
    isReloading = false;
    reloadTimer = 0;
    reloadHint.classList.add("hidden");
    updateWeaponVisual();
    updateHUD();
  }

  function startReload() {
    if (state !== "playing" || isDropping || isReloading) return;
    var w = getWeapon();
    if (w.mag >= w.magSize || w.reserve <= 0) return;
    isReloading = true;
    reloadTimer = w.reloadTime;
    reloadHint.classList.remove("hidden");
    playReload();
  }

  function updateReload(dt) {
    if (!isReloading) return;
    reloadTimer -= dt;
    if (reloadTimer <= 0) {
      var w = getWeapon();
      var need = w.magSize - w.mag;
      var take = Math.min(need, w.reserve);
      w.mag += take;
      w.reserve -= take;
      isReloading = false;
      reloadHint.classList.add("hidden");
      updateHUD();
    }
  }

  function useMedkit() {
    if (state !== "playing" || isDropping) return;
    if (player.medkits <= 0 || player.health >= 100) return;
    player.medkits--;
    player.health = Math.min(100, player.health + 40);
    addFeed("使用了 <strong>医疗包</strong>", "is-zone");
    playPickup();
    updateHUD();
  }

  function fireWeapon() {
    if (state !== "playing" || isDropping || isReloading || fireCooldown > 0) return;
    var w = getWeapon();
    if (w.mag <= 0) {
      if (w.reserve > 0) startReload();
      else playEmpty();
      return;
    }

    fireCooldown = w.rate;
    w.mag--;
    shotsFired++;
    camera.updateMatrixWorld();
    var origin = new THREE.Vector3();
    camera.getWorldPosition(origin);
    var baseDir = new THREE.Vector3();
    camera.getWorldDirection(baseDir);
    var muzzleLocal = new THREE.Vector3(0.22, -0.16, -0.92);
    var muzzle = muzzleLocal.clone().applyMatrix4(camera.matrixWorld);

    var hitThisShot = false;
    for (var p = 0; p < w.pellets; p++) {
      var dir = baseDir.clone();
      var spread = w.spread * (isAiming ? 0.55 : 1) * (player.crouch > 0.3 ? 0.75 : 1) * (isSprinting ? 1.45 : 1);
      dir.x += (Math.random() - 0.5) * spread;
      dir.y += (Math.random() - 0.5) * spread;
      dir.z += (Math.random() - 0.5) * spread;
      dir.normalize();

      shootRaycaster.set(origin, dir);
      shootRaycaster.far = w.range;
      var hits = shootRaycaster.intersectObjects(shootables, false);
      var hitPoint = null;
      var hitBot = null;
      if (hits.length > 0) {
        var nearest = hits[0];
        hitPoint = nearest.point;
        var obj = nearest.object;
        while (obj && !obj.userData.bot) obj = obj.parent;
        if (obj && obj.userData.bot) hitBot = obj.userData.bot;
      }

      if (hitBot) {
        applyBotDamage(hitBot, w.damage);
        hitThisShot = true;
        playHit();
      }

      var endPoint = hitPoint || origin.clone().add(dir.multiplyScalar(w.range));
      spawnTracer(muzzle, endPoint, 0xffd27a, 0.85, 0.075);
    }

    if (hitThisShot) {
      shotsHit++;
      hitmarkerTimer = 0.16;
      hitmarker.classList.add("is-active");
    }

    recoilKick = Math.min(1.2, recoilKick + 0.55 + w.recoil * 9);
    recoilPitch += w.recoil * (isAiming ? 0.72 : 1);
    recoilYaw += (Math.random() - 0.5) * w.recoil * 0.7;
    flashAmount = 0.92;
    flashSprite.rotation = Math.random() * Math.PI;
    playShot();

    crosshair.classList.add("firing");
    crosshairTimer = 0.09;

    if (w.mag <= 0 && w.reserve > 0) startReload();
    updateHUD();
  }

  // ---------- loot prompt / pickup ----------
  function updateLootPrompt() {
    if (state !== "playing" || isDropping) {
      lootPromptTarget = null;
      lootPrompt.classList.add("hidden");
      return;
    }
    var best = null;
    var bestD = 2.7;
    for (var i = 0; i < lootList.length; i++) {
      var loot = lootList[i];
      var d = Math.hypot(loot.x - player.x, loot.z - player.z);
      if (d < bestD) {
        bestD = d;
        best = loot;
      }
    }
    if (best && best.type === "ammo" && bestD < 1.9) {
      collectLoot(best);
      lootPromptTarget = null;
      lootPrompt.classList.add("hidden");
      return;
    }

    lootPromptTarget = best;
    if (best) {
      lootName.textContent = LOOT_INFO[best.type].name;
      lootPrompt.classList.remove("hidden");
    } else {
      lootPrompt.classList.add("hidden");
    }
  }

  function pickupLoot() {
    if (state !== "playing" || isDropping) return;
    updateLootPrompt();
    var loot = lootPromptTarget;
    if (!loot) return;
    collectLoot(loot);
  }

  function collectLoot(loot) {
    if (!loot) return;
    var type = loot.type;

    if (type === "rifle" || type === "shotgun") {
      var w = WEAPONS[type];
      if (!w.owned) {
        w.owned = true;
        w.mag = w.magSize;
        w.reserve = Math.round(w.reserveMax * 0.55);
        currentWeapon = type;
        isReloading = false;
        reloadHint.classList.add("hidden");
        updateWeaponVisual();
      } else {
        w.reserve = Math.min(w.reserveMax, w.reserve + 30);
      }
      addFeed("拾取 <strong>" + LOOT_INFO[type].name + "</strong>", "is-kill");
    } else if (type === "ammo") {
      for (var id in WEAPONS) {
        var wp = WEAPONS[id];
        if (wp.owned) wp.reserve = Math.min(wp.reserveMax, wp.reserve + 30);
      }
      addFeed("拾取 <strong>弹药箱</strong>：+30 备弹", "is-kill");
    } else if (type === "medkit") {
      player.medkits = Math.min(5, player.medkits + 1);
      addFeed("拾取 <strong>医疗包</strong>", "is-kill");
    } else if (type === "armor") {
      player.armor = Math.min(100, player.armor + 50);
      addFeed("装备 <strong>防弹衣</strong>：+50 护甲", "is-kill");
    }

    if (lootPromptTarget === loot) {
      lootPromptTarget = null;
      lootPrompt.classList.add("hidden");
    }
    removeLoot(loot);
    playPickup();
    updateHUD();
  }

  // ---------- zone ----------
  function chooseNextZoneTarget() {
    var phase = ZONE_PHASES[zone.phase];
    var maxOffset = Math.max(0, zone.radius - phase.radius) * 0.55;
    var angle = Math.random() * Math.PI * 2;
    var offset = Math.random() * maxOffset;
    zone.targetRadius = phase.radius;
    zone.targetCenter = {
      x: zone.center.x + Math.cos(angle) * offset,
      z: zone.center.z + Math.sin(angle) * offset
    };
  }

  function resetZone() {
    zone.phase = 0;
    zone.state = "waiting";
    zone.timer = ZONE_PHASES[0].wait;
    zone.radius = ZONE_START_RADIUS;
    zone.center = { x: 0, z: 0 };
    zone.startRadius = ZONE_START_RADIUS;
    zone.startCenter = { x: 0, z: 0 };
    zone.targetRadius = ZONE_PHASES[0].radius;
    zone.targetCenter = { x: 0, z: 0 };
    zoneDamageTimer = 0;
    chooseNextZoneTarget();
    updateZoneVisual();
    blueVignette.classList.remove("is-active");
    zoneWarning.classList.add("hidden");
  }

  function updateZone(dt) {
    if (state !== "playing") return;
    var phase, t;

    if (zone.state === "waiting" || zone.state === "shrinking") {
      zone.timer -= dt;
      if (zone.state === "waiting" && zone.timer <= 0) {
        phase = ZONE_PHASES[zone.phase];
        zone.state = "shrinking";
        zone.timer = phase.shrink;
        zone.startRadius = zone.radius;
        zone.startCenter = { x: zone.center.x, z: zone.center.z };
        addFeed("安全区开始缩小", "is-zone");
      } else if (zone.state === "shrinking") {
        phase = ZONE_PHASES[zone.phase];
        t = 1 - Math.max(0, zone.timer) / phase.shrink;
        zone.radius = lerp(zone.startRadius, zone.targetRadius, t);
        zone.center.x = lerp(zone.startCenter.x, zone.targetCenter.x, t);
        zone.center.z = lerp(zone.startCenter.z, zone.targetCenter.z, t);
        if (zone.timer <= 0) {
          zone.radius = zone.targetRadius;
          zone.center.x = zone.targetCenter.x;
          zone.center.z = zone.targetCenter.z;
          zone.phase++;
          if (zone.phase < ZONE_PHASES.length) {
            zone.state = "waiting";
            zone.timer = ZONE_PHASES[zone.phase].wait;
            chooseNextZoneTarget();
            addFeed("安全区已缩小", "is-zone");
          } else {
            zone.state = "final";
            zone.timer = 0;
            addFeed("最终安全区", "is-zone");
          }
        }
      }
      updateZoneVisual();
    }

    zoneDamageTimer += dt;
    if (zoneDamageTimer >= 1) {
      zoneDamageTimer -= 1;
      var playerOutside = Math.hypot(player.x - zone.center.x, player.z - zone.center.z) > zone.radius;
      if (playerOutside && player.alive) applyPlayerDamage(2 + zone.phase * 1.1);
      for (var i = 0; i < bots.length; i++) {
        var bot = bots[i];
        if (!bot.alive) continue;
        if (Math.hypot(bot.x - zone.center.x, bot.z - zone.center.z) > zone.radius) {
          bot.hp -= 4 + zone.phase * 1.5;
          updateBotBar(bot);
          if (bot.hp <= 0) killBot(bot, "zone", false);
        }
      }
    }

    var outside = Math.hypot(player.x - zone.center.x, player.z - zone.center.z) > zone.radius;
    blueVignette.classList.toggle("is-active", outside && player.alive && state === "playing");
    zoneWarning.classList.toggle("hidden", !(outside && player.alive && state === "playing"));
  }

  // ---------- player update ----------
  function updateCameraRotation(dt) {
    camera.rotation.y = yaw + recoilYaw;
    camera.rotation.x = pitch + recoilPitch;
    camera.rotation.z = 0;
    var targetFov = (isAiming && !isDropping && state === "playing") ? getWeapon().aimFov : PLAYER_FOV;
    camera.fov = lerp(camera.fov, targetFov, Math.min(1, dt * 10));
    camera.updateProjectionMatrix();
    recoilPitch = lerp(recoilPitch, 0, Math.min(1, dt * 9));
    recoilYaw = lerp(recoilYaw, 0, Math.min(1, dt * 9));
  }

  function updatePlayer(dt) {
    if (state !== "playing") return;

    if (isDropping) {
      dropTimer -= dt;
      var t = 1 - Math.max(0, dropTimer) / 3.0;
      var gy = groundHeight(player.x, player.z);
      var height = 55 * Math.pow(1 - t, 2);
      camera.position.set(player.x, gy + EYE + height, player.z);
      if (dropTimer <= 0) {
        isDropping = false;
        player.y = gy;
        player.vy = 0;
        player.grounded = true;
        dropHint.classList.add("hidden");
        addFeed("<strong>落地</strong>：搜刮物资，活到最后。", "is-zone");
      }
      updateCameraRotation(dt);
      return;
    }

    var forwardX = -Math.sin(yaw);
    var forwardZ = -Math.cos(yaw);
    var rightX = Math.cos(yaw);
    var rightZ = -Math.sin(yaw);
    var mf = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
    var mr = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    var crouching = !!keys.KeyC;

    isAiming = !!mouseRight && !isDropping;
    isSprinting = !!(keys.ShiftLeft || keys.ShiftRight) && mf > 0 && !crouching && !isAiming;

    var speed = crouching ? CROUCH_SPEED : (isSprinting ? SPRINT_SPEED : (isAiming ? AIM_SPEED : WALK_SPEED));
    var mx = forwardX * mf + rightX * mr;
    var mz = forwardZ * mf + rightZ * mr;
    var ml = Math.hypot(mx, mz);
    if (ml > 0) {
      mx /= ml;
      mz /= ml;
      tryMove(player, mx * speed * dt, mz * speed * dt, PLAYER_RADIUS);
    }

    player.crouch = lerp(player.crouch, crouching ? 0.62 : 0, Math.min(1, dt * 11));

    var gy2 = groundHeight(player.x, player.z);
    if (player.grounded) {
      player.y = gy2;
    } else {
      player.vy -= GRAVITY * dt;
      player.y += player.vy * dt;
      if (player.y <= gy2) {
        player.y = gy2;
        player.vy = 0;
        player.grounded = true;
      }
    }

    camera.position.set(player.x, player.y + EYE - player.crouch, player.z);
    updateCameraRotation(dt);
  }

  function updateGun(dt) {
    if (!gunRoot) return;
    gunRoot.visible = state === "playing" && !isDropping;
    aimAmount = lerp(aimAmount, isAiming ? 1 : 0, Math.min(1, dt * 12));

    var moving = player.grounded && (keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD);
    var bobSpeed = isSprinting ? 13 : 9;
    bobTime += dt * (moving ? bobSpeed : 1.6);
    var bobAmount = moving ? (isSprinting ? 1.15 : 0.8) : 0.1;
    var bobX = Math.sin(bobTime) * 0.006 * bobAmount * (1 - aimAmount * 0.72);
    var bobY = Math.abs(Math.cos(bobTime)) * 0.005 * bobAmount * (1 - aimAmount * 0.72);

    var baseX = lerp(0.28, 0.0, aimAmount);
    var baseY = lerp(-0.22, -0.15, aimAmount);
    var baseZ = lerp(-0.55, -0.42, aimAmount);

    gunRoot.position.set(
      baseX + bobX,
      baseY + bobY - (isReloading ? 0.06 : 0),
      baseZ + recoilKick * 0.12
    );
    gunRoot.rotation.x = lerp(-0.03, 0, aimAmount) - recoilKick * 0.18 - (isReloading ? 0.2 : 0);
    gunRoot.rotation.y = lerp(0.09, 0, aimAmount);
    gunRoot.rotation.z = isReloading ? 0.42 : 0;

    recoilKick = lerp(recoilKick, 0, Math.min(1, dt * 14));

    if (flashSprite) {
      flashAmount = Math.max(0, flashAmount - dt * 11);
      flashSprite.material.opacity = flashAmount;
      flashSprite.visible = flashAmount > 0.01;
    }
  }

  function updateMenuCamera(dt) {
    menuAngle += dt * 0.075;
    var radius = 96;
    camera.position.set(
      Math.cos(menuAngle) * radius,
      34 + Math.sin(menuAngle * 0.6) * 5,
      Math.sin(menuAngle) * radius
    );
    camera.lookAt(0, 8, 0);
    camera.fov = 62;
    camera.updateProjectionMatrix();
  }

  // ---------- HUD ----------
  function addFeed(html, type) {
    var el = document.createElement("div");
    el.className = "feed-item" + (type ? " " + type : "");
    el.innerHTML = html;
    killFeed.appendChild(el);
    while (killFeed.children.length > 6) killFeed.removeChild(killFeed.firstChild);
    window.setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 6200);
  }

  function updateSlotUI() {
    weaponSlots.forEach(function (slot) {
      var weaponId = null;
      if (slot.dataset.slot === "1") weaponId = "rifle";
      else if (slot.dataset.slot === "2") weaponId = "pistol";
      else if (slot.dataset.slot === "3") weaponId = "shotgun";
      if (!weaponId) return;
      var w = WEAPONS[weaponId];
      slot.classList.toggle("is-active", currentWeapon === weaponId);
      slot.classList.toggle("is-locked", !w.owned);
    });
  }

  function updateHUD() {
    var w = getWeapon();
    var outside = Math.hypot(player.x - zone.center.x, player.z - zone.center.z) > zone.radius;

    aliveCountEl.textContent = String(Math.max(1, aliveBots + 1));
    killCountEl.textContent = String(kills);
    zoneTimerEl.textContent = zone.state === "final" ? "FINAL" : formatTime(zone.timer);

    healthBar.style.width = clamp(player.health, 0, 100) + "%";
    healthText.textContent = String(Math.max(0, Math.round(player.health)));
    var healthBarWrap = healthBar.parentNode;
    if (healthBarWrap) healthBarWrap.classList.toggle("low", player.health < 30);
    armorBar.style.width = clamp(player.armor, 0, 100) + "%";
    armorText.textContent = String(Math.round(player.armor));
    medkitCount.textContent = String(player.medkits);

    weaponName.textContent = w.name;
    ammoMag.textContent = String(w.mag);
    ammoReserve.textContent = String(w.reserve);
    reloadHint.classList.toggle("hidden", !isReloading);

    updateSlotUI();

    damageVignette.style.opacity = String(clamp(
      damageFlash + (player.health < 30 && player.alive ? 0.14 + 0.05 * Math.sin(gameTime * 5) : 0),
      0, 1
    ));
    blueVignette.classList.toggle("is-active", outside && player.alive && state === "playing");
    zoneWarning.classList.toggle("hidden", !(outside && player.alive && state === "playing"));

    document.documentElement.setAttribute("data-game-state", state);
    document.documentElement.setAttribute("data-alive", String(aliveBots + 1));
  }

  function drawCompass() {
    var w = compassCanvas.width;
    var h = compassCanvas.height;
    var ctx = compassCtx;
    ctx.clearRect(0, 0, w, h);

    var grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "rgba(5,11,12,0.55)");
    grad.addColorStop(1, "rgba(5,11,12,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    var heading = ((-yaw * 180 / Math.PI) % 360 + 360) % 360;
    var pxPerDeg = w / 180;
    var center = w / 2;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();

    var start = Math.floor((heading - 110) / 5) * 5;
    var end = Math.ceil((heading + 110) / 5) * 5;
    for (var deg = start; deg <= end; deg += 5) {
      var diff = deg - heading;
      var x = center + diff * pxPerDeg;
      if (x < -20 || x > w + 20) continue;
      var d = ((deg % 360) + 360) % 360;
      var major = d % 45 === 0;
      ctx.strokeStyle = major ? "rgba(245,166,35,0.9)" : "rgba(255,255,255,0.35)";
      ctx.lineWidth = major ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(x, 10);
      ctx.lineTo(x, major ? 24 : 18);
      ctx.stroke();
      if (major) {
        var label = d === 0 ? "N" : d === 90 ? "E" : d === 180 ? "S" : d === 270 ? "W" : String(d);
        ctx.fillStyle = d === 0 ? "#f5a623" : "rgba(243,240,230,0.85)";
        ctx.font = "10px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(label, x, 37);
      }
    }

    ctx.fillStyle = "rgba(245,166,35,0.95)";
    ctx.beginPath();
    ctx.moveTo(center, 3);
    ctx.lineTo(center - 4, 9);
    ctx.lineTo(center + 4, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawMinimap() {
    var size = 180;
    var ctx = minimapCtx;
    var cx = size / 2;
    var cy = size / 2;
    var mapRadius = 160;
    var scale = size / (2 * mapRadius);

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    ctx.clip();

    // island background
    var bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, cx);
    bg.addColorStop(0, "rgba(38,59,45,0.9)");
    bg.addColorStop(1, "rgba(14,26,23,0.96)");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // grid
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    for (var g = -120; g <= 120; g += 40) {
      var sx = cx + g * scale;
      var sy = cy + g * scale;
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(size, sy); ctx.stroke();
    }

    // trees
    ctx.fillStyle = "rgba(80,126,75,0.75)";
    for (var t = 0; t < treePositions.length; t++) {
      var tr = treePositions[t];
      ctx.beginPath();
      ctx.arc(cx + tr.x * scale, cy + tr.z * scale, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // houses
    ctx.fillStyle = "rgba(160,136,98,0.72)";
    for (var h = 0; h < HOUSE_DATA.length; h++) {
      var house = HOUSE_DATA[h];
      var hx = cx + (house.x - house.w / 2) * scale;
      var hy = cy + (house.z - house.d / 2) * scale;
      ctx.fillRect(hx, hy, house.w * scale, house.d * scale);
    }

    // loot
    for (var l = 0; l < lootList.length; l++) {
      var loot = lootList[l];
      ctx.fillStyle = "rgba(255,210,90,0.85)";
      ctx.beginPath();
      ctx.arc(cx + loot.x * scale, cy + loot.z * scale, 1.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // zone circle
    ctx.strokeStyle = "rgba(77,168,255,0.95)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx + zone.center.x * scale, cy + zone.center.z * scale, zone.radius * scale, 0, Math.PI * 2);
    ctx.stroke();

    if (zone.state === "waiting") {
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = "rgba(118,199,255,0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx + zone.targetCenter.x * scale, cy + zone.targetCenter.z * scale, zone.targetRadius * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // bots
    for (var b = 0; b < bots.length; b++) {
      var bot = bots[b];
      if (!bot.alive) continue;
      ctx.fillStyle = "rgba(255,92,76,0.95)";
      ctx.beginPath();
      ctx.arc(cx + bot.x * scale, cy + bot.z * scale, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // player arrow
    var px = cx + player.x * scale;
    var py = cy + player.z * scale;
    var fx = -Math.sin(yaw);
    var fz = -Math.cos(yaw);
    var perpX = -fz;
    var perpZ = fx;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(px + fx * 8, py + fz * 8);
    ctx.lineTo(px - fx * 4 + perpX * 4, py - fz * 4 + perpZ * 4);
    ctx.lineTo(px - fx * 4 - perpX * 4, py - fz * 4 - perpZ * 4);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // N marker
    ctx.fillStyle = "rgba(245,166,35,0.85)";
    ctx.font = "10px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("N", cx, 15);
  }

  // ---------- world init ----------
  function initWorld() {
    var hemi = new THREE.HemisphereLight(0xb8d3d8, 0x4b3b2b, 0.65);
    scene.add(hemi);
    sunLight = new THREE.DirectionalLight(0xffd09a, 1.0);
    sunLight.position.set(80, 120, 40);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.left = -55;
    sunLight.shadow.camera.right = 55;
    sunLight.shadow.camera.top = 55;
    sunLight.shadow.camera.bottom = -55;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 260;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    scene.add(sunLight.target);
    var ambient = new THREE.AmbientLight(0x56615c, 0.17);
    scene.add(ambient);

    createSky();
    createWater();
    createTerrain();

    HOUSE_DATA.forEach(function (h) { createHouse(h.x, h.z, h.w, h.d); });
    createTower();
    createRoad();

    // crates around the island
    for (var c = 0; c < 26; c++) {
      var spot = randomFreeSpot(8, 128, 1.0, true);
      createCrate(spot.x, spot.z);
    }

    // trees
    for (var t = 0; t < 82; t++) {
      var treeSpot = randomFreeSpot(12, 140, 0.7, true);
      createTree(treeSpot.x, treeSpot.z);
    }

    // rocks
    for (var r = 0; r < 22; r++) {
      var rockSpot = randomFreeSpot(10, 138, 1.2, true);
      createRock(rockSpot.x, rockSpot.z);
    }

    // extra outdoor loot spots
    for (var l = 0; l < 10; l++) {
      var lootSpot = randomFreeSpot(16, 128, 0.8, true);
      lootSpots.push({ x: lootSpot.x, z: lootSpot.z });
    }

    createZoneVisual();
    createGun();
    createFlash();
    createTracers();

    shootables = blockers.slice();

    // menu camera
    camera.position.set(80, 34, 70);
    camera.lookAt(0, 8, 0);
    camera.fov = 62;
    camera.updateProjectionMatrix();
  }

  // ---------- round lifecycle ----------
  function cleanupRound() {
    for (var i = 0; i < bots.length; i++) scene.remove(bots[i].group);
    for (var j = 0; j < lootList.length; j++) scene.remove(lootList[j].group);
    bots = [];
    lootList = [];
    aliveBots = 0;
    shootables = blockers.slice();
    lootPromptTarget = null;
    lootPrompt.classList.add("hidden");
    for (var t = 0; t < tracers.length; t++) {
      tracers[t].line.visible = false;
      tracers[t].life = 0;
    }
    killFeed.innerHTML = "";
    damageFlash = 0;
    hitmarkerTimer = 0;
    crosshairTimer = 0;
    flashAmount = 0;
    hitmarker.classList.remove("is-active");
    crosshair.classList.remove("firing");
    zoneDamageTimer = 0;
  }

  function resetPlayer() {
    var sp = SPAWN_POINTS[Math.floor(Math.random() * SPAWN_POINTS.length)];
    player.spawn = sp;
    player.x = sp.x;
    player.z = sp.z;
    player.y = groundHeight(sp.x, sp.z);
    player.vy = 0;
    player.grounded = true;
    player.health = 100;
    player.armor = 0;
    player.medkits = 1;
    player.crouch = 0;
    player.alive = true;

    yaw = Math.atan2(sp.x, sp.z);
    pitch = -0.12;
    recoilPitch = 0;
    recoilYaw = 0;
    recoilKick = 0;
    aimAmount = 0;
    bobTime = 0;
    isAiming = false;
    isSprinting = false;
    isFiring = false;
    mouseRight = false;
    isReloading = false;
    reloadTimer = 0;
    fireCooldown = 0;

    camera.fov = PLAYER_FOV;
    camera.position.set(player.x, player.y + EYE, player.z);
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
    camera.updateProjectionMatrix();

    gunRoot.visible = false;
    reloadHint.classList.add("hidden");
    hitmarker.classList.remove("is-active");
    crosshair.classList.remove("firing");
    dropHint.classList.add("hidden");
    lootPrompt.classList.add("hidden");
    damageVignette.style.opacity = "0";
    blueVignette.classList.remove("is-active");
    zoneWarning.classList.add("hidden");
  }

  function startRound() {
    initAudio();
    cleanupRound();
    resetWeapons();
    resetPlayer();
    resetZone();
    spawnBots();
    spawnLoot();

    kills = 0;
    shotsFired = 0;
    shotsHit = 0;
    gameTime = 0;
    zoneDamageTimer = 0;
    damageFlash = 0;
    hitmarkerTimer = 0;
    crosshairTimer = 0;
    flashAmount = 0;
    recoilKick = 0;
    aimAmount = 0;
    isDropping = !DEBUG;
    dropTimer = DEBUG ? 0 : 3.0;
    zoneWall.visible = true;
    zoneWallWire.visible = true;
    if (zoneGroundLine) zoneGroundLine.visible = true;

    state = "playing";
    startScreen.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    endScreen.classList.add("hidden");
    hud.classList.remove("hidden");
    if (DEBUG) {
      dropHint.classList.add("hidden");
    } else {
      dropHint.classList.remove("hidden");
    }
    lootPrompt.classList.add("hidden");
    zoneWarning.classList.add("hidden");
    blueVignette.classList.remove("is-active");
    gunRoot.visible = false;
    updateWeaponVisual();
    updateHUD();

    if (!DEBUG) {
      requestPointerLock();
    } else {
      document.documentElement.setAttribute("data-game-state", "playing");
    }
  }

  function returnToTitle() {
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    cleanupRound();
    resetZone();
    state = "menu";
    isDropping = false;
    isFiring = false;
    mouseRight = false;
    gunRoot.visible = false;
    if (zoneWall) zoneWall.visible = false;
    if (zoneWallWire) zoneWallWire.visible = false;
    if (zoneGroundLine) zoneGroundLine.visible = false;
    hud.classList.add("hidden");
    endScreen.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    startScreen.classList.remove("hidden");
    dropHint.classList.add("hidden");
    lootPrompt.classList.add("hidden");
    hitmarker.classList.remove("is-active");
    crosshair.classList.remove("firing");
    damageFlash = 0;
    damageVignette.style.opacity = "0";
    blueVignette.classList.remove("is-active");
    zoneWarning.classList.add("hidden");
    player.alive = true;
    updateHUD();
  }

  // ---------- pointer lock / input ----------
  function requestPointerLock() {
    if (DEBUG) return;
    if (!canvas.requestPointerLock) return;
    try {
      var promise = canvas.requestPointerLock();
      if (promise && promise.catch) promise.catch(function () {});
    } catch (err) {}
  }

  document.addEventListener("pointerlockchange", function () {
    var locked = document.pointerLockElement === canvas;
    if (locked) {
      if (state === "paused") {
        state = "playing";
        pauseScreen.classList.add("hidden");
      }
    } else if (state === "playing" && !DEBUG) {
      state = "paused";
      isFiring = false;
      mouseRight = false;
      for (var k in keys) keys[k] = false;
      pauseScreen.classList.remove("hidden");
    }
  });

  document.addEventListener("pointerlockerror", function () {
    if (state === "playing") addFeed("无法锁定鼠标，请点击画面重试", "is-zone");
  });

  document.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  document.addEventListener("mousemove", function (e) {
    if (state !== "playing") return;
    if (!DEBUG && document.pointerLockElement !== canvas) return;
    var s = sensitivity * 0.0022;
    yaw -= e.movementX * s;
    pitch -= e.movementY * s;
    pitch = clamp(pitch, -1.45, 1.45);
  });

  document.addEventListener("mousedown", function (e) {
    if (state !== "playing") return;
    if (e.target && e.target.closest && e.target.closest(".overlay")) return;
    if (!DEBUG && document.pointerLockElement !== canvas) return;
    if (e.button === 0) {
      isFiring = true;
      var w = getWeapon();
      if (!w.auto) fireWeapon();
    } else if (e.button === 2) {
      mouseRight = true;
    }
  });

  document.addEventListener("mouseup", function (e) {
    if (e.button === 0) isFiring = false;
    if (e.button === 2) mouseRight = false;
  });

  document.addEventListener("keydown", function (e) {
    if (state === "menu" && e.code === "Enter") {
      e.preventDefault();
      startRound();
      return;
    }
    if (state !== "playing") return;
    keys[e.code] = true;
    if (e.code === "Space") {
      if (!isDropping && player.grounded) {
        player.vy = JUMP_VELOCITY;
        player.grounded = false;
      }
      e.preventDefault();
    } else if (e.code === "KeyR") {
      startReload();
    } else if (e.code === "KeyE") {
      pickupLoot();
    } else if (e.code === "KeyH") {
      useMedkit();
    } else if (e.code === "Digit1") {
      switchWeapon("rifle");
    } else if (e.code === "Digit2") {
      switchWeapon("pistol");
    } else if (e.code === "Digit3") {
      switchWeapon("shotgun");
    }
    if (e.code === "Tab" || e.code === "KeyW" || e.code === "KeyA" || e.code === "KeyS" || e.code === "KeyD") {
      e.preventDefault();
    }
  });

  document.addEventListener("keyup", function (e) {
    keys[e.code] = false;
  });

  canvas.addEventListener("click", function () {
    if (state === "playing" && !DEBUG && document.pointerLockElement !== canvas) requestPointerLock();
  });

  // ---------- UI ----------
  function loadSensitivity() {
    try {
      var stored = localStorage.getItem("isle-ops-sensitivity");
      if (stored) sensitivity = clamp(parseFloat(stored), 0.3, 2);
    } catch (err) {}
    sensitivityInput.value = String(sensitivity);
    sensitivityValue.textContent = Number(sensitivity).toFixed(2);
  }

  function initUI() {
    loadSensitivity();
    sensitivityInput.addEventListener("input", function () {
      sensitivity = clamp(parseFloat(sensitivityInput.value), 0.3, 2);
      sensitivityValue.textContent = Number(sensitivity).toFixed(2);
      try { localStorage.setItem("isle-ops-sensitivity", String(sensitivity)); } catch (err) {}
    });

    startButton.addEventListener("click", function () { startRound(); });
    resumeButton.addEventListener("click", function () { requestPointerLock(); });
    restartButton.addEventListener("click", function () { startRound(); });
    againButton.addEventListener("click", function () { startRound(); });
    endTitleButton.addEventListener("click", function () { returnToTitle(); });

    window.addEventListener("resize", function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener("error", function (event) {
      if (!DEBUG) return;
      var box = document.createElement("pre");
      box.style.cssText = "position:fixed;left:12px;bottom:12px;z-index:99999;max-width:80vw;padding:10px;background:rgba(120,0,0,.9);color:#fff;font:12px/1.5 monospace;white-space:pre-wrap";
      box.textContent = "JS ERROR: " + event.message;
      document.body.appendChild(box);
    });
  }

  // ---------- main loop ----------
  function update(dt) {
    if (state === "menu") {
      updateMenuCamera(dt);
      updateTracers(dt);
      updateGun(dt);
      return;
    }
    if (state !== "playing") {
      updateTracers(dt);
      updateGun(dt);
      return;
    }

    gameTime += dt;
    fireCooldown = Math.max(0, fireCooldown - dt);
    damageFlash = Math.max(0, damageFlash - dt * 1.5);
    if (hitmarkerTimer > 0) {
      hitmarkerTimer -= dt;
      if (hitmarkerTimer <= 0) hitmarker.classList.remove("is-active");
    }
    if (crosshairTimer > 0) {
      crosshairTimer -= dt;
      if (crosshairTimer <= 0) crosshair.classList.remove("firing");
    }

    updatePlayer(dt);
    updateReload(dt);
    if (state === "playing" && isFiring && getWeapon().auto && fireCooldown <= 0 && !isReloading) {
      fireWeapon();
    }
    updateBots(dt);
    updateZone(dt);
    updateTracers(dt);
    updateGun(dt);
    updateLootPrompt();
    updateHUD();
    drawCompass();
    drawMinimap();
  }

  function animate() {
    window.requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), 0.05);
    update(dt);
    if (towerBeacon && towerLight) {
      var pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 3.2);
      towerBeacon.material.color.setRGB(1, 0.18 + 0.18 * pulse, 0.32);
      towerLight.intensity = 0.35 + 0.55 * pulse;
    }
    if (sunLight) {
      var tx = state === "menu" ? 0 : player.x;
      var tz = state === "menu" ? 0 : player.z;
      sunLight.position.set(tx + 80, 120, tz + 40);
      sunLight.target.position.set(tx, 0, tz);
      sunLight.target.updateMatrixWorld();
    }
    renderer.render(scene, camera);
  }

  // ---------- boot ----------
  initUI();
  initWorld();
  state = "menu";
  updateHUD();

  window.setTimeout(function () {
    loading.classList.add("is-hidden");
    if (DEBUG) {
      window.setTimeout(function () { startRound(); }, 450);
    }
  }, 400);

  animate();
})();
