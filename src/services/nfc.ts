import { Platform, TurboModuleRegistry } from 'react-native';

import { NfcShare } from '../../modules/nfc-share';

type NfcLib = typeof import('react-native-nfc-manager');
let lib: NfcLib | null | undefined;

/** react-native-nfc-manager, or null in a build made before it was added (requiring it would crash). */
function nfcLib(): NfcLib | null {
  if (lib === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      lib = TurboModuleRegistry.get('NfcManager') ? (require('react-native-nfc-manager') as NfcLib) : null;
    } catch {
      lib = null;
    }
  }
  return lib;
}

export type NfcState =
  /** This phone has no NFC (or the app needs an update for it). */
  | 'unsupported'
  /** NFC exists but is switched off. */
  | 'off'
  /** Ready: this phone can act as a tag others tap. */
  | 'ready'
  /** iPhone: can write to NFC tags and read them, but cannot act as a tag. */
  | 'writeOnly';

export async function nfcState(): Promise<NfcState> {
  if (Platform.OS === 'android' && NfcShare) {
    const status = NfcShare.status();
    if (!status.hasNfc) return 'unsupported';
    if (!status.enabled) return 'off';
    return status.canEmulate ? 'ready' : 'writeOnly';
  }
  const manager = nfcLib()?.default;
  if (!manager) return 'unsupported';
  try {
    if (!(await manager.isSupported())) return 'unsupported';
    if (Platform.OS === 'android' && !(await manager.isEnabled())) return 'off';
  } catch {
    return 'unsupported';
  }
  return 'writeOnly';
}

export function openNfcSettings(): void {
  if (NfcShare) NfcShare.openNfcSettings();
  else void nfcLib()?.default.goToNfcSetting().catch(() => undefined);
}

/** Turns this phone into an NFC tag holding `url` until `stopPhoneTag`. */
export function startPhoneTag(url: string): boolean {
  try {
    return NfcShare?.startSharing(url) ?? false;
  } catch {
    return false;
  }
}

export function stopPhoneTag(): void {
  try {
    NfcShare?.stopSharing();
  } catch {
    // Already off.
  }
}

/** Writes `url` onto a blank or rewritable NFC tag or card held to the phone. */
export async function writeLinkToTag(url: string): Promise<void> {
  const nfc = nfcLib();
  if (!nfc) throw new Error('NFC_UNAVAILABLE');
  const { default: manager, Ndef, NfcTech } = nfc;
  await manager.start();
  try {
    await manager.requestTechnology(NfcTech.Ndef, { alertMessage: '' });
    const bytes = Ndef.encodeMessage([Ndef.uriRecord(url)]);
    await manager.ndefHandler.writeNdefMessage(bytes);
  } finally {
    await manager.cancelTechnologyRequest().catch(() => undefined);
  }
}

export async function cancelTagWrite(): Promise<void> {
  await nfcLib()?.default.cancelTechnologyRequest().catch(() => undefined);
}
