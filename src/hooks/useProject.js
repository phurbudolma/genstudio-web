import { useCallback } from 'react';
import { updateProject, addAssetToProject } from '../api/sync';
import { apeFileUrl } from '../api/ape';

export function useProject(project, setProject, refresh) {
  const addAsset = useCallback(
    async (asset) => {
      if (!project) return;
      const updated = await addAssetToProject(project.id, asset);
      setProject(updated);
    },
    [project, setProject],
  );

  const saveProject = useCallback(
    async (changes) => {
      if (!project) return;
      const updated = { ...project, ...changes };
      await updateProject(project.id, updated);
      setProject(updated);
    },
    [project, setProject],
  );

  const createAssetRecord = useCallback(
    ({ fileId, type = 'image', source = 'generated', prompt = null, format = 'png', fileType = null }) => ({
      id: `asset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      fileId,
      url: apeFileUrl(fileId, fileType),
      thumbnail: null,
      source,
      prompt,
      format,
      createdAt: Date.now(),
      createdOn: 'web',
    }),
    [],
  );

  return { addAsset, saveProject, createAssetRecord };
}
