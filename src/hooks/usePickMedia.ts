import * as ImagePicker from 'expo-image-picker';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useToast } from '@/providers/ToastProvider';
import { localFile, type LocalFile } from '@/services/uploads';

export interface PickedMedia {
  kind: 'image' | 'video';
  file: LocalFile;
  /** Local URI to preview before upload. */
  uri: string;
  width: number;
  height: number;
  durationMs: number | null;
}

/** Longest video the picker offers, in seconds; the server accepts up to three minutes. */
const MAX_VIDEO_SECONDS = 180;

/**
 * Picks photos and videos from the library (several at once) or captures one with the camera.
 * Resolves an empty list when cancelled or when permission is refused.
 */
export function usePickMedia(): (source: 'library' | 'camera', limit: number) => Promise<PickedMedia[]> {
  const { t } = useTranslation();
  const toast = useToast();
  return useCallback(
    async (source, limit) => {
      if (limit <= 0) return [];
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        toast.show(t(source === 'camera' ? 'errors.cameraPermission' : 'errors.photosPermission'), 'error');
        return [];
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images', 'videos'],
        quality: 0.7,
        videoMaxDuration: MAX_VIDEO_SECONDS,
        videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
        // iOS hands back H.264 MP4 instead of HEVC/MOV, which every decoder can read.
        videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
        preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
        ...(source === 'library' ? { allowsMultipleSelection: limit > 1, selectionLimit: limit } : {}),
      };
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled) return [];
      return result.assets.slice(0, limit).map((asset) => {
        const video = asset.type === 'video';
        return {
          kind: video ? 'video' : 'image',
          file: localFile(asset.uri, asset.mimeType, video ? 'video/mp4' : 'image/jpeg'),
          uri: asset.uri,
          width: asset.width,
          height: asset.height,
          durationMs: video && asset.duration ? Math.round(asset.duration) : null,
        } satisfies PickedMedia;
      });
    },
    [t, toast],
  );
}
