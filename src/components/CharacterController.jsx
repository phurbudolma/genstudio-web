import { useRef, useMemo, useEffect, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { thumbstickState, consumeJump } from '../systems/characterInput';

const MOVE_SPEED = 2.5;
const WALK_ANIM_SPEED = 1.4;
const ACCEL = 6;
const DECEL = 8;
const ROTATION_SPEED = 10;
const JUMP_HEIGHT = 1.8;
const JUMP_DURATION = 0.55;
const GROUND_LERP = 10;
const CAMERA_LERP = 6;
const CAMERA_TRANSITION_SPEED = 4;
const CAMERA_TRANSITION_SNAP = 0.05;
const MIN_GROUND_Y = 0;
const LOOK_HEIGHT = 1.0;
const TARGET_HEIGHT = 2.0;

const BASE = import.meta.env.BASE_URL;
const CHARACTER_PATH = `${BASE}character/panda_idle_with_skin.fbx`;
const ANIM_PATHS = {
  walk: `${BASE}character/panda_walking.fbx`,
  jump: `${BASE}character/panda_jumping.fbx`,
};

function stripAllPositionTracks(clip) {
  const filtered = clip.tracks.filter((t) => !t.name.endsWith('.position'));
  return new THREE.AnimationClip(clip.name, clip.duration, filtered);
}

function useCharacterModel() {
  const [model, setModel] = useState(null);
  const [loading, setLoading] = useState(true);
  const mixerRef = useRef(null);
  const actionsRef = useRef({ idle: null, walk: null, jump: null });
  const currentActionRef = useRef(null);

  useEffect(() => {
    const loader = new FBXLoader();
    let disposed = false;

    console.log('[Character] Loading model from', CHARACTER_PATH);

    loader.load(
      CHARACTER_PATH,
      (fbx) => {
        if (disposed) return;

        // Measure the raw bounding box
        const box = new THREE.Box3().setFromObject(fbx);
        const size = new THREE.Vector3();
        box.getSize(size);
        console.log(
          `[Character] Raw size: ${size.x.toFixed(1)} x ${size.y.toFixed(1)} x ${size.z.toFixed(1)}`,
          `| min: (${box.min.x.toFixed(1)}, ${box.min.y.toFixed(1)}, ${box.min.z.toFixed(1)})`,
          `| max: (${box.max.x.toFixed(1)}, ${box.max.y.toFixed(1)}, ${box.max.z.toFixed(1)})`,
        );

        // Auto-scale so model stands TARGET_HEIGHT tall
        const rawHeight = size.y;
        const autoScale = rawHeight > 0 ? TARGET_HEIGHT / rawHeight : 1;
        fbx.scale.setScalar(autoScale);

        // Recalculate bounding box after scaling
        box.setFromObject(fbx);
        const yOffset = -box.min.y;

        console.log(`[Character] Applied scale=${autoScale.toFixed(6)}, yOffset=${yOffset.toFixed(2)}`);

        // Set up materials — preserve originals but ensure they render
        let meshCount = 0;
        const lightsToRemove = [];
        fbx.traverse((child) => {
          if (child.isMesh) {
            meshCount++;
            child.castShadow = true;
            child.receiveShadow = true;
            child.frustumCulled = false;
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach((mat) => {
              mat.side = THREE.DoubleSide;
              mat.transparent = false;
              mat.opacity = 1;
              mat.depthWrite = true;
              mat.visible = true;
            });
          }
          if (child.isLight) lightsToRemove.push(child);
          if (child.isSkinnedMesh) {
            console.log(`[Character] SkinnedMesh found: ${child.name}, bones: ${child.skeleton?.bones?.length || 0}`);
          }
        });
        lightsToRemove.forEach((l) => l.parent?.remove(l));
        console.log(`[Character] ${meshCount} mesh(es) found, ${fbx.animations?.length || 0} animation(s)`);

        fbx.position.y = yOffset;

        const mixer = new THREE.AnimationMixer(fbx);
        mixerRef.current = mixer;

        // Use embedded idle animation with all position tracks stripped to prevent floating
        if (fbx.animations?.length > 0) {
          const raw = fbx.animations[0];
          const clip = stripAllPositionTracks(raw);
          clip.name = 'idle';
          console.log(`[Character] Idle from embedded: ${raw.tracks.length} tracks → ${clip.tracks.length} (stripped positions)`);
          actionsRef.current.idle = mixer.clipAction(clip);
        }

        // Load panda-specific walk and jump animations
        const loadAnim = (url, name) =>
          new Promise((resolve) => {
            loader.load(
              url,
              (animFbx) => {
                if (disposed) return resolve(null);
                if (animFbx.animations?.length > 0) {
                  let clip = animFbx.animations[0];
                  clip.name = name;
                  clip = stripAllPositionTracks(clip);
                  const action = mixer.clipAction(clip);
                  if (name === 'walk') action.timeScale = WALK_ANIM_SPEED;
                  actionsRef.current[name] = action;
                  console.log(`[Character] Loaded animation: ${name} (${clip.duration.toFixed(2)}s)`);
                  resolve(action);
                } else {
                  console.warn(`[Character] No animations in ${url}`);
                  resolve(null);
                }
              },
              undefined,
              (err) => {
                console.warn(`[Character] Failed to load animation ${name}:`, err);
                resolve(null);
              },
            );
          });

        const animLoads = Object.entries(ANIM_PATHS).map(([name, url]) =>
          loadAnim(url, name),
        );

        Promise.all(animLoads).then(() => {
          if (disposed) return;
          if (actionsRef.current.idle) {
            actionsRef.current.idle.reset().play();
            currentActionRef.current = actionsRef.current.idle;
          }
          setModel(fbx);
          setLoading(false);
          console.log('[Character] Model ready');
        });
      },
      (progress) => {
        if (progress.total > 0) {
          console.log(`[Character] Loading: ${Math.round((progress.loaded / progress.total) * 100)}%`);
        }
      },
      (error) => {
        console.error('[Character] Failed to load model:', error);
        setLoading(false);
      },
    );

    return () => {
      disposed = true;
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
    };
  }, []);

  return { model, loading, mixerRef, actionsRef, currentActionRef };
}

function crossfadeTo(actionsState, currentActionRef, newAction, duration = 0.3) {
  if (!newAction || newAction === currentActionRef.current) return;
  newAction.reset().play();
  if (currentActionRef.current) {
    newAction.crossFadeFrom(currentActionRef.current, duration, true);
  }
  currentActionRef.current = newAction;
}

export function CharacterController({ active = false }) {
  const groupRef = useRef();
  const { scene, camera } = useThree();
  const controlsRef = useRef(null);
  const wasActive = useRef(false);

  const { model, loading, mixerRef, actionsRef, currentActionRef } = useCharacterModel();

  const pos = useRef(new THREE.Vector3(0, 0, 3));
  const rot = useRef(0);
  const isJumping = useRef(false);
  const jumpT = useRef(0);
  const jumpStartY = useRef(0);
  const lastGroundY = useRef(0);
  const spaceDown = useRef(false);
  const animIsJumping = useRef(false);
  const currentSpeed = useRef(0);
  const cameraTransition = useRef({ active: false, goalPos: new THREE.Vector3(), goalTarget: new THREE.Vector3() });

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const _rayOrigin = useMemo(() => new THREE.Vector3(), []);
  const _rayDir = useMemo(() => new THREE.Vector3(0, -1, 0), []);

  const keys = useRef({});

  useEffect(() => {
    if (!active) {
      keys.current = {};
      return;
    }
    const onDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      keys.current[e.code] = true;
      if (e.code === 'Space') e.preventDefault();
    };
    const onUp = (e) => { delete keys.current[e.code]; };
    const onBlur = () => { keys.current = {}; };

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
      keys.current = {};
    };
  }, [active]);

  // When transitioning to inactive, crossfade back to idle
  useEffect(() => {
    if (!active && actionsRef.current.idle) {
      crossfadeTo(actionsRef, currentActionRef, actionsRef.current.idle, 0.3);
    }
  }, [active, actionsRef, currentActionRef]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const controls = state.controls;
    controlsRef.current = controls;
    const dt = Math.min(delta, 0.05);
    const mixer = mixerRef.current;

    // Transition into play mode — set goals and begin smooth damp
    if (active && !wasActive.current && controls) {
      const p = pos.current;
      const ct = cameraTransition.current;
      ct.goalTarget.set(p.x, p.y + LOOK_HEIGHT, p.z);
      ct.goalPos.set(p.x, p.y + 6, p.z + 10);
      ct.active = true;
      controls.minDistance = 4;
      controls.maxDistance = 20;
    }

    // Transition out of play mode
    if (!active && wasActive.current && controls) {
      cameraTransition.current.active = false;
      controls.minDistance = 3;
      controls.maxDistance = 120;
    }
    wasActive.current = active;

    // Animate the camera transition (damp toward goal)
    if (cameraTransition.current.active && controls) {
      const ct = cameraTransition.current;
      const damp = THREE.MathUtils.damp;
      const lambda = CAMERA_TRANSITION_SPEED;

      camera.position.x = damp(camera.position.x, ct.goalPos.x, lambda, dt);
      camera.position.y = damp(camera.position.y, ct.goalPos.y, lambda, dt);
      camera.position.z = damp(camera.position.z, ct.goalPos.z, lambda, dt);

      controls.target.x = damp(controls.target.x, ct.goalTarget.x, lambda, dt);
      controls.target.y = damp(controls.target.y, ct.goalTarget.y, lambda, dt);
      controls.target.z = damp(controls.target.z, ct.goalTarget.z, lambda, dt);

      const dist = camera.position.distanceTo(ct.goalPos)
        + controls.target.distanceTo(ct.goalTarget);
      if (dist < CAMERA_TRANSITION_SNAP) {
        ct.active = false;
      }
    }

    // Always update the mixer so idle plays even in editor
    if (mixer) mixer.update(dt);

    // When not active: ground snap, apply transform, no input
    if (!active) {
      if (!isJumping.current) {
        _rayOrigin.set(pos.current.x, 50, pos.current.z);
        raycaster.set(_rayOrigin, _rayDir);
        const intersects = raycaster.intersectObjects(scene.children, true);
        let groundY = MIN_GROUND_Y;
        for (const hit of intersects) {
          let obj = hit.object;
          let skip = false;
          while (obj) {
            if (obj === groupRef.current) { skip = true; break; }
            obj = obj.parent;
          }
          if (skip) continue;
          if (hit.point.y <= pos.current.y + 0.5) {
            groundY = Math.max(groundY, hit.point.y);
            break;
          }
        }
        lastGroundY.current = groundY;
        pos.current.y += (groundY - pos.current.y) * Math.min(1, GROUND_LERP * dt);
      }
      groupRef.current.position.copy(pos.current);
      groupRef.current.rotation.y = rot.current;
      return;
    }

    // === Active gameplay ===

    const k = keys.current;
    let kx = 0, ky = 0;
    if (k['KeyA'] || k['ArrowLeft']) kx -= 1;
    if (k['KeyD'] || k['ArrowRight']) kx += 1;
    if (k['KeyW'] || k['ArrowUp']) ky += 1;
    if (k['KeyS'] || k['ArrowDown']) ky -= 1;

    const tx = thumbstickState.x, ty = thumbstickState.y;
    const hasThumbstick = Math.abs(tx) > 0.05 || Math.abs(ty) > 0.05;
    const rawX = hasThumbstick ? tx : kx;
    const rawY = hasThumbstick ? ty : ky;

    const mag = Math.sqrt(rawX * rawX + rawY * rawY);
    const inputMag = Math.min(mag, 1);
    const moveX = mag > 1 ? rawX / mag : rawX;
    const moveY = mag > 1 ? rawY / mag : rawY;
    const wantMove = inputMag > 0.01;

    // Accelerate / decelerate
    const targetSpeed = wantMove ? MOVE_SPEED * inputMag : 0;
    const rate = wantMove ? ACCEL : DECEL;
    currentSpeed.current += (targetSpeed - currentSpeed.current) * Math.min(1, rate * dt);
    if (currentSpeed.current < 0.01) currentSpeed.current = 0;
    const speedRatio = currentSpeed.current / MOVE_SPEED;

    const spaceNow = !!k['Space'];
    const spaceEdge = spaceNow && !spaceDown.current;
    spaceDown.current = spaceNow;
    const wantJump = (spaceEdge || consumeJump()) && !isJumping.current;

    // Animation state transitions + dynamic walk speed
    if (!animIsJumping.current) {
      if (speedRatio > 0.05 && actionsRef.current.walk) {
        if (currentActionRef.current !== actionsRef.current.walk) {
          crossfadeTo(actionsRef, currentActionRef, actionsRef.current.walk, 0.2);
        }
        actionsRef.current.walk.timeScale = WALK_ANIM_SPEED * Math.max(0.3, speedRatio);
      } else if (speedRatio <= 0.05 && actionsRef.current.idle && currentActionRef.current !== actionsRef.current.idle) {
        crossfadeTo(actionsRef, currentActionRef, actionsRef.current.idle, 0.3);
      }
    }

    // Camera-relative movement
    const target = controls?.target || pos.current;
    const cameraAngle = Math.atan2(
      camera.position.x - target.x,
      camera.position.z - target.z,
    );

    if (wantMove || currentSpeed.current > 0.01) {
      const cos = Math.cos(cameraAngle);
      const sin = Math.sin(cameraAngle);
      const worldX = moveX * cos - moveY * sin;
      const worldZ = -moveX * sin - moveY * cos;

      if (wantMove) {
        const targetRot = Math.atan2(worldX, worldZ);
        let diff = targetRot - rot.current;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        rot.current += diff * Math.min(1, ROTATION_SPEED * dt);
      }

      pos.current.x += worldX * currentSpeed.current * dt;
      pos.current.z += worldZ * currentSpeed.current * dt;
    }

    // Jump
    if (wantJump) {
      isJumping.current = true;
      jumpT.current = 0;
      jumpStartY.current = lastGroundY.current;

      const jumpAction = actionsRef.current.jump;
      if (jumpAction && mixer) {
        animIsJumping.current = true;
        jumpAction.setLoop(THREE.LoopOnce, 1);
        jumpAction.clampWhenFinished = false;
        crossfadeTo(actionsRef, currentActionRef, jumpAction, 0.1);

        const onFinished = (e) => {
          if (e.action === jumpAction) {
            mixer.removeEventListener('finished', onFinished);
            animIsJumping.current = false;
            crossfadeTo(actionsRef, currentActionRef, actionsRef.current.idle, 0.2);
          }
        };
        mixer.addEventListener('finished', onFinished);
      }
    }

    if (isJumping.current) {
      jumpT.current += dt;
      const t = jumpT.current / JUMP_DURATION;
      if (t >= 1) {
        isJumping.current = false;
        pos.current.y = lastGroundY.current;
      } else {
        pos.current.y = jumpStartY.current + JUMP_HEIGHT * 4 * t * (1 - t);
      }
    }

    // Ground following
    if (!isJumping.current) {
      _rayOrigin.set(pos.current.x, 50, pos.current.z);
      raycaster.set(_rayOrigin, _rayDir);
      const intersects = raycaster.intersectObjects(scene.children, true);
      let groundY = MIN_GROUND_Y;

      for (const hit of intersects) {
        let obj = hit.object;
        let skip = false;
        while (obj) {
          if (obj === groupRef.current) { skip = true; break; }
          obj = obj.parent;
        }
        if (skip) continue;
        if (hit.point.y <= pos.current.y + 0.5) {
          groundY = Math.max(groundY, hit.point.y);
          break;
        }
      }

      lastGroundY.current = groundY;
      pos.current.y += (groundY - pos.current.y) * Math.min(1, GROUND_LERP * dt);
    }

    // Apply transform
    groupRef.current.position.copy(pos.current);
    groupRef.current.rotation.y = rot.current;

    // Camera follow (skip while transition is still animating)
    if (controls && !cameraTransition.current.active) {
      const cx = pos.current.x;
      const cy = pos.current.y + LOOK_HEIGHT;
      const cz = pos.current.z;

      const dx = cx - controls.target.x;
      const dy = cy - controls.target.y;
      const dz = cz - controls.target.z;
      const f = Math.min(1, CAMERA_LERP * dt);

      controls.target.x += dx * f;
      controls.target.y += dy * f;
      controls.target.z += dz * f;
      camera.position.x += dx * f;
      camera.position.y += dy * f;
      camera.position.z += dz * f;
    }
  });

  return (
    <>
      <group ref={groupRef} position={[0, 0, 3]} onClick={(e) => e.stopPropagation()}>
        {model && <primitive object={model} />}
        {/* Fallback capsule visible while FBX is loading */}
        {!model && (
          <group>
            <mesh position-y={0.6} castShadow>
              <capsuleGeometry args={[0.3, 0.8, 8, 16]} />
              <meshStandardMaterial color="#6699cc" roughness={0.7} />
            </mesh>
            <mesh position-y={1.55} castShadow>
              <sphereGeometry args={[0.25, 16, 16]} />
              <meshStandardMaterial color="#ffcc99" roughness={0.7} />
            </mesh>
          </group>
        )}
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={0} receiveShadow>
        <planeGeometry args={[200, 200]} />
        <shadowMaterial opacity={0.08} />
      </mesh>
    </>
  );
}
