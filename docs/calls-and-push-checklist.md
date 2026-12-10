# Calls and notifications: device checklist

The server side is covered by `ChatWazobia-server/scripts/calls.ts` (28 checks: ringing on every
device, answer, decline, cancel, a cancel racing the start of a call, missed, busy, short
connection drops, the grace period, re-delivery on reconnect, push token routes). Run it with:

```bash
cd ChatWazobia-server
PORT=1099 USE_MEMORY_DB=true OTP_DEV_EXPOSE=true OTP_RESEND_COOLDOWN_SECONDS=0 CALL_RING_SECONDS=3 CALL_RECONNECT_GRACE_SECONDS=2 npx tsx src/index.ts
BASE_URL=http://localhost:1099 npx tsx scripts/calls.ts
```

What only real phones can prove. Use two phones (A and B) with a development build made after
the `expo-notifications` install (`npx expo run:ios --device` / `run:android`, or an EAS build).

## Before you start
- iOS: push needs an APNs key in the Expo project (`eas credentials`). Simulators get no push token.
- Android: add `google-services.json` from Firebase and set `android.googleServicesFile` in `app.json`.
- Sign in on both phones and allow notifications when asked.

## Notifications
- [ ] App open on B, A sends a message: no banner on B (the chat updates live).
- [ ] B in another chat: no system banner, chat list shows the unread message.
- [ ] B in the background: banner "A: message text" arrives; tapping opens that chat.
- [ ] B app closed (swiped away): banner arrives; tapping launches the app straight into the chat.
- [ ] Voice note and photo show "Voice note" / "Photo" in B's app language.
- [ ] Opening the chat clears its notifications from the shade.
- [ ] Signing out on B, then messaging B: no notification arrives.
- [ ] Scheduled call: both people get "starts in 5 minutes" and "starting now".

## Calls
- [ ] A calls B (app open): B rings, answers, both hear each other, timer runs on both.
- [ ] Video call: both videos show; mute, camera off, flip camera and speaker all work and the
      other side sees the mute / camera-off state.
- [ ] B in the background: "Incoming voice call" notification; tapping opens the app on the
      ringing call screen. Answer works.
- [ ] B app closed: same as above (call notification wakes the phone; call screen appears on open).
- [ ] A hangs up before B answers: B stops ringing; B's notification turns into "Missed call".
- [ ] Nobody answers for 45 s: both screens end; B sees "Missed call from A" and it is in Missed.
- [ ] B declines: A sees "declined" and the call ends at once.
- [ ] B signed in on two phones: both ring; answering on one stops the other.
- [ ] Double-tapping Answer or the call button starts only one call.
- [ ] During a call, switch B from Wi-Fi to mobile data: "Reconnecting…" then the call recovers.
- [ ] Turn B's network off for longer than 30 s: the call ends on A as disconnected.
- [ ] Deny the microphone on B and answer: the call is declined cleanly, nothing stays open.
- [ ] Hang up during "connecting": microphone indicator (orange/green dot) goes off on both phones.
- [ ] Captions: turn on, speak, see translated captions in the listener's language.

## Known limits
- A ringing call on a locked iPhone shows as a notification, not the full-screen system call UI.
  The full-screen experience needs CallKit + VoIP push (a native module); ask if you want it.
