import { Flex, Badge, IconButton, Spinner } from '@radix-ui/themes';
import { CheckCircledIcon, CrossCircledIcon, ReloadIcon } from '@radix-ui/react-icons';

export function SyncIndicator({ syncing, error, onRefresh }) {
  const color = error ? 'red' : syncing ? 'amber' : 'green';

  return (
    <Flex align="center" gap="2">
      <Badge color={color} variant="soft" size="1">
        <Flex align="center" gap="1">
          {error ? (
            <CrossCircledIcon />
          ) : syncing ? (
            <Spinner size="1" />
          ) : (
            <CheckCircledIcon />
          )}
          {error ? 'Error' : syncing ? 'Syncing' : 'Synced'}
        </Flex>
      </Badge>
      <IconButton variant="ghost" size="1" onClick={onRefresh} title="Refresh">
        <ReloadIcon />
      </IconButton>
    </Flex>
  );
}
