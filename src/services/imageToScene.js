import { getApiKey } from '../api/ape';
import { useStore } from '../store/useStore';
import { executeAiResponse } from './commandExecutor';

const APE_BASE = import.meta.env.VITE_APE_BASE || '/ape-api';

const DEMO_FOOTPRINTS = [
  { cx: 0, cz: 0, hw: 4.5, hd: 4.5 },
];

/**
 * Find an empty spot on the XZ ground plane that doesn't overlap any
 * existing object or group. Searches outward in a spiral from the origin,
 * biased toward the positive-x/positive-z quadrant (visible from the
 * default camera at [18,12,18]).
 */
function findEmptySpot(radiusNeeded, elevation = 0) {
  const store = useStore.getState();
  const occupied = [...DEMO_FOOTPRINTS];
  const pad = 1.5;

  for (const g of Object.values(store.groups)) {
    const members = store.objects.filter((o) => o.groupId === g.id);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const m of members) {
      const wx = g.position[0] + m.position[0];
      const wz = g.position[2] + m.position[2];
      const sx = (m.scale[0] || 1) / 2;
      const sz = (m.scale[2] || 1) / 2;
      minX = Math.min(minX, wx - sx);
      maxX = Math.max(maxX, wx + sx);
      minZ = Math.min(minZ, wz - sz);
      maxZ = Math.max(maxZ, wz + sz);
    }
    if (isFinite(minX)) {
      const cx = (minX + maxX) / 2;
      const cz = (minZ + maxZ) / 2;
      occupied.push({ cx, cz, hw: (maxX - minX) / 2 + pad, hd: (maxZ - minZ) / 2 + pad });
    }
  }

  for (const o of store.objects) {
    if (o.groupId) continue;
    const sx = (o.scale[0] || 1) / 2;
    const sz = (o.scale[2] || 1) / 2;
    occupied.push({ cx: o.position[0], cz: o.position[2], hw: sx + pad, hd: sz + pad });
  }

  const r = radiusNeeded + pad;

  function overlaps(x, z) {
    for (const b of occupied) {
      if (Math.abs(x - b.cx) < r + b.hw && Math.abs(z - b.cz) < r + b.hd) return true;
    }
    return false;
  }

  // Spiral outward from origin, step size = radiusNeeded * 2
  const step = Math.max(radiusNeeded * 2.5, 4);
  for (let ring = 1; ring <= 8; ring++) {
    const dist = ring * step;
    // Try positions around the ring, favor the +x/+z quadrant first
    const angles = [
      Math.PI / 4,      // +x,+z (front-right from camera)
      0,                 // +x
      Math.PI / 2,       // +z
      -Math.PI / 4,      // +x,-z
      3 * Math.PI / 4,   // -x,+z
      Math.PI,           // -x
      -Math.PI / 2,      // -z
      -3 * Math.PI / 4,  // -x,-z
    ];
    for (const angle of angles) {
      const x = Math.round(Math.cos(angle) * dist * 10) / 10;
      const z = Math.round(Math.sin(angle) * dist * 10) / 10;
      if (!overlaps(x, z)) return [x, elevation, z];
    }
  }

  return [10 + Math.random() * 10, elevation, 10 + Math.random() * 10];
}

/**
 * Step 1: Analyze an image with GPT-4o Vision to produce a structured
 * decomposition into primitive shapes (box, sphere, cylinder, cone, torus).
 */
