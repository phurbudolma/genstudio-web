import * as THREE from 'three';

/**
 * Singleton registry that bridges Three.js scene refs with the command system.
 * SceneCanvas registers demo object refs here; the command executor reads them.
 */
const registry = {
  demoRefs: {},
  meshRefs: {},
  effectiveSelectedId: null,
  modifiedDemos: {},
};

const demoTransitions = {};

export function registerDemoRef(id, ref) {
  if (ref) {
    registry.demoRefs[id] = ref;
  } else {
    delete registry.demoRefs[id];
  }
}

export function getDemoRef(id) {
  return registry.demoRefs[id] || null;
}

export function isDemoObject(id) {
  return id?.startsWith('demo-');
}

export function setEffectiveSelectedId(id) {
  registry.effectiveSelectedId = id;
}

export function getEffectiveSelectedId() {
  return registry.effectiveSelectedId;
}

function createGeometry(type) {
  switch (type) {
    case 'sphere': return new THREE.SphereGeometry(1.2, 32, 32);
    case 'cylinder': return new THREE.CylinderGeometry(0.5, 0.5, 1, 32);
    case 'cone': return new THREE.ConeGeometry(0.5, 1, 32);
    case 'torus': return new THREE.TorusGeometry(0.9, 0.3, 16, 48);
    default: return new THREE.BoxGeometry(1, 1, 1);
  }
}

export function isDemoModified(id) {
  return !!registry.modifiedDemos[id];
}

export function updateDemoObject(id, updates) {
  const ref = registry.demoRefs[id];
  if (!ref) {
    console.warn(`[sceneRegistry] updateDemoObject: no ref for "${id}"`);
    return false;
  }

  console.log(`[sceneRegistry] updateDemoObject("${id}")`, updates);
  registry.modifiedDemos[id] = true;

  if (updates.color) {
    const color = new THREE.Color(updates.color);
    if (ref.isMesh && ref.material?.color) {
      ref.material.color.copy(color);
    }
    if (ref.traverse) {
      ref.traverse((child) => {
        if (child.isMesh && child.material?.color) {
          child.material.color.copy(color);
        }
      });
    }
  }

  if (updates.geometry && ref.isMesh) {
    const oldGeom = ref.geometry;
    ref.geometry = createGeometry(updates.geometry);
    oldGeom.dispose();
  }

  if (updates.position) {
    if (!demoTransitions[id]) demoTransitions[id] = {};
    demoTransitions[id].position = new THREE.Vector3(...updates.position);
  }

  if (updates.scale) {
    if (!demoTransitions[id]) demoTransitions[id] = {};
    demoTransitions[id].scale = new THREE.Vector3(...updates.scale);
  }

  return true;
}

export function getDemoTransitions() {
  return demoTransitions;
}

export function clearDemoTransition(id) {
  delete demoTransitions[id];
}

export function registerMeshRef(id, threeObject) {
  if (threeObject) {
    registry.meshRefs[id] = threeObject;
  } else {
    delete registry.meshRefs[id];
  }
}

export function getMeshRef(id) {
  return registry.meshRefs[id] || null;
}

export function isMeshObject(id) {
  return !!registry.meshRefs[id];
}

export function updateMeshSceneObject(id, updates) {
  const ref = registry.meshRefs[id];
  if (!ref) return false;

  if (updates.position) {
    ref.position.set(...updates.position);
  }
  if (updates.rotation) {
    ref.rotation.set(...updates.rotation);
  }
  if (updates.scale) {
    ref.scale.set(...updates.scale);
  }
  return true;
}
