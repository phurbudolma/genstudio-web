import { create } from 'zustand';

const WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  content: 'Hey! I can help you build your scene. Try "add a red cube" or "place a blue sphere to the right".',
  timestamp: Date.now(),
};

const INITIAL_OBJECTS = [];

const INITIAL_GROUPS = {};

export const useStore = create((set, get) => ({
  // App-level view: 'landing' | 'editor' | 'gameDetail'
  appView: 'landing',
  setAppView: (view) => set({ appView: view }),
  transitioningToEditor: false,
  setTransitioningToEditor: (v) => set({ transitioningToEditor: v }),

  activeProjectName: null,
  setActiveProjectName: (name) => set({ activeProjectName: name }),

  activeTemplate: null,
  setActiveTemplate: (t) => set({ activeTemplate: t }),

  gameDetailMessages: [],
  addGameDetailMessage: (role, content) => {
    const msg = { id: crypto.randomUUID(), role, content, timestamp: Date.now() };
    set((s) => ({ gameDetailMessages: [...s.gameDetailMessages, msg] }));
    return msg;
  },
  clearGameDetailMessages: () => set({ gameDetailMessages: [] }),

  heroMorphRect: null,
  setHeroMorphRect: (rect) => set({ heroMorphRect: rect }),
  clearHeroMorphRect: () => set({ heroMorphRect: null }),

  pendingPrompt: null,
  setPendingPrompt: (text) => set({ pendingPrompt: text }),
  consumePendingPrompt: () => {
    const prompt = get().pendingPrompt;
    set({ pendingPrompt: null });
    return prompt;
  },

  objects: INITIAL_OBJECTS,
  groups: INITIAL_GROUPS,
  selectedPrimitiveId: null,
  selectedGroupId: null,
  insideGroupId: null,
  isAiThinking: false,
  aiThinkingContext: null,
  chatMessages: [WELCOME_MESSAGE],

  hiddenDemoIds: new Set(['demo-platform', 'demo-cube', 'demo-sphere', 'demo-torus']),
  hideDemoObject: (id) =>
    set((s) => ({ hiddenDemoIds: new Set([...s.hiddenDemoIds, id]) })),
  showDemoObject: (id) =>
    set((s) => {
      const next = new Set(s.hiddenDemoIds);
      next.delete(id);
      return { hiddenDemoIds: next };
    }),
  showAllDemoObjects: () => set({ hiddenDemoIds: new Set() }),

  clearScene: () =>
    set((s) => ({
      objects: [],
      groups: {},
      hiddenDemoIds: new Set(['demo-platform', 'demo-cube', 'demo-sphere', 'demo-torus']),
      selectedPrimitiveId: null,
      selectedGroupId: null,
      insideGroupId: null,
      animations: {},
    })),

  interactionMode: 'transform',
  toggleInteractionMode: () =>
    set((s) => ({ interactionMode: s.interactionMode === 'transform' ? 'edit' : 'transform' })),
  setInteractionMode: (mode) => set({ interactionMode: mode }),

  addObject: (partial) => {
    const id = crypto.randomUUID();
    const obj = {
      id,
      type: partial.type || 'primitive',
      name: partial.name || 'Object',
      position: partial.position || [0, 0.5, 0],
      rotation: partial.rotation || [0, 0, 0],
      scale: partial.scale || [1, 1, 1],
      geometry: partial.geometry || 'box',
      color: partial.color || '#386fa4',
      npc: partial.npc || null,
      groupId: partial.groupId || null,
    };
    set((state) => ({ objects: [...state.objects, obj] }));
    return id;
  },

  removeObject: (id) =>
    set((state) => {
      const obj = state.objects.find((o) => o.id === id);
      const newObjects = state.objects.filter((o) => o.id !== id);
      const updates = {
        objects: newObjects,
        selectedPrimitiveId: state.selectedPrimitiveId === id ? null : state.selectedPrimitiveId,
      };
      if (obj?.groupId) {
        const group = state.groups[obj.groupId];
        if (group) {
          const remaining = group.objectIds.filter((oid) => oid !== id);
          if (remaining.length === 0) {
            const newGroups = { ...state.groups };
            delete newGroups[obj.groupId];
            updates.groups = newGroups;
            if (state.selectedGroupId === obj.groupId) updates.selectedGroupId = null;
            if (state.insideGroupId === obj.groupId) updates.insideGroupId = null;
          } else {
            updates.groups = {
              ...state.groups,
              [obj.groupId]: { ...group, objectIds: remaining },
            };
          }
        }
      }
      return updates;
    }),

  updateObject: (id, updates) =>
    set((state) => ({
      objects: state.objects.map((o) => (o.id === id ? { ...o, ...updates } : o)),
    })),

  selectPrimitive: (id) => set({ selectedPrimitiveId: id, selectedGroupId: null }),
  deselectPrimitive: () => set({ selectedPrimitiveId: null, selectedGroupId: null, insideGroupId: null }),

  // Group selection
  selectGroup: (groupId) => set({ selectedGroupId: groupId, selectedPrimitiveId: null, insideGroupId: null }),
  enterGroup: (groupId) => set({ insideGroupId: groupId, selectedGroupId: null, selectedPrimitiveId: null }),
  exitGroup: () => set({ insideGroupId: null, selectedGroupId: null, selectedPrimitiveId: null }),

  addGroup: (groupId, group) =>
    set((s) => ({
      groups: { ...s.groups, [groupId]: group },
    })),

  createGroup: (name, objectIds) => {
    const groupId = crypto.randomUUID();
    set((state) => {
      const centroid = [0, 0, 0];
      let count = 0;
      for (const obj of state.objects) {
        if (objectIds.includes(obj.id)) {
          centroid[0] += obj.position[0];
          centroid[1] += obj.position[1];
          centroid[2] += obj.position[2];
          count++;
        }
      }
      if (count > 0) {
        centroid[0] /= count;
        centroid[1] /= count;
        centroid[2] /= count;
      }

      const newObjects = state.objects.map((o) => {
        if (!objectIds.includes(o.id)) return o;
        return {
          ...o,
          groupId,
          position: [
            o.position[0] - centroid[0],
            o.position[1] - centroid[1],
            o.position[2] - centroid[2],
          ],
        };
      });

      return {
        objects: newObjects,
        groups: {
          ...state.groups,
          [groupId]: {
            id: groupId,
            name,
            position: centroid,
            rotation: [0, 0, 0],
            scale: [1, 1, 1],
            objectIds: [...objectIds],
          },
        },
      };
    });
    return groupId;
  },

  ungroupObjects: (groupId) =>
    set((state) => {
      const group = state.groups[groupId];
      if (!group) return state;

      const newObjects = state.objects.map((o) => {
        if (o.groupId !== groupId) return o;
        return {
          ...o,
          groupId: null,
          position: [
            o.position[0] + group.position[0],
            o.position[1] + group.position[1],
            o.position[2] + group.position[2],
          ],
        };
      });

      const newGroups = { ...state.groups };
      delete newGroups[groupId];

      return {
        objects: newObjects,
        groups: newGroups,
        selectedGroupId: state.selectedGroupId === groupId ? null : state.selectedGroupId,
        insideGroupId: state.insideGroupId === groupId ? null : state.insideGroupId,
      };
    }),

  updateGroup: (groupId, updates) =>
    set((state) => {
      const group = state.groups[groupId];
      if (!group) return state;
      return {
        groups: {
          ...state.groups,
          [groupId]: { ...group, ...updates },
        },
      };
    }),

  removeGroup: (groupId) =>
    set((state) => {
      const group = state.groups[groupId];
      if (!group) return state;
      const newObjects = state.objects.filter((o) => o.groupId !== groupId);
      const newGroups = { ...state.groups };
      delete newGroups[groupId];
      return {
        objects: newObjects,
        groups: newGroups,
        selectedGroupId: state.selectedGroupId === groupId ? null : state.selectedGroupId,
        selectedPrimitiveId: group.objectIds.includes(state.selectedPrimitiveId) ? null : state.selectedPrimitiveId,
        insideGroupId: state.insideGroupId === groupId ? null : state.insideGroupId,
      };
    }),

  setAiThinking: (v, context) => set({ isAiThinking: v, aiThinkingContext: v ? (context || null) : null }),

  suggestions: {},
  setSuggestions: (objectId, items) =>
    set((s) => ({ suggestions: { ...s.suggestions, [objectId]: items } })),
  clearSuggestions: (objectId) =>
    set((s) => {
      const next = { ...s.suggestions };
      delete next[objectId];
      return { suggestions: next };
    }),

  animations: {},
  addObjectAnimation: (objectId, anim) =>
    set((s) => {
      const existing = s.animations[objectId] || [];
      const filtered = existing.filter((a) => a.type !== anim.type);
      return { animations: { ...s.animations, [objectId]: [...filtered, anim] } };
    }),
  removeObjectAnimation: (objectId, type) =>
    set((s) => {
      const existing = s.animations[objectId] || [];
      const filtered = existing.filter((a) => a.type !== type);
      const next = { ...s.animations };
      if (filtered.length) {
        next[objectId] = filtered;
      } else {
        delete next[objectId];
      }
      return { animations: next };
    }),
  clearObjectAnimations: (objectId) =>
    set((s) => {
      const next = { ...s.animations };
      delete next[objectId];
      return { animations: next };
    }),

  addChatMessage: (role, content, rawContent, extra) => {
    const msg = {
      id: crypto.randomUUID(),
      role,
      content,
      rawContent: rawContent || undefined,
      timestamp: Date.now(),
      ...extra,
    };
    set((state) => ({ chatMessages: [...state.chatMessages, msg] }));
    return msg;
  },

  // Scene settings (environment, lighting, grid)
  sceneSettings: {
    backgroundColor: '#f0ede8',
    fogDensity: 0.004,
    ambientIntensity: 2.2,
    directionalIntensity: 3.0,
    showGrid: true,
  },
  setSceneSettings: (settings) => set({ sceneSettings: settings }),
  updateSceneSettings: (updates) =>
    set((s) => ({ sceneSettings: { ...s.sceneSettings, ...updates } })),

  // Mesh objects registry (metadata for AI visibility — actual Three.js refs live in sceneRegistry)
  meshObjects: [],
  addMeshObjectMeta: (obj) =>
    set((s) => ({ meshObjects: [...s.meshObjects, obj] })),
  updateMeshObjectMeta: (id, updates) =>
    set((s) => ({
      meshObjects: s.meshObjects.map((o) => (o.id === id ? { ...o, ...updates } : o)),
    })),
  removeMeshObjectMeta: (id) =>
    set((s) => ({ meshObjects: s.meshObjects.filter((o) => o.id !== id) })),

  // Character mode
  characterMode: false,
  setCharacterMode: (v) => set({ characterMode: v }),
  toggleCharacterMode: () => set((s) => ({ characterMode: !s.characterMode })),

  // Voice mode state
  voiceMode: false,
  voiceTranscriptVisible: false,
  setVoiceMode: (v) => set({ voiceMode: v }),
  setVoiceTranscriptVisible: (v) => set({ voiceTranscriptVisible: v }),

  // Vision mode state
  visionMode: false,
  visionImage: null,
  visionProcessing: false,
  visionStep: null,
  visionAnalysis: null,
  visionGenMode: 'draft',
  setVisionMode: (v) => set({ visionMode: v, ...(!v && { visionImage: null, visionStep: null, visionAnalysis: null }) }),
  setVisionImage: (img) => set({ visionImage: img, visionStep: null, visionAnalysis: null }),
  setVisionProcessing: (v) => set({ visionProcessing: v }),
  setVisionStep: (step) => set({ visionStep: step }),
  setVisionAnalysis: (a) => set({ visionAnalysis: a }),
  setVisionGenMode: (mode) => set({ visionGenMode: mode }),
  resetVision: () => set({ visionMode: false, visionImage: null, visionProcessing: false, visionStep: null, visionAnalysis: null }),
}));
