"use client";

import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

// The baked studio plate and its meshes share one projection, measured in
// reference-image pixels. Depth is in the same units, toward the seated visitor.
const W = 1672,
  H = 941;
const plateURL = "/studio/producer-desk-sunset.webp";
const padColors = ["#ce936d", "#be889b", "#a097ca", "#80aaa5"];
const xy = (x, y) => [x - W / 2, H / 2 - y];
const rim = (x, y, rx, ry, count = 48) =>
  Array.from({ length: count }, (_, i) => {
    const theta = (2 * Math.PI * i) / count;
    return [x + rx * Math.cos(theta), y + ry * Math.sin(theta)];
  });

const fixtures = [
  // Desk, display, isolated monitor speakers, audio interface and keyboard body.
  {
    points: [
      [0, 671],
      [410, 612],
      [1190, 608],
      [1672, 683],
      [1672, 941],
      [0, 941],
    ],
    z: 20,
    thickness: 20,
  },
  {
    points: [
      [497, 144],
      [1187, 143],
      [1200, 150],
      [1198, 551],
      [1188, 565],
      [497, 561],
      [490, 553],
      [490, 156],
    ],
    z: 98,
    thickness: 12,
  },
  {
    // The window foreground draws the left cabinet's bevel against the surf.
    // Keep the parallax mesh inside that contour at either end of its travel.
    points: [
      [251, 303],
      [258, 292],
      [268, 287],
      [425, 291],
      [436, 297],
      [440, 305],
      [443, 547],
      [434, 560],
      [250, 561],
      [245, 552],
      [245, 314],
    ],
    z: 123,
    thickness: 28,
  },
  {
    points: [
      [1242, 305],
      [1417, 306],
      [1430, 317],
      [1427, 563],
      [1419, 575],
      [1238, 575],
      [1226, 558],
      [1226, 329],
    ],
    z: 123,
    thickness: 28,
  },
  {
    points: [
      [1016, 608],
      [1246, 600],
      [1285, 621],
      [1286, 677],
      [1276, 685],
      [1057, 688],
      [1037, 679],
      [1008, 644],
    ],
    z: 150,
    thickness: 10,
  },
  {
    points: [
      [496, 709],
      [1244, 706],
      [1367, 833],
      [1368, 883],
      [1353, 903],
      [440, 911],
      [417, 898],
      [418, 849],
    ],
    z: 225,
    thickness: 15,
  },
  {
    // The window layer draws the neck and tuning pegs against the surf.
    // Start the textured mesh below the sill where the guitar enters the room.
    points: [
      [78, 379],
      [82, 314],
      [107, 314],
      [101, 379],
      [143, 383],
      [164, 404],
      [161, 436],
      [148, 459],
      [163, 502],
      [179, 555],
      [175, 627],
      [142, 666],
      [104, 681],
      [1, 687],
      [0, 456],
      [26, 426],
      [38, 391],
    ],
    z: 58,
    thickness: 20,
  },
];
const headphoneOutline = [
  [1330, 681],
  [1368, 657],
  [1419, 651],
  [1457, 633],
  [1514, 628],
  [1561, 627],
  [1597, 641],
  [1623, 678],
  [1637, 718],
  [1622, 760],
  [1607, 779],
  [1588, 799],
  [1497, 801],
  [1460, 784],
  [1441, 766],
  [1383, 770],
  [1342, 754],
  [1327, 726],
];

function plateGeometry(points, thickness) {
  const shape = new THREE.Shape(
    points.map(([x, y]) => new THREE.Vector2(...xy(x, y))),
  );
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  });
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, position.getX(i) / W + 0.5, position.getY(i) / H + 0.5);
  }
  return geometry;
}

function Surface({ points, z, thickness = 3, texture, ...events }) {
  const geometry = useMemo(
    () => plateGeometry(points, thickness),
    [points, thickness],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} position-z={z - thickness} {...events}>
      <meshBasicMaterial
        attach="material-0"
        map={texture}
        toneMapped={false}
      />
      <meshStandardMaterial
        attach="material-1"
        color="#352737"
        roughness={0.68}
      />
    </mesh>
  );
}

