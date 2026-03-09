import { Suspense, useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, TransformControls, Html } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../store/useStore';
import { registerDemoRef, setEffectiveSelectedId, isDemoModified, getDemoTransitions, clearDemoTransition } from '../services/sceneRegistry';
import { NPCFigure } from './NPCFigure';
import { BubblePrompt } from './BubblePrompt';
import { CharacterController } from './CharacterController';

function DemoObjects({ selectedId, onSelect, targetMap, onRegisterTargets }) {
  const platformRef = useRef();
  const cubeRef = useRef();
  const sphereRef = useRef();
  const torusRef = useRef();

  const animations = useStore((s) => s.animations);
  const hiddenDemoIds = useStore((s) => s.hiddenDemoIds);
  const demoRotOffsets = useRef({
    'demo-platform': { x: 0, y: 0, z: 0 },
    'demo-cube': { x: 0, y: 0, z: 0 },
    'demo-sphere': { x: 0, y: 0, z: 0 },
    'demo-torus': { x: 0, y: 0, z: 0 },
  });
  const demoBasePos = useRef({
    'demo-platform': new THREE.Vector3(0, 0.15, 0),
    'demo-cube': new THREE.Vector3(-2, 1.3, 0),
    'demo-sphere': new THREE.Vector3(2, 1.5, 0.5),
    'demo-torus': new THREE.Vector3(0, 1.8, -2),
  });

  useEffect(() => {
    const targets = {
      'demo-platform': platformRef.current,
      'demo-cube': cubeRef.current,
      'demo-sphere': sphereRef.current,
      'demo-torus': torusRef.current,
    };
    targetMap.current = targets;
    onRegisterTargets?.(targets);

    Object.entries(targets).forEach(([id, ref]) => registerDemoRef(id, ref));
    return () => Object.keys(targets).forEach((id) => registerDemoRef(id, null));
  }, [targetMap, onRegisterTargets]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const lerpSpeed = 1 - Math.pow(0.05, delta);

    const demoRefs = {
      'demo-platform': platformRef,
      'demo-cube': cubeRef,
      'demo-sphere': sphereRef,
      'demo-torus': torusRef,
    };

    // Default idle animations (skip if custom animations exist or object is modified)
    if (cubeRef.current && selectedId !== 'demo-cube' && !isDemoModified('demo-cube') && !animations['demo-cube'])
      cubeRef.current.rotation.y = t * 0.3;
    if (sphereRef.current && selectedId !== 'demo-sphere' && !isDemoModified('demo-sphere') && !animations['demo-sphere'])
      sphereRef.current.position.y = 1.5 + Math.sin(t * 0.8) * 0.15;
    if (torusRef.current && selectedId !== 'demo-torus' && !isDemoModified('demo-torus') && !animations['demo-torus'])
      torusRef.current.rotation.z = t * 0.4;

    // Smooth transitions for demo objects (Option A)
    const transitions = getDemoTransitions();
    for (const [id, targets] of Object.entries(transitions)) {
      const ref = demoRefs[id]?.current;
      if (!ref) continue;
      let done = true;
      if (targets.position) {
        demoBasePos.current[id]?.copy(targets.position);
        ref.position.lerp(targets.position, lerpSpeed);
        if (ref.position.distanceToSquared(targets.position) < 0.0001) {
          ref.position.copy(targets.position);
        } else {
          done = false;
        }
      }
      if (targets.scale) {
        ref.scale.lerp(targets.scale, lerpSpeed);
        if (ref.scale.distanceToSquared(targets.scale) < 0.0001) {
          ref.scale.copy(targets.scale);
        } else {
          done = false;
        }
      }
      if (done) clearDemoTransition(id);
    }

    // Custom persistent animations for demo objects (Option B)
    for (const id of Object.keys(demoRefs)) {
      const anims = animations[id];
      if (!anims?.length) continue;
      const ref = demoRefs[id]?.current;
      if (!ref) continue;
      if (transitions[id]) continue;
      const offsets = demoRotOffsets.current[id];
      const base = demoBasePos.current[id];

      for (const anim of anims) {
        switch (anim.type) {
          case 'rotate':
            offsets[anim.axis || 'y'] += (anim.speed || 1) * delta;
            ref.rotation[anim.axis || 'y'] = offsets[anim.axis || 'y'];
            break;
          case 'bob':
            ref.position.y = (base?.y ?? ref.position.y) + Math.sin(t * (anim.speed || 1) * Math.PI * 2) * (anim.amplitude || 0.3);
            break;
          case 'pulse': {
            const f = 1 + Math.sin(t * (anim.speed || 1) * Math.PI * 2) * (anim.amount || 0.2);
            ref.scale.setScalar(f);
            break;
          }
          case 'sway':
            ref.rotation[anim.axis || 'z'] = Math.sin(t * (anim.speed || 1) * Math.PI * 2) * (anim.angle || 0.15);
            break;
        }
      }
    }
  });

  const handleClick = useCallback((e, id) => {
    e.stopPropagation();
    onSelect?.(id);
  }, [onSelect]);

  const handlePointerOver = useCallback((e) => {
    e.stopPropagation();
    document.body.style.cursor = 'pointer';
  }, []);

  const handlePointerOut = useCallback(() => {
    document.body.style.cursor = 'default';
  }, []);

  return (
    <>
      {!hiddenDemoIds.has('demo-platform') && (
        <mesh ref={platformRef} position={[0, 0.15, 0]} castShadow receiveShadow
          onClick={(e) => handleClick(e, 'demo-platform')}
          onPointerOver={handlePointerOver} onPointerOut={handlePointerOut}
        >
          <boxGeometry args={[8, 0.3, 8]} />
          <meshStandardMaterial color={0xd4a96a} roughness={0.8} metalness={0} />
        </mesh>
      )}

      {!hiddenDemoIds.has('demo-cube') && (
        <mesh ref={cubeRef} position={[-2, 1.3, 0]} castShadow receiveShadow
          onClick={(e) => handleClick(e, 'demo-cube')}
          onPointerOver={handlePointerOver} onPointerOut={handlePointerOut}
        >
          <boxGeometry args={[2, 2, 2]} />
          <meshStandardMaterial color={0xe8845a} roughness={0.5} metalness={0} />
        </mesh>
      )}

      {!hiddenDemoIds.has('demo-sphere') && (
        <mesh ref={sphereRef} position={[2, 1.5, 0.5]} castShadow receiveShadow
          onClick={(e) => handleClick(e, 'demo-sphere')}
          onPointerOver={handlePointerOver} onPointerOut={handlePointerOut}
        >
          <sphereGeometry args={[1.2, 32, 32]} />
          <meshStandardMaterial color={0x6aaa7a} roughness={0.5} metalness={0} />
        </mesh>
      )}

      {!hiddenDemoIds.has('demo-torus') && (
        <mesh ref={torusRef} position={[0, 1.8, -2]} rotation={[Math.PI / 4, 0, 0]} castShadow receiveShadow
          onClick={(e) => handleClick(e, 'demo-torus')}
          onPointerOver={handlePointerOver} onPointerOut={handlePointerOut}
        >
          <torusGeometry args={[0.9, 0.3, 16, 48]} />
          <meshStandardMaterial color={0x7aaccc} roughness={0.4} metalness={0.1} />
        </mesh>
      )}
    </>
  );
}

