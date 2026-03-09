import { useRef, useCallback, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { useStore } from '../store/useStore';
import { registerMeshRef } from '../services/sceneRegistry';

const shimmerVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const shimmerFragmentShader = `
  uniform sampler2D uTexture;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uProgress;
  varying vec2 vUv;

  void main() {
    vec4 texColor = texture2D(uTexture, vUv);

    float shimmer = sin((vUv.x + vUv.y) * 8.0 - uTime * 3.0) * 0.5 + 0.5;
    shimmer = smoothstep(0.4, 0.6, shimmer);
    vec3 shimmerColor = mix(texColor.rgb, vec3(1.0), shimmer * 0.25);

    float barHeight = 0.03;
    float barY = step(vUv.y, barHeight);
    float barFill = step(vUv.x, uProgress);
    vec3 barColor = mix(vec3(0.3, 0.3, 0.35), vec3(0.55, 0.7, 1.0), barFill);
    vec3 finalColor = mix(shimmerColor, barColor, barY);

    float finalAlpha = texColor.a * uOpacity;
    gl_FragColor = vec4(finalColor, finalAlpha);
  }
`;

const gltfLoader = new GLTFLoader();

export function useSceneObjects() {
  const objectsRef = useRef(new Map());
  const [objectIds, setObjectIds] = useState([]);
  const [selectedId, setSelectedId] = useState(null);

  const cameraRef = useRef(null);
  const demoTargetsRef = useRef({});

  const registerDemoTarget = useCallback((id, obj) => {
    demoTargetsRef.current[id] = obj;
  }, []);

  const getTarget = useCallback((id) => {
    if (!id) return null;
    if (demoTargetsRef.current[id]) return demoTargetsRef.current[id];
    const obj = objectsRef.current.get(id);
    if (obj) return obj.mesh || obj.billboard || null;
    return null;
  }, []);

  const bindScene = useCallback((_scene, camera) => {
    cameraRef.current = camera;
  }, []);

  const addObject = useCallback((imageDataUrl, prompt) => {
    const camera = cameraRef.current;
    if (!camera) return '';

    const id = crypto.randomUUID();

    const texture = new THREE.TextureLoader().load(imageDataUrl);
    texture.colorSpace = THREE.SRGBColorSpace;

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTexture: { value: texture },
        uTime: { value: 0 },
        uOpacity: { value: 0.5 },
        uProgress: { value: 0 },
      },
      vertexShader: shimmerVertexShader,
      fragmentShader: shimmerFragmentShader,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const geometry = new THREE.PlaneGeometry(4, 4);
    const plane = new THREE.Mesh(geometry, material);

    const billboard = new THREE.Group();
    billboard.add(plane);

    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const target = camera.position.clone().add(dir.multiplyScalar(12));
    target.y = Math.max(target.y, 2);
    billboard.position.copy(target);
    billboard.lookAt(camera.position);

    billboard.userData.sceneObjectId = id;

    const obj = {
      id,
      status: 'generating',
      progress: 0,
      billboard,
      billboardVisible: true,
      mesh: null,
      meshVisible: false,
      prompt,
    };
    objectsRef.current.set(id, obj);
    setObjectIds((prev) => [...prev, id]);

    const pos = billboard.position;
    useStore.getState().addMeshObjectMeta({
      id,
      name: prompt || '3D Model',
      position: [pos.x, pos.y, pos.z],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      status: 'generating',
    });
    registerMeshRef(id, billboard);

    return id;
  }, []);

  const updateProgress = useCallback((id, progress) => {
    const obj = objectsRef.current.get(id);
    if (!obj) return;
    obj.progress = progress;

    const plane = obj.billboard.children[0];
    if (plane?.material?.uniforms?.uProgress) {
      plane.material.uniforms.uProgress.value = progress;
    }
  }, []);

  const loadMesh = useCallback(async (id, meshBase64, format = 'glb') => {
    const obj = objectsRef.current.get(id);
    if (!obj) return;

    obj.status = 'loading';
    setObjectIds((prev) => [...prev]);

    try {
      const binary = atob(meshBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const buffer = bytes.buffer;

      const gltf = await new Promise((resolve, reject) => {
        gltfLoader.parse(buffer, '', resolve, reject);
      });
      const loadedScene = gltf.scene;

      const modelGroup = new THREE.Group();
      modelGroup.add(loadedScene);

      const box = new THREE.Box3().setFromObject(loadedScene);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      const scale = 4 / maxDim;
      loadedScene.scale.setScalar(scale);

      box.setFromObject(loadedScene);
      const center = box.getCenter(new THREE.Vector3());
      loadedScene.position.sub(center);
      box.setFromObject(loadedScene);
      loadedScene.position.y -= box.min.y;

      modelGroup.position.copy(obj.billboard.position);
      modelGroup.userData.sceneObjectId = id;

      modelGroup.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          if (child.material) {
            child.material.transparent = true;
            child.material.opacity = 0;
            child.material.depthWrite = false;
          }
        }
      });

      obj.mesh = modelGroup;
      obj.meshVisible = true;
      obj.status = 'transitioning';
      setObjectIds((prev) => [...prev]);

      registerMeshRef(id, modelGroup);
      const p = modelGroup.position;
      useStore.getState().updateMeshObjectMeta(id, {
        position: [p.x, p.y, p.z],
        status: 'ready',
      });
    } catch (err) {
      console.error('[SceneObjects] Failed to load GLB:', err);
      obj.status = 'failed';
      obj.errorMessage = err instanceof Error ? err.message : 'Failed to load 3D model';
      setObjectIds((prev) => [...prev]);
    }
  }, []);

  const markFailed = useCallback((id, message) => {
    const obj = objectsRef.current.get(id);
    if (!obj) return;
    obj.status = 'failed';
    obj.errorMessage = message;
    obj.billboardVisible = false;
    setObjectIds((prev) => [...prev]);
  }, []);

  const tick = useCallback((deltaTime, elapsedTime) => {
    let needsUpdate = false;
    const objects = Array.from(objectsRef.current.values());

    for (const obj of objects) {
      const plane = obj.billboard?.children[0];
      if (plane?.material?.uniforms?.uTime) {
        plane.material.uniforms.uTime.value = elapsedTime;
      }

      if (obj.status === 'transitioning') {
        const speed = 1.5;

        if (obj.billboardVisible && plane?.material?.uniforms?.uOpacity) {
          const current = plane.material.uniforms.uOpacity.value;
          const next = Math.max(0, current - deltaTime * speed);
          plane.material.uniforms.uOpacity.value = next;
          if (next <= 0) {
            obj.billboardVisible = false;
            needsUpdate = true;
          }
        }

        if (obj.mesh) {
          let allOpaque = true;
          obj.mesh.traverse((child) => {
            if (child.isMesh && child.material) {
              child.material.opacity = Math.min(1, child.material.opacity + deltaTime * speed);
              if (child.material.opacity < 1) {
                allOpaque = false;
              } else {
                child.material.transparent = false;
                child.material.depthWrite = true;
              }
            }
          });

          if (allOpaque && !obj.billboardVisible) {
            obj.status = 'ready';
            needsUpdate = true;
          }
        }
      }
    }

    if (needsUpdate) {
      setObjectIds((prev) => [...prev]);
    }
  }, []);

  const selectObject = useCallback((id) => {
    setSelectedId(id);
  }, []);

  const deselectAll = useCallback(() => {
    setSelectedId(null);
  }, []);

  const deleteObject = useCallback((id) => {
    setSelectedId((prev) => (prev === id ? null : prev));

    const obj = objectsRef.current.get(id);
    if (!obj) return;

    if (obj.billboard) {
      obj.billboard.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (child.material.uniforms?.uTexture?.value) {
            child.material.uniforms.uTexture.value.dispose();
          }
          child.material.dispose();
        }
      });
    }
    if (obj.mesh) {
      obj.mesh.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      });
    }

    objectsRef.current.delete(id);
    setObjectIds((prev) => prev.filter((oid) => oid !== id));

    registerMeshRef(id, null);
    useStore.getState().removeMeshObjectMeta(id);
  }, []);

  const getObject = useCallback((id) => objectsRef.current.get(id), []);

  return {
    objectIds,
    selectedId,
    bindScene,
    addObject,
    updateProgress,
    loadMesh,
    markFailed,
    tick,
    getObject,
    getTarget,
    registerDemoTarget,
    selectObject,
    deselectAll,
    deleteObject,
  };
}