async function analyzeImage(imageDataUrl) {
  const body = {
    model: 'gpt-4o',
    messages: [
      {
        role: 'system',
        content: `You are a 3D scene decomposition expert. Given an image, analyze the main subject and break it down into simple geometric primitives that could approximate its shape.

For each part, identify:
- name: descriptive label (e.g. "car body", "wheel front-left", "tree trunk")
- shape: one of box, sphere, cylinder, cone, torus
- color: hex color that best matches that part
- relative_position: [x, y, z] coordinates where the ground plane is y=0, scale is roughly 1 unit = 1 meter
- scale: [x, y, z] scale factors (default [1,1,1])

Think about the subject as if you were building it from children's building blocks. Use the minimum number of primitives needed to make it recognizable (typically 3-15 parts). Position the object centered around x=0, z=0.

IMPORTANT positioning rules:
- For ground objects (cars, buildings, furniture, trees, people, animals on the ground): the LOWEST part of the object must sit on the ground at y=0. All part positions should use y values ≥ 0 so nothing clips through the floor. Example: a car's wheels at y=0.3, body at y=0.7.
- For elevated/sky objects (birds, clouds, moons, suns, airplanes, helicopters, drones, kites, hot air balloons, flying creatures): position parts at their natural height above ground. Example: a cloud at y=10-15, a bird at y=6-10.

Also determine the placement type:
- "ground" for objects that rest on the ground (cars, buildings, trees, furniture, people, land animals, etc.)
- "elevated" for objects that float or fly above the ground (birds, clouds, moon, sun, airplanes, etc.)
And provide an elevation value: 0 for ground objects, or the appropriate height in meters for elevated objects (e.g. 8 for birds, 12 for clouds, 20 for moon/sun).

Respond ONLY with a JSON object:
{
  "subject": "short description of what the image shows",
  "placement": "ground" or "elevated",
  "elevation": 0,
  "parts": [
    { "name": "...", "shape": "...", "color": "#hex", "position": [x, y, z], "scale": [x, y, z] },
    ...
  ]
}`,
      },
      {
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: imageDataUrl, detail: 'high' } },
          { type: 'text', text: 'Decompose the main subject of this image into simple 3D geometric primitives. Be specific about positions and scales so the parts fit together correctly.' },
        ],
      },
    ],
    temperature: 0.3,
    max_tokens: 2048,
    stream: false,
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'scene_decomposition',
        strict: true,
        schema: {
          type: 'object',
          properties: {
            subject: { type: 'string' },
            placement: { type: 'string', enum: ['ground', 'elevated'] },
            elevation: { type: 'number' },
            parts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  shape: { type: 'string', enum: ['box', 'sphere', 'cylinder', 'cone', 'torus'] },
                  color: { type: 'string' },
                  position: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 },
                  scale: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 },
                },
                required: ['name', 'shape', 'color', 'position', 'scale'],
                additionalProperties: false,
              },
            },
          },
          required: ['subject', 'placement', 'elevation', 'parts'],
          additionalProperties: false,
        },
      },
    },
  };

  const res = await fetch(`${APE_BASE}/models/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getApiKey()}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Vision analysis failed: ${res.status} — ${text}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content ?? '{}';

  try {
    return JSON.parse(content);
  } catch {
    throw new Error('Failed to parse vision analysis response');
  }
}

/**
 * Step 2: Convert the structured analysis into scene-command blocks
 * via GPT-4o, which understands the scene context and can place objects
 * with proper coordinates and the project's color palette.
 */
async function generateSceneCommands(analysis) {
  const store = useStore.getState();
  const { objects } = store;

  const existingContext = objects.length > 0
    ? `\nExisting scene objects:\n${objects.map((o) => `- "${o.name}" at [${o.position.join(', ')}]`).join('\n')}`
    : '\nThe scene is currently empty.';

  const partsDescription = analysis.parts
    .map((p) => `- ${p.name}: ${p.shape}, color ${p.color}, position [${p.position.join(', ')}], scale [${p.scale.join(', ')}]`)
    .join('\n');

  const body = {
    model: 'gpt-4o',
    messages: [
      {
        role: 'system',
        content: `You are a scene builder for a 3D creation tool. You receive a structured decomposition of an image subject into geometric primitives, and you must output scene-command blocks to create all the parts in the 3D scene.

${existingContext}

Output your response as a short confirmation message followed by a single scene-command block containing ALL the add_object actions. Use this format:

\`\`\`scene-command
[{"action": "add_object", "params": {"name": "...", "geometry": "box|sphere|cylinder|cone|torus", "color": "#hex", "position": [x,y,z], "scale": [x,y,z]}}, ...]
\`\`\`

Rules:
- PRESERVE the Y positions from the analysis — do NOT flatten to y=0. Ground objects should have their lowest part sitting at y≈0. Elevated/sky objects should keep their natural heights.
- Keep the original relative spacing between parts, but shift X and Z so the assembly is centered near x=0, z=0
- Use the colors from the analysis
- Give each part a descriptive name
- After the command block, include a scene-suggestions block with 3-4 follow-up actions

\`\`\`scene-suggestions
[{"object_id": "new", "items": [{"label": "...", "prefill": "..."}]}]
\`\`\``,
      },
      {
        role: 'user',
        content: `Create a 3D scene from this decomposition of "${analysis.subject}":\n\n${partsDescription}\n\nPlace all parts as add_object commands. Keep the spatial relationships intact.`,
      },
    ],
    temperature: 0.2,
    max_tokens: 2048,
    stream: false,
  };

  const res = await fetch(`${APE_BASE}/models/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getApiKey()}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Scene generation failed: ${res.status} — ${text}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

/**
 * Full pipeline: image → analysis → scene commands → execute.
 * Calls onStep('analyzing') and onStep('building') to drive UI updates.
 */
export async function imageToScene(imageDataUrl, onStep) {
  onStep?.('analyzing');
  const analysis = await analyzeImage(imageDataUrl);

  useStore.getState().setVisionAnalysis(analysis);
  onStep?.('building');

  const objectsBefore = useStore.getState().objects.map((o) => o.id);

  const rawResponse = await generateSceneCommands(analysis);
  console.log('[imageToScene] Raw scene response:', rawResponse);

  const displayText = executeAiResponse(rawResponse);

  const objectsAfter = useStore.getState().objects;
  const newIds = objectsAfter.filter((o) => !objectsBefore.includes(o.id)).map((o) => o.id);

  const elevation = analysis.placement === 'elevated' ? (analysis.elevation || 8) : 0;

  if (newIds.length > 1) {
    const groupId = useStore.getState().createGroup(analysis.subject, newIds);

    const members = useStore.getState().objects.filter((o) => o.groupId === groupId);
    let maxExtent = 0;
    for (const m of members) {
      const ex = Math.abs(m.position[0]) + (m.scale[0] || 1) / 2;
      const ez = Math.abs(m.position[2]) + (m.scale[2] || 1) / 2;
      maxExtent = Math.max(maxExtent, ex, ez);
    }

    const spot = findEmptySpot(maxExtent, elevation);
    useStore.getState().updateGroup(groupId, { position: spot });
    console.log(`[imageToScene] Grouped ${newIds.length} objects as "${analysis.subject}" (${analysis.placement}) → placed at [${spot.join(', ')}]`);
  } else if (newIds.length === 1) {
    const obj = useStore.getState().objects.find((o) => o.id === newIds[0]);
    if (obj) {
      const extent = Math.max((obj.scale[0] || 1), (obj.scale[2] || 1)) / 2;
      const spot = findEmptySpot(extent, elevation);
      useStore.getState().updateObject(newIds[0], { position: spot });
    }
  }

  useStore.getState().addChatMessage('assistant', displayText, rawResponse);

  onStep?.('done');
  return { analysis, displayText };
}