function SelectionBox({ target }) {
  const helper = useMemo(() => {
    if (!target) return null;
    return new THREE.BoxHelper(target, new THREE.Color(0x4fc3f7));
  }, [target]);

  useFrame(() => helper?.update());

  useEffect(() => {
    return () => helper?.dispose();
  }, [helper]);

  if (!helper) return null;
  return <primitive object={helper} />;
}

function SceneObject({ obj, onSelect }) {
  const handleClick = useCallback((e) => {
    e.stopPropagation();
    onSelect();
  }, [onSelect]);

  const handlePointerOver = useCallback((e) => {
    e.stopPropagation();
    document.body.style.cursor = 'pointer';
  }, []);

  const handlePointerOut = useCallback(() => {
    document.body.style.cursor = 'default';
  }, []);

  return (
    <group
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {obj.billboardVisible && obj.billboard && (
        <primitive object={obj.billboard} />
      )}
      {obj.meshVisible && obj.mesh && (
        <primitive object={obj.mesh} />
      )}
    </group>
  );
}

function SceneTicker({ onTick }) {
  useFrame(({ clock }, delta) => {
    if (onTick) onTick(delta, clock.getElapsedTime());
  });
  return null;
}

function SceneBindings({ onBind }) {
  const { scene, camera } = useThree();
  const bound = useRef(false);
  if (!bound.current && onBind) {
    onBind(scene, camera);
    bound.current = true;
  }
  return null;
}

