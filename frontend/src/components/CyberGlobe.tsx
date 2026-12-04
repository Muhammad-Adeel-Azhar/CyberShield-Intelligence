"use client";

import { Canvas, useFrame, useLoader } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import { Suspense, useMemo, useRef } from "react";
import * as THREE from "three";

const locations = [
  { lat: 40.7, lon: -74 },
  { lat: 51.5, lon: -0.1 },
  { lat: 35.7, lon: 139.7 },
  { lat: 19.1, lon: 72.9 },
  { lat: -33.9, lon: 151.2 },
  { lat: 37.8, lon: -122.4 },
  { lat: 1.3, lon: 103.8 },
  { lat: 48.8, lon: 2.3 },
];

function coordinates(lat: number, lon: number, radius = 2) {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lon + 180) * Math.PI) / 180;

  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

function Atmosphere() {
  return (
    <mesh scale={1.09}>
      <sphereGeometry args={[2, 96, 96]} />
      <shaderMaterial
        transparent
        side={THREE.BackSide}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        vertexShader={`
          varying vec3 vNormal;
          varying vec3 vViewPosition;

          void main() {
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vViewPosition = -mvPosition.xyz;
            gl_Position = projectionMatrix * mvPosition;
          }
        `}
                fragmentShader={`
          varying vec3 vNormal;
          varying vec3 vViewPosition;

          void main() {
            float facing = clamp(
              -dot(normalize(vNormal), normalize(vViewPosition)),
              0.0,
              1.0
            );

            float intensity = pow(smoothstep(0.0, 0.40, facing), 1.6);

            vec3 color = mix(
              vec3(0.04, 0.30, 0.95),
              vec3(0.12, 0.90, 1.0),
              intensity
            );

            gl_FragColor = vec4(color, intensity * 0.75);
          }
        `}
      />
    </mesh>
  );
}

