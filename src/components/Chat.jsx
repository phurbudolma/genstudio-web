import { useState, useRef, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import { apeChat, apeGenerateImage, apeFileUrl } from '../api/ape';
import { syncMessages } from '../api/sync';
import {
  Box,
  Flex,
  Text,
  Code,
  Button,
  IconButton,
  TextField,
  ScrollArea,
  Card,
  Callout,
  Spinner,
  Heading,
} from '@radix-ui/themes';
import { PaperPlaneIcon, ImageIcon, MagicWandIcon } from '@radix-ui/react-icons';

const markdownComponents = {
  p: ({ children }) => (
    <Text as="p" size="2" mb="2">
      {children}
    </Text>
  ),
  strong: ({ children }) => (
    <Text weight="bold">{children}</Text>
  ),
  em: ({ children }) => (
    <Text style={{ fontStyle: 'italic' }}>{children}</Text>
  ),
  code: ({ children, className }) => {
    if (className?.startsWith('language-')) {
      return (
        <Box
          as="pre"
          p="3"
          my="2"
          style={{
            background: 'var(--gray-a3)',
            borderRadius: 'var(--radius-2)',
            overflow: 'auto',
          }}
        >
          <Code size="2" variant="ghost">{children}</Code>
        </Box>
      );
    }
    return <Code size="2">{children}</Code>;
  },
  pre: ({ children }) => children,
  ul: ({ children }) => (
    <Box as="ul" pl="4" mb="2" style={{ listStyleType: 'disc' }}>
      {children}
    </Box>
  ),
  ol: ({ children }) => (
    <Box as="ol" pl="4" mb="2" style={{ listStyleType: 'decimal' }}>
      {children}
    </Box>
  ),
  li: ({ children }) => (
    <Text as="li" size="2" mb="1">
      {children}
    </Text>
  ),
};

export function Chat({ project, onAssetCreated }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState(
    project?.conversationId || null,
  );
  const messagesEndRef = useRef(null);
  const knownIdsRef = useRef(new Set());
  const initialLoadDoneRef = useRef(false);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (project?.conversationId && !conversationId) {
      setConversationId(project.conversationId);
    }
  }, [project?.conversationId]);

  useEffect(() => {
    const synced = project?.messages || [];
    if (!initialLoadDoneRef.current && synced.length > 0) {
      const sorted = [...synced].sort((a, b) => a.timestamp - b.timestamp);
      knownIdsRef.current = new Set(sorted.map((m) => m.id));
      setMessages(sorted);
      initialLoadDoneRef.current = true;
      return;
    }
    if (!initialLoadDoneRef.current) {
      initialLoadDoneRef.current = true;
    }

    const newMsgs = synced.filter((m) => !knownIdsRef.current.has(m.id));
    if (newMsgs.length === 0) return;

    for (const m of newMsgs) knownIdsRef.current.add(m.id);
    setMessages((prev) => {
      const merged = [...prev, ...newMsgs];
      merged.sort((a, b) => a.timestamp - b.timestamp);
      return merged;
    });
  }, [project?.messages]);

  const persistMessages = useCallback(
    async (newSyncedMessages) => {
      if (!project?.id) return;
      for (const m of newSyncedMessages) knownIdsRef.current.add(m.id);
      try {
        await syncMessages(project.id, newSyncedMessages);
      } catch (err) {
        console.error('Failed to sync messages:', err);
      }
    },
    [project?.id],
  );

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const now = Date.now();
    const userSynced = {
      id: `msg_${now}_user`,
      role: 'user',
      content: text,
      timestamp: now / 1000,
      imageURL: null,
      sentBy: 'web',
    };

    knownIdsRef.current.add(userSynced.id);
    setMessages((prev) => [...prev, userSynced]);
    setInput('');
    setLoading(true);

    try {
      const response = await apeChat({
        conversationId,
        message: text,
        model: project?.settings?.model || 'gpt-4o',
      });

      const newConvId = response.cid || response.conversation_id;
      if (!conversationId && newConvId) {
        setConversationId(newConvId);
      }

      const content =
        response.result ||
        response.message ||
        response.choices?.[0]?.message?.content ||
        'No response';

      const assistNow = Date.now();
      const assistSynced = {
        id: `msg_${assistNow}_assistant`,
        role: 'assistant',
        content,
        timestamp: assistNow / 1000,
        imageURL: null,
        sentBy: 'web',
      };

      knownIdsRef.current.add(assistSynced.id);
      setMessages((prev) => [...prev, assistSynced]);
      await persistMessages([userSynced, assistSynced]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'error', content: `Error: ${err.message}`, timestamp: Date.now() / 1000 },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const generateImage = async () => {
    const prompt = input.trim();
    if (!prompt || loading) return;

    const now = Date.now();
    const userSynced = {
      id: `msg_${now}_user`,
      role: 'user',
      content: `Generate image: ${prompt}`,
      timestamp: now / 1000,
      imageURL: null,
      sentBy: 'web',
    };

    knownIdsRef.current.add(userSynced.id);
    setInput('');
    setLoading(true);
    setMessages((prev) => [...prev, userSynced]);

    try {
      const result = await apeGenerateImage({
        prompt,
        model: project?.settings?.imageModel || 'gpt-image-1',
      });

      const fileId = result.file_id || result.data?.[0]?.file_id;
      if (fileId && onAssetCreated) {
        onAssetCreated({
          fileId,
          source: 'generated',
          prompt,
          format: 'png',
          fileType: 'web_generated',
        });
      }

      const imageURL = fileId ? apeFileUrl(fileId, 'web_generated') : null;
      const imgNow = Date.now();
      const imgSynced = {
        id: `msg_${imgNow}_imggen`,
        role: 'assistant',
        content: `Image generated for: "${prompt}"`,
        timestamp: imgNow / 1000,
        imageURL,
        sentBy: 'web',
      };

      knownIdsRef.current.add(imgSynced.id);
      setMessages((prev) => [...prev, imgSynced]);
      await persistMessages([userSynced, imgSynced]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'error', content: `Image gen failed: ${err.message}`, timestamp: Date.now() / 1000 },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Flex direction="column" style={{ flex: 1, overflow: 'hidden' }}>
      <Flex
        align="center"
        gap="2"
        px="4"
        py="2"
        style={{ borderBottom: '1px solid var(--gray-a5)' }}
      >
        <MagicWandIcon />
        <Text size="2" weight="medium" color="gray">AI Chat</Text>
        {conversationId && (
          <Text
            size="1"
            color="gray"
            style={{ marginLeft: 'auto', fontFamily: 'var(--font-mono)', opacity: 0.6 }}
          >
            conv: {conversationId.slice(-8)}
          </Text>
        )}
      </Flex>

      <ScrollArea style={{ flex: 1 }}>
        <Flex direction="column" gap="3" p="4">
          {messages.length === 0 && (
            <Flex direction="column" align="center" gap="3" py="9">
              <MagicWandIcon width="32" height="32" color="var(--gray-8)" />
              <Text color="gray">Start a conversation to create game assets</Text>
              <Text size="1" color="gray">
                Type a message to chat, or use the image button to generate art
              </Text>
            </Flex>
          )}

          {messages.map((msg, i) => {
            const key = msg.id || `local_${i}`;

            if (msg.role === 'user') {
              return (
                <Flex key={key} direction="column" gap="1" style={{ alignSelf: 'flex-end', maxWidth: '80%' }}>
                  <Box
                    px="3"
                    py="2"
                    style={{
                      background: 'var(--accent-9)',
                      color: 'var(--accent-contrast)',
                      borderRadius: 'var(--radius-3)',
                    }}
                  >
                    <Text size="2">{msg.content}</Text>
                  </Box>
                  {msg.sentBy && msg.sentBy !== 'web' && (
                    <Text size="1" color="gray" style={{ alignSelf: 'flex-end', opacity: 0.6 }}>
                      via {msg.sentBy}
                    </Text>
                  )}
                </Flex>
              );
            }

            if (msg.role === 'error') {
              return (
                <Callout.Root key={key} color="red" size="1" style={{ alignSelf: 'center', maxWidth: '80%' }}>
                  <Callout.Text size="2">{msg.content}</Callout.Text>
                </Callout.Root>
              );
            }

            return (
              <Flex key={key} direction="column" gap="2" style={{ alignSelf: 'flex-start', maxWidth: '80%' }}>
                <Card variant="surface" size="1">
                  <ReactMarkdown components={markdownComponents}>
                    {msg.content}
                  </ReactMarkdown>
                  {msg.imageURL && (
                    <Box mt="2">
                      <img
                        src={msg.imageURL}
                        alt="Generated image"
                        style={{ maxWidth: '100%', borderRadius: 'var(--radius-2)' }}
                      />
                    </Box>
                  )}
                </Card>
                {msg.sentBy && msg.sentBy !== 'web' && (
                  <Text size="1" color="gray" style={{ opacity: 0.6 }}>
                    via {msg.sentBy}
                  </Text>
                )}
              </Flex>
            );
          })}

          {loading && (
            <Flex align="center" gap="2" style={{ alignSelf: 'flex-start' }}>
              <Spinner size="2" />
              <Text size="2" color="gray">Thinking...</Text>
            </Flex>
          )}
          <div ref={messagesEndRef} />
        </Flex>
      </ScrollArea>

      <Flex gap="2" p="3" style={{ borderTop: '1px solid var(--gray-a5)' }}>
        <Box style={{ flex: 1 }}>
          <TextField.Root
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            placeholder="Describe what you want to create..."
            disabled={loading}
          />
        </Box>
        <IconButton
          variant="ghost"
          onClick={generateImage}
          disabled={!input.trim() || loading}
          title="Generate image"
        >
          <ImageIcon />
        </IconButton>
        <Button onClick={sendMessage} disabled={!input.trim() || loading}>
          <PaperPlaneIcon />
          Send
        </Button>
      </Flex>
    </Flex>
  );
}
