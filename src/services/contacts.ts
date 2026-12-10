import * as Contacts from 'expo-contacts/legacy';

import type { DeviceContact } from '@/types/shared';

/** `blocked` means the system will not show the prompt again; the user must use Settings. */
export type ContactsAccess = 'granted' | 'denied' | 'blocked';

/** Record ids of contacts added inside the app rather than read from the address book. */
export const MANUAL_CONTACT_PREFIX = 'manual:';

export async function contactsAccess(request: boolean): Promise<ContactsAccess> {
  const current = await Contacts.getPermissionsAsync();
  if (current.granted) return 'granted';
  if (!current.canAskAgain) return 'blocked';
  if (!request) return 'denied';
  const asked = await Contacts.requestPermissionsAsync();
  if (asked.granted) return 'granted';
  return asked.canAskAgain ? 'denied' : 'blocked';
}

/** Reads the address book as one entry per distinct phone number. */
export async function readDeviceContacts(): Promise<DeviceContact[]> {
  const { data } = await Contacts.getContactsAsync({ fields: [Contacts.Fields.PhoneNumbers] });
  const seen = new Set<string>();
  const result: DeviceContact[] = [];
  for (const contact of data) {
    for (const [index, phone] of (contact.phoneNumbers ?? []).entries()) {
      const raw = (phone.number ?? '').trim();
      const digits = raw.replace(/[^\d+]/g, '');
      if (digits.replace(/\D/g, '').length < 7 || seen.has(digits)) continue;
      seen.add(digits);
      result.push({
        contactName: (contact.name ?? '').trim() || raw,
        phoneNumber: raw,
        recordID: `${contact.id ?? raw}:${index}`,
      });
      if (result.length >= 5000) return result;
    }
  }
  return result;
}
