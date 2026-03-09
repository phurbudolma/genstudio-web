import { useState, useRef } from 'react';
import { Text, Flex, ScrollArea } from '@radix-ui/themes';
import shapesGridIcon from '../icons/shapes-grid.svg';
import plusIcon from '../icons/plus.svg';
import caretLeftIcon from '../icons/caret-left.svg';

const ASSET_FILTERS = ['All', 'Images', 'Audio', '3D'];

function dateGroup(ts) {
  if (!ts) return 'Unknown';
  const ms = ts < 1e12 ? ts * 1000 : ts;
  const d = new Date(ms);
  const now = new Date();
  const diff = now - d;
  if (diff < 86400000) return 'Today';
  if (diff < 172800000) return 'Yesterday';
  if (diff < 604800000) return 'This Week';
  if (diff < 2592000000) return 'This Month';
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function AssetListPanel({ title = 'Assets', project, onBack, emptyTitle, emptySubtitle }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [sortNewest, setSortNewest] = useState(true);
  const fileInputRef = useRef(null);

  const assets = project?.assets || [];

  const filtered = assets.filter((a) => {
    if (search) {
      const q = search.toLowerCase();
      const match = (a.prompt || a.name || a.id || '').toLowerCase().includes(q);
      if (!match) return false;
    }
    if (filter === 'Images') return (a.format || '').match(/png|jpg|jpeg|webp|svg/i);
    if (filter === 'Audio') return (a.format || '').match(/mp3|wav|ogg|m4a/i);
    if (filter === '3D') return (a.format || '').match(/glb|gltf|obj|fbx/i);
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const ta = a.timestamp || a.createdAt || 0;
    const tb = b.timestamp || b.createdAt || 0;
    return sortNewest ? tb - ta : ta - tb;
  });

  const groups = {};
  for (const asset of sorted) {
    const label = dateGroup(asset.timestamp || asset.createdAt);
    if (!groups[label]) groups[label] = [];
    groups[label].push(asset);
  }

  const handleUpload = () => {
    fileInputRef.current?.click();
  };

  return (
    <Flex direction="column" gap="3" pt="4" style={{ height: '100%' }}>
      <Flex align="center" gap="2" px="2">
        <button className="sidebar-back-btn" onClick={onBack}>
          <img src={caretLeftIcon} alt="" style={{ width: 10, height: 16 }} />
        </button>
        <Text size="4" weight="bold" style={{ letterSpacing: '-0.2px', color: '#000', flex: 1 }}>
          {title}
        </Text>
        <button className="sidebar-back-btn" onClick={handleUpload} title="Upload asset">
          <img src={plusIcon} alt="" style={{ width: 14, height: 14, opacity: 0.7 }} />
        </button>
      </Flex>
      <input ref={fileInputRef} type="file" accept="image/*,audio/*,.glb,.gltf" style={{ display: 'none' }} />

      <div className="asset-search-row">
        <input
          className="asset-search-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search assets..."
        />
      </div>

      <Flex gap="1" px="2" style={{ flexWrap: 'wrap' }}>
        {ASSET_FILTERS.map((f) => (
          <button
            key={f}
            className={`asset-filter-chip ${filter === f ? 'asset-filter-chip-active' : ''}`}
            onClick={() => setFilter(f)}
          >
            <Text size="1">{f}</Text>
          </button>
        ))}
        <button
          className="asset-filter-chip"
          onClick={() => setSortNewest((v) => !v)}
          title={sortNewest ? 'Newest first' : 'Oldest first'}
        >
          <Text size="1">{sortNewest ? 'Newest' : 'Oldest'}</Text>
        </button>
      </Flex>

      <ScrollArea style={{ flex: 1 }}>
        {!project ? (
          <Flex direction="column" align="center" gap="2" py="6" px="2">
            <Text size="2" color="gray" align="center">{emptyTitle || 'Select a game first'}</Text>
            <Text size="1" color="gray" align="center">{emptySubtitle || 'Assets are shown per game'}</Text>
          </Flex>
        ) : sorted.length === 0 ? (
          <Flex direction="column" align="center" gap="2" py="6" px="2">
            <img src={shapesGridIcon} alt="" style={{ width: 24, height: 24, opacity: 0.2 }} />
            <Text size="2" color="gray" align="center">No assets yet</Text>
            <Text size="1" color="gray" align="center">Use the prompt to generate assets</Text>
          </Flex>
        ) : (
          <Flex direction="column" gap="3" px="2" pb="2">
            {Object.entries(groups).map(([label, items]) => (
              <Flex key={label} direction="column" gap="2">
                <Text size="1" weight="medium" style={{ color: 'rgba(0,0,0,0.4)' }}>{label}</Text>
                <div className="asset-grid">
                  {items.map((asset) => (
                    <div key={asset.id} className="asset-grid-item" title={asset.prompt || asset.name || asset.id}>
                      <Text size="1" style={{ color: 'rgba(0,0,0,0.6)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {asset.prompt?.slice(0, 20) || asset.name || asset.format || 'Asset'}
                      </Text>
                    </div>
                  ))}
                </div>
              </Flex>
            ))}
          </Flex>
        )}
      </ScrollArea>
    </Flex>
  );
}
