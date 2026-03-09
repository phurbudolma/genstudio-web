import { useState, useCallback, useRef, useEffect } from 'react';
import { Text, ScrollArea } from '@radix-ui/themes';
import {
  CubeIcon,
  ImageIcon,
  ChevronRightIcon,
} from '@radix-ui/react-icons';
import { useStore } from '../store/useStore';
import { PropertyInspector } from './PropertyInspector';

function FolderIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M1.5 3C1.22386 3 1 3.22386 1 3.5V11.5C1 11.7761 1.22386 12 1.5 12H13.5C13.7761 12 14 11.7761 14 11.5V5.5C14 5.22386 13.7761 5 13.5 5H7.20711L5.85355 3.64645C5.75979 3.55268 5.63261 3.5 5.5 3.5H5L1.5 3Z" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeOpacity="0.6" strokeWidth="0.5"/>
    </svg>
  );
}

const DEMO_OBJECTS = [
  { id: 'demo-platform', label: 'Platform', type: 'mesh' },
  { id: 'demo-cube', label: 'Cube', type: 'mesh' },
  { id: 'demo-sphere', label: 'Sphere', type: 'mesh' },
  { id: 'demo-torus', label: 'Torus', type: 'mesh' },
];

function statusLabel(status) {
  if (status === 'generating') return 'Generating…';
  if (status === 'loading') return 'Loading mesh…';
  if (status === 'transitioning') return 'Materializing…';
  if (status === 'failed') return 'Failed';
  return null;
}

/* ─── Context Menu ─── */

