"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  OrbitControls,
  ContactShadows,
  PerspectiveCamera,
  useGLTF,
} from "@react-three/drei";
import * as THREE from "three";

const MODEL_PATH = "/models/xpeng-mona-m03/source/3fbc2afd0c54ba5f876e608005665eff.glb";

function CarModel({ speed = 0.3 }: { speed?: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const { scene } = useGLTF(MODEL_PATH);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * speed;
    }
  });

  return (
    <group ref={groupRef}>
      <primitive object={scene} />
    </group>
  );
}

export default function CarModelViewer() {
  return (
    <Canvas
      shadows
      style={{ width: "100%", height: "100%", background: "transparent" }}
    >
      <PerspectiveCamera makeDefault position={[2.5, 1.6, 3.8]} fov={45} />
      <OrbitControls
        enableZoom={true}
        enablePan={false}
        minDistance={1.8}
        maxDistance={8}
        minPolarAngle={0.3}
        maxPolarAngle={Math.PI / 2.2}
      />

      {/* Lighting */}
      <ambientLight intensity={0.4} />
      <directionalLight
        position={[5, 8, 5]}
        intensity={0.8}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-3, 3, -3]} intensity={0.3} />
      <pointLight position={[0, 2, 3]} intensity={0.5} color="#f0a500" />

      <CarModel />

      {/* Ground shadow */}
      <ContactShadows
        position={[0, -0.8, 0]}
        opacity={0.35}
        scale={8}
        blur={2}
        far={4}
      />
    </Canvas>
  );
}
