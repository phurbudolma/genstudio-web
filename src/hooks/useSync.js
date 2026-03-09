import { useState, useEffect, useCallback, useRef } from 'react';
import { apeGetMemory } from '../api/ape';
import { getProject as fetchProject } from '../api/sync';

export function useSync(projectId, intervalMs = 15000) {
  const [project, setProject] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState(null);
  const lastUpdatedRef = useRef(null);

  const checkSync = useCallback(async () => {
    if (!projectId) return;
    try {
      const sync = await apeGetMemory(`genstudio:sync:${projectId}`);
      if (sync && sync.lastUpdated !== lastUpdatedRef.current) {
        setSyncing(true);
        const proj = await fetchProject(projectId);
        if (proj) {
          setProject(proj);
          lastUpdatedRef.current = sync.lastUpdated;
        }
        setSyncing(false);
        setError(null);
      }
    } catch (err) {
      setError(err.message);
      setSyncing(false);
    }
  }, [projectId]);

  useEffect(() => {
    lastUpdatedRef.current = null;
    setProject(null);
    checkSync();
    const interval = setInterval(checkSync, intervalMs);
    return () => clearInterval(interval);
  }, [checkSync, intervalMs]);

  return { project, setProject, syncing, error, refresh: checkSync };
}
