# Spin & Bond — Firebase multiplayer dice game

## Files
- `index.html` — app structure
- `style.css` — Liquid Frost / glass UI
- `script.js` — Firebase rooms, wheel, dice, sound, scoring

## 1. Firebase setup
1. Open https://console.firebase.google.com/ and create/select a project.
2. Add a **Web app** from Project settings → General → Your apps.
3. Copy the Firebase config object values into `firebaseConfig` at the top of `script.js`.
4. Create **Cloud Firestore** (Build → Firestore Database).
5. For a quick prototype, publish these Firestore rules:

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /gameRooms/{roomId} {
      allow read, create, update: if true;
      allow delete: if false;
    }
  }
}
```

IMPORTANT: These open rules are for testing only. Anyone who knows a room code can read or alter its room. Before public launch, add Firebase Authentication and validate room membership/turns with secure rules or trusted backend logic. Do not use open rules for a production app.

## 2. Run locally
Because `script.js` uses JavaScript modules, run the folder through a local web server (not `file://`). For example:
- VS Code: Live Server
- Or deploy the three files to Netlify / Firebase Hosting.

## 3. How to play
1. Select a mode and enter both player names (optional profile photos).
2. Player 1 creates a room and shares the six-digit code.
3. Player 2 opens the site on another device, enters their name and the code, then joins.
4. The active player spins the 10-prompt wheel and rolls the dice.
5. Complete the prompt; the dice number is added to that player's score. Turns alternate.

## Notes
- The sound effects are generated with Web Audio (no external sound files). A tap/click is needed first because browsers block autoplay.
- Photos are resized and stored as small data URLs in the room document. Keep photos small; Firestore documents have a 1 MiB limit.
- This is a starter/demo implementation. It does not include account authentication, anti-cheat protection, room expiry, or production-grade access control.
