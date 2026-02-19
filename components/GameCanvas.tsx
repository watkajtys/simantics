import React, { useRef, useMemo, useEffect, useState } from 'react';
import { Canvas, useFrame, extend } from '@react-three/fiber';
import { OrbitControls, Sky } from '@react-three/drei';
import * as THREE from 'three';
import { SimulationEngine } from './SimulationEngine';
import { Colony, AntCaste } from '../types';

// Register THREE elements
extend(THREE as any);

// Fix for missing R3F JSX types in the current environment
declare global {
  namespace JSX {
    interface IntrinsicElements {
      ambientLight: any;
      directionalLight: any;
      orthographicCamera: any;
      group: any;
      mesh: any;
      instancedMesh: any;
      primitive: any;
      sphereGeometry: any;
      planeGeometry: any;
      cylinderGeometry: any;
      ringGeometry: any;
      dodecahedronGeometry: any;
      meshStandardMaterial: any;
      meshBasicMaterial: any;
      gridHelper: any;
      // Allow any other elements (div, span, p, etc.) to fix errors in other components
      [key: string]: any;
    }
  }
}

// Constants
const COLOR_PLAYER = new THREE.Color("#111111");
const COLOR_ENEMY = new THREE.Color("#b91c1c");
const COLOR_FOOD = new THREE.Color("#4ade80");
const SIZE_WORKER = 1;
const SIZE_SOLDIER = 1.6;
const MAX_INSTANCES = 1000; // Cap for buffers

// --- INSTANCED COMPONENTS ---