function SceneSettingsApplier({ settings }) {
  const { scene } = useThree();

  useEffect(() => {
    scene.background = new THREE.Color(settings.backgroundColor);
    if (scene.fog) {
      scene.fog.color.set(settings.backgroundColor);
      scene.fog.density = settings.fogDensity;
    } else {
      scene.fog = new THREE.FogExp2(settings.backgroundColor, settings.fogDensity);
    }
  }, [scene, settings.backgroundColor, settings.fogDensity]);

  return null;
}

function PrimitiveGeometry({ geometry }) {
  switch (geometry) {
    case 'sphere': return <sphereGeometry args={[0.5, 32, 32]} />;
    case 'cylinder': return <cylinderGeometry args={[0.5, 0.5, 1, 32]} />;
    case 'cone': return <coneGeometry args={[0.5, 1, 32]} />;
    default: return <boxGeometry args={[1, 1, 1]} />;
  }
}

function PrimitiveObject({ obj, selected, onSelect, onDoubleClick, onRegisterRef }) {
  const groupRef = useRef();
  const meshRef = useRef();
  const currentPos = useRef(new THREE.Vector3());
  const currentScale = useRef(new THREE.Vector3());
  const rotOffset = useRef({ x: 0, y: 0, z: 0 });
  const isInit = useRef(false);
  const _tv = useRef(new THREE.Vector3());

  const objAnimations = useStore((s) => s.animations[obj.id]);
  const interactionMode = useStore((s) => s.interactionMode);

  useEffect(() => {
    rotOffset.current = { x: 0, y: 0, z: 0 };
  }, [objAnimations]);

  useEffect(() => {
    if (groupRef.current && onRegisterRef) {
      onRegisterRef(obj.id, groupRef.current);
    }
    return () => onRegisterRef?.(obj.id, null);
  }, [obj.id, onRegisterRef]);

  const yOffset = 0.5;

  useFrame(({ clock }, delta) => {
    if (!groupRef.current) return;

    if (selected && interactionMode === 'transform') {
      currentPos.current.copy(groupRef.current.position);
      currentScale.current.copy(groupRef.current.scale);
      return;
    }

    const t = clock.getElapsedTime();

    _tv.current.set(obj.position[0], obj.position[1] + yOffset, obj.position[2]);
    if (!isInit.current) {
      currentPos.current.copy(_tv.current);
      currentScale.current.set(...obj.scale);
      isInit.current = true;
    }

    const lerpSpeed = 1 - Math.pow(0.05, delta);
    currentPos.current.lerp(_tv.current, lerpSpeed);
    _tv.current.set(...obj.scale);
    currentScale.current.lerp(_tv.current, lerpSpeed);

    groupRef.current.position.copy(currentPos.current);
    groupRef.current.scale.copy(currentScale.current);
    groupRef.current.rotation.set(...(obj.rotation || [0, 0, 0]));

    if (objAnimations && objAnimations.length > 0) {
      for (const anim of objAnimations) {
        switch (anim.type) {
          case 'rotate':
            rotOffset.current[anim.axis || 'y'] += (anim.speed || 1) * delta;
            break;
          case 'bob':
            groupRef.current.position.y += Math.sin(t * (anim.speed || 1) * Math.PI * 2) * (anim.amplitude || 0.3);
            break;
          case 'pulse': {
            const f = 1 + Math.sin(t * (anim.speed || 1) * Math.PI * 2) * (anim.amount || 0.2);
            groupRef.current.scale.multiplyScalar(f);
            break;
          }
          case 'sway':
            groupRef.current.rotation[anim.axis || 'z'] += Math.sin(t * (anim.speed || 1) * Math.PI * 2) * (anim.angle || 0.15);
            break;
        }
      }
      groupRef.current.rotation.x += rotOffset.current.x;
      groupRef.current.rotation.y += rotOffset.current.y;
      groupRef.current.rotation.z += rotOffset.current.z;
    }
  });

  const handleClick = useCallback((e) => {
    e.stopPropagation();
    onSelect(obj.id);
  }, [obj.id, onSelect]);

  const handleDoubleClick = useCallback((e) => {
    e.stopPropagation();
    onDoubleClick?.(obj.id);
  }, [obj.id, onDoubleClick]);

  const handlePointerOver = useCallback((e) => {
    e.stopPropagation();
    document.body.style.cursor = 'pointer';
  }, []);

  const handlePointerOut = useCallback(() => {
    document.body.style.cursor = 'default';
  }, []);

  const pos = [obj.position[0], obj.position[1] + yOffset, obj.position[2]];

  return (
    <group
      ref={groupRef}
      position={pos}
      rotation={obj.rotation}
      scale={obj.scale}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {obj.type === 'npc' ? (
        <NPCFigure color={obj.color} selected={selected} />
      ) : (
        <mesh ref={meshRef} castShadow receiveShadow>
          <PrimitiveGeometry geometry={obj.geometry} />
          <meshStandardMaterial
            color={obj.color}
            roughness={0.6}
            metalness={0.1}
            emissive={selected ? '#5cb8ff' : '#000000'}
            emissiveIntensity={selected ? 0.3 : 0}
          />
        </mesh>
      )}

      {selected && obj.type !== 'npc' && meshRef.current && (
        <mesh>
          <PrimitiveGeometry geometry={obj.geometry} />
          <meshBasicMaterial color="#5cb8ff" wireframe transparent opacity={0.3} />
        </mesh>
      )}
    </group>
  );
}

