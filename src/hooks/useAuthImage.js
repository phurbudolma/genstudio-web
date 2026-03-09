import { useState, useEffect } from 'react';
import { apeGetFileAsBlob } from '../api/ape';

export function useAuthImage(fileId, fileType = null) {
  const [src, setSrc] = useState(null);
  const [loading, setLoading] = useState(!!fileId);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!fileId) {
      setSrc(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    apeGetFileAsBlob(fileId, fileType)
      .then((blobUrl) => {
        if (!cancelled) {
          setSrc(blobUrl);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [fileId, fileType]);

  return { src, loading, error };
}
