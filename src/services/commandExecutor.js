import { useStore } from '../store/useStore';
import { parseCommands, resolveColor } from './commandParser';
import { isDemoObject, updateDemoObject, isMeshObject, updateMeshSceneObject } from './sceneRegistry';

/**
 * Parses AI response for scene commands + suggestions, executes them,
 * stores suggestions, and returns the display text.
 */
export function executeAiResponse(responseText) {
  const { displayText, commands, suggestions } = parseCommands(responseText);

  console.log(`[commandExecutor] Parsed ${commands.length} command(s), ${suggestions.length} suggestion(s)`);
  if (commands.length === 0 && responseText.includes('scene-command')) {
    console.warn('[commandExecutor] Response mentions scene-command but none were parsed:', responseText);
  }

  for (const cmd of commands) {
    console.log('[commandExecutor] Executing:', JSON.stringify(cmd));
    executeCommand(cmd);
  }

  for (const sug of suggestions) {
    if (sug.object_id && Array.isArray(sug.items)) {
      useStore.getState().setSuggestions(sug.object_id, sug.items);
    }
  }

  return displayText;
}

function resolveId(idOrName) {
  if (!idOrName) return null;
  const store = useStore.getState();
  if (store.objects.find((o) => o.id === idOrName)) return { type: 'object', id: idOrName };
  if (store.groups[idOrName]) return { type: 'group', id: idOrName };
  if (store.meshObjects.find((o) => o.id === idOrName)) return { type: 'mesh', id: idOrName };
  const lower = idOrName.toLowerCase();
  const byName = store.objects.find((o) => o.name?.toLowerCase() === lower);
  if (byName) return { type: 'object', id: byName.id };
  const groupEntry = Object.values(store.groups).find((g) => g.name?.toLowerCase() === lower);
  if (groupEntry) return { type: 'group', id: groupEntry.id };
  const meshByName = store.meshObjects.find((o) => o.name?.toLowerCase() === lower);
  if (meshByName) return { type: 'mesh', id: meshByName.id };
  return null;
}