function GroupContainer({ group, children, groupSelected, onRegisterRef }) {
  const groupRef = useRef();
  const rotOffset = useRef({ x: 0, y: 0, z: 0 });
  const groupAnimations = useStore((s) => s.animations[group.id]);
  const interactionMode = useStore((s) => s.interactionMode);

  useEffect(() => {
    rotOffset.current = { x: 0, y: 0, z: 0 };
  }, [groupAnimations]);

  useEffect(() => {
    if (groupRef.current && onRegisterRef) {
      onRegisterRef(group.id, groupRef.current);
    }
    return () => onRegisterRef?.(group.id, null);
  }, [group.id, onRegisterRef]);

  useFrame(({ clock }, delta) => {
    if (!groupRef.current) return;

    if (groupSelected && interactionMode === 'transform') return;

    const t = clock.getElapsedTime();

    groupRef.current.position.set(...group.position);
    groupRef.current.rotation.set(...(group.rotation || [0, 0, 0]));
    groupRef.current.scale.set(...(group.scale || [1, 1, 1]));

    if (groupAnimations && groupAnimations.length > 0) {
      for (const anim of groupAnimations) {
        switch (anim.type) {
          case 'rotate':
            rotOffset.current[anim.axis || 'y'] += (anim.speed || 1) * delta;
            break;
          case 'bob':
            groupRef.current.position.y += Math.sin(t * (anim.speed || 1) * Math.PI * 2) * (anim.amplitude || 0.3);
            break;
          case 'pulse': {
            const f = 1 + Math.sin(t * (anim.speed || 1) * Math.PI * 2) * (anim.amount || 0.2);
            groupRef.current.scale.multiplyScalar(f);
            break;
          }
          case 'sway':
            groupRef.current.rotation[anim.axis || 'z'] += Math.sin(t * (anim.speed || 1) * Math.PI * 2) * (anim.angle || 0.15);
            break;
        }
      }
      groupRef.current.rotation.x += rotOffset.current.x;
      groupRef.current.rotation.y += rotOffset.current.y;
      groupRef.current.rotation.z += rotOffset.current.z;
    }
  });

  return (
    <group
      ref={groupRef}
      position={group.position}
      rotation={group.rotation}
      scale={group.scale}
    >
      {children}
      {groupSelected && groupRef.current && (
        <SelectionBox target={groupRef.current} />
      )}
    </group>
  );
}

