import { useAuthImage } from '../hooks/useAuthImage';
import { Flex, Spinner } from '@radix-ui/themes';
import { ImageIcon } from '@radix-ui/react-icons';

export function AuthImage({ fileId, fileType, alt, style, ...props }) {
  const { src, loading, error } = useAuthImage(fileId, fileType);

  if (loading) {
    return (
      <Flex
        align="center"
        justify="center"
        style={{ aspectRatio: '1', background: 'var(--gray-a3)', ...style }}
        {...props}
      >
        <Spinner size="2" />
      </Flex>
    );
  }

  if (error || !src) {
    return (
      <Flex
        align="center"
        justify="center"
        style={{ aspectRatio: '1', background: 'var(--gray-a3)', color: 'var(--gray-9)', ...style }}
        {...props}
      >
        <ImageIcon width="20" height="20" />
      </Flex>
    );
  }

  return <img src={src} alt={alt} style={style} {...props} />;
}