function ContextMenu({ x, y, items, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  useEffect(() => {
    if (!ref.current) return;
    const r = ref.current.getBoundingClientRect();
    if (r.right > window.innerWidth)
      ref.current.style.left = `${window.innerWidth - r.width - 8}px`;
    if (r.bottom > window.innerHeight)
      ref.current.style.top = `${window.innerHeight - r.height - 8}px`;
  }, []);

  return (
    <div ref={ref} className="scene-tree-ctx" style={{ left: x, top: y }}>
      {items.map((item, i) =>
        item.separator ? (
          <div key={i} className="scene-tree-ctx-sep" />
        ) : (
          <button
            key={i}
            className={`scene-tree-ctx-item ${item.danger ? 'scene-tree-ctx-item-danger' : ''}`}
            onClick={() => {
              item.onClick();
              onClose();
            }}
          >
            {item.label}
          </button>
        ),
      )}
    </div>
  );
}

/* ─── Tree Node ─── */

function TreeNode({
  label,
  icon,
  status,
  selected,
  depth = 0,
  hasChildren = false,
  expanded = false,
  onToggleExpand,
  onClick,
  onContextMenu,
  renaming,
  renameValue,
  onRenameChange,
  onRenameCommit,
  onRenameCancel,
  children,
}) {
  const inputRef = useRef(null);

  useEffect(() => {
    if (renaming && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [renaming]);

  return (
    <>
      <div
        className={`scene-tree-node ${selected ? 'scene-tree-node-selected' : ''}`}
        onClick={onClick}
        onContextMenu={onContextMenu}
        role="treeitem"
        aria-selected={selected}
        aria-expanded={hasChildren ? expanded : undefined}
      >
        <div
          className="scene-tree-node-content"
          style={{ paddingLeft: 4 + depth * 20 }}
        >
          <span
            className={`scene-tree-chevron ${hasChildren ? 'scene-tree-chevron-active' : ''} ${hasChildren && expanded ? 'scene-tree-chevron-expanded' : ''}`}
            onClick={
              hasChildren
                ? (e) => {
                    e.stopPropagation();
                    onToggleExpand?.();
                  }
                : undefined
            }
          >
            {hasChildren && <ChevronRightIcon />}
          </span>

          <span className="scene-tree-icon">{icon}</span>

          {renaming ? (
            <input
              ref={inputRef}
              className="scene-tree-rename-input"
              value={renameValue}
              onChange={(e) => onRenameChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onRenameCommit();
                if (e.key === 'Escape') onRenameCancel();
                e.stopPropagation();
              }}
              onBlur={onRenameCommit}
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <span className="scene-tree-label" title={label}>
              {label}
            </span>
          )}

          {status && !renaming && (
            <span
              className={`scene-tree-status ${status === 'Failed' ? 'scene-tree-status-error' : ''}`}
            >
              {status}
            </span>
          )}
        </div>
      </div>
      {hasChildren && expanded && children}
    </>
  );
}

/* ─── Right Sidebar ─── */

const MIN_PANE_HEIGHT = 80;

export function RightSidebar({
  sceneObjects,
}) {
  const selectedId = sceneObjects?.selectedId;
  const dynamicIds = sceneObjects?.objectIds ?? [];

  const primitiveObjects = useStore((s) => s.objects);
  const groups = useStore((s) => s.groups);
  const selectedPrimitiveId = useStore((s) => s.selectedPrimitiveId);
  const selectedGroupId = useStore((s) => s.selectedGroupId);
  const hiddenDemoIds = useStore((s) => s.hiddenDemoIds);

  const visibleDemoObjects = DEMO_OBJECTS.filter((o) => !hiddenDemoIds.has(o.id));

  const [expandedGroups, setExpandedGroups] = useState({});
  const [multiSelectedIds, setMultiSelectedIds] = useState(new Set());
  const [lastClickedId, setLastClickedId] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');

  const [topHeight, setTopHeight] = useState(null);
  const containerRef = useRef(null);
  const dragging = useRef(false);

  const toggleExpand = useCallback((id) => {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  /* split-pane drag */
  const handleDragStart = useCallback((e) => {
    e.preventDefault();
    dragging.current = true;
    const onMove = (ev) => {
      if (!dragging.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const y = ev.clientY - rect.top;
      setTopHeight(
        Math.max(MIN_PANE_HEIGHT, Math.min(y, rect.height - MIN_PANE_HEIGHT)),
      );
    };
    const onUp = () => {
      dragging.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, []);

  useEffect(() => {
    if (topHeight !== null || !containerRef.current) return;
    const h = containerRef.current.getBoundingClientRect().height;
    setTopHeight(Math.round(h * 0.5));
  }, [topHeight]);

  /* dynamic items from useSceneObjects hook */
  const dynamicItems = dynamicIds.map((id) => {
    const obj = sceneObjects.getObject(id);
    return {
      id,
      label: obj?.prompt || 'Object',
      type: obj?.meshVisible ? 'mesh' : 'billboard',
      status: statusLabel(obj?.status),
    };
  });

  /* ─── selection helpers ─── */

  const selectPrimitiveSingle = useCallback(
    (id) => {
      sceneObjects?.deselectAll();
      const s = useStore.getState();
      if (s.selectedPrimitiveId === id) s.deselectPrimitive();
      else s.selectPrimitive(id);
    },
    [sceneObjects],
  );

  const selectGroupSingle = useCallback(
    (gid) => {
      sceneObjects?.deselectAll();
      const s = useStore.getState();
      if (s.selectedGroupId === gid) s.deselectPrimitive();
      else s.selectGroup(gid);
    },
    [sceneObjects],
  );

  const selectDemoOrDynamic = useCallback(
    (id) => {
      useStore.getState().deselectPrimitive();
      if (selectedId === id) sceneObjects.deselectAll();
      else sceneObjects.selectObject(id);
    },
    [sceneObjects, selectedId],
  );

  /* flat visible-id list for shift-click range */
  const buildVisibleIds = useCallback(() => {
    const ids = [];
    visibleDemoObjects.forEach((o) => ids.push(o.id));
    dynamicItems.forEach((o) => ids.push(o.id));
    primitiveObjects
      .filter((o) => !o.groupId)
      .forEach((o) => ids.push(o.id));
    Object.values(groups).forEach((g) => {
      ids.push(g.id);
      if (expandedGroups[g.id] !== false) {
        primitiveObjects
          .filter((o) => o.groupId === g.id)
          .forEach((o) => ids.push(o.id));
      }
    });
    return ids;
  }, [dynamicItems, primitiveObjects, groups, expandedGroups]);

  /* ─── tree click (single / multi / shift) ─── */

  const handleTreeClick = useCallback(
    (id, category, e) => {
      if (renamingId) return;

      if (e.metaKey || e.ctrlKey) {
        setMultiSelectedIds((prev) => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
        setLastClickedId(id);
        return;
      }

      if (e.shiftKey && lastClickedId) {
        const visible = buildVisibleIds();
        const a = visible.indexOf(lastClickedId);
        const b = visible.indexOf(id);
        if (a !== -1 && b !== -1) {
          const [lo, hi] = a < b ? [a, b] : [b, a];
          setMultiSelectedIds(new Set(visible.slice(lo, hi + 1)));
        }
        return;
      }

      setMultiSelectedIds(new Set());
      setLastClickedId(id);

      if (category === 'group') selectGroupSingle(id);
      else if (category === 'primitive') selectPrimitiveSingle(id);
      else selectDemoOrDynamic(id);
    },
    [
      renamingId,
      lastClickedId,
      buildVisibleIds,
      selectGroupSingle,
      selectPrimitiveSingle,
      selectDemoOrDynamic,
    ],
  );

  /* ─── context menu ─── */

  const handleContextMenu = useCallback(
    (e, id, category) => {
      e.preventDefault();
      e.stopPropagation();

      if (multiSelectedIds.size > 0 && !multiSelectedIds.has(id)) {
        setMultiSelectedIds(new Set());
      }

      const items = [];
      const isMulti =
        multiSelectedIds.size > 1 ||
        (multiSelectedIds.size === 1 && !multiSelectedIds.has(id));

      const effectiveIds =
        isMulti && multiSelectedIds.has(id)
          ? multiSelectedIds
          : isMulti
            ? multiSelectedIds
            : new Set([id]);

      if (effectiveIds.size > 1) {
        const groupable = [...effectiveIds].filter((mid) => {
          const obj = primitiveObjects.find((o) => o.id === mid);
          return obj && !obj.groupId;
        });
        if (groupable.length > 1) {
          items.push({
            label: `Group ${groupable.length} Objects`,
            onClick: () => {
              useStore.getState().createGroup('Group', groupable);
              setMultiSelectedIds(new Set());
            },
          });
          items.push({ separator: true });
        }
        items.push({
          label: `Delete ${effectiveIds.size} Objects`,
          danger: true,
          onClick: () => {
            const store = useStore.getState();
            for (const mid of effectiveIds) {
              if (mid.startsWith('demo-')) continue;
              const obj = primitiveObjects.find((o) => o.id === mid);
              if (obj) store.removeObject(mid);
              else sceneObjects?.deleteObject?.(mid);
            }
            setMultiSelectedIds(new Set());
          },
        });
      } else if (category === 'group') {
        items.push({
          label: 'Rename',
          onClick: () => {
            const g = useStore.getState().groups[id];
            setRenamingId(id);
            setRenameValue(g?.name || 'Group');
          },
        });
        items.push({ separator: true });
        items.push({
          label: 'Ungroup',
          onClick: () => useStore.getState().ungroupObjects(id),
        });
        items.push({
          label: 'Delete Group',
          danger: true,
          onClick: () => useStore.getState().removeGroup(id),
        });
      } else if (category === 'primitive') {
        items.push({
          label: 'Rename',
          onClick: () => {
            const obj = primitiveObjects.find((o) => o.id === id);
            setRenamingId(id);
            setRenameValue(obj?.name || 'Object');
          },
        });
        items.push({ separator: true });
        items.push({
          label: 'Delete',
          danger: true,
          onClick: () => useStore.getState().removeObject(id),
        });
      } else if (category === 'dynamic') {
        items.push({
          label: 'Delete',
          danger: true,
          onClick: () => sceneObjects?.deleteObject?.(id),
        });
      }

      if (items.length > 0) {
        setContextMenu({ x: e.clientX, y: e.clientY, items });
      }
    },
    [multiSelectedIds, primitiveObjects, sceneObjects],
  );

  /* ─── rename ─── */

  const handleRenameCommit = useCallback(() => {
    if (!renamingId || !renameValue.trim()) {
      setRenamingId(null);
      return;
    }
    const store = useStore.getState();
    if (store.groups[renamingId]) {
      store.updateGroup(renamingId, { name: renameValue.trim() });
    } else {
      store.updateObject(renamingId, { name: renameValue.trim() });
    }
    setRenamingId(null);
  }, [renamingId, renameValue]);

  const handleRenameCancel = useCallback(() => {
    setRenamingId(null);
  }, []);

  /* ─── derived data ─── */

  const ungroupedPrimitives = primitiveObjects.filter((o) => !o.groupId);
  const groupIds = Object.keys(groups);
  const isEmpty =
    visibleDemoObjects.length === 0 &&
    dynamicItems.length === 0 &&
    primitiveObjects.length === 0;

  /* shared rename props */
  const renameProps = (id) =>
    renamingId === id
      ? {
          renaming: true,
          renameValue,
          onRenameChange: setRenameValue,
          onRenameCommit: handleRenameCommit,
          onRenameCancel: handleRenameCancel,
        }
      : {};

  /* helper: is this node selected? */
  const isNodeSelected = (id, category) => {
    if (multiSelectedIds.size > 0) return multiSelectedIds.has(id);
    if (category === 'group') return selectedGroupId === id;
    if (category === 'primitive') return selectedPrimitiveId === id;
    return selectedId === id;
  };

  return (
    <div className="sidebar sidebar-right" ref={containerRef}>
      {/* ─── Top pane: Scene tree ─── */}
      <div
        className="split-pane-top"
        style={topHeight !== null ? { height: topHeight } : { flex: 1 }}
      >
        <div className="scene-tree-header">
          <Text
            size="1"
            weight="medium"
            style={{ letterSpacing: '-0.11px', color: '#000' }}
          >
            Scene
          </Text>
        </div>

        <ScrollArea style={{ flex: 1 }}>
          <div className="scene-tree" role="tree">
            {/* Demo objects */}
            {visibleDemoObjects.map((obj) => (
              <TreeNode
                key={obj.id}
                label={obj.label}
                icon={<CubeIcon />}
                selected={isNodeSelected(obj.id, 'demo')}
                depth={0}
                onClick={(e) => handleTreeClick(obj.id, 'demo', e)}
                onContextMenu={(e) => handleContextMenu(e, obj.id, 'demo')}
              />
            ))}

            {/* Dynamic / generated objects */}
            {dynamicItems.map((obj) => (
              <TreeNode
                key={obj.id}
                label={obj.label}
                icon={obj.type === 'mesh' ? <CubeIcon /> : <ImageIcon />}
                status={obj.status}
                selected={isNodeSelected(obj.id, 'dynamic')}
                depth={0}
                onClick={(e) => handleTreeClick(obj.id, 'dynamic', e)}
                onContextMenu={(e) => handleContextMenu(e, obj.id, 'dynamic')}
              />
            ))}

            {/* Ungrouped primitives */}
            {ungroupedPrimitives.map((obj) => (
              <TreeNode
                key={obj.id}
                label={obj.name}
                icon={<CubeIcon />}
                selected={isNodeSelected(obj.id, 'primitive')}
                depth={0}
                onClick={(e) => handleTreeClick(obj.id, 'primitive', e)}
                onContextMenu={(e) =>
                  handleContextMenu(e, obj.id, 'primitive')
                }
                {...renameProps(obj.id)}
              />
            ))}

            {/* Groups */}
            {groupIds.map((gid) => {
              const group = groups[gid];
              const members = primitiveObjects.filter(
                (o) => o.groupId === gid,
              );
              const isExpanded = expandedGroups[gid] !== false;

              return (
                <TreeNode
                  key={gid}
                  label={group.name}
                  icon={<FolderIcon />}
                  selected={isNodeSelected(gid, 'group')}
                  depth={0}
                  hasChildren={members.length > 0}
                  expanded={isExpanded}
                  onToggleExpand={() => toggleExpand(gid)}
                  onClick={(e) => handleTreeClick(gid, 'group', e)}
                  onContextMenu={(e) => handleContextMenu(e, gid, 'group')}
                  {...renameProps(gid)}
                >
                  {members.map((obj) => (
                    <TreeNode
                      key={obj.id}
                      label={obj.name}
                      icon={<CubeIcon />}
                      selected={isNodeSelected(obj.id, 'primitive')}
                      depth={1}
                      onClick={(e) =>
                        handleTreeClick(obj.id, 'primitive', e)
                      }
                      onContextMenu={(e) =>
                        handleContextMenu(e, obj.id, 'primitive')
                      }
                      {...renameProps(obj.id)}
                    />
                  ))}
                </TreeNode>
              );
            })}

            {isEmpty && (
              <Text
                size="1"
                style={{
                  color: '#999',
                  padding: '8px 12px',
                  letterSpacing: '-0.05px',
                }}
              >
                Type &quot;add a red cube&quot; to get started
              </Text>
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Drag handle */}
      <div className="split-handle" onMouseDown={handleDragStart}>
        <div className="split-handle-grip" />
      </div>

      {/* ─── Bottom pane: Inspector ─── */}
      <div className="split-pane-bottom">
        <PropertyInspector
          sceneObjects={sceneObjects}
        />
      </div>

      {/* Context menu portal */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextMenu.items}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}
