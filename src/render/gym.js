import * as THREE from "three";

const GOLD = "#eac16c";
const IVORY = "#eee2c8";
const INK = "#182128";
const CONDENSED = 'Impact, "Arial Narrow", sans-serif';

function painted(width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  function redraw(value) {
    ctx.save();
    ctx.clearRect(0, 0, width, height);
    paint(ctx, width, height, value);
    ctx.restore();
    texture.needsUpdate = true;
  }
  redraw();
  return { texture, redraw };
}

function label(ctx, text, x, y, size, color, align = "left", font = CONDENSED) {
  ctx.font = "bold " + size + "px " + font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

function polygon(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}

function rectangle(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// Repeatable scuffs keep the printed signs and materials steady across visits.
function grain(ctx, width, height, count) {
  let seed = 4281;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = random() < 0.5 ? "rgba(5,10,12,.045)" : "rgba(251,239,207,.065)";
    ctx.fillRect(random() * width, random() * height, random() * 3 + 0.65, random() * 2 + 0.6);
  }
}

function poster(isKiln) {
  return painted(384, 464, (ctx, w, h) => {
    const accent = isKiln ? "#ed7956" : "#e6b754";
    const dark = isKiln ? "#542c35" : "#25404a";
    rectangle(ctx, 0, 0, w, h, dark);
    ctx.save();
    ctx.beginPath();
    ctx.rect(11, 11, w - 22, 294);
    ctx.clip();
    ctx.strokeStyle = accent;
    for (let i = -5; i < 12; i++) {
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(i * 44, 0);
      ctx.lineTo(i * 44 - 150, 305);
      ctx.stroke();
    }
    // Original block-print portraits share a palette with the in-ring fighters.
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(220, 146, 109, 0, Math.PI * 2);
    ctx.fill();
    polygon(
      ctx,
      [
        [35, 315],
        [62, 251],
        [136, 218],
        [140, 176],
        [214, 172],
        [223, 215],
        [295, 240],
        [362, 316],
      ],
      INK,
    );
    polygon(
      ctx,
      [
        [117, 96],
        [143, 63],
        [207, 59],
        [244, 92],
        [235, 160],
        [210, 206],
        [170, 209],
        [137, 181],
      ],
      IVORY,
    );
    polygon(
      ctx,
      [
        [118, 96],
        [139, 58],
        [206, 55],
        [247, 87],
        [245, 117],
        [225, 102],
        [203, 81],
        [139, 110],
      ],
      INK,
    );
    polygon(
      ctx,
      [
        [191, 91],
        [229, 110],
        [218, 140],
        [208, 150],
        [219, 163],
        [196, 188],
        [170, 195],
        [154, 174],
        [171, 173],
        [174, 151],
        [188, 140],
      ],
      accent,
    );
    polygon(
      ctx,
      [
        [132, 124],
        [150, 117],
        [171, 121],
        [167, 130],
        [143, 132],
      ],
      INK,
    );
    polygon(
      ctx,
      [
        [191, 119],
        [219, 117],
        [226, 126],
        [193, 131],
      ],
      INK,
    );
    polygon(
      ctx,
      [
        [169, 160],
        [201, 156],
        [185, 165],
      ],
      INK,
    );
    if (isKiln) {
      polygon(
        ctx,
        [
          [119, 100],
          [114, 68],
          [128, 76],
          [131, 41],
          [147, 61],
          [163, 22],
          [178, 53],
          [192, 31],
          [208, 58],
          [226, 54],
          [241, 84],
        ],
        INK,
      );
      polygon(
        ctx,
        [
          [76, 273],
          [119, 206],
          [151, 219],
          [160, 248],
          [137, 280],
          [98, 294],
        ],
        accent,
      );
      polygon(
        ctx,
        [
          [206, 256],
          [224, 207],
          [254, 193],
          [280, 203],
          [287, 230],
          [254, 266],
        ],
        accent,
      );
    } else {
      polygon(
        ctx,
        [
          [58, 283],
          [65, 239],
          [98, 206],
          [125, 210],
          [149, 236],
          [132, 268],
          [97, 289],
        ],
        accent,
      );
      polygon(
        ctx,
        [
          [204, 238],
          [213, 194],
          [238, 177],
          [266, 186],
          [277, 209],
          [258, 239],
          [227, 259],
        ],
        accent,
      );
      rectangle(ctx, 139, 93, 90, 8, accent);
    }
    ctx.restore();
    rectangle(ctx, 11, 305, w - 22, 145, IVORY);
    label(ctx, isKiln ? "KILN" : "ROOK", w / 2, 355, 96, INK, "center");
    label(
      ctx,
      isKiln ? "FLAME  /  PRESSURE" : "IMPACT  /  KNOCKBACK",
      w / 2,
      421,
      21,
      dark,
      "center",
      "Arial, sans-serif",
    );
    ctx.strokeStyle = IVORY;
    ctx.lineWidth = 3;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    grain(ctx, w, h, 4200);
  }).texture;
}

function enamel(title, subtitle, color = GOLD) {
  return painted(600, 155, (ctx, w, h) => {
    rectangle(ctx, 0, 0, w, h, "#222d32");
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    label(ctx, title, w / 2, subtitle ? 58 : 78, subtitle ? 61 : 75, IVORY, "center");
    if (subtitle) label(ctx, subtitle, w / 2, 119, 24, color, "center", "Arial, sans-serif");
    grain(ctx, w, h, 850);
  }).texture;
}

function plaster() {
  return painted(1024, 512, (ctx, w, h) => {
    rectangle(ctx, 0, 0, w, h, "#636f71");
    rectangle(ctx, 0, h * 0.57, w, h * 0.43, "#304347");
    rectangle(ctx, 0, h * 0.565, w, 4, "#b6a174");
    // Mortar, flaking paint and a little soot beneath the ceiling.
    for (let y = 0; y < h; y += 43) {
      rectangle(ctx, 0, y, w, 2, "rgba(14,24,29,.20)");
      for (let x = ((y / 43) % 2) * 57; x < w; x += 114)
        rectangle(ctx, x, y, 2, 43, "rgba(15,27,28,.15)");
    }
    const grime = ctx.createLinearGradient(0, 0, 0, h);
    grime.addColorStop(0, "rgba(9,14,21,.65)");
    grime.addColorStop(0.35, "rgba(9,14,21,0)");
    grime.addColorStop(0.85, "rgba(9,14,21,0)");
    grime.addColorStop(1, "rgba(7,12,18,.35)");
    rectangle(ctx, 0, 0, w, h, grime);
    grain(ctx, w, h, 12000);
  }).texture;
}

export function createGym(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x222932);
  scene.fog = new THREE.FogExp2(0x2a2933, 0.043);
  const camera = new THREE.PerspectiveCamera(64, 1, 0.05, 40);
  camera.rotation.order = "YXZ";
  const stage = new THREE.Group();
  scene.add(stage);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 20);
  const sphere = new THREE.SphereGeometry(1, 16, 12);
  const plane = new THREE.PlaneGeometry(1, 1);
  const colors = new Map();
  const stations = [];
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const lampColor = new THREE.Color(0xf7c87c);
  const position = new THREE.Vector3();
  const clamp = THREE.MathUtils.clamp;
  let yaw = 0,
    pitch = 0,
    walkTime = 0,
    clock = 0,
    bob = 0,
    selected = null,
    profileSignature = "";

  function color(value) {
    if (!colors.has(value)) colors.set(value, new THREE.MeshLambertMaterial({ color: value }));
    return colors.get(value);
  }
  function object(parent, geometry, material, x, y, z, sx, sy, sz) {
    const item = new THREE.Mesh(geometry, material);
    item.position.set(x, y, z);
    item.scale.set(sx, sy, sz);
    parent.add(item);
    return item;
  }
  const box = (parent, x, y, z, w, h, d, tint) =>
    object(parent, cube, color(tint), x, y, z, w, h, d);
  const tube = (parent, x, y, z, r, h, tint) =>
    object(parent, cylinder, color(tint), x, y, z, r, h, r);
  const oval = (parent, x, y, z, w, h, d, tint) =>
    object(parent, sphere, color(tint), x, y, z, w, h, d);
  function group(x, y, z, angle = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = angle;
    stage.add(g);
    return g;
  }
  function stationGroup(id, x, z, anchorX, anchorZ, angle = 0) {
    const g = group(x, 0, z, angle);
    g.userData.station = id;
    stations.push({ id, group: g, x: anchorX, z: anchorZ });
    return g;
  }
  function sign(parent, texture, x, y, z, w, h) {
    return object(parent, plane, new THREE.MeshBasicMaterial({ map: texture }), x, y, z, w, h, 1);
  }
  function wall(x, y, z, w, h, angle, texture) {
    const item = object(
      stage,
      plane,
      new THREE.MeshLambertMaterial({ map: texture }),
      x,
      y,
      z,
      w,
      h,
      1,
    );
    item.rotation.y = angle;
  }
  function beam(parent, from, to, width, tint) {
    const a = new THREE.Vector3(...from),
      b = new THREE.Vector3(...to);
    const middle = a.clone().add(b).multiplyScalar(0.5);
    const direction = b.sub(a);
    const item = box(parent, middle.x, middle.y, middle.z, width, direction.length(), width, tint);
    item.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return item;
  }
  function footShadow(parent, x, z, width, depth) {
    const item = object(parent, plane, shadowMaterial, x, 0.018, z, width, depth, 1);
    item.rotation.x = -Math.PI / 2;
  }
  const shade = painted(96, 96, (ctx, w, h) => {
    const g = ctx.createRadialGradient(48, 48, 4, 48, 48, 47);
    g.addColorStop(0, "rgba(0,0,0,.77)");
    g.addColorStop(0.5, "rgba(0,0,0,.37)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    rectangle(ctx, 0, 0, w, h, g);
  }).texture;
  const shadowMaterial = new THREE.MeshBasicMaterial({
    map: shade,
    transparent: true,
    depthWrite: false,
  });
  const wallPaint = plaster();
  const floorTile = painted(256, 256, (ctx, w, h) => {
    rectangle(ctx, 0, 0, w, h, "#39424a");
    ctx.strokeStyle = "#323c40";
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, w, h);
    for (let i = 12; i < 256; i += 28) {
      ctx.strokeStyle = "rgba(168,177,168,.07)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(i, 20);
      ctx.lineTo(i + 25, 40);
      ctx.stroke();
    }
    grain(ctx, w, h, 2400);
  }).texture;
  floorTile.wrapS = floorTile.wrapT = THREE.RepeatWrapping;
  floorTile.repeat.set(9, 6);
  const floor = object(
    stage,
    plane,
    new THREE.MeshLambertMaterial({ map: floorTile }),
    0,
    0,
    0.65,
    15.6,
    10.2,
    1,
  );
  floor.rotation.x = -Math.PI / 2;
  const windowLight = painted(512, 512, (ctx, w, h) => {
    // Overlapping soft-edged window panes crossing the otherwise dark rubber tiles.
    ctx.filter = "blur(5px)";
    const wash = ctx.createLinearGradient(0, 0, w, h);
    wash.addColorStop(0, "rgba(84,158,177,0)");
    wash.addColorStop(0.55, "rgba(84,158,177,.35)");
    wash.addColorStop(1, "rgba(84,158,177,.06)");
    for (let i = -2; i < 7; i++) {
      const x = i * 96;
      polygon(
        ctx,
        [
          [x, 32],
          [x + 76, 32],
          [x + 212, h - 20],
          [x + 136, h - 20],
        ],
        wash,
      );
    }
  }).texture;
  const spill = object(
    stage,
    plane,
    new THREE.MeshBasicMaterial({
      map: windowLight,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    3.2,
    0.009,
    0.6,
    7,
    4.7,
    1,
  );
  spill.rotation.x = -Math.PI / 2;
  wall(0, 2.45, -4.45, 15.6, 4.9, 0, wallPaint);
  wall(-7.8, 2.45, 0.65, 10.2, 4.9, Math.PI / 2, wallPaint);
  wall(7.8, 2.45, 0.65, 10.2, 4.9, -Math.PI / 2, wallPaint);
  wall(0, 2.45, 5.75, 15.6, 4.9, Math.PI, wallPaint);
  box(stage, 0, 4.93, 0.65, 15.8, 0.13, 10.3, 0x2a3039);
  for (const x of [-7.68, -3.35, 3.35, 7.68]) {
    box(stage, x, 2.42, -4.3, 0.17, 4.85, 0.18, 0x333c40);
    box(stage, x, 0.13, -4.15, 0.33, 0.26, 0.38, 0x444949);
  }
  for (const z of [-3.68, -0.1, 3.5]) {
    box(stage, 0, 4.65, z, 15.7, 0.18, 0.18, 0x343841);
    for (let x = -6.3; x < 7; x += 3.13)
      beam(stage, [x, 4.68, z], [x + 1.6, 4.25, z], 0.065, 0x4a4845);
  }
  const pipe = tube(stage, 0, 3.4, -4.17, 0.045, 15.4, 0x525758);
  pipe.rotation.z = Math.PI / 2;
  box(stage, 0, 0.07, -4.24, 15.6, 0.14, 0.19, 0x252d30);
  // Recessed amber ceiling lights and a cold spill through the high window.
  const lightFace = new THREE.MeshBasicMaterial({ color: 0xffdfa3 });
  for (const x of [-4.6, 1.4, 5.6]) {
    box(stage, x, 4.27, -1.75, 1.7, 0.14, 0.27, 0x373331);
    object(stage, cube, lightFace, x, 4.19, -1.75, 1.52, 0.025, 0.17);
  }
  scene.add(new THREE.HemisphereLight(0xffdfb5, 0x5c657a, 0.55));
  const key = new THREE.DirectionalLight(0xffcc91, 0.44);
  key.position.set(-3, 6, 4);
  scene.add(key);
  const amber = new THREE.PointLight(lampColor, 1.75, 8);
  amber.position.set(-2, 3.2, -2.3);
  scene.add(amber);
  const cool = new THREE.PointLight(0x7ac7d3, 1.45, 8);
  cool.position.set(5.5, 2.9, 1.5);
  scene.add(cool);

  const club = painted(1024, 175, (ctx, w, h) => {
    rectangle(ctx, 0, 0, w, h, "#213339");
    rectangle(ctx, 5, 6, w - 10, 4, GOLD);
    rectangle(ctx, 5, h - 11, w - 10, 4, GOLD);
    for (let k = 0; k < 3; k++)
      polygon(
        ctx,
        [
          [41 + k * 27, 61],
          [55 + k * 27, 61],
          [69 + k * 27, 113],
          [55 + k * 27, 113],
        ],
        GOLD,
      );
    label(ctx, "CORNER CLUB", w * 0.54, h * 0.53, 113, IVORY, "center");
    grain(ctx, w, h, 3200);
  }).texture;
  sign(stage, club, 0, 3.97, -4.29, 6.4, 1.04);

  function rivalDoor(id, x, isKiln) {
    const g = stationGroup(id, x, -4.19, x, -2.6);
    const tint = isKiln ? 0x754039 : 0x365957;
    box(g, 0, 1.42, 0.04, 2.45, 2.86, 0.18, 0x262a2d);
    for (let i = -3; i <= 3; i++) box(g, i * 0.302, 1.37, 0.145, 0.292, 2.7, 0.065, tint);
    box(g, 0, 1.38, 0.19, 1.88, 2.08, 0.075, 0x262524);
    sign(g, poster(isKiln), 0, 1.4, 0.24, 1.76, 2.04);
    box(g, 0.97, 0.9, 0.26, 0.13, 0.04, 0.14, 0xc8b587);
    for (const side of [-1, 1]) box(g, side * 1.24, 1.42, 0.13, 0.13, 2.9, 0.32, 0x363e42);
    box(g, 0, 2.9, 0.13, 2.62, 0.16, 0.32, 0x424648);
    box(g, 0, 0.055, 0.3, 2.62, 0.11, 0.72, 0x555955);
    box(g, 0, 0.113, 0.61, 2.49, 0.012, 0.055, isKiln ? 0xed7b5f : 0xe0b45a);
    const strip = painted(480, 76, (ctx, w, h, data) => {
      rectangle(ctx, 0, 0, w, h, data?.locked ? "#392e31" : "#253733");
      label(
        ctx,
        data?.text || "RING",
        w / 2,
        h * 0.5,
        37,
        data?.locked ? "#dfb1a0" : IVORY,
        "center",
      );
    });
    sign(g, strip.texture, 0, 2.76, 0.25, 1.95, 0.307);
    return strip;
  }
  const rookPlate = rivalDoor("rook", -1.56, false);
  const kilnPlate = rivalDoor("kiln", 1.56, true);

  // Suspended leather bag, chains, a striped mat, and a low corner stool.
  const bag = stationGroup("bag", -5.35, -2.15, -5.1, -0.88);
  footShadow(bag, 0, 0.18, 2.7, 2.4);
  box(bag, 0, 0.031, 0.16, 2.32, 0.05, 1.8, 0x353e42);
  box(bag, 0, 0.058, 0.98, 2.13, 0.008, 0.045, 0xba9a63);
  beam(bag, [0, 3.56, -1.9], [0, 3.56, 0], 0.11, 0x313b41);
  beam(bag, [0, 2.88, -1.9], [0, 3.55, -0.55], 0.075, 0x575653);
  const hanging = new THREE.Group();
  bag.add(hanging);
  hanging.position.y = 3.55;
  for (const ang of [0.1, 2.2, 4.3])
    beam(
      hanging,
      [0, -0.04, 0],
      [Math.cos(ang) * 0.32, -0.67, Math.sin(ang) * 0.32],
      0.021,
      0x9c9b88,
    );
  const leather = painted(512, 430, (ctx, w, h) => {
    rectangle(ctx, 0, 0, w, h, "#a35140");
    for (const x of [114, 398]) {
      rectangle(ctx, x - 2, 0, 5, h, "rgba(35,16,18,.3)");
      for (let y = 0; y < h; y += 11) rectangle(ctx, x, y, 2, 5, "#c78f66");
    }
    rectangle(ctx, 211, 104, 90, 54, "#3b2d2b");
    for (let i = 0; i < 3; i++) {
      const x = 222 + i * 19;
      polygon(
        ctx,
        [
          [x, 115],
          [x + 11, 115],
          [x + 24, 148],
          [x + 13, 148],
        ],
        "#e3b880",
      );
    }
    grain(ctx, w, h, 2800);
  }).texture;
  const bagBody = object(
    hanging,
    cylinder,
    new THREE.MeshLambertMaterial({ map: leather }),
    0,
    -1.48,
    0,
    0.43,
    1.6,
    0.43,
  );
  bagBody.rotation.y = Math.PI;
  oval(hanging, 0, -2.27, 0, 0.425, 0.15, 0.425, 0x73372c);
  for (const h of [-0.78, -0.91, -2.11]) tube(hanging, 0, h, 0, 0.434, 0.055, 0x513937);
  sign(bag, enamel("PRACTICE", "FREE SPARRING"), 0, 2.85, -1.91, 2.18, 0.56);
  const stool = group(-6.85, 0, -2.85);
  tube(stool, 0, 0.54, 0, 0.32, 0.12, 0xa24d3e);
  for (const a of [0, 2.1, 4.2])
    beam(
      stool,
      [0.23 * Math.cos(a), 0.51, 0.23 * Math.sin(a)],
      [0.31 * Math.cos(a), 0.03, 0.31 * Math.sin(a)],
      0.043,
      0x4b5150,
    );

  // Ringside workbench, hand wraps, water bottle, and the purse chalkboard.
  const bench = stationGroup("wraps", 5.32, -3.42, 4.95, -2.0);
  footShadow(bench, 0, 0.06, 3.4, 1.6);
  box(bench, 0, 0.86, 0.05, 3.0, 0.16, 0.98, 0x93724f);
  box(bench, 0, 0.28, 0.02, 2.66, 0.09, 0.72, 0x63564a);
  for (const x of [-1.27, 1.27])
    for (const z of [-0.29, 0.37]) box(bench, x, 0.43, z, 0.1, 0.85, 0.1, 0x444b4a);
  box(bench, -0.85, 1.005, 0.12, 0.52, 0.12, 0.48, 0xe2d4b5);
  box(bench, -0.81, 1.105, 0.12, 0.46, 0.08, 0.43, 0xcfbd99);
  for (const x of [-0.05, 0.19, 0.43]) tube(bench, x, 1.04, 0.18, 0.117, 0.2, 0xd1a25d);
  tube(bench, 1.04, 1.14, -0.13, 0.086, 0.4, 0x629b9d);
  tube(bench, 1.04, 1.36, -0.13, 0.059, 0.055, 0x314752);
  const tally = painted(640, 378, (ctx, w, h, data) => {
    rectangle(ctx, 0, 0, w, h, "#23312f");
    ctx.strokeStyle = "#bd9764";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    label(ctx, "WRAPS BENCH", 27, 62, 64, IVORY);
    rectangle(ctx, 26, 109, w - 52, 4, "#839186");
    label(ctx, data?.owned ? "LONG PUSH FITTED" : "LONG PUSH   /   5 CR", 28, 167, 39, GOLD);
    label(ctx, "PURSE", 29, 253, 27, "#ccc7aa");
    label(ctx, String(data?.credits ?? 0) + " CR", w - 31, 251, 54, IVORY, "right");
    label(
      ctx,
      data?.receipt || "JAB   ·   CROSS   ·   LEAD HOOK",
      30,
      326,
      24,
      "#a5b8a9",
      "left",
      "Arial, sans-serif",
    );
    grain(ctx, w, h, 2000);
  });
  sign(bench, tally.texture, 0, 2.16, -0.76, 2.65, 1.56);
  const rackArrow = sign(bench, enamel("GLOVE RACK   →"), 0.4, 3.16, -0.73, 1.67, 0.43);
  rackArrow.userData.station = "family";

  const rack = stationGroup("family", 7.56, 0.82, 5.75, 0.9, -Math.PI / 2);
  box(rack, 0, 1.72, -0.035, 3.25, 2.36, 0.1, 0x614d3e);
  for (let i = 0; i < 8; i++) box(rack, 0, 0.66 + i * 0.29, 0.029, 3.2, 0.023, 0.033, 0x947250);
  const rackSign = painted(560, 143, (ctx, w, h, family) => {
    rectangle(ctx, 0, 0, w, h, "#253239");
    label(ctx, "GLOVE RACK", w / 2, 49, 57, IVORY, "center");
    label(
      ctx,
      (family === "flame" ? "FLAME" : "IMPACT") + " EQUIPPED",
      w / 2,
      108,
      28,
      GOLD,
      "center",
      "Arial, sans-serif",
    );
  });
  sign(rack, rackSign.texture, 0, 2.62, 0.1, 3, 0.77);
  for (let i = 0; i < 4; i++) {
    const x = -0.96 + i * 0.63,
      tint = i < 2 ? 0xd5a449 : 0xc65546;
    box(rack, x, 1.69, 0.18, 0.08, 0.05, 0.25, 0x9a8c75);
    box(rack, x, 1.55, 0.23, 0.16, 0.24, 0.22, 0x3f3938);
    oval(rack, x, 1.33, 0.29, 0.18, 0.24, 0.17, tint);
    oval(rack, x + 0.12, 1.36, 0.29, 0.078, 0.13, 0.1, tint);
  }
  box(rack, 0, 0.55, 0.46, 3.0, 0.12, 0.68, 0x997653);
  for (const x of [-1.12, 1.12]) box(rack, x, 0.26, 0.44, 0.15, 0.52, 0.46, 0x464848);

  // Frosted clerestory, locker bays and a pair of low ring ropes.
  const lockers = group(-7.57, 0, 0.88, Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.62;
    box(lockers, x, 1.15, 0.1, 0.59, 2.27, 0.42, i % 2 ? 0x526361 : 0x425655);
    for (let j = 0; j < 3; j++)
      box(lockers, x, 1.96 - j * 0.07, 0.32, 0.31, 0.021, 0.015, 0x243637);
    box(lockers, x + 0.17, 1.12, 0.34, 0.038, 0.19, 0.05, 0x9d9e8c);
  }
  const windowGroup = group(7.66, 3.56, 1.0, -Math.PI / 2);
  box(windowGroup, 0, 0, 0, 6.65, 0.99, 0.1, 0x26373d);
  for (let i = 0; i < 8; i++)
    object(
      windowGroup,
      cube,
      new THREE.MeshBasicMaterial({ color: i % 3 ? 0x809c9d : 0x95b0ae }),
      -2.82 + i * 0.81,
      0,
      0.07,
      0.75,
      0.8,
      0.04,
    );
  const ropes = group(0, 0, 4.98);
  for (const x of [-6.6, 0, 6.6]) tube(ropes, x, 0.73, 0, 0.11, 1.45, 0x4e555a);
  for (const y of [0.55, 0.96, 1.36])
    beam(ropes, [-6.6, y, 0], [6.6, y, 0], 0.047, y === 0.96 ? 0xc7b9a0 : 0xa3564b);
  const behind = group(0, 0, 5.61, Math.PI);
  sign(behind, enamel("FIGHT HALL", "ROOK     /     KILN"), 0, 2.0, 0.02, 4.1, 1.06);

  function setProfile(profile, receipt = null) {
    const signature = JSON.stringify([
      profile.credits,
      profile.longPush,
      profile.rookWon,
      profile.kilnWon,
      profile.family,
      receipt?.rival,
      receipt?.earned,
    ]);
    if (signature === profileSignature) return;
    profileSignature = signature;
    rookPlate.redraw({ text: profile.rookWon ? "ROOK   /   REMATCH" : "ROOK   /   OPEN" });
    kilnPlate.redraw({
      text: profile.kilnWon
        ? "KILN   /   REMATCH"
        : profile.rookWon
          ? "KILN   /   OPEN"
          : "BEAT ROOK TO OPEN",
      locked: !profile.rookWon,
    });
    tally.redraw({
      owned: profile.longPush,
      credits: profile.credits,
      receipt: receipt ? "LAST BOUT   +" + receipt.earned + " CR" : "",
    });
    rackSign.redraw(profile.family);
  }
  function nearest() {
    selected = null;
    let best = 3.4;
    for (const spot of stations) {
      // The approach to each gate belongs to that corner, including the entry mat.
      const gate = spot.id === "rook" || spot.id === "kiln";
      const z = gate ? clamp(position.z, spot.z, 0.7) : spot.z;
      const d = Math.hypot(position.x - spot.x, position.z - z);
      if (d < best) {
        best = d;
        selected = spot.id;
      }
    }
  }
  function setCamera() {
    camera.position.set(position.x, 1.59 + bob, position.z);
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    camera.updateMatrixWorld();
  }
  function resize() {
    const bounds = renderer.domElement.getBoundingClientRect();
    camera.aspect = (bounds.width || innerWidth) / Math.max(1, bounds.height || innerHeight);
    camera.updateProjectionMatrix();
  }
  function enter(profile, receipt) {
    position.set(-2.0, 0, 3.49);
    yaw = -0.14;
    pitch = 0.018;
    walkTime = 0;
    bob = 0;
    setProfile(profile, receipt);
    resize();
    setCamera();
    nearest();
  }
  function update(dt, held) {
    dt = Math.min(0.08, dt);
    clock += dt;
    const right = Number(!!held("right")) - Number(!!held("left"));
    const forward = Number(!!held("fwd")) - Number(!!held("back"));
    const length = Math.hypot(right, forward);
    if (length) {
      const step = (dt * 3.05) / length,
        cos = Math.cos(yaw),
        sin = Math.sin(yaw);
      position.x = clamp(position.x + (right * cos - forward * sin) * step, -6.95, 6.82);
      position.z = clamp(position.z + (-right * sin - forward * cos) * step, -3.42, 4.44);
      if (position.x > 3.68 && position.z < -2.56) position.z = -2.56;
      const bagX = position.x + 5.35,
        bagZ = position.z + 2.15,
        r = Math.hypot(bagX, bagZ);
      if (r > 0 && r < 0.76) {
        position.x = -5.35 + (bagX * 0.76) / r;
        position.z = -2.15 + (bagZ * 0.76) / r;
      }
      walkTime += dt * 8;
      bob = Math.sin(walkTime) * 0.023;
    } else bob *= Math.exp(-12 * dt);
    hanging.rotation.z = Math.sin(clock * 0.95) * 0.018;
    setCamera();
    nearest();
  }
  function look(dx, dy) {
    yaw -= dx * 0.0024;
    pitch = clamp(pitch - dy * 0.0022, -0.95, 0.83);
    setCamera();
  }
  function pick(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((clientY - rect.top) / rect.height) * 2,
    );
    ray.setFromCamera(pointer, camera);
    const [hit] = ray.intersectObjects(
      stations.map((spot) => spot.group),
      true,
    );
    let target = hit?.object;
    while (target && !target.userData.station) target = target.parent;
    return target?.userData.station ?? null;
  }
  return {
    enter,
    update,
    look,
    resize,
    render: () => renderer.render(scene, camera),
    setProfile,
    pick,
    get station() {
      return selected;
    },
  };
}
