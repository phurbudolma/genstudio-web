import { apeGetMemory, apeSetMemory } from './ape';

const PROJECTS_KEY = 'genstudio:projects';
const syncKey = (id) => `genstudio:sync:${id}`;
const projectKey = (id) => `genstudio:project:${id}`;

const CHATS_KEY = 'genstudio:assistant:chats';
const chatKey = (id) => `genstudio:assistant:chat:${id}`;

export async function getProjectList() {
  const data = await apeGetMemory(PROJECTS_KEY);
  return data?.projects || [];
}

export async function saveProjectList(projects) {
  return apeSetMemory(PROJECTS_KEY, { projects });
}

export async function getProject(projectId) {
  return apeGetMemory(projectKey(projectId));
}

export async function getSyncState(projectId) {
  return apeGetMemory(syncKey(projectId));
}

export async function updateProject(projectId, project) {
  const now = Date.now();
  project.lastUpdated = now;

  await apeSetMemory(projectKey(projectId), project);
  await apeSetMemory(syncKey(projectId), {
    lastUpdated: now,
    assetCount: project.assets?.length || 0,
    messageCount: (project.messages || []).length,
    lastAction: 'project_updated',
    lastActionBy: 'web',
  });

  const projects = await getProjectList();
  const idx = projects.findIndex((p) => p.id === projectId);
  if (idx >= 0) {
    projects[idx].lastUpdated = now;
    projects[idx].name = project.name;
  }
  await saveProjectList(projects);
}

export async function createProject(name) {
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const now = Date.now();

  const project = {
    id,
    name,
    createdAt: now,
    lastUpdated: now,
    conversationId: null,
    assets: [],
    messages: [],
    settings: {
      model: 'gpt-4o',
      imageModel: 'gpt-image-1',
    },
  };

  await apeSetMemory(projectKey(id), project);
  await apeSetMemory(syncKey(id), {
    lastUpdated: now,
    assetCount: 0,
    messageCount: 0,
    lastAction: 'project_created',
    lastActionBy: 'web',
  });

  const projects = await getProjectList();
  projects.unshift({ id, name, lastUpdated: now });
  await saveProjectList(projects);

  return project;
}

export async function addAssetToProject(projectId, asset) {
  const project = await getProject(projectId);
  if (!project) throw new Error('Project not found');

  project.assets.push(asset);
  project.lastUpdated = Date.now();

  await apeSetMemory(projectKey(projectId), project);
  await apeSetMemory(syncKey(projectId), {
    lastUpdated: project.lastUpdated,
    assetCount: project.assets.length,
    messageCount: (project.messages || []).length,
    lastAction: 'asset_added',
    lastActionBy: 'web',
  });

  return project;
}

/* ─── Assistant chats ─── */

export async function getChatList() {
  const data = await apeGetMemory(CHATS_KEY);
  return data?.chats || [];
}

export async function getChat(chatId) {
  return apeGetMemory(chatKey(chatId));
}

export async function createChat(name) {
  const id = `chat_${Date.now()}`;
  const now = Date.now();
  const chat = {
    id,
    name,
    conversationId: null,
    messages: [],
    createdAt: now,
    lastUpdated: now,
  };
  await apeSetMemory(chatKey(id), chat);
  const chats = await getChatList();
  chats.unshift({ id, name, lastUpdated: now });
  await apeSetMemory(CHATS_KEY, { chats });
  return chat;
}

export async function saveChat(chat) {
  chat.lastUpdated = Date.now();
  await apeSetMemory(chatKey(chat.id), chat);
  const chats = await getChatList();
  const idx = chats.findIndex((c) => c.id === chat.id);
  if (idx >= 0) {
    chats[idx].lastUpdated = chat.lastUpdated;
    chats[idx].name = chat.name;
    chats[idx].lastMessage = chat.messages?.[chat.messages.length - 1]?.content?.slice(0, 60) || '';
  }
  await apeSetMemory(CHATS_KEY, { chats });
}

export async function syncMessages(projectId, newMessages) {
  const project = await getProject(projectId);
  if (!project) throw new Error('Project not found');

  project.messages = project.messages || [];

  const existingIds = new Set(project.messages.map((m) => m.id));
  const toAdd = newMessages.filter((m) => !existingIds.has(m.id));
  if (toAdd.length === 0) return project;

  project.messages.push(...toAdd);
  project.messages.sort((a, b) => a.timestamp - b.timestamp);

  const now = Date.now();
  project.lastUpdated = now / 1000;

  await apeSetMemory(projectKey(projectId), project);
  await apeSetMemory(syncKey(projectId), {
    lastUpdated: now / 1000,
    assetCount: (project.assets || []).length,
    messageCount: project.messages.length,
    lastAction: 'message_sent',
    lastActionBy: 'web',
  });

  return project;
}
