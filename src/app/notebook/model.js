// Vertices use the photograph's 720px coordinate system. Depth is estimated
// from overlaps. Optional UVs extend adjacent grain across partly hidden faces.
import * as THREE from "three";

export function mountModel(canvas, image) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-360, 360, 360, -360, 1, 2000);
  camera.position.z = 1000;
  const model = new THREE.Group();
  scene.add(model);
  const texture = new THREE.Texture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  const surface = new THREE.MeshBasicMaterial({
    map: texture,
    side: THREE.DoubleSide,
  });
  const edge = new THREE.MeshBasicMaterial({
    color: 0x514f49,
    side: THREE.DoubleSide,
  });
  const geometries = [];
  function face(points, thickness = 3) {
    const pos = [],
      uv = [],
      index = [];
    for (const inset of [0, thickness]) {
      for (const [x, y, z, u = x, v = y] of points) {
        pos.push(x - 360, 360 - y, z - inset);
        uv.push(u / 720, 1 - v / 720);
      }
    }
    const n = points.length;
    for (let i = 1; i < n - 1; i++) index.push(0, i, i + 1);
    const front = index.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      index.push(i, j, j + n, i, j + n, i + n);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.addGroup(0, front, 0);
    geo.addGroup(front, index.length - front, 1);
    geometries.push(geo);
    model.add(new THREE.Mesh(geo, [surface, edge]));
  }

  // Three upright blades, split where the dark sheets cross them.
  face([
    [257, 33, -65],
    [276, 23, -70],
    [328, 139, -60],
    [285, 132, -55],
  ]);
  face([
    [290, 161, -55],
    [340, 161, -60],
    [392, 284, -48],
    [327, 295, -45],
  ]);
  face([
    [326, 275, -50, 323, 250],
    [386, 264, -53, 375, 247],
    [446, 415, -47, 387, 280],
    [370, 428, -40, 328, 288],
  ]);
  face([
    [462, 0, -93],
    [494, 0, -110],
    [629, 396, -78],
    [468, 235, -70],
  ]);
  face([
    [493, 0, -107],
    [629, 396, -75],
    [606, 384, -72],
    [470, 0, -98],
  ]);
  face([
    [128, 720, 112],
    [169, 404, 55],
    [212, 379, 48],
    [276, 373, 50],
    [341, 720, 115],
  ]);
  face(
    [
      [338, 437, 74],
      [697, 303, -13],
      [635, 680, 80],
    ],
    7,
  );
  face([
    [371, 468, 60],
    [540, 655, 77],
    [521, 650, 75],
    [377, 489, 59],
  ]);
  face([
    [665, 496, -15],
    [691, 560, -21],
    [660, 542, -15],
  ]);
  // Long tips in front, rear corners receding into the paper.
  face(
    [
      [80, 470, 105],
      [420, 222, -61],
      [670, 328, -15],
    ],
    3,
  );
  face(
    [
      [222, 151, 22],
      [463, 37, -95],
      [651, 147, -74],
      [499, 159, -37],
      [224, 162, 24],
    ],
    2,
  );
  face([
    [169, 407, 68],
    [194, 121, 43],
    [211, 117, 41],
    [277, 372, 64],
    [223, 376, 66],
  ]);
  face([
    [464, 0, -51],
    [477, 0, -54],
    [536, 139, -44],
    [552, 158, -39],
    [499, 158, -36],
    [466, 125, -44],
  ]);
  face(
    [
      [475, 0, -45],
      [494, 0, -48],
      [593, 292, -18],
      [579, 285, -16],
    ],
    4,
  );

  function draw(yaw, pitch) {
    model.rotation.set(pitch, yaw, 0, "YXZ");
    const size = Math.max(
      1,
      Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)),
    );
    if (canvas.width !== size || canvas.height !== size)
      renderer.setSize(size, size, false);
    renderer.render(scene, camera);
  }
  return {
    draw,
    dispose() {
      geometries.forEach((g) => g.dispose());
      surface.dispose();
      edge.dispose();
      texture.dispose();
      renderer.dispose();
    },
  };
}