const DEMO_OBJECT_DATA = {
  'demo-platform': { id: 'demo-platform', name: 'Platform', type: 'primitive', geometry: 'box' },
  'demo-cube': { id: 'demo-cube', name: 'Cube', type: 'primitive', geometry: 'box' },
  'demo-sphere': { id: 'demo-sphere', name: 'Sphere', type: 'primitive', geometry: 'sphere' },
  'demo-torus': { id: 'demo-torus', name: 'Torus', type: 'primitive', geometry: 'torus' },
};

function PrimitiveObjects({ onSelectPrimitive, onDoubleClickPrimitive, primitiveTargetMap, groupTargetMap }) {
  const objects = useStore((s) => s.objects);
  const groups = useStore((s) => s.groups);
  const selectedPrimitiveId = useStore((s) => s.selectedPrimitiveId);
  const selectedGroupId = useStore((s) => s.selectedGroupId);
  const insideGroupId = useStore((s) => s.insideGroupId);

  const handleRegisterRef = useCallback((id, ref) => {
    if (ref) {
      primitiveTargetMap.current[id] = ref;
    } else {
      delete primitiveTargetMap.current[id];
    }
  }, [primitiveTargetMap]);

  const handleRegisterGroupRef = useCallback((id, ref) => {
    if (ref) {
      groupTargetMap.current[id] = ref;
    } else {
      delete groupTargetMap.current[id];
    }
  }, [groupTargetMap]);

  const ungrouped = objects.filter((o) => !o.groupId);
  const groupIds = Object.keys(groups);

  return (
    <>
      {ungrouped.map((obj) => (
        <PrimitiveObject
          key={obj.id}
          obj={obj}
          selected={obj.id === selectedPrimitiveId}
          onSelect={onSelectPrimitive}
          onDoubleClick={onDoubleClickPrimitive}
          onRegisterRef={handleRegisterRef}
        />
      ))}

      {groupIds.map((gid) => {
        const group = groups[gid];
        const memberObjects = objects.filter((o) => o.groupId === gid);
        const isGroupSelected = selectedGroupId === gid;
        const isInsideGroup = insideGroupId === gid;

        return (
          <GroupContainer
            key={gid}
            group={group}
            groupSelected={isGroupSelected}
            onRegisterRef={handleRegisterGroupRef}
          >
            {memberObjects.map((obj) => (
              <PrimitiveObject
                key={obj.id}
                obj={obj}
                selected={isInsideGroup && obj.id === selectedPrimitiveId}
                onSelect={onSelectPrimitive}
                onDoubleClick={onDoubleClickPrimitive}
                onRegisterRef={handleRegisterRef}
              />
            ))}
          </GroupContainer>
        );
      })}
    </>
  );
}

