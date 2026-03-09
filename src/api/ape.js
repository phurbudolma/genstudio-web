const APE_BASE = import.meta.env.VITE_APE_BASE || '/ape-api';

const DEFAULT_API_KEY = '23a2e740-5bd7-474e-9953-a3f1399a7ab1';

export const getApiKey = () =>
  localStorage.getItem('ape_api_key') || DEFAULT_API_KEY;

export const setApiKey = (key) => localStorage.setItem('ape_api_key', key);

const apeHeaders = () => ({
  Authorization: `Bearer ${getApiKey()}`,
  'Content-Type': 'application/json',
});

export async function apeChat({
  conversationId,
  message,
  model = 'gpt-4o',
  attachment = null,
}) {
  const url = conversationId
    ? `${APE_BASE}/conversations/${conversationId}/sync`
    : `${APE_BASE}/conversations/sync`;

  const body = {
    name: 'llm-text-gen',
    model_api_name: model,
    user: message,
  };
  if (attachment) body.attachment = attachment;

  const res = await fetch(url, {
    method: 'POST',
    headers: apeHeaders(),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`APE chat failed: ${res.status}`);
  return res.json();
}

export async function apeGenerateImage({
  prompt,
  model = 'gpt-image-1',
  size = '1024x1024',
  quality,
}) {
  const body = { prompt, model, size };
  if (quality) body.quality = quality;
  const res = await fetch(`${APE_BASE}/models/v1/images`, {
    method: 'POST',
    headers: apeHeaders(),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`APE image gen failed: ${res.status}`);
  const data = await res.json();

  if (data.file_id) return data;

  const b64 = data.data?.[0]?.b64_json;
  if (b64) {
    const blob = base64ToBlob(b64, 'image/png');
    const file = new File([blob], `gen_${Date.now()}.png`, { type: 'image/png' });
    const upload = await apeUploadFile(file);
    return {
      file_id: upload.file_id || upload.id,
      b64_preview: `data:image/png;base64,${b64.slice(0, 200)}`,
    };
  }

  return data;
}

function base64ToBlob(b64, mimeType) {
  const bytes = atob(b64);
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  return new Blob([arr], { type: mimeType });
}

export async function apeUploadFile(file) {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`${APE_BASE}/files/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${getApiKey()}` },
    body: formData,
  });
  if (!res.ok) throw new Error(`APE file upload failed: ${res.status}`);
  return res.json();
}

export function apeFileUrl(fileId, type = null) {
  const params = type ? `?file_type=${type}` : '';
  return `${APE_BASE}/files/${fileId}${params}`;
}

