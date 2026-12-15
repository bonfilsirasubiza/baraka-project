import { Suspense, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Float, OrbitControls, RoundedBox } from "@react-three/drei";

/**
 * Real 3D model for the home hero only: a phone, a power bank and a small
 * solar lamp shape, built from rounded boxes in white and gray with soft
 * lighting. Loaded lazily (see Hero3D) so it never blocks the first paint.
 * Drag to rotate. dpr is capped and the frame loop is shared, so it stays
 * light on a slow phone.
 */
function Phone({ position, rotation }) {
  const group = useRef(null);
  useFrame((state, delta) => {
    if (!group.current) return;
    group.current.rotation.y += delta * 0.35;
  });
  return (
    <group ref={group} position={position} rotation={rotation}>
      <RoundedBox args={[1.05, 2.1, 0.14]} radius={0.1} smoothness={6}>
        <meshStandardMaterial color="#e5e5e5" roughness={0.45} metalness={0.1} />
      </RoundedBox>
      <RoundedBox args={[0.92, 1.92, 0.05]} radius={0.08} smoothness={6} position={[0, 0, 0.1]}>
        <meshStandardMaterial color="#f5f5f5" roughness={0.25} metalness={0.25} />
      </RoundedBox>
      <mesh position={[0, 0.15, 0.14]}>
        <boxGeometry args={[0.7, 0.12, 0.01]} />
        <meshStandardMaterial color="#374151" roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.05, 0.14]}>
        <boxGeometry args={[0.5, 0.12, 0.01]} />
        <meshStandardMaterial color="#6b7280" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.78, 0.14]}>
        <boxGeometry args={[0.34, 0.06, 0.01]} />
        <meshStandardMaterial color="#111111" roughness={0.5} />
      </mesh>
    </group>
  );
}

function PowerBank({ position, rotation }) {
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[0.85, 1.7, 0.3]} radius={0.09} smoothness={6}>
        <meshStandardMaterial color="#ffffff" roughness={0.5} metalness={0.05} />
      </RoundedBox>
      <mesh position={[0, 0.62, 0.16]}>
        <boxGeometry args={[0.4, 0.12, 0.01]} />
        <meshStandardMaterial color="#111111" roughness={0.5} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[-0.22 + i * 0.22, 0.38, 0.16]}>
          <boxGeometry args={[0.14, 0.14, 0.01]} />
          <meshStandardMaterial color="#6b7280" roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, -0.55, 0.16]}>
        <boxGeometry args={[0.55, 0.12, 0.01]} />
        <meshStandardMaterial color="#e5e5e5" roughness={0.6} />
      </mesh>
    </group>
  );
}

function SolarLamp({ position }) {
  return (
    <group position={position}>
      <Float speed={2} rotationIntensity={0.2} floatIntensity={0.4}>
        <RoundedBox args={[0.7, 0.42, 0.42]} radius={0.08} smoothness={6}>
          <meshStandardMaterial color="#f5f5f5" roughness={0.55} metalness={0.05} />
        </RoundedBox>
        <mesh position={[0, 0.05, 0.22]}>
          <boxGeometry args={[0.52, 0.22, 0.01]} />
          <meshStandardMaterial color="#111111" roughness={0.4} emissive="#111111" emissiveIntensity={0.35} />
        </mesh>
        <mesh position={[0, -0.14, 0.22]}>
          <boxGeometry args={[0.4, 0.08, 0.01]} />
          <meshStandardMaterial color="#6b7280" roughness={0.6} />
        </mesh>
      </Float>
    </group>
  );
}

export default function Hero3DScene() {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0.6, 5.2], fov: 38 }}
      gl={{ antialias: true, alpha: true }}
      aria-label="Interactive 3D model of a phone and power bank. Drag to rotate."
      role="img"
    >
      <ambientLight intensity={1.4} />
      <directionalLight position={[4, 6, 3]} intensity={1.6} castShadow />
      <directionalLight position={[-4, 2, -2]} intensity={0.5} />
      <Suspense fallback={null}>
        <Float speed={1.6} rotationIntensity={0.15} floatIntensity={0.5}>
          <group>
            <Phone position={[-0.75, 0.05, 0]} rotation={[0, -0.25, 0]} />
            <PowerBank position={[0.95, -0.15, -0.45]} rotation={[0, 0.35, -0.06]} />
            <SolarLamp position={[0.7, 1.25, 0.55]} />
          </group>
        </Float>
      </Suspense>
      <ContactShadows position={[0, -1.35, 0]} opacity={0.35} scale={9} blur={2.4} far={2.5} color="#111111" />
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        autoRotate={false}
        minPolarAngle={Math.PI / 3}
        maxPolarAngle={Math.PI / 1.8}
      />
    </Canvas>
  );
}