function SceneContent({ sceneObjects, drawMode, onTick, onSceneBind, sceneSettings }) {
  const controlsRef = useRef();
  const targetMapRef = useRef({});
  const primitiveTargetMapRef = useRef({});
  const groupTargetMapRef = useRef({});
  const [transformMode, setTransformMode] = useState('translate');

  const interactionMode = useStore((s) => s.interactionMode);
  const selectedPrimitiveId = useStore((s) => s.selectedPrimitiveId);
  const selectedGroupId = useStore((s) => s.selectedGroupId);
  const insideGroupId = useStore((s) => s.insideGroupId);
  const primitiveObjects = useStore((s) => s.objects);
  const groups = useStore((s) => s.groups);
  const characterMode = useStore((s) => s.characterMode);

  const controlsConfig = useMemo(() => ({
    enableDamping: true,
    dampingFactor: 0.05,
    screenSpacePanning: true,
    minDistance: 3,
    maxDistance: 120,
    maxPolarAngle: Math.PI / 2,
    mouseButtons: {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.ROTATE,
    },
  }), []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (useStore.getState().characterMode) return;
      if (e.key === 'g' || e.key === 'G') setTransformMode('translate');
      else if (e.key === 'r' || e.key === 'R') setTransformMode('rotate');
      else if (e.key === 's' || e.key === 'S') setTransformMode('scale');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const sceneSelectedId = sceneObjects?.selectedId;
  const effectiveSelectedId = sceneSelectedId || selectedPrimitiveId || selectedGroupId;

  useEffect(() => {
    setEffectiveSelectedId(effectiveSelectedId);
  }, [effectiveSelectedId]);

  // Resolve the Three.js object to attach TransformControls to
  let selectedTarget = null;
  if (selectedGroupId) {
    selectedTarget = groupTargetMapRef.current[selectedGroupId] || null;
  } else if (effectiveSelectedId) {
    selectedTarget = targetMapRef.current[effectiveSelectedId] || null;
    if (!selectedTarget) {
      const obj = sceneObjects?.getObject(effectiveSelectedId);
      selectedTarget = obj?.mesh || obj?.billboard || null;
    }
    if (!selectedTarget) {
      selectedTarget = primitiveTargetMapRef.current[effectiveSelectedId] || null;
    }
  }

  let bubbleObjectData = null;
  let bubblePosition = null;
  if (effectiveSelectedId && interactionMode === 'edit' && !selectedGroupId) {
    const primObj = primitiveObjects.find((o) => o.id === effectiveSelectedId);
    if (primObj) {
      bubbleObjectData = primObj;
      bubblePosition = primObj.position;
    } else if (DEMO_OBJECT_DATA[effectiveSelectedId]) {
      bubbleObjectData = DEMO_OBJECT_DATA[effectiveSelectedId];
      const target = targetMapRef.current[effectiveSelectedId];
      bubblePosition = target
        ? [target.position.x, target.position.y, target.position.z]
        : [0, 0, 0];
    } else {
      const genObj = sceneObjects?.getObject(effectiveSelectedId);
      if (genObj) {
        const mesh = genObj.mesh || genObj.billboard;
        bubbleObjectData = { id: effectiveSelectedId, name: genObj.prompt || 'Object', type: 'generated' };
        bubblePosition = mesh ? [mesh.position.x, mesh.position.y, mesh.position.z] : [0, 0, 0];
      }
    }
  }

  const handleRegisterTargets = useCallback((targets) => {
    Object.entries(targets).forEach(([id, obj]) => {
      sceneObjects?.registerDemoTarget(id, obj);
    });
  }, [sceneObjects]);

  const handleSelectPrimitive = useCallback((id) => {
    const store = useStore.getState();
    const obj = store.objects.find((o) => o.id === id);

    if (obj?.groupId && store.insideGroupId !== obj.groupId) {
      sceneObjects?.deselectAll();
      store.selectGroup(obj.groupId);
    } else {
      sceneObjects?.deselectAll();
      if (store.selectedPrimitiveId === id) {
        store.deselectPrimitive();
      } else {
        store.selectPrimitive(id);
      }
    }
  }, [sceneObjects]);

  const handleDoubleClickPrimitive = useCallback((id) => {
    const store = useStore.getState();
    const obj = store.objects.find((o) => o.id === id);

    if (obj?.groupId) {
      store.enterGroup(obj.groupId);
      store.selectPrimitive(id);
    }
  }, []);

  const handleSelectSceneObject = useCallback((id) => {
    useStore.getState().deselectPrimitive();
    sceneObjects?.selectObject(id);
  }, [sceneObjects]);

  const showGizmo = interactionMode === 'transform' && selectedTarget;
  const showBubble = interactionMode === 'edit' && bubbleObjectData;

  return (
    <>
      <SceneSettingsApplier settings={sceneSettings} />

      <ambientLight intensity={sceneSettings.ambientIntensity} color={0xfff8f0} />

      <directionalLight
        position={[15, 25, 10]}
        intensity={sceneSettings.directionalIntensity}
        color={0xfffaf0}
        castShadow
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-mapSize-width={4096}
        shadow-mapSize-height={4096}
        shadow-bias={-0.00003}
        shadow-radius={3}
      />

      <directionalLight position={[-10, 8, -15]} intensity={1.2} color={0xffe8d0} />

      {sceneSettings.showGrid && <gridHelper args={[100, 50, 0xc8bfb0, 0xddd6cc]} />}

      <DemoObjects
        selectedId={sceneSelectedId}
        onSelect={handleSelectSceneObject}
        targetMap={targetMapRef}
        onRegisterTargets={handleRegisterTargets}
      />

      {sceneObjects?.objectIds.map((id) => {
        const obj = sceneObjects.getObject(id);
        if (!obj) return null;
        return (
          <SceneObject
            key={id}
            obj={obj}
            onSelect={() => handleSelectSceneObject(id)}
          />
        );
      })}

      <PrimitiveObjects
        onSelectPrimitive={handleSelectPrimitive}
        onDoubleClickPrimitive={handleDoubleClickPrimitive}
        primitiveTargetMap={primitiveTargetMapRef}
        groupTargetMap={groupTargetMapRef}
      />

      {selectedTarget && !selectedGroupId && <SelectionBox target={selectedTarget} />}

      {showGizmo && (
        <TransformControls
          key={selectedGroupId || effectiveSelectedId}
          object={selectedTarget}
          mode={transformMode}
          size={0.75}
          onMouseDown={() => { if (controlsRef.current) controlsRef.current.enabled = false; }}
          onMouseUp={() => {
            if (controlsRef.current) controlsRef.current.enabled = true;
            if (!selectedTarget) return;
            const store = useStore.getState();
            const p = selectedTarget.position;
            const r = selectedTarget.rotation;
            const s = selectedTarget.scale;
            if (store.selectedGroupId) {
              store.updateGroup(store.selectedGroupId, {
                position: [p.x, p.y, p.z],
                rotation: [r.x, r.y, r.z],
                scale: [s.x, s.y, s.z],
              });
            } else if (store.selectedPrimitiveId) {
              store.updateObject(store.selectedPrimitiveId, {
                position: [p.x, p.y - 0.5, p.z],
                rotation: [r.x, r.y, r.z],
                scale: [s.x, s.y, s.z],
              });
            }
          }}
        />
      )}

      {showBubble && (
        <BubblePrompt object={bubbleObjectData} position={bubblePosition} />
      )}

      <CharacterController active={characterMode} />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enabled={!drawMode}
        {...controlsConfig}
      />

      {onTick && <SceneTicker onTick={onTick} />}
      {onSceneBind && <SceneBindings onBind={onSceneBind} />}
    </>
  );
}

export function SceneCanvas({ drawMode = false, onTick, onSceneBind, sceneObjects, onReady }) {
  const sceneSettings = useStore((s) => s.sceneSettings);
  const handlePointerMissed = useCallback(() => {
    const store = useStore.getState();
    sceneObjects?.deselectAll();
    if (store.insideGroupId) {
      store.exitGroup();
    } else {
      store.deselectPrimitive();
    }
    document.body.style.cursor = 'default';
  }, [sceneObjects]);

  return (
    <Canvas
      shadows
      camera={{ position: [18, 12, 18], fov: 60, near: 0.1, far: 1000 }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.2,
      }}
      onCreated={({ gl }) => {
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
        onReady?.();
      }}
      onPointerMissed={handlePointerMissed}
    >
      <Suspense fallback={null}>
        <SceneContent
          sceneObjects={sceneObjects}
          drawMode={drawMode}
          onTick={onTick}
          onSceneBind={onSceneBind}
          sceneSettings={sceneSettings}
        />
      </Suspense>
    </Canvas>
  );
}
