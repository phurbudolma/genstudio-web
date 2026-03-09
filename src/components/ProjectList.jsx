import { useState, useEffect } from 'react';
import { getProjectList, createProject } from '../api/sync';
import {
  Box,
  Flex,
  Heading,
  Text,
  Button,
  Card,
  Badge,
  Callout,
  TextField,
  Spinner,
  Container,
  IconButton,
} from '@radix-ui/themes';
import {
  MagicWandIcon,
  PlusIcon,
  ExclamationTriangleIcon,
  FileIcon,
  SunIcon,
  MoonIcon,
} from '@radix-ui/react-icons';

function smartDate(ts) {
  if (!ts) return '';
  const ms = ts < 1e12 ? ts * 1000 : ts;
  return new Date(ms).toLocaleDateString();
}

export function ProjectList({ onSelectProject, appearance, onToggleAppearance }) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await getProjectList();
      setProjects(list);
    } catch (err) {
      console.error('Failed to load projects:', err);
      setError(err.message || 'Failed to connect to APE API');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    const name = newName.trim();
    if (!name) return;
    setCreating(true);
    setError(null);
    try {
      const project = await createProject(name);
      setNewName('');
      onSelectProject(project.id);
    } catch (err) {
      console.error('Failed to create project:', err);
      setError(err.message || 'Failed to create project');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Container size="1" py="9" px="5">
      <Flex align="center" gap="3" mb="6">
        <MagicWandIcon width="20" height="20" />
        <Heading size="5" style={{ flex: 1 }}>GenStudio</Heading>
        <Badge variant="soft">ProtoHub</Badge>
        <IconButton variant="ghost" size="2" onClick={onToggleAppearance} title="Toggle theme">
          {appearance === 'dark' ? <SunIcon /> : <MoonIcon />}
        </IconButton>
      </Flex>

      <Flex gap="2" mb="5">
        <Box style={{ flex: 1 }}>
          <TextField.Root
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            placeholder="New project name..."
            disabled={creating}
          />
        </Box>
        <Button onClick={handleCreate} disabled={!newName.trim() || creating}>
          {creating ? <Spinner size="1" /> : <PlusIcon />}
          Create
        </Button>
      </Flex>

      {error && (
        <Callout.Root color="red" mb="4" size="1">
          <Callout.Icon>
            <ExclamationTriangleIcon />
          </Callout.Icon>
          <Callout.Text>
            <Text weight="medium">{error}</Text>
            <Text as="p" size="1" color="gray" mt="1">
              This may happen in embedded browsers that block cross-origin requests.
              Try opening in a full browser window.
            </Text>
            <Button variant="outline" size="1" mt="2" onClick={loadProjects}>
              Retry
            </Button>
          </Callout.Text>
        </Callout.Root>
      )}

      {loading ? (
        <Flex direction="column" align="center" gap="3" py="9">
          <Spinner size="3" />
          <Text size="2" color="gray">Loading projects...</Text>
        </Flex>
      ) : projects.length === 0 && !error ? (
        <Flex direction="column" align="center" gap="3" py="9">
          <FileIcon width="32" height="32" color="var(--gray-8)" />
          <Text color="gray">No projects yet</Text>
          <Text size="1" color="gray">Create a project to start generating game assets</Text>
        </Flex>
      ) : (
        <Flex direction="column" gap="2">
          {projects.map((p) => (
            <Card
              key={p.id}
              variant="surface"
              size="2"
              onClick={() => onSelectProject(p.id)}
              style={{ cursor: 'pointer' }}
            >
              <Flex justify="between" align="center">
                <Text weight="medium">{p.name}</Text>
                <Text size="1" color="gray">{smartDate(p.lastUpdated)}</Text>
              </Flex>
            </Card>
          ))}
        </Flex>
      )}
    </Container>
  );
}
