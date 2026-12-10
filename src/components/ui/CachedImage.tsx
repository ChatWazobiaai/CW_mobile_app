import { Image, type ImageProps } from 'react-native';

import { useCachedUri } from '@/services/imageCache';

type CachedImageProps = Omit<ImageProps, 'source'> & { uri: string | null | undefined };

/** An image from the network that is kept on the phone after its first download. */
export function CachedImage({ uri, ...rest }: CachedImageProps) {
  const shown = useCachedUri(uri);
  if (!shown) return null;
  return <Image {...rest} source={{ uri: shown }} />;
}