const InstancedAnts: React.FC<{ engine: SimulationEngine }> = ({ engine }) => {
  // We use multiple instanced meshes to construct the ant body parts
  // All share the same instanceMatrix updates
  const meshRear = useRef<THREE.InstancedMesh>(null);
  const meshMid = useRef<THREE.InstancedMesh>(null);
  const meshHead = useRef<THREE.InstancedMesh>(null);
  const meshAntenna1 = useRef<THREE.InstancedMesh>(null);
  const meshAntenna2 = useRef<THREE.InstancedMesh>(null);
  const meshMandible1 = useRef<THREE.InstancedMesh>(null); // Soldiers only
  const meshMandible2 = useRef<THREE.InstancedMesh>(null); // Soldiers only
  const meshCarriedFood = useRef<THREE.InstancedMesh>(null); // Carried Food
  
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(() => {
    const ants = engine.getActiveSector().ants;
    const count = Math.min(ants.length, MAX_INSTANCES);

    if (meshRear.current) meshRear.current.count = count;
    if (meshMid.current) meshMid.current.count = count;
    if (meshHead.current) meshHead.current.count = count;
    if (meshAntenna1.current) meshAntenna1.current.count = count;
    if (meshAntenna2.current) meshAntenna2.current.count = count;
    if (meshMandible1.current) meshMandible1.current.count = count;
    if (meshMandible2.current) meshMandible2.current.count = count;
    if (meshCarriedFood.current) meshCarriedFood.current.count = count;

    for (let i = 0; i < count; i++) {
        const ant = ants[i];
        const scale = ant.caste === AntCaste.SOLDIER ? SIZE_SOLDIER : SIZE_WORKER;
        const color = ant.colony === Colony.PLAYER ? COLOR_PLAYER : COLOR_ENEMY;

        // Base transform for the whole ant
        dummy.position.set(ant.position.x, 0, ant.position.z);
        dummy.rotation.set(0, -ant.rotation, 0);
        dummy.scale.set(scale, scale, scale);
        
        // Add "breathing" animation
        const time = Date.now() / 100;
        dummy.position.y = Math.abs(Math.sin(time + i)) * 0.05;
        
        dummy.updateMatrix();

        // Update Matrices for all parts
        meshRear.current?.setMatrixAt(i, dummy.matrix);
        meshMid.current?.setMatrixAt(i, dummy.matrix);
        meshHead.current?.setMatrixAt(i, dummy.matrix);
        meshAntenna1.current?.setMatrixAt(i, dummy.matrix);
        meshAntenna2.current?.setMatrixAt(i, dummy.matrix);
        
        // Soldier Mandibles: Scale to 0 if not a soldier to hide them
        if (ant.caste === AntCaste.SOLDIER) {
             meshMandible1.current?.setMatrixAt(i, dummy.matrix);
             meshMandible2.current?.setMatrixAt(i, dummy.matrix);
        } else {
             // Hack: Scale to 0
             const tempScale = dummy.scale.clone();
             dummy.scale.set(0,0,0);
             dummy.updateMatrix();
             meshMandible1.current?.setMatrixAt(i, dummy.matrix);
             meshMandible2.current?.setMatrixAt(i, dummy.matrix);
             dummy.scale.copy(tempScale); // Restore
        }

        // CARRIED FOOD
        if (ant.carryingFood) {
             // Offset to Front (Head is approx 0.4 forward in local space scaled)
             // dummy.matrix is already set to ant transform. 
             // We can manipulate dummy further or use a separate transform?
             // Since we already called setMatrixAt for others, modifying dummy now is safe as long as we reset it next loop.
             
             // Move up and forward relative to ant
             dummy.translateY(0.4); 
             dummy.translateX(0.4); // Assuming +X is forward based on mandibles
             dummy.scale.set(0.4 * scale, 0.4 * scale, 0.4 * scale);
             dummy.updateMatrix();
             
             meshCarriedFood.current?.setMatrixAt(i, dummy.matrix);
             meshCarriedFood.current?.setColorAt(i, COLOR_FOOD);
        } else {
             const tempScale = dummy.scale.clone();
             dummy.scale.set(0,0,0);
             dummy.updateMatrix();
             meshCarriedFood.current?.setMatrixAt(i, dummy.matrix);
        }

        // Update Colors
        meshRear.current?.setColorAt(i, color);
        meshMid.current?.setColorAt(i, color);
        meshHead.current?.setColorAt(i, color);
        meshAntenna1.current?.setColorAt(i, color);
        meshAntenna2.current?.setColorAt(i, color);
        meshMandible1.current?.setColorAt(i, color);
        meshMandible2.current?.setColorAt(i, color);
    }

    // Mark for update
    [meshRear, meshMid, meshHead, meshAntenna1, meshAntenna2, meshMandible1, meshMandible2, meshCarriedFood].forEach(ref => {
        if (ref.current) {
            ref.current.instanceMatrix.needsUpdate = true;
            if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
        }
    });
  });

  return (
    <group>
        {/* REAR (Abdomen) */}
        <instancedMesh ref={meshRear} args={[undefined, undefined, MAX_INSTANCES]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshStandardMaterial roughness={0.6} />
            {/* Offset geometry to local position */}
            <primitive object={new THREE.SphereGeometry(0.12, 8, 8).translate(0.25, 0.15, 0)} attach="geometry" />
        </instancedMesh>

        {/* MID (Thorax) */}
        <instancedMesh ref={meshMid} args={[undefined, undefined, MAX_INSTANCES]}>
            <meshStandardMaterial roughness={0.6} />
            <primitive object={new THREE.SphereGeometry(0.1, 8, 8).translate(0, 0.15, 0)} attach="geometry" />
        </instancedMesh>

        {/* HEAD */}
        <instancedMesh ref={meshHead} args={[undefined, undefined, MAX_INSTANCES]}>
            <meshStandardMaterial roughness={0.6} />
            <primitive object={new THREE.SphereGeometry(0.18, 8, 8).scale(1.2, 1, 1).translate(-0.25, 0.2, 0)} attach="geometry" />
        </instancedMesh>

        {/* ANTENNA 1 */}
        <instancedMesh ref={meshAntenna1} args={[undefined, undefined, MAX_INSTANCES]}>
            <meshStandardMaterial />
            <primitive object={new THREE.BoxGeometry(0.6, 0.02, 0.02).rotateZ(Math.PI/4).translate(0, 0.1, 0)} attach="geometry" />
        </instancedMesh>

        {/* ANTENNA 2 */}
        <instancedMesh ref={meshAntenna2} args={[undefined, undefined, MAX_INSTANCES]}>
            <meshStandardMaterial />
            <primitive object={new THREE.BoxGeometry(0.6, 0.02, 0.02).rotateZ(Math.PI/4).rotateX(Math.PI/4).translate(0, 0.1, 0)} attach="geometry" />
        </instancedMesh>

        {/* MANDIBLE 1 (Soldier) */}
        <instancedMesh ref={meshMandible1} args={[undefined, undefined, MAX_INSTANCES]}>
            <meshStandardMaterial color="#111" />
            <primitive object={new THREE.ConeGeometry(0.03, 0.15, 6).rotateY(0.5).translate(0.35, 0.15, 0.05)} attach="geometry" />
        </instancedMesh>

        {/* MANDIBLE 2 (Soldier) */}
        <instancedMesh ref={meshMandible2} args={[undefined, undefined, MAX_INSTANCES]}>
             <meshStandardMaterial color="#111" />
             <primitive object={new THREE.ConeGeometry(0.03, 0.15, 6).rotateY(-0.5).translate(0.35, 0.15, -0.05)} attach="geometry" />
        </instancedMesh>

        {/* CARRIED FOOD */}
        <instancedMesh ref={meshCarriedFood} args={[undefined, undefined, MAX_INSTANCES]}>
             <dodecahedronGeometry args={[0.2, 0]} />
             <meshStandardMaterial color="#4ade80" />
        </instancedMesh>
    </group>
  );
};

const InstancedFood: React.FC<{ engine: SimulationEngine }> = ({ engine }) => {
    const meshRef = useRef<THREE.InstancedMesh>(null);
    const dummy = useMemo(() => new THREE.Object3D(), []);

    useFrame(() => {
        const foods = engine.getActiveSector().foods;
        const count = Math.min(foods.length, MAX_INSTANCES);
        if (meshRef.current) meshRef.current.count = count;

        for (let i = 0; i < count; i++) {
            const food = foods[i];
            const scale = 0.4 + (food.amount / 10) * 0.6;
            
            dummy.position.set(food.position.x, 0.2 * scale, food.position.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(scale, scale, scale);
            dummy.updateMatrix();

            meshRef.current?.setMatrixAt(i, dummy.matrix);
            // Food is always green
            meshRef.current?.setColorAt(i, COLOR_FOOD);
        }

        if (meshRef.current) {
            meshRef.current.instanceMatrix.needsUpdate = true;
            if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
        }
    });

    return (
        <instancedMesh ref={meshRef} args={[undefined, undefined, MAX_INSTANCES]} castShadow receiveShadow>
            <dodecahedronGeometry args={[0.2, 0]} />
            <meshStandardMaterial color="#4ade80" emissive="#166534" emissiveIntensity={0.2} roughness={0.3} />
        </instancedMesh>
    );
};

const InstancedPheromones: React.FC<{ engine: SimulationEngine }> = ({ engine }) => {
    const meshRef = useRef<THREE.InstancedMesh>(null);
    const dummy = useMemo(() => new THREE.Object3D(), []);
    const tempColor = useMemo(() => new THREE.Color(), []);

    useFrame(() => {
        const pheromones = engine.getActiveSector().pheromones;
        const count = Math.min(pheromones.length, 2000); // Higher cap for pheromones
        if (meshRef.current) meshRef.current.count = count;

        for (let i = 0; i < count; i++) {
            const p = pheromones[i];
            
            dummy.position.set(p.position.x, 0.05, p.position.z);
            dummy.rotation.set(-Math.PI/2, 0, 0);
            dummy.scale.set(1,1,1);
            dummy.updateMatrix();

            meshRef.current?.setMatrixAt(i, dummy.matrix);

            // Color Logic
            if (p.type === 'PLAYER_MARKER') {
                tempColor.set("#3b82f6");
            } else if (p.type === 'TO_HOME') {
                tempColor.set("#e5e7eb");
            } else {
                tempColor.set("#ef4444"); // TO_FOOD
            }

            // Simple opacity simulation via color mixing with black/bg (since InstancedMesh standard material doesn't support per-instance alpha easily without custom shader)
            // We'll keep it simple: solid colors but scale down size for weak pheromones
            const scale = Math.min(1, p.strength);
            dummy.scale.set(scale, scale, scale);
            dummy.updateMatrix();
            meshRef.current?.setMatrixAt(i, dummy.matrix);

            meshRef.current?.setColorAt(i, tempColor);
        }

        if (meshRef.current) {
            meshRef.current.instanceMatrix.needsUpdate = true;
            if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
        }
    });

    // Using basic plane for pheromones
    return (
        <instancedMesh ref={meshRef} args={[undefined, undefined, 2000]}>
            <planeGeometry args={[0.3, 0.3]} />
            <meshBasicMaterial transparent opacity={0.6} depthWrite={false} />
        </instancedMesh>
    );
}


// --- SCENE & TERRAIN ---

const NestEntrance = ({ position, color, visible }: { position: [number, number, number], color: string, visible: boolean }) => {
    if (!visible) return null;
    return (
        <group position={position}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <ringGeometry args={[0, 1.5, 32]} />
                <meshStandardMaterial color="#1c1917" />
            </mesh>
            <mesh position={[0, 0.2, 0]}>
                 <cylinderGeometry args={[1.6, 2, 0.4, 16]} />
                 <meshStandardMaterial color={color} opacity={0.5} transparent />
            </mesh>
        </group>
    );
}

interface TerrainProps {
    onInteract: (point: THREE.Vector3) => void;
    commandMode: boolean;
}

const Terrain: React.FC<TerrainProps> = ({ onInteract, commandMode }) => {
    const [hoverPoint, setHoverPoint] = useState<THREE.Vector3 | null>(null);

    return (
      <group>
        <mesh 
          rotation={[-Math.PI / 2, 0, 0]} 
          position={[0, 0, 0]} 
          receiveShadow
          onPointerMove={(e) => {
              if (commandMode) {
                  e.stopPropagation();
                  setHoverPoint(e.point);
              }
          }}
          onPointerOut={() => setHoverPoint(null)}
          onPointerDown={(e) => {
              if (!commandMode) return;
              e.stopPropagation();
              onInteract(e.point);
          }}
        >
          <planeGeometry args={[100, 100]} />
          <meshStandardMaterial color="#C2A278" roughness={1} /> 
          <gridHelper args={[100, 50, 0x8b7355, 0x8b7355]} position={[0, 0.01, 0]} rotation={[Math.PI/2, 0, 0]} />
        </mesh>
        
        {commandMode && hoverPoint && (
             <mesh position={[hoverPoint.x, hoverPoint.y + 0.05, hoverPoint.z]} rotation={[-Math.PI/2, 0, 0]}>
                 <ringGeometry args={[0.5, 0.6, 16]} />
                 <meshBasicMaterial color="cyan" />
            </mesh>
        )}
      </group>
    );
};

// --- PHYSICS CONTROLLER ---

const PhysicsLoop: React.FC<{ engine: SimulationEngine }> = ({ engine }) => {
    useFrame(() => {
        engine.update();
    });
    return null;
}

// --- MAIN CANVAS ---

interface GameCanvasProps {
  engine: SimulationEngine;
  commandMode: boolean;
}

const GameCanvas: React.FC<GameCanvasProps> = ({ engine, commandMode }) => {
  const activeSector = engine.getActiveSector();
  const coords = engine.currentSectorCoords;

  const showPlayerNest = coords.x === 0 && coords.y === 0;
  const showEnemyNest = coords.x === 2 && coords.y === 2;

  const handleInteract = (point: THREE.Vector3) => {
      engine.spawnPlayerPheromone({ x: point.x, y: point.y, z: point.z });
  };

  return (
    <Canvas shadows camera={{ position: [10, 25, 20], fov: 45 }}>
      {/* Physics Loop drives the Engine Update synchronized with Frames */}
      <PhysicsLoop engine={engine} />

      <Sky sunPosition={[10, 20, 10]} turbidity={0.5} rayleigh={0.5} />
      <ambientLight intensity={0.4} />
      <directionalLight 
        position={[10, 20, 10]} 
        intensity={1.5} 
        castShadow 
        shadow-mapSize={[2048, 2048]}
      >
        <orthographicCamera attach="shadow-camera" args={[-30, 30, 30, -30]} />
      </directionalLight>
      
      <Terrain onInteract={handleInteract} commandMode={commandMode} />
      
      <NestEntrance position={[-15, 0.05, -15]} color="#000000" visible={showPlayerNest} />
      <NestEntrance position={[15, 0.05, 15]} color="#991b1b" visible={showEnemyNest} />

      <InstancedAnts engine={engine} />
      <InstancedFood engine={engine} />
      <InstancedPheromones engine={engine} />

      <OrbitControls 
        maxPolarAngle={Math.PI / 2.2} 
        minDistance={5} 
        maxDistance={60} 
        target={[0,0,0]} 
        enablePan={!commandMode} 
      />
    </Canvas>
  );
};

export default GameCanvas;