function executeCommand(cmd) {
  const store = useStore.getState();
  const params = cmd.params || {};
  console.log(`[commandExecutor] action="${cmd.action}" id="${params.id || 'N/A'}" isDemo=${isDemoObject(params.id)}`);

  switch (cmd.action) {
    case 'add_object': {
      store.addObject({
        type: 'primitive',
        name: params.name || 'Object',
        geometry: params.geometry || 'box',
        color: resolveColor(params.color),
        position: params.position || [0, 0.5, 0],
        rotation: [0, 0, 0],
        scale: params.scale || [1, 1, 1],
      });
      break;
    }

    case 'add_npc': {
      const color = resolveColor(params.color);
      store.addObject({
        type: 'npc',
        name: params.name || 'NPC',
        geometry: 'npc',
        color,
        position: params.position || [0, 0, 0],
        rotation: [0, 0, 0],
        scale: params.scale || [1, 1, 1],
        npc: {
          appearance: params.appearance || '',
          personality: params.personality || '',
          color,
        },
      });
      break;
    }

    case 'remove_object': {
      if (!params.id) break;
      if (isDemoObject(params.id)) {
        store.hideDemoObject(params.id);
      } else {
        const resolved = resolveId(params.id);
        if (resolved?.type === 'mesh') {
          store.removeMeshObjectMeta(resolved.id);
        } else if (resolved?.type === 'group') {
          store.removeGroup(resolved.id);
        } else if (resolved) {
          store.removeObject(resolved.id);
        }
      }
      break;
    }

    case 'clear_scene': {
      store.clearScene();
      break;
    }

    case 'move_object': {
      if (!params.id || !params.position) break;
      if (isDemoObject(params.id)) {
        updateDemoObject(params.id, { position: params.position });
      } else {
        const resolved = resolveId(params.id);
        if (resolved?.type === 'mesh') {
          updateMeshSceneObject(resolved.id, { position: params.position });
          store.updateMeshObjectMeta(resolved.id, { position: params.position });
        } else if (resolved?.type === 'group') {
          store.updateGroup(resolved.id, { position: params.position });
        } else if (resolved) {
          store.updateObject(resolved.id, { position: params.position });
        }
      }
      break;
    }

    case 'update_object': {
      if (!params.id) break;
      const updates = {};
      if (params.color) updates.color = resolveColor(params.color);
      if (params.scale) updates.scale = params.scale;
      if (params.position) updates.position = params.position;
      if (params.rotation) updates.rotation = params.rotation;
      if (params.name) updates.name = params.name;
      if (params.geometry) updates.geometry = params.geometry;

      if (isDemoObject(params.id)) {
        updateDemoObject(params.id, updates);
      } else {
        const resolved = resolveId(params.id);
        if (resolved?.type === 'mesh') {
          const meshUpdates = {};
          if (updates.position) meshUpdates.position = updates.position;
          if (updates.rotation) meshUpdates.rotation = updates.rotation;
          if (updates.scale) meshUpdates.scale = updates.scale;
          if (Object.keys(meshUpdates).length > 0) {
            updateMeshSceneObject(resolved.id, meshUpdates);
            store.updateMeshObjectMeta(resolved.id, meshUpdates);
          }
          if (updates.name) {
            store.updateMeshObjectMeta(resolved.id, { name: updates.name });
          }
          break;
        } else if (resolved?.type === 'group') {
          const groupUpdates = {};
          if (updates.position) groupUpdates.position = updates.position;
          if (updates.scale) groupUpdates.scale = updates.scale;
          if (updates.rotation) groupUpdates.rotation = updates.rotation;
          if (updates.name) groupUpdates.name = updates.name;
          if (Object.keys(groupUpdates).length > 0) {
            store.updateGroup(resolved.id, groupUpdates);
          }
          if (updates.color) {
            const group = store.groups[resolved.id];
            if (group) {
              for (const oid of group.objectIds) {
                store.updateObject(oid, { color: updates.color });
              }
            }
          }
        } else if (resolved) {
          const existing = store.objects.find((o) => o.id === resolved.id);
          if (existing?.type === 'npc' && (params.appearance || params.personality)) {
            updates.npc = {
              ...existing.npc,
              ...(params.appearance ? { appearance: params.appearance } : {}),
              ...(params.personality ? { personality: params.personality } : {}),
              ...(params.color ? { color: resolveColor(params.color) } : {}),
            };
          }
          store.updateObject(resolved.id, updates);
        }
      }
      break;
    }

    case 'select_object': {
      if (!params.id) break;
      if (isDemoObject(params.id)) {
        store.selectPrimitive(params.id);
      } else {
        const resolved = resolveId(params.id);
        if (resolved?.type === 'group') {
          store.selectGroup(resolved.id);
        } else if (resolved) {
          store.selectPrimitive(resolved.id);
        }
      }
      break;
    }

    case 'add_assembly': {
      const parts = params.parts;
      if (!Array.isArray(parts) || parts.length === 0) break;

      const groupId = crypto.randomUUID();
      const groupPosition = params.position || [0, 0, 0];
      const partIds = [];

      for (const part of parts) {
        const id = store.addObject({
          type: 'primitive',
          name: part.name || 'Part',
          geometry: part.geometry || 'box',
          color: resolveColor(part.color),
          position: part.position || [0, 0, 0],
          rotation: part.rotation || [0, 0, 0],
          scale: part.scale || [1, 1, 1],
          groupId,
        });
        partIds.push(id);
      }

      store.addGroup(groupId, {
        id: groupId,
        name: params.name || 'Assembly',
        position: groupPosition,
        rotation: [0, 0, 0],
        scale: params.scale || [1, 1, 1],
        objectIds: partIds,
      });
      break;
    }

    case 'group_objects': {
      const ids = params.object_ids || params.ids;
      if (Array.isArray(ids) && ids.length > 1) {
        store.createGroup(params.name || 'Group', ids);
      }
      break;
    }

    case 'ungroup_objects': {
      if (params.group_id) store.ungroupObjects(params.group_id);
      break;
    }

    case 'update_scene': {
      const updates = {};
      if (params.backgroundColor) updates.backgroundColor = resolveColor(params.backgroundColor);
      if (params.ambientIntensity != null) updates.ambientIntensity = Math.max(0, Math.min(5, params.ambientIntensity));
      if (params.directionalIntensity != null) updates.directionalIntensity = Math.max(0, Math.min(6, params.directionalIntensity));
      if (params.fogDensity != null) updates.fogDensity = Math.max(0, Math.min(0.02, params.fogDensity));
      if (params.showGrid != null) updates.showGrid = !!params.showGrid;
      if (Object.keys(updates).length > 0) {
        store.updateSceneSettings(updates);
      }
      break;
    }

    case 'animate_object': {
      if (!params.id || !params.animation) break;
      const anim = {
        type: params.animation,
        axis: params.axis || 'y',
        speed: params.speed ?? 1,
        amplitude: params.amplitude ?? 0.3,
        amount: params.amount ?? 0.2,
        angle: params.angle ?? 0.15,
      };
      const resolvedAnim = isDemoObject(params.id) ? { id: params.id } : resolveId(params.id);
      if (resolvedAnim) {
        store.addObjectAnimation(resolvedAnim.id, anim);
      }
      break;
    }

    case 'stop_animation': {
      if (!params.id) break;
      const resolvedStop = isDemoObject(params.id) ? { type: 'object', id: params.id } : resolveId(params.id);
      if (resolvedStop?.type === 'group') {
        if (!params.animation || params.animation === 'all') {
          store.clearObjectAnimations(resolvedStop.id);
        } else {
          store.removeObjectAnimation(resolvedStop.id, params.animation);
        }
      } else if (resolvedStop) {
        if (!params.animation || params.animation === 'all') {
          store.clearObjectAnimations(resolvedStop.id);
        } else {
          store.removeObjectAnimation(resolvedStop.id, params.animation);
        }
      }
      break;
    }
  }
}