function CloudLayer({ texture }: { texture: THREE.Texture }) {
  const cloudRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    if (cloudRef.current) {
      cloudRef.current.rotation.y += delta * 0.012;
    }
  });

  return (
    <mesh ref={cloudRef} scale={1.009}>
      <sphereGeometry args={[2, 128, 128]} />
      <shaderMaterial
        transparent
        depthWrite={false}
        uniforms={{
          cloudMap: { value: texture },
        }}
        vertexShader={`
          varying vec2 vUv;

          void main() {
            vUv = uv;
            gl_Position = projectionMatrix *
              modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={`
          uniform sampler2D cloudMap;
          varying vec2 vUv;

          void main() {
            vec3 clouds = texture2D(cloudMap, vUv).rgb;
            float density = max(clouds.r, max(clouds.g, clouds.b));
            float alpha = smoothstep(0.18, 0.68, density) * 0.30;

            gl_FragColor = vec4(
              vec3(0.72, 0.89, 1.0),
              alpha
            );
          }
        `}
      />
    </mesh>
  );
}

function NetworkPulse({
  curve,
  offset,
}: {
  curve: THREE.QuadraticBezierCurve3;
  offset: number;
}) {
  const pulseRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!pulseRef.current) return;

    const progress = (clock.elapsedTime * 0.16 + offset) % 1;
    pulseRef.current.position.copy(curve.getPoint(progress));
  });

  return (
    <mesh ref={pulseRef}>
      <sphereGeometry args={[0.025, 12, 12]} />
      <meshBasicMaterial color="#d5fbff" toneMapped={false} />
    </mesh>
  );
}

function Earth() {
  const earthGroup = useRef<THREE.Group>(null);
  const ringsRef = useRef<THREE.Group>(null);

  const [surfaceTexture, nightTexture, cloudTexture] = useLoader(
    THREE.TextureLoader,
    ["/earth-texture.jpg", "/earth-night.jpg", "/earth-clouds.jpg"]
  );

  surfaceTexture.colorSpace = THREE.SRGBColorSpace;
  nightTexture.colorSpace = THREE.SRGBColorSpace;
  cloudTexture.colorSpace = THREE.SRGBColorSpace;

  [surfaceTexture, nightTexture, cloudTexture].forEach((texture) => {
    texture.anisotropy = 8;
  });

  const connections = useMemo(() => {
    const pairs = [
      [0, 1],
      [1, 2],
      [1, 3],
      [0, 5],
      [2, 6],
      [3, 6],
      [6, 4],
      [5, 7],
    ];

    return pairs.map(([a, b]) => {
      const start = coordinates(
        locations[a].lat,
        locations[a].lon
      );

      const end = coordinates(
        locations[b].lat,
        locations[b].lon
      );

      const middle = start.clone().add(end).multiplyScalar(0.5);
      middle.normalize().multiplyScalar(2.65);

      const curve = new THREE.QuadraticBezierCurve3(
        start,
        middle,
        end
      );

      return {
        curve,
        geometry: new THREE.TubeGeometry(curve, 64, 0.006, 8, false),
      };
    });
  }, []);

  useFrame((_, delta) => {
    if (earthGroup.current) {
      earthGroup.current.rotation.y += delta * 0.035;
    }

    if (ringsRef.current) {
      ringsRef.current.rotation.y -= delta * 0.025;
      ringsRef.current.rotation.z += delta * 0.008;
    }
  });

  return (
    <group ref={earthGroup}>
      {/* Earth surface and city-light emission */}
      <mesh>
        <sphereGeometry args={[2, 160, 160]} />
        <meshPhongMaterial
          map={surfaceTexture}
          emissiveMap={nightTexture}
          emissive={new THREE.Color("#ffffff")}
          emissiveIntensity={0.85}
          shininess={22}
          specular={new THREE.Color("#477aa8")}
        />
      </mesh>

      {/* Moving cloud layer */}
      <CloudLayer texture={cloudTexture} />

      {/* Atmospheric glow */}
      <Atmosphere />

      {/* Curved network connections */}
      {connections.map(({ geometry, curve }, index) => (
        <group key={index}>
          <mesh geometry={geometry}>
            <meshBasicMaterial
              color={index % 2 === 0 ? "#45eaff" : "#a18aff"}
              transparent
              opacity={0.65}
              toneMapped={false}
            />
          </mesh>

          <NetworkPulse curve={curve} offset={index * 0.13} />
        </group>
      ))}

      {/* Network nodes */}
      {locations.map((location, index) => {
        const position = coordinates(
          location.lat,
          location.lon,
          2.025
        );

        return (
          <group key={index} position={position}>
            <mesh>
              <sphereGeometry args={[0.032, 20, 20]} />
              <meshBasicMaterial
                color="#c5fbff"
                toneMapped={false}
              />
            </mesh>

            <mesh>
              <sphereGeometry args={[0.075, 20, 20]} />
              <meshBasicMaterial
                color="#27cfff"
                transparent
                opacity={0.18}
                toneMapped={false}
              />
            </mesh>
          </group>
        );
      })}

      {/* Orbital rings */}
      <group ref={ringsRef}>
        {[2.35, 2.48, 2.58].map((radius, index) => (
          <mesh
            key={radius}
            rotation={[
              Math.PI / 2.5 + index * 0.3,
              index * 0.5,
              index * 0.2,
            ]}
          >
            <torusGeometry args={[radius, 0.003, 8, 220]} />
            <meshBasicMaterial
              color={
                index === 0
                  ? "#42ddff"
                  : index === 1
                    ? "#9278ff"
                    : "#397cff"
              }
              transparent
              opacity={index === 2 ? 0.25 : 0.5}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function GlobeScene() {
  return (
    <>
      <ambientLight intensity={0.65} />

      <directionalLight
        position={[5, 3, 5]}
        intensity={2.5}
        color="#d4efff"
      />

      <pointLight
        position={[-5, -2, -4]}
        intensity={18}
        color="#425cff"
      />

      <pointLight
        position={[3, -4, 3]}
        intensity={8}
        color="#20cfff"
      />

      <Stars
        radius={45}
        depth={35}
        count={1800}
        factor={3}
        saturation={0.6}
        fade
        speed={0.35}
      />

      <Earth />

      <OrbitControls
        enableZoom={false}
        enablePan={false}
        enableRotate
        enableDamping
        dampingFactor={0.06}
        rotateSpeed={0.45}
        autoRotate={false}
        minPolarAngle={Math.PI / 3}
        maxPolarAngle={(Math.PI * 2) / 3}
      />
    </>
  );
}

function GlobeFallback() {
  return (
    <mesh>
      <sphereGeometry args={[1.2, 32, 32]} />
      <meshBasicMaterial
        color="#0b2842"
        wireframe
        transparent
        opacity={0.6}
      />
    </mesh>
  );
}

export default function CyberGlobe() {
  return (
    <div className="relative mx-auto h-[min(500px,78vw)] min-h-[330px] w-full max-w-[650px] sm:min-h-[400px] lg:h-[520px]">
      {/* Deep blue ambient light */}
      <div className="pointer-events-none absolute inset-[5%] rounded-full bg-blue-500/20 blur-[110px]" />

      {/* Cyan inner glow */}
      <div className="pointer-events-none absolute inset-[18%] rounded-full bg-cyan-400/10 blur-[75px]" />

      <Canvas
        camera={{ position: [0, 0, 6.7], fov: 42 }}
        dpr={[1, 1.5]}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        }}
      >
        <Suspense fallback={<GlobeFallback />}>
          <GlobeScene />
        </Suspense>
      </Canvas>
    </div>
  );
}