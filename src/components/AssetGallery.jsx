import { useState } from 'react';
import { AssetViewer } from './AssetViewer';
import { AuthImage } from './AuthImage';
import {
  Box,
  Flex,
  Text,
  Card,
  Grid,
  ScrollArea,
  SegmentedControl,
} from '@radix-ui/themes';
import {
  DashboardIcon,
  CameraIcon,
  Pencil2Icon,
  MagicWandIcon,
  UploadIcon,
} from '@radix-ui/react-icons';

const SOURCE_ICONS = {
  camera: CameraIcon,
  drawing: Pencil2Icon,
  generated: MagicWandIcon,
  uploaded: UploadIcon,
};

const FILTERS = ['all', 'generated', 'camera', 'drawing', 'uploaded'];

export function AssetGallery({ assets = [] }) {
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('all');

  const filtered =
    filter === 'all' ? assets : assets.filter((a) => a.source === filter);

  return (
    <Flex direction="column" style={{ flex: 1, overflow: 'hidden' }}>
      <Flex
        align="center"
        gap="2"
        px="4"
        py="2"
        style={{ borderBottom: '1px solid var(--gray-a5)' }}
      >
        <DashboardIcon />
        <Text size="2" weight="medium" color="gray">
          Assets ({assets.length})
        </Text>
      </Flex>

      <Flex px="4" py="2" style={{ borderBottom: '1px solid var(--gray-a5)' }}>
        <SegmentedControl.Root value={filter} onValueChange={setFilter} size="1">
          {FILTERS.map((f) => (
            <SegmentedControl.Item key={f} value={f} style={{ textTransform: 'capitalize' }}>
              {f}
            </SegmentedControl.Item>
          ))}
        </SegmentedControl.Root>
      </Flex>

      {filtered.length === 0 ? (
        <Flex direction="column" align="center" gap="3" py="9">
          <MagicWandIcon width="24" height="24" color="var(--gray-8)" />
          <Text color="gray">No assets yet</Text>
          <Text size="1" color="gray">Generate images or upload files to get started</Text>
        </Flex>
      ) : (
        <ScrollArea style={{ flex: 1 }}>
          <Grid columns={{ initial: '2', sm: '3', md: '4' }} gap="3" p="4">
            {filtered.map((asset) => {
              const Icon = SOURCE_ICONS[asset.source] || UploadIcon;
              const fileType = asset.source === 'generated' ? 'web_generated' : null;
              return (
                <Card
                  key={asset.id}
                  variant="surface"
                  size="1"
                  onClick={() => setSelected(asset)}
                  style={{ cursor: 'pointer', padding: 0, overflow: 'hidden' }}
                >
                  {asset.type === 'image' ? (
                    <AuthImage
                      fileId={asset.fileId}
                      fileType={fileType}
                      alt={asset.prompt || asset.id}
                      style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', display: 'block' }}
                    />
                  ) : (
                    <Flex
                      align="center"
                      justify="center"
                      style={{ aspectRatio: '1', background: 'var(--gray-a3)' }}
                    >
                      <Text size="1" color="gray" style={{ textTransform: 'uppercase' }}>
                        {asset.type}
                      </Text>
                    </Flex>
                  )}
                  <Box px="2" py="1">
                    <Flex align="center" gap="1">
                      <Icon width="12" height="12" />
                      <Text size="1" color="gray">{asset.source}</Text>
                      <Text
                        size="1"
                        color="gray"
                        style={{ marginLeft: 'auto', fontFamily: 'var(--font-mono)', opacity: 0.6 }}
                      >
                        {asset.createdOn}
                      </Text>
                    </Flex>
                    {asset.prompt && (
                      <Text
                        size="1"
                        color="gray"
                        style={{
                          display: 'block',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {asset.prompt}
                      </Text>
                    )}
                  </Box>
                </Card>
              );
            })}
          </Grid>
        </ScrollArea>
      )}

      {selected && (
        <AssetViewer asset={selected} onClose={() => setSelected(null)} />
      )}
    </Flex>
  );
}
