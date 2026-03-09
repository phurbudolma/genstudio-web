import { useState, useEffect, useCallback } from 'react';
import * as THREE from 'three';
import { useStore } from '../store/useStore';

const DEMO_NAMES = {
  'demo-platform': 'Platform',
  'demo-cube': 'Cube',
  'demo-sphere': 'Sphere',
  'demo-torus': 'Torus',
};

const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

function NumberField({ value, onChange, step = 0.1, label }) {
  const [editing, setEditing] = useState(false);
  const [localValue, setLocalValue] = useState('');
  const display = editing ? localValue : value.toFixed(2);

  return (
    <div className="inspector-vector-field">
      {label && <label>{label}</label>}
      <input
        className="inspector-vector-input"
        type="text"
        value={display}
        onChange={(e) => setLocalValue(e.target.value)}
        onFocus={() => {
          setEditing(true);
          setLocalValue(value.toFixed(2));
        }}
        onBlur={() => {
          setEditing(false);
          const v = parseFloat(localValue);
          if (!isNaN(v)) onChange(v);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.target.blur();
        }}
        step={step}
      />
    </div>
  );
}

function useObjectTransform(sceneObjects, selectedId) {
  const [transform, setTransform] = useState(null);
  const [color, setColor] = useState(null);

  useEffect(() => {
    if (!selectedId) {
      setTransform(null);
      setColor(null);
      return;
    }

    let rafId;
    const poll = () => {
      const target = sceneObjects.getTarget(selectedId);
      if (target) {
        const px = round(target.position.x);
        const py = round(target.position.y);
        const pz = round(target.position.z);
        const rx = round(THREE.MathUtils.radToDeg(target.rotation.x));
        const ry = round(THREE.MathUtils.radToDeg(target.rotation.y));
        const rz = round(THREE.MathUtils.radToDeg(target.rotation.z));
        const sx = round(target.scale.x);
        const sy = round(target.scale.y);
        const sz = round(target.scale.z);

        setTransform((prev) => {
          if (
            prev &&
            prev.px === px && prev.py === py && prev.pz === pz &&
            prev.rx === rx && prev.ry === ry && prev.rz === rz &&
            prev.sx === sx && prev.sy === sy && prev.sz === sz
          ) return prev;
          return { px, py, pz, rx, ry, rz, sx, sy, sz };
        });

        let foundColor = null;
        if (target.isMesh && target.material?.color) {
          foundColor = '#' + target.material.color.getHexString();
        }
        if (!foundColor && target.traverse) {
          target.traverse((child) => {
            if (!foundColor && child.isMesh && child.material?.color) {
              foundColor = '#' + child.material.color.getHexString();
            }
          });
        }
        setColor((prev) => prev === foundColor ? prev : foundColor);
      }
      rafId = requestAnimationFrame(poll);
    };
    poll();
    return () => cancelAnimationFrame(rafId);
  }, [selectedId, sceneObjects]);

  return { transform, color };
}

