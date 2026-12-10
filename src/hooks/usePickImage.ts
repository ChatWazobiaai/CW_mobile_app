import * as ImagePicker from 'expo-image-picker';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useToast } from '@/providers/ToastProvider';
import { localFile, type LocalFile } from '@/services/uploads';

export interface PickedImage {
  file: LocalFile;
  width: number;
  height: number;
  /** Set for videos. */
  durationMs: number | null;
  isVideo: boolean;
}

interface PickOptions {
  source: 'library' | 'camera';
  square?: boolean;
  /** Pick or record a video (up to 3 minutes) instead of a photo. */
  video?: boolean;
}

/** Asks for permission, then opens the photo library or the camera. Resolves null when cancelled. */
export function usePickImage(): (options: PickOptions) => Promise<PickedImage | null> {
  const { t } = useTranslation();
  const toast = useToast();
  return useCallback(
    async ({ source, square = false, video = false }) => {
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        toast.show(t(source === 'camera' ? 'errors.cameraPermission' : 'errors.photosPermission'), 'error');
        return null;
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: [video ? 'videos' : 'images'],
        quality: 0.7,
        ...(video ? { videoMaxDuration: 180, videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium } : {}),
        allowsEditing: square,
        ...(square ? { aspect: [1, 1] as [number, number] } : {}),
      };
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      const asset = result.canceled ? undefined : result.assets[0];
      if (!asset) return null;
      if (video) {
        return {
          file: localFile(asset.uri, asset.mimeType, 'video/mp4'),
          width: asset.width,
          height: asset.height,
          durationMs: asset.duration ?? null,
          isVideo: true,
        };
      }
      return { file: localFile(asset.uri, asset.mimeType, 'image/jpeg'), width: asset.width, height: asset.height, durationMs: null, isVideo: false };
    },
    [t, toast],
  );
}