function SpeakerCone({ x, y, radius, texture, playing, bassEnergy }) {
  const cone = useRef(null);
  const invalidate = useThree((s) => s.invalidate);
  useFrame(() => {
    if (!cone.current) return;
    // Vary the surround and dust cap relief with the actual bass in the mix.
    const energy = playing ? bassEnergy() : 0;
    cone.current.scale.set(1 + energy * 0.012, 1 + energy * 0.012, 1 + energy * 0.45);
    if (playing) invalidate();
  });
  const geometry = useMemo(() => {
    const positions = [],
      uv = [],
      index = [];
    const rings = [
      [0, 8],
      [0.28, 10],
      [0.38, 3],
      [0.72, 0],
      [0.85, 6],
      [0.94, 8],
      [1, 1],
    ];
    rings.forEach(([scale, depth], row) => {
      for (let i = 0; i <= 64; i++) {
        const angle = (i / 64) * Math.PI * 2;
        const px = x + radius * scale * Math.cos(angle),
          py = y + radius * scale * Math.sin(angle);
        positions.push(px - x, y - py, depth);
        uv.push(px / W, 1 - py / H);
        if (row && i) {
          const a = row * 65 + i,
            b = a - 65;
          index.push(a, b, b - 1, a, b - 1, a - 1);
        }
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    return geo;
  }, [x, y, radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh ref={cone} position={[...xy(x, y), 124]} geometry={geometry}>
      <meshBasicMaterial
        map={texture}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  );
}

function Pad({ index, enabled, toggle, setCursor, reduced }) {
  const face = useRef(null);
  const press = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  const x = 1023 + index * 49;
  const polygon = useMemo(
    () =>
      [
        [-18, 8],
        [20, 8],
        [12, -7],
        [-23, -7],
      ].map(([dx, dy]) => [x + dx, 742 + dy]),
    [x],
  );
  const geometry = useMemo(() => plateGeometry(polygon, 5), [polygon]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame((_, dt) => {
    if (!face.current) return;
    press.current = Math.max(0, press.current - Math.min(dt, 0.04) * 4);
    face.current.position.y = -3 * press.current;
    if (press.current > 0) invalidate();
  });
  return (
    <group ref={face}>
      <mesh
        geometry={geometry}
        position-z={227}
        onPointerOver={(e) => {
          e.stopPropagation();
          setCursor("pointer");
        }}
        onPointerOut={() => setCursor("")}
        onClick={(e) => {
          e.stopPropagation();
          toggle(index);
          press.current = reduced ? 0 : 1;
          invalidate();
        }}
      >
        <meshStandardMaterial
          color={enabled ? padColors[index] : "#4b4048"}
          emissive={enabled ? padColors[index] : "#17131b"}
          emissiveIntensity={enabled ? 0.24 : 0.05}
          roughness={0.78}
        />
      </mesh>
      <mesh position={[...xy(x, 747), 233]}>
        <planeGeometry args={[24, 1.25]} />
        <meshBasicMaterial color={enabled ? "#fff1d8" : "#766778"} />
      </mesh>
    </group>
  );
}

function Desk({ mix, performing, paused, reduced, onReady, backdrop }) {
  const texture = useLoader(THREE.TextureLoader, plateURL);
  texture.colorSpace = THREE.SRGBColorSpace;
  const { gl, camera, invalidate } = useThree();
  const drift = useRef({ x: 0, y: 0 });
  const interacting = useRef(false);
  const moving = useRef({ x: 0, y: 0 });
  const dragging = useRef(null);
  const knobPoints = useMemo(() => rim(1231, 655, 19, 20), []);
  const knobAngle = (mix.volume - 0.5) * Math.PI * 1.45;
  const setCursor = (cursor) => {
    gl.domElement.style.cursor = cursor;
  };
  useEffect(() => {
    onReady();
    const canvas = gl.domElement;
    const photo = backdrop.current;
    const move = (e) => {
      if (reduced || e.pointerType !== "mouse" || dragging.current) return;
      const bounds = canvas.getBoundingClientRect();
      drift.current = {
        x: ((e.clientX - bounds.left) / bounds.width - 0.5) * 20,
        y: (0.5 - (e.clientY - bounds.top) / bounds.height) * 11,
      };
      invalidate();
    };
    const rest = () => {
      drift.current = { x: 0, y: 0 };
      invalidate();
    };
    const stage = canvas.closest(".studio-world");
    const pointers = new Set();
    const hold = (e) => {
      pointers.add(e.pointerId);
      interacting.current = true;
    };
    const resume = (e) => {
      if (e.type === "blur") pointers.clear();
      else pointers.delete(e.pointerId);
      interacting.current = pointers.size > 0;
      invalidate();
    };
    const listeners = new AbortController();
    const options = { capture: true, signal: listeners.signal };
    stage.addEventListener("pointerdown", hold, options);
    for (const type of ["pointerup", "pointercancel", "blur"])
      window.addEventListener(type, resume, options);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerleave", rest);
    if (reduced) rest();
    return () => {
      listeners.abort();
      interacting.current = false;
      photo?.style.removeProperty("transform");
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", rest);
    };
  }, [gl, invalidate, onReady, reduced, backdrop]);
  useFrame((_, dt) => {
    if (paused || interacting.current) return;
    const pos = moving.current,
      goal = drift.current;
    const factor = reduced
      ? 1
      : 1 - Math.exp(-Math.max(0.015, Math.min(dt, 0.06)) * 8);
    pos.x += (goal.x - pos.x) * factor;
    pos.y += (goal.y - pos.y) * factor;
    camera.position.set(pos.x, pos.y, 1100);
    camera.lookAt(0, 0, 98);
    // Project the native video and its still onto the same z=0 plane as the desk.
    // The browser can then play the surf while the demand-rendered canvas sleeps.
    camera.updateMatrixWorld();
    const view = camera.matrixWorldInverse.elements;
    const scale = gl.domElement.width / (W * gl.getPixelRatio());
    if (backdrop.current) {
      backdrop.current.style.transform =
        `matrix(${view[0]},${-view[1]},${-view[4]},${view[5]},${view[12] * scale},${-view[13] * scale})`;
    }
    if (Math.abs(goal.x - pos.x) + Math.abs(goal.y - pos.y) > 0.035)
      invalidate();
  });

  function releaseKnob(e) {
    if (!dragging.current) return;
    dragging.current = null;
    if (e.target.hasPointerCapture(e.pointerId))
      e.target.releasePointerCapture(e.pointerId);
    setCursor("");
  }
  return (
    <>
      <ambientLight intensity={1.2} />
      <directionalLight
        position={[-200, 300, 650]}
        color="#ffddbe"
        intensity={1.6}
      />
      {fixtures.map((part, i) => (
        <Surface key={i} {...part} texture={texture} />
      ))}
      <SpeakerCone
        x={346}
        y={453}
        radius={70}
        texture={texture}
        playing={(performing || mix.status === "playing") && mix.monitors[0] && !reduced}
        bassEnergy={mix.bassEnergy}
      />
      <SpeakerCone
        x={1333}
        y={466}
        radius={68}
        texture={texture}
        playing={(performing || mix.status === "playing") && mix.monitors[1] && !reduced}
        bassEnergy={mix.bassEnergy}
      />
      <Surface
        points={headphoneOutline}
        z={192}
        thickness={18}
        texture={texture}
        onClick={(e) => {
          e.stopPropagation();
          mix.togglePlayback();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setCursor("pointer");
        }}
        onPointerOut={() => setCursor("")}
      />
      {mix.audibleChannels.map((enabled, i) => (
        <Pad
          key={i}
          index={i}
          enabled={enabled}
          toggle={mix.toggleChannel}
          setCursor={setCursor}
          reduced={reduced}
        />
      ))}
      <Surface
        points={knobPoints}
        z={174}
        thickness={10}
        texture={texture}
        onPointerOver={(e) => {
          e.stopPropagation();
          setCursor("ns-resize");
        }}
        onPointerOut={() => {
          if (!dragging.current) setCursor("");
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          dragging.current = { y: e.clientY, level: mix.volume };
          e.target.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (dragging.current)
            mix.setVolume(
              dragging.current.level + (dragging.current.y - e.clientY) / 100,
            );
        }}
        onPointerUp={releaseKnob}
        onPointerCancel={releaseKnob}
      />
      <group position={[...xy(1231, 655), 176]} rotation-z={-knobAngle}>
        <mesh position={[0, 10, 0]}>
          <planeGeometry args={[1.8, 8]} />
          <meshBasicMaterial color="#ecdebd" />
        </mesh>
      </group>
    </>
  );
}

export default function StudioScene(props) {
  const [lost, setLost] = useState(false);
  const camera = useMemo(() => {
    const cam = new THREE.OrthographicCamera(
      -W / 2,
      W / 2,
      H / 2,
      -H / 2,
      1,
      2500,
    );
    cam.manual = true;
    cam.position.z = 1100;
    return cam;
  }, []);
  if (lost) return null;
  return (
    <div className="studio-canvas" aria-hidden="true">
      {/* Use the same layout dimensions for the photographed desk and its hit areas. */}
      <Canvas
        resize={{ offsetSize: true }}
        orthographic
        camera={camera}
        frameloop="demand"
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
        fallback={null}
        onCreated={({ gl }) =>
          gl.domElement.addEventListener(
            "webglcontextlost",
            () => setLost(true),
            { once: true },
          )
        }
      >
        <Suspense fallback={null}>
          <Desk {...props} />
        </Suspense>
      </Canvas>
    </div>
  );
}