export async function apeGetMemory(key) {
  const res = await fetch(`${APE_BASE}/structured-memories/${key}`, {
    headers: apeHeaders(),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`APE get memory failed: ${res.status}`);
  const data = await res.json();
  return data.value ?? data;
}

export async function apeSetMemory(key, value) {
  const res = await fetch(`${APE_BASE}/structured-memories/${key}`, {
    method: 'POST',
    headers: apeHeaders(),
    body: JSON.stringify(value),
  });
  if (!res.ok) throw new Error(`APE set memory failed: ${res.status}`);
  return res.json();
}

const blobUrlCache = new Map();

export async function apeGetFileAsBlob(fileId, fileType = null) {
  const cacheKey = `${fileId}:${fileType}`;
  if (blobUrlCache.has(cacheKey)) return blobUrlCache.get(cacheKey);

  const url = apeFileUrl(fileId, fileType);
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${getApiKey()}` },
  });
  if (!res.ok) throw new Error(`File fetch failed: ${res.status}`);
  const blob = await res.blob();
  const blobUrl = URL.createObjectURL(blob);
  blobUrlCache.set(cacheKey, blobUrl);
  return blobUrl;
}

export async function apeListConversations() {
  const res = await fetch(`${APE_BASE}/conversations`, {
    headers: apeHeaders(),
  });
  if (!res.ok) return [];
  return res.json();
}

async function downloadFileAsBase64(fileId) {
  const maxAttempts = 3;
  let lastErr = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const res = await fetch(`${APE_BASE}/files/${fileId}?file_type=web_generated`, {
        headers: apeHeaders(),
      });
      if (res.ok) {
        const buffer = await res.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        return {
          base64: btoa(binary),
          contentType: res.headers.get('content-type') ?? 'image/png',
        };
      }
      lastErr = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
  throw new Error(`APE file download failed after ${maxAttempts} attempts: ${lastErr}`);
}

export async function apeInterpretDrawing({ drawingDataUrl }) {
  const body = {
    model: 'gpt-4o',
    messages: [
      {
        role: 'system',
        content:
          'You are a creative assistant helping interpret hand-drawn sketches for 3D object generation. ' +
          'Given a sketch, return exactly 2-3 short, vivid descriptions of what the sketch could represent as a 3D object. ' +
          'Each description should be 3-8 words, suitable as a prompt for an image generation model. ' +
          'Focus on the object\'s form, not the drawing style. ' +
          'Respond ONLY with a JSON object: { "suggestions": ["...", "...", "..."] }',
      },
      {
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: drawingDataUrl, detail: 'high' } },
          { type: 'text', text: 'What 3D object could this sketch represent? Give 2-3 short suggestions.' },
        ],
      },
    ],
    temperature: 0.7,
    max_tokens: 256,
    stream: false,
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'sketch_suggestions',
        strict: true,
        schema: {
          type: 'object',
          properties: {
            suggestions: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 3 },
          },
          required: ['suggestions'],
          additionalProperties: false,
        },
      },
    },
  };

  const res = await fetch(`${APE_BASE}/models/v1/chat/completions`, {
    method: 'POST',
    headers: apeHeaders(),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`APE interpretDrawing failed: ${res.status} — ${text}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content ?? '{}';
  let suggestions = [];
  try {
    const parsed = JSON.parse(content);
    suggestions = parsed.suggestions ?? [];
  } catch {
    suggestions = Array.from(content.matchAll(/"([^"]{3,60})"/g)).map((m) => m[1]).slice(0, 3);
  }

  if (suggestions.length === 0) {
    suggestions = ['A 3D object based on the sketch'];
  }

  return suggestions;
}

export async function apeGenerateFromDrawing({ drawingDataUrl, prompt }) {
  const defaultPrompt =
    'Based on this 2D sketch, generate a high-quality 3D rendered image of the object. ' +
    'Render it as a clean, stylized 3D model on a white background with soft studio lighting. ' +
    'Make it look like a polished game asset.';
  const userPrompt = prompt ?? defaultPrompt;

  const styleEnforcement =
    ', 3D rendered, high-quality CGI, clean white background, soft studio lighting, ' +
    'isometric-style 3D model, sharp details, no shadows on background';
  const finalPrompt = userPrompt.trimEnd() + styleEnforcement;

  const body = {
    name: 'llm-image-gen',
    model_api_name: 'nano-banana',
    user: finalPrompt,
    output_type: 'file_id',
    attachment: [drawingDataUrl],
  };

  const res = await fetch(`${APE_BASE}/conversations?sync=true`, {
    method: 'POST',
    headers: apeHeaders(),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`APE generateFromDrawing failed: ${res.status} — ${text}`);
  }

  const data = await res.json();
  const fileId = data.result?.file_id?.[0];
  const b64 = data.result?.b64_json;

  if (!fileId && !b64) {
    throw new Error('APE generateFromDrawing returned no file_id or b64_json.');
  }

  if (fileId) {
    const { base64, contentType } = await downloadFileAsBase64(fileId);
    return { data: `data:${contentType};base64,${base64}`, fileId };
  }

  return { data: `data:image/png;base64,${b64}`, fileId: null };
}
