# ChatWazobia (mobile app)

Chat, voice notes, live translation and 1-to-1 voice/video calls. Built with Expo SDK 58, Expo Router and TypeScript. It talks to the ChatWazobia server in `../ChatWazobia-server`.

## Requirements

- Node 20 or newer
- The ChatWazobia server running (see its README)
- Expo Go on a phone or simulator for everything except calls
- A development build for calls (see "Calls need a development build")

## Run it

```bash
npm install
```

```bash
npm start
```

Then press `i` for the iOS simulator, `a` for Android, or scan the QR code with Expo Go.

### Pointing the app at the server

Copy `.env.example` to `.env`.

| Variable | Meaning |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | Base URL of the server, for example `https://api.example.com`. Leave it empty in development and the app uses `http://<your computer's LAN IP>:1008`, taken from the Expo dev server host. |

No API keys live in the app. The OpenAI key and Backblaze B2 storage keys stay on the server.

Restart with `npm run start:clear` after changing `.env`.

## Scripts

| Script | What it does |
| --- | --- |
| `npm start` | Dev server for Expo Go |
| `npm run start:clear` | Same, with a clean Metro cache |
| `npm run start:dev-client` | Dev server for a development build |
| `npm run ios` / `npm run android` | Open in Expo Go on a simulator or emulator |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run doctor` | `expo-doctor` |
| `npm run build:dev:android` / `build:dev:ios` / `build:dev:all` | EAS development build (includes native WebRTC) |
| `npm run build:simulator:ios` | Standalone iOS simulator app that talks to `http://localhost:1008` |
| `npm run build:emulator:android` | Standalone Android emulator APK that talks to `http://10.0.2.2:1008` (the host computer) |
| `npm run build:preview:android` / `build:preview:ios` | Internal test build |
| `npm run build:prod:android` / `build:prod:ios` / `build:prod:all` | Store build |
| `npm run submit:android` / `submit:ios` | Submit the production build |

EAS profiles are in `eas.json`:

- `development`: dev client (APK / iOS simulator); loads JavaScript from `npx expo start`.
- `simulator`: standalone iOS simulator build; no dev server needed, only the API server on this Mac.
- `emulator`: standalone Android emulator APK; `10.0.2.2` is how the emulator reaches this computer.
- `preview`: internal build for real phones. It reads `EXPO_PUBLIC_API_URL` from the EAS `preview` environment, so set that first: `eas env:create --environment preview --name EXPO_PUBLIC_API_URL --value <your server URL> --visibility plaintext`.
- `production`: store build (app bundle, auto-incremented version). It reads `EXPO_PUBLIC_API_URL` from the EAS `production` environment and must use `https://`.

Test builds (every profile except `production`) allow plain `http://` on Android through `plugins/withCleartextTraffic.js`.

### First-time EAS setup

Sign in to the Expo account that should own the builds, then link the project (this adds `extra.eas.projectId` and `owner` to `app.json`):

```bash
eas logout
eas login
eas init
```

## Calls need a development build

Calls use native WebRTC (`react-native-webrtc`), which Expo Go does not include. In Expo Go the call screen explains this instead of connecting. To test calls:

```bash
npm run build:dev:ios
```

```bash
npm run start:dev-client
```

Use `build:dev:android` for Android. Calls between phones on different networks also need a TURN relay configured on the server (`TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL`).

## Project layout

```
app/                    Expo Router screens
  (auth)/               welcome, phone, otp, username
  (tabs)/               home, settings, Aunty Sabi (assistant)
  chats/  chat/[id]     conversation list, new chat, a conversation
  contacts/             contacts list, add a contact
  user/[id]             another user's profile
  calls/  call/[id]     call history, new call, the call screen
  studio/               AI image studio
  games/                "Coming soon" screen
  settings/             profile, app language, Default Translate To, floating button
src/
  components/           UI kit, chat components, pickers
  providers/            socket and call providers
  services/             REST client, socket, uploads, contacts, audio
  store/                Redux Toolkit slices
  i18n/                 English, French, Spanish and German
  theme/                colours, radius, fonts
  types/shared.ts       types shared with the server
```

## Design rules

- Black, white and neutral grays only. Every colour comes from `src/theme/colors.ts`.
- Flat: no shadows, no elevation, no italics.
- Floating surfaces (tab bar, floating button and its menu, dialogs, toasts) use `Glass` from `src/components/ui`: Liquid Glass on iOS 26+, a system blur on earlier iOS, and a frosted semi-opaque fill on Android.
- Icons come from `lucide-react-native` only.
- All visible text goes through `src/i18n` and must exist in all four locale files.

## Features worth knowing

- **Translation.** Settings → "Default Translate To" sets the language every incoming message is translated into. Each message has a language chip to pick a different language for that message only, and a "Show original / Show translation" toggle.
- **Floating button.** In a chat, drag it anywhere; tap it to open voice call, video call, send a photo and hear the last message. Its size and visibility are in Settings → Preferences.
- **Contacts.** Settings → Contacts asks for access to the phone's contacts, matches them against registered users and lists everyone else under "Invite". The add button saves a contact by name and number without touching the phone's address book. Long-press a manually added contact to remove it.
- **Profile.** Tap the name or avatar at the top of a chat to open that person's profile.

## Testing without a second phone

The server has a scripted peer, "Ada Obi", that messages the signed-in number, sends a voice note, reacts and replies. See "Scripted peer" in the server README.
