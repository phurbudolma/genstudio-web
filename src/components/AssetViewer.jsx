import { AuthImage } from './AuthImage';
import { apeFileUrl, getApiKey } from '../api/ape';
import {
  Box,
  Flex,
  Text,
  Button,
  Dialog,
  DataList,
  Separator,
} from '@radix-ui/themes';
import { DownloadIcon, MagicWandIcon } from '@radix-ui/react-icons';

export function AssetViewer({ asset, onClose }) {
  const fileType = asset.source === 'generated' ? 'web_generated' : null;

  const handleDownload = async () => {
    try {
      const url = apeFileUrl(asset.fileId, fileType);
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${getApiKey()}` },
      });
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${asset.id}.${asset.format || 'png'}`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (err) {
      console.error('Download failed:', err);
    }
  };

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Content maxWidth="800px">
        <Dialog.Title>
          <Flex align="center" gap="2">
            <MagicWandIcon />
            <Text truncate>{asset.prompt || asset.id}</Text>
          </Flex>
        </Dialog.Title>

        <Flex
          justify="center"
          align="center"
          py="4"
          style={{ background: 'var(--gray-a2)', borderRadius: 'var(--radius-2)' }}
        >
          {asset.type === 'image' ? (
            <AuthImage
              fileId={asset.fileId}
              fileType={fileType}
              alt={asset.prompt || asset.id}
              style={{ maxWidth: '100%', maxHeight: '60vh', objectFit: 'contain' }}
            />
          ) : (
            <Text color="gray">{asset.type} preview</Text>
          )}
        </Flex>

        <Separator size="4" my="3" />

        <DataList.Root>
          <DataList.Item>
            <DataList.Label>Source</DataList.Label>
            <DataList.Value>{asset.source}</DataList.Value>
          </DataList.Item>
          <DataList.Item>
            <DataList.Label>Created on</DataList.Label>
            <DataList.Value>{asset.createdOn}</DataList.Value>
          </DataList.Item>
          <DataList.Item>
            <DataList.Label>Format</DataList.Label>
            <DataList.Value>{asset.format}</DataList.Value>
          </DataList.Item>
          {asset.prompt && (
            <DataList.Item>
              <DataList.Label>Prompt</DataList.Label>
              <DataList.Value>{asset.prompt}</DataList.Value>
            </DataList.Item>
          )}
          <DataList.Item>
            <DataList.Label>Created</DataList.Label>
            <DataList.Value>
              {new Date(asset.createdAt).toLocaleString()}
            </DataList.Value>
          </DataList.Item>
        </DataList.Root>

        <Flex gap="3" mt="4" justify="end">
          <Button variant="outline" onClick={handleDownload}>
            <DownloadIcon />
            Download
          </Button>
          <Dialog.Close>
            <Button variant="soft" color="gray">
              Close
            </Button>
          </Dialog.Close>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
