import { useMemo } from 'react';
import * as THREE from 'three';

/**
 * Stylized low-poly pawn figure built from primitive geometries.
 * Segments: base, legs, waist, torso, neck, head.
 */
export function NPCFigure({ color = '#386fa4', selected = false }) {
  const { bodyColor, headColor, lowerColor, emissive } = useMemo(() => {
    const base = new THREE.Color(color);
    const white = new THREE.Color('#ffffff');
    const black = new THREE.Color('#000000');
    return {
      bodyColor: color,
      headColor: '#' + base.clone().lerp(white, 0.7).getHexString(),
      lowerColor: '#' + base.clone().lerp(black, 0.2).getHexString(),
      emissive: selected ? '#5cb8ff' : '#000000',
    };
  }, [color, selected]);

  const emissiveIntensity = selected ? 0.3 : 0;

  return (
    <group>
      {/* Base pedestal */}
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.38, 0.42, 0.24, 8]} />
        <meshStandardMaterial
          color={lowerColor} roughness={0.7} metalness={0.05}
          flatShading emissive={emissive} emissiveIntensity={emissiveIntensity}
        />
      </mesh>

      {/* Legs */}
      <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.22, 0.32, 0.56, 8]} />
        <meshStandardMaterial
          color={lowerColor} roughness={0.7} metalness={0.05}
          flatShading emissive={emissive} emissiveIntensity={emissiveIntensity}
        />
      </mesh>

      {/* Waist */}
      <mesh position={[0, 0.88, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.28, 0.22, 0.16, 8]} />
        <meshStandardMaterial
          color={bodyColor} roughness={0.6} metalness={0.1}
          flatShading emissive={emissive} emissiveIntensity={emissiveIntensity}
        />
      </mesh>

      {/* Torso */}
      <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.3, 0.48, 8]} />
        <meshStandardMaterial
          color={bodyColor} roughness={0.6} metalness={0.1}
          flatShading emissive={emissive} emissiveIntensity={emissiveIntensity}
        />
      </mesh>

      {/* Neck */}
      <mesh position={[0, 1.52, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.12, 0.16, 0.16, 8]} />
        <meshStandardMaterial
          color={headColor} roughness={0.5} metalness={0.05}
          flatShading emissive={emissive} emissiveIntensity={emissiveIntensity}
        />
      </mesh>

      {/* Head */}
      <mesh position={[0, 1.8, 0]} castShadow receiveShadow>
        <sphereGeometry args={[0.22, 8, 6]} />
        <meshStandardMaterial
          color={headColor} roughness={0.5} metalness={0.05}
          flatShading emissive={emissive} emissiveIntensity={emissiveIntensity}
        />
      </mesh>
    </group>
  );
}