function ObjectInspector({ sceneObjects, selectedId }) {
  const { transform, color } = useObjectTransform(sceneObjects, selectedId);
  const name = DEMO_NAMES[selectedId] || sceneObjects.getObject?.(selectedId)?.prompt || 'Object';

  const updatePosition = useCallback((axis, value) => {
    const target = sceneObjects.getTarget(selectedId);
    if (target) target.position[axis] = value;
  }, [sceneObjects, selectedId]);

  const updateRotation = useCallback((axis, value) => {
    const target = sceneObjects.getTarget(selectedId);
    if (target) target.rotation[axis] = THREE.MathUtils.degToRad(value);
  }, [sceneObjects, selectedId]);

  const updateScale = useCallback((axis, value) => {
    const target = sceneObjects.getTarget(selectedId);
    if (target) target.scale[axis] = value;
  }, [sceneObjects, selectedId]);

  const updateColor = useCallback((hexColor) => {
    const target = sceneObjects.getTarget(selectedId);
    if (!target) return;
    const c = new THREE.Color(hexColor);
    if (target.isMesh && target.material?.color) {
      target.material.color.copy(c);
    }
    if (target.traverse) {
      target.traverse((child) => {
        if (child.isMesh && child.material?.color) {
          child.material.color.copy(c);
        }
      });
    }
  }, [sceneObjects, selectedId]);

  if (!transform) return null;

  return (
    <>
      <div className="inspector-header">{name}</div>
      <div className="inspector-body">
        <div className="inspector-section">
          <div className="inspector-section-title">Position</div>
          <div className="inspector-vector-row">
            <NumberField label="X" value={transform.px} onChange={(v) => updatePosition('x', v)} />
            <NumberField label="Y" value={transform.py} onChange={(v) => updatePosition('y', v)} />
            <NumberField label="Z" value={transform.pz} onChange={(v) => updatePosition('z', v)} />
          </div>
        </div>

        <div className="inspector-section">
          <div className="inspector-section-title">Rotation</div>
          <div className="inspector-vector-row">
            <NumberField label="X" value={transform.rx} onChange={(v) => updateRotation('x', v)} step={1} />
            <NumberField label="Y" value={transform.ry} onChange={(v) => updateRotation('y', v)} step={1} />
            <NumberField label="Z" value={transform.rz} onChange={(v) => updateRotation('z', v)} step={1} />
          </div>
        </div>

        <div className="inspector-section">
          <div className="inspector-section-title">Scale</div>
          <div className="inspector-vector-row">
            <NumberField label="X" value={transform.sx} onChange={(v) => updateScale('x', v)} />
            <NumberField label="Y" value={transform.sy} onChange={(v) => updateScale('y', v)} />
            <NumberField label="Z" value={transform.sz} onChange={(v) => updateScale('z', v)} />
          </div>
        </div>

        {color && (
          <div className="inspector-section">
            <div className="inspector-section-title">Color</div>
            <div className="inspector-color-row">
              <input
                type="color"
                value={color}
                onChange={(e) => updateColor(e.target.value)}
                className="inspector-color-input"
              />
              <span className="inspector-color-hex">{color}</span>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function PrimitiveInspector() {
  const obj = useStore((s) => {
    const id = s.selectedPrimitiveId;
    return id ? s.objects.find((o) => o.id === id) : null;
  });

  if (!obj) return null;

  const updatePosition = (idx, value) => {
    const pos = [...obj.position];
    pos[idx] = value;
    useStore.getState().updateObject(obj.id, { position: pos });
  };

  const updateRotation = (idx, value) => {
    const rot = [...(obj.rotation || [0, 0, 0])];
    rot[idx] = THREE.MathUtils.degToRad(value);
    useStore.getState().updateObject(obj.id, { rotation: rot });
  };

  const updateScale = (idx, value) => {
    const scl = [...obj.scale];
    scl[idx] = value;
    useStore.getState().updateObject(obj.id, { scale: scl });
  };

  const pos = obj.position;
  const rot = obj.rotation || [0, 0, 0];
  const scl = obj.scale;

  return (
    <>
      <div className="inspector-header">{obj.name}</div>
      <div className="inspector-body">
        <div className="inspector-section">
          <div className="inspector-section-title">Position</div>
          <div className="inspector-vector-row">
            <NumberField label="X" value={round(pos[0])} onChange={(v) => updatePosition(0, v)} />
            <NumberField label="Y" value={round(pos[1])} onChange={(v) => updatePosition(1, v)} />
            <NumberField label="Z" value={round(pos[2])} onChange={(v) => updatePosition(2, v)} />
          </div>
        </div>

        <div className="inspector-section">
          <div className="inspector-section-title">Rotation</div>
          <div className="inspector-vector-row">
            <NumberField label="X" value={round(THREE.MathUtils.radToDeg(rot[0]))} onChange={(v) => updateRotation(0, v)} step={1} />
            <NumberField label="Y" value={round(THREE.MathUtils.radToDeg(rot[1]))} onChange={(v) => updateRotation(1, v)} step={1} />
            <NumberField label="Z" value={round(THREE.MathUtils.radToDeg(rot[2]))} onChange={(v) => updateRotation(2, v)} step={1} />
          </div>
        </div>

        <div className="inspector-section">
          <div className="inspector-section-title">Scale</div>
          <div className="inspector-vector-row">
            <NumberField label="X" value={round(scl[0])} onChange={(v) => updateScale(0, v)} />
            <NumberField label="Y" value={round(scl[1])} onChange={(v) => updateScale(1, v)} />
            <NumberField label="Z" value={round(scl[2])} onChange={(v) => updateScale(2, v)} />
          </div>
        </div>

        <div className="inspector-section">
          <div className="inspector-section-title">Color</div>
          <div className="inspector-color-row">
            <input
              type="color"
              value={obj.color}
              onChange={(e) => useStore.getState().updateObject(obj.id, { color: e.target.value })}
              className="inspector-color-input"
            />
            <span className="inspector-color-hex">{obj.color}</span>
          </div>
        </div>
      </div>
    </>
  );
}

function GroupInspector() {
  const group = useStore((s) => s.selectedGroupId ? s.groups[s.selectedGroupId] : null);
  const memberCount = useStore((s) => {
    if (!s.selectedGroupId) return 0;
    return s.objects.filter((o) => o.groupId === s.selectedGroupId).length;
  });

  if (!group) return null;

  const updatePosition = (idx, value) => {
    const pos = [...group.position];
    pos[idx] = value;
    useStore.getState().updateGroup(group.id, { position: pos });
  };

  const updateRotation = (idx, value) => {
    const rot = [...(group.rotation || [0, 0, 0])];
    rot[idx] = THREE.MathUtils.degToRad(value);
    useStore.getState().updateGroup(group.id, { rotation: rot });
  };

  const updateScale = (idx, value) => {
    const scl = [...(group.scale || [1, 1, 1])];
    scl[idx] = value;
    useStore.getState().updateGroup(group.id, { scale: scl });
  };

  const pos = group.position;
  const rot = group.rotation || [0, 0, 0];
  const scl = group.scale || [1, 1, 1];

  return (
    <>
      <div className="inspector-header">{group.name}</div>
      <div className="inspector-body">
        <div className="inspector-section">
          <div className="inspector-section-title">Group</div>
          <div className="inspector-row">
            <label>Members</label>
            <span className="inspector-value">{memberCount}</span>
          </div>
        </div>

        <div className="inspector-section">
          <div className="inspector-section-title">Position</div>
          <div className="inspector-vector-row">
            <NumberField label="X" value={round(pos[0])} onChange={(v) => updatePosition(0, v)} />
            <NumberField label="Y" value={round(pos[1])} onChange={(v) => updatePosition(1, v)} />
            <NumberField label="Z" value={round(pos[2])} onChange={(v) => updatePosition(2, v)} />
          </div>
        </div>

        <div className="inspector-section">
          <div className="inspector-section-title">Rotation</div>
          <div className="inspector-vector-row">
            <NumberField label="X" value={round(THREE.MathUtils.radToDeg(rot[0]))} onChange={(v) => updateRotation(0, v)} step={1} />
            <NumberField label="Y" value={round(THREE.MathUtils.radToDeg(rot[1]))} onChange={(v) => updateRotation(1, v)} step={1} />
            <NumberField label="Z" value={round(THREE.MathUtils.radToDeg(rot[2]))} onChange={(v) => updateRotation(2, v)} step={1} />
          </div>
        </div>

        <div className="inspector-section">
          <div className="inspector-section-title">Scale</div>
          <div className="inspector-vector-row">
            <NumberField label="X" value={round(scl[0])} onChange={(v) => updateScale(0, v)} />
            <NumberField label="Y" value={round(scl[1])} onChange={(v) => updateScale(1, v)} />
            <NumberField label="Z" value={round(scl[2])} onChange={(v) => updateScale(2, v)} />
          </div>
        </div>
      </div>
    </>
  );
}

function SceneSettingsInspector() {
  const settings = useStore((s) => s.sceneSettings);
  const update = (key, value) => useStore.getState().updateSceneSettings({ [key]: value });

  return (
    <>
      <div className="inspector-header">Scene</div>
      <div className="inspector-body">
        <div className="inspector-section">
          <div className="inspector-section-title">Environment</div>
          <div className="inspector-row">
            <label>Background</label>
            <div className="inspector-row-controls">
              <input
                type="color"
                value={settings.backgroundColor}
                onChange={(e) => update('backgroundColor', e.target.value)}
                className="inspector-color-input"
              />
            </div>
          </div>
          <div className="inspector-row">
            <label>Fog</label>
            <div className="inspector-row-controls">
              <input
                type="range"
                min="0"
                max="0.02"
                step="0.001"
                value={settings.fogDensity}
                onChange={(e) => update('fogDensity', parseFloat(e.target.value))}
                className="inspector-slider"
              />
              <span className="inspector-value">{settings.fogDensity.toFixed(3)}</span>
            </div>
          </div>
        </div>

        <div className="inspector-section">
          <div className="inspector-section-title">Lighting</div>
          <div className="inspector-row">
            <label>Ambient</label>
            <div className="inspector-row-controls">
              <input
                type="range"
                min="0"
                max="5"
                step="0.1"
                value={settings.ambientIntensity}
                onChange={(e) => update('ambientIntensity', parseFloat(e.target.value))}
                className="inspector-slider"
              />
              <span className="inspector-value">{settings.ambientIntensity.toFixed(1)}</span>
            </div>
          </div>
          <div className="inspector-row">
            <label>Sun</label>
            <div className="inspector-row-controls">
              <input
                type="range"
                min="0"
                max="6"
                step="0.1"
                value={settings.directionalIntensity}
                onChange={(e) => update('directionalIntensity', parseFloat(e.target.value))}
                className="inspector-slider"
              />
              <span className="inspector-value">{settings.directionalIntensity.toFixed(1)}</span>
            </div>
          </div>
        </div>

        <div className="inspector-section">
          <div className="inspector-row">
            <label>Show Grid</label>
            <div className="inspector-row-controls">
              <input
                type="checkbox"
                checked={settings.showGrid}
                onChange={(e) => update('showGrid', e.target.checked)}
                className="inspector-checkbox"
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export function PropertyInspector({ sceneObjects }) {
  const selectedId = sceneObjects?.selectedId;
  const selectedPrimitiveId = useStore((s) => s.selectedPrimitiveId);
  const selectedGroupId = useStore((s) => s.selectedGroupId);

  return (
    <div className="inspector-panel">
      {selectedId ? (
        <ObjectInspector sceneObjects={sceneObjects} selectedId={selectedId} />
      ) : selectedGroupId ? (
        <GroupInspector />
      ) : selectedPrimitiveId ? (
        <PrimitiveInspector />
      ) : (
        <SceneSettingsInspector />
      )}
    </div>
  );
}
