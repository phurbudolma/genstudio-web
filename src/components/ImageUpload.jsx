import { useState, useRef, useCallback } from 'react';
import { apeUploadFile } from '../api/ape';
import {
  Box,
  Flex,
  Text,
  Card,
  IconButton,
  Spinner,
} from '@radix-ui/themes';
import { UploadIcon, Cross2Icon } from '@radix-ui/react-icons';

export function ImageUpload({ onAssetCreated }) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(null);
  const fileInputRef = useRef(null);

  const handleFile = useCallback(
    async (file) => {
      if (!file || !file.type.startsWith('image/')) return;

      const reader = new FileReader();
      reader.onload = (e) => setPreview(e.target.result);
      reader.readAsDataURL(file);

      setUploading(true);
      try {
        const result = await apeUploadFile(file);
        const fileId = result.file_id || result.id;
        if (fileId && onAssetCreated) {
          const ext = file.name.split('.').pop() || 'png';
          onAssetCreated({ fileId, source: 'uploaded', format: ext });
        }
        setTimeout(() => setPreview(null), 2000);
      } catch (err) {
        console.error('Upload failed:', err);
      } finally {
        setUploading(false);
      }
    },
    [onAssetCreated],
  );

  const onDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile],
  );

  const onPaste = useCallback(
    (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          handleFile(item.getAsFile());
          break;
        }
      }
    },
    [handleFile],
  );

  return (
    <Flex
      align="center"
      justify="center"
      p="6"
      style={{ flex: 1 }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      onPaste={onPaste}
      tabIndex={0}
    >
      {preview ? (
        <Box style={{ position: 'relative', maxWidth: 400 }}>
          <img
            src={preview}
            alt="Upload preview"
            style={{
              display: 'block',
              maxWidth: '100%',
              maxHeight: '60vh',
              borderRadius: 'var(--radius-3)',
            }}
          />
          {uploading && (
            <Flex
              align="center"
              justify="center"
              direction="column"
              gap="2"
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(0, 0, 0, 0.6)',
                borderRadius: 'var(--radius-3)',
                color: 'white',
              }}
            >
              <Spinner size="3" />
              <Text size="2">Uploading...</Text>
            </Flex>
          )}
          {!uploading && (
            <IconButton
              variant="solid"
              color="gray"
              size="1"
              onClick={() => setPreview(null)}
              style={{ position: 'absolute', top: 8, right: 8 }}
            >
              <Cross2Icon />
            </IconButton>
          )}
        </Box>
      ) : (
        <Card
          variant="surface"
          onClick={() => fileInputRef.current?.click()}
          style={{
            width: '100%',
            maxWidth: 500,
            padding: '64px 24px',
            cursor: 'pointer',
            border: dragging
              ? '2px dashed var(--accent-9)'
              : '2px dashed var(--gray-a6)',
            background: dragging ? 'var(--accent-a2)' : undefined,
          }}
        >
          <Flex direction="column" align="center" gap="3">
            <UploadIcon width="24" height="24" />
            <Text color="gray">Drop image here, paste, or click to upload</Text>
          </Flex>
        </Card>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => e.target.files[0] && handleFile(e.target.files[0])}
      />
    </Flex>
  );
}
