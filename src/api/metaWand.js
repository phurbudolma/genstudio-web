const META_WAND_TOKEN = 'OCAQDhddrZAYPv3G7lTEwESK7LzmZCLGSQrbjftgJaGHLIDcUt7do8beCIMifoZBXk58LhdcY6GA80XWBMCdFPJ2K4KkX0DDagKBsEj7cKwZDZD';
const META_WAND_BASE = import.meta.env.VITE_META_WAND_BASE || '/meta-wand-api';

function proxyUrl(endpoint) {
  return `${META_WAND_BASE}/${endpoint}?access_token=${encodeURIComponent(META_WAND_TOKEN)}`;
}

export async function generateMesh({ imageDataUrl, prompt, genModel = 'meshy-latest', targetPolycount = 500 }) {
  const rawBase64 = imageDataUrl.replace(/^data:[^;]+;base64,/, '');

  const payload = {
    asset_type: 'mesh',
    asset_sub_type: 'full',
    text_prompt: prompt ?? '3D object',
    reference_assets: [
      { type: 'image', url: rawBase64, url_type: 'base_64', file_ext: 'jpg' },
    ],
    attributes: {
      gen_model: genModel,
      target_polycount: targetPolycount,
      meshgen_output_formats: ['glb'],
    },
    request_id: crypto.randomUUID(),
  };

  const res = await fetch(proxyUrl('meta_wand_v2_generate'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Meta Wand generate failed: ${res.status} — ${text}`);
  }

  const data = await res.json();
  console.log('[MetaWand] generate response:', JSON.stringify(data).slice(0, 500));
  if (data.error?.message) throw new Error(`Meta Wand error: ${data.error.message}`);
  if (!data.generation_task_id) throw new Error('Meta Wand returned no generation_task_id.');

  return { taskId: data.generation_task_id };
}

export async function pollMeshStatus({ taskId }) {
  const res = await fetch(proxyUrl('meta_wand_v2_generate_results'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ generation_task_id: taskId }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Meta Wand poll failed: ${res.status} — ${text}`);
  }

  const data = await res.json();
  console.log('[MetaWand] poll response:', JSON.stringify(data).slice(0, 500));

  if (data.error?.message) {
    throw new Error(`Meta Wand poll error: ${data.error.message}`);
  }

  return {
    status: data.status,
    progress: data.progress_ratio ?? 0,
    success: data.success ?? false,
    message: data.message ?? null,
  };
}

export async function fetchMeshAsset({ taskId }) {
  const res = await fetch(proxyUrl('meta_wand_v2_fetch_asset'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      asset_id: taskId,
      fetch_asset_url_type: 'CDN',
      query_b64s: true,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Meta Wand fetch_asset failed: ${res.status} — ${text}`);
  }

  const asset = await res.json();
  if (asset.error?.message) throw new Error(`Meta Wand fetch error: ${asset.error.message}`);

  const part = asset.asset_parts?.[0];

  // Inline base64 from the API response (CDN URLs also have CORS issues)
  const meshB64s = part?.mesh_b64s;
  const glbB64 = meshB64s?.glb;
  const fbxB64 = meshB64s?.fbx;
  const inlineB64 = glbB64 ?? fbxB64;
  const inlineFormat = glbB64 ? 'glb' : 'fbx';

  if (inlineB64) {
    return { meshBase64: inlineB64, format: inlineFormat, source: 'inline' };
  }

  throw new Error(`No mesh found in Meta Wand response. URLs: ${JSON.stringify(part?.mesh_urls)}`);
}
