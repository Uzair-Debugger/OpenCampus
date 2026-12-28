# OpenCampus live teaching | Lessons 01–10

Start at the Lesson 01 commit `7bcbe45`. Read the commits in sequence with
`git log --reverse --oneline 7bcbe45..HEAD` and inspect one using `git show <hash>`.
On the completed branch, run the application first and use the lessons as a code walkthrough.

## Run on one computer

Use a current Node LTS (22.12+), npm, MongoDB running locally, Chromium and the
[LiveKit server](https://docs.livekit.io/home/self-hosting/local/) (tested with 1.14.1).
Run each terminal from the repository root. These development keys are public defaults.
Keep the demo on your machine and use a fresh, empty database.

**1. Start the media service.**

```bash
livekit-server --dev --bind 127.0.0.1
```

**2. Start the API.** Use the same database name for the seeder and the API.
The seed command is for the first run only. Enter a new demo password of at least 16 characters.

```bash
cd server
npm ci
export DEMO_DB=opencampus_demo
export MONGO_URI="mongodb://127.0.0.1:27017/$DEMO_DB"
export JWT_SECRET="$(openssl rand -hex 32)"
export CLIENT_URL=http://localhost:5173 PORT=5000
export LIVEKIT_URL=ws://127.0.0.1:7880 LIVEKIT_API_KEY=devkey LIVEKIT_API_SECRET=secret
read -rsp 'Demo password ' DEMO_PASSWORD
export DEMO_PASSWORD
npm run seed:campus
npm start
```

Keep JWT_SECRET stable across restarts if you want to reuse logins. For a private server address
different from the browser endpoint, set LIVEKIT_HTTP_URL to the internal HTTP(S) API address.

**3. Start React.** Keep VITE_API_URL at its local default of http://localhost:5000.

```bash
cd client
npm ci
npm run dev -- --port 5173 --strictPort
```

**4. Teach a class.** Sign in at http://localhost:5173 in separate browser profiles as
`instructor@example.com` and `student1@example.com` with the demo password.
Use headphones. Open `/live`, schedule a Full-Stack Web Development class as instructor,
start it, then join from both accounts. The student list refreshes periodically.
Turn on devices explicitly. Ask the learner to raise a hand and request screen access.
Approve it, then have the learner select a window. Revoke access, try chat and a poll.
With everyone's consent, record a short clip, stop and wait for confirmation before ending.
Check attendance as instructor and play the replay as student.

## Build it in order

### 01 · Local capture

Start in `client/src/hooks/useLocalMedia.js` and `client/src/pages/live-class/pre-join.jsx`.
`navigator.mediaDevices.getUserMedia({audio:true,video:true})` prompts for permission.
The stream groups independent tracks. Assign it to a muted video element's srcObject
to avoid feedback. Stop every acquired track on exit, including late permission results.
Check at `/live/preview` that leaving releases the camera.

### 02 · Inputs and mute

Enumerate devices after permission so labels are available. Select device IDs and reacquire
with the chosen constraints. Keep input choice separate from whether the user intends to publish.
For a temporary local mute use `track.enabled = false`. For final cleanup use `track.stop()`.
A stopped track cannot be restarted. Test denied permissions and a second input when available.

### 03 · Screen preview

Add `ScreenTest.jsx` beside pre-join. Call getDisplayMedia from a click. A screen is
a separate video source, so keep the camera alive. Reset UI on the track's ended event
and explicitly clean up when your own Stop button calls stop(). Test browser Stop sharing.
The classroom shares screen video and uses the mic for narration.

### 04 · Course and session rules

Create `server/models/LiveSession.js`, `server/live/access.js` and `server/routes/live.js`.
Mount under `/api/live`. GET lists eligible courses and classes. POST accepts courseId,
title and scheduledAt. GET /:id returns the session. PATCH /:id changes status.
Use the authenticated account to verify course ownership or active/completed enrollment
in a published course. A URL alone grants nothing.

Only allow scheduled → live → ended or scheduled → cancelled. Include the expected
old status in the database update filter so simultaneous clicks cannot both win.
Test two starts and a student attempting to end a class.

### 05 · Schedule and routes

Wire `client/src/App.jsx`, the student header, My Courses and Studio to `/live`.
In `client/src/pages/live-class/index.jsx`, convert local date input to ISO for transport,
format in the reader's timezone and refresh the schedule. Lazy-load `room.jsx` at
`/live/room/:id`. Keep session identity in the URL and credentials out of it.

### 06 · Admission and signaling

Install socket.io and livekit-server-sdk in server, socket.io-client and livekit-client in client.
The committed lockfiles already include these. Attach Socket.IO to the HTTP server in
`server/server.js`. In `server/live/socket.js`, verify the app JWT, active user, membership,
removal list and live status. Reject duplicate room identities. In `server/live/media.js`,
sign a 60-second admission token for this identity and room. Students start with audio and
camera permissions. Keep signing secrets on the API.

    Browser ── REST ── Express ── MongoDB       schedules, visits, clips
    Browser ── Socket.IO ── Node               admission, hands, chat, polls
    Browser ── WebRTC ── LiveKit ── WebRTC ── other browsers

LiveKit handles WebRTC negotiation and forwards selected encoded tracks. Socket.IO carries
application events. Never send continuous camera frames through Express.

### 07 · Media room

In room.jsx, check access, show the lobby and connect after Join. Use the ticket to call
`await room.connect(url, token)`. Start muted. Publish devices on demand with
`await room.localParticipant.setMicrophoneEnabled(true)` and the corresponding camera
or screen methods. Attach subscribed tracks to elements, detach on unsubscribe, disconnect on exit.
Keep the screen on stage and cameras separate. If autoplay is blocked use Enable sound.
A lost control connection requires rejoining. Leaving does not end the session.

### 08 · Interaction and attendance

Pair `Panel.jsx` with `server/live/interactions.js`. Validate actions and roles on the server.
Update the LiveKit participant's permitted sources when approving or revoking a screen.
Approval never bypasses the browser chooser. A teacher can mute once, never force a mic on.
Keep one vote per account and a bounded chat history. This state disappears when the room empties.

Create `server/models/LiveVisit.js`. After a student reports joining, confirm SFU presence,
open a visit and recheck access and presence every 30 seconds. Close on disconnect.
GET /:id/attendance is owner-only. Use lastSeen for an incomplete visit. Connection time
is an estimate and cannot show whether someone was listening.

### 09 · Short replays

In `Recording.jsx`, draw the shared screen or camera grid on a 720p canvas at 12 fps.
Mix microphone audio with Web Audio, combine tracks and use MediaRecorder for WebM.
Confirm consent and display recording status. Stop near 110 MiB or 12 minutes.
Save before leaving. Download the backup if an upload fails.

In `server/live/replays.js`, authorize before multipart handling. Accept the owner's
recording field at POST /:id/replays with a 128 MiB cap. Store in MongoDB GridFS.
Check course access and session association on list and file reads. Playback downloads
a full authenticated blob. Test with short clips before trying longer recordings.

### 10 · Regression checks

Run from the repo root while all three services are running. In a new shell, enter the
same seed password. Use only the local demo. Each browser run creates a class and clip.

```bash
(cd client && npm run build)
cd server
npm test
python3 -m venv /tmp/oc-live-tests
source /tmp/oc-live-tests/bin/activate
python -m pip install playwright
python -m playwright install chromium --only-shell
read -rsp 'Demo password ' DEMO_PASSWORD
export DEMO_PASSWORD
python scripts/check-live.py
```

`server/test/live.test.js` checks grants, access and moderation logic. The Playwright
script signs in through the API and uses two isolated Chromium contexts with synthetic
devices. It checks a forbidden attendance request, remote audio/video, phone-width layout,
a heartbeat, both screen directions, moderation, chat, polls, attendance and replay playback.
Also try permission denial, real phones, two networks, duplicate tabs and abrupt disconnects manually.

## Before an internet deployment

- Use HTTPS and WSS, unique server credentials, a reachable advertised media IP and configured
  ICE ports and TURN. If signaling connects but video stalls, inspect candidate pairs and the
  advertised IP. For local multi-interface hosts try LiveKit's --node-ip with a reachable interface.
- Use one Node instance for this version. For replicas, share presence, poll, moderation and
  duplicate-session state, coordinate timers and use a Socket.IO adapter. Measure SFU egress,
  client decode limits, database operations and join bursts before setting room limits.
- A token expiry limits initial entry. It does not terminate active media. Self-hosted tokens
  can be reused briefly. Add durable reconciliation for removals and room deletion after outages.
- Browser recording can be lost on crash. For whole lectures plan server-side egress,
  explicit consent records, retention/deletion, validated media and private streaming storage.
  Real hardware, restrictive networks and large cohorts require separate validation.
