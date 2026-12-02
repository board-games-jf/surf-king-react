# Private rooms — local functional increment

Issue #160; parent #138. Development-only first C2 slice, following the accepted Phase B #150 and owner-accepted development identity #158/#157.

## Run locally

Reuse the existing ignored `.env.development.local` and working Google/Guest development identity configuration. Add:

```dotenv
REACT_APP_ONLINE_ROOMS_PREVIEW=true
```

Restart the normal development app at `http://localhost:3002` (use the existing `HOST=localhost PORT=3002 BROWSER=none npm start` command). No second process, database, schema, credentials, dependency or provider configuration is introduced. Do not run the legacy stock server or a tunnel for this increment. The CRA development middleware registers the candidate same-origin endpoint only when the explicit flag and existing authorized local Auth configuration are present. Hosted builds never enable it.

1. Sign in, save a nickname, choose **Play with Friends → Create private room**, and configure the existing edition/count/controllers using MatchSetup.
2. Select the invitation field to copy its link, or replace it. Open a separate browser profile on this computer, sign in with a different development identity and save its nickname, then open the invitation link (or paste the link/code in Join room). This release does not retain an invite across a Google OAuth redirect; reopen the link after sign-in.
3. See actual member seats, select Ready/Not ready, change only unoccupied bot/human seats as host and leave explicitly. Back/refresh is not leaving; the member can return through Play with Friends while this process is alive. If the host leaves, another existing human becomes host and the old invite is revoked. The successor can create a new invite.
4. Match start is explicitly disabled. No mock match is generated. Solo online bots, Resume Game and Quick Play are not connected.

## Boundaries and authorization

- `src/server/privateRooms.cjs` owns the room state in process memory; synchronous mutation after authentication prevents interleaved local joins/seat mutations. The gateway derives a subject from `getUser(accessToken)` of the pinned SDK against the configured project (https://supabase.com/docs/reference/javascript/auth-getuser). Only the provider-verified subject owns membership; the saved nickname is untrusted cosmetic input.
- Every command is authenticated; only members see snapshots, host-only commands check current host subject, revision checks apply to mutations, and invite-only admission checks an opaque random 256-bit secret stored as SHA-256 digest. The token is returned only on creation/replacement and not in snapshots. No directory, raw subjects, provider data, private engine state or secrets are in projections. The browser Auth adapter sends the bearer only to the fixed same-origin API, with redirects disallowed. The invite is in the fragment, never a request URL.
- Single-process, explicit local preview: exact localhost origin/host, loopback socket, no forwarding headers or CORS, bounded body/room count and coarse global/subject throttles. These checks are defense in depth, not approval to expose CRA through a proxy. No JWT or invite logging. Test identities in HTTP tests are fixtures; actual provider/browser integration is still to be verified.
- Development defaults for review: one lobby per subject, 64 rooms, one-hour invite expiry, case-insensitive normalized room nickname uniqueness including numbered bot labels, oldest remaining human succession on explicit leave without presence tracking. Occupied human seats cannot be converted to bots; changing a vacant seat resets human readiness. A full or unauthorized room is never revealed by a public listing. Room setup is fixed after creation except vacant seat controllers.
- Process restart loses rooms, no background presence/disconnect grace, no room durability, no host transfer on network loss, no start/engine commands, no rematch or durable recovery. Production transport and storage are not selected by this preview. C2/D/E/F/G acceptance remains open and hosted linking remains gated under SK-DEC-094/095.

## Tests

`node --test scripts/private-rooms.test.cjs` exercises the service and real loopback HTTP gateway with injected test identity verification. Jest covers adapter credential confinement, disabled/hosted config and actual React create/ready/host/member presentation using an injected room API; existing local and Storybook CI must pass. None of these fixtures establish real provider acceptance or public deployment readiness. Record exact CI and actual manual multi-profile results in #160.

## Live draft increment (#165)

When enabled through the same localhost configuration, the development middleware compiles the existing game engine into an ignored cache with the locked Webpack. Historical #165 increment (superseded for online setup by SK-DEC-098): it created a Dynamic Board / Strategic Draft room with human seats only. All humans mark Ready; the host clicks Start match. The real server-owned engine creates positions and the shared DraftBoard accepts only the active player's choices. Other profiles see committed choices on polling. When setup completes, normal gameplay remains explicitly unavailable; do not treat this as a complete playable match. Other editions and bots cannot start yet. Return to the online profile without changing frozen membership. A restart loses this local test match; no active-match leave or rematch is implemented. No deployment authorized.

## Live Dynamic Random gameplay candidate (#167)

SK-DEC-098 limits online creation and execution to Dynamic Board / Random. Select Duel, Competition or Dominion, 2–7 seats and human controllers, then start when all humans are ready. The shared Board and its 2D/3D controls consume a viewer-scoped server projection. The server validates protocol version, actor, revision and complete intent against existing edition queries, executes the real engine and commits state/events/receipts in memory. Only the viewer's hand faces and identities cross the wire; other hands and the draw pile expose counts. Room polling and same-command retry remain local-only. Return to the profile does not abandon the match. Classic, Fixed Board and Strategic Draft remain local-only and are rejected by the online room and match services. Server bots, active-match leave/rematch, ordered event replay and durable recovery remain unavailable; do not expose this development middleware publicly.

## Online bots candidate (#169)

Play vs Bots configures Dynamic Random, then starts an implicit private solo match with one human and bot seats only. Mixed friends rooms can start with occupied/ready humans and configured bots. The server owns bot timers and uses existing policy/actor decision view; the browser never executes bot moves. Bot failures pause safely and are visible. Process-local, provisional 1200ms pacing with snapshot polling; no durable recovery or complete ordered effect playback. No deployment.

## Resume and restart checkpoints candidate (#171)

Resume Game opens the current authenticated member's match (or reports no active private match). It does not create a room. Server-only checkpoint/export/restore preserves room identity, verified memberships, invite digest, private engine state/RNG, version, revision and receipt/event ledger. A new service instance can rebuild from a trusted stored checkpoint and resume eligible bot work after full validation; invalid/incompatible checkpoints fail closed. No database or automatic checkpoint write is configured yet: the running development server remains memory-only, and restart without externally stored state still loses games. Supabase transaction integration and actual DB recovery tests remain required.

## Transactional storage candidate (#173)

The server-only PostgreSQL repository accepts an injected parameterized query executor and does a single generation-checked update of a bounded private checkpoint. The asynchronous coordinator restores an isolated candidate for each request or eligible bot tick, commits state/RNG, membership, receipts and events together before acknowledging, and reloads after conflicts or uncertain outcomes. Missing storage is not treated as an empty universe. A failed create/rotate acknowledgement may require a new invite; engine command retries retain original receipts. A single external timer discovers eligible bot work after successful commits and restart; bounded retry stops after repeated storage failure until successful access. The existing gateway can await this service, but the development middleware remains memory-only. The driver and development schema are now integrated; owner reports local credential configuration completed; independent verification remains pending. The SQL fixture under scripts/fixtures is for isolated review/CI only (not a migration); it demonstrates private unexposed schema, dedicated runtime role and RLS. Aggregate limits (64 rooms, 8 MiB) are prototype bounds; production schema, connection, retention and capacity require review. Do not apply to a live Supabase project or deploy without explicit authorization.

## Existing Supabase development connection (#177)

The existing surf-king-dev project is active. Owner-authorized migration `20261201231858_surf_king_private_alpha_checkpoint` was applied on 2026-12-01. The bounded single-row schema is approved for development validation only, not the final production data model (SK-DEC-102). The tracked migration uses the statements between BEGIN/COMMIT in `scripts/fixtures/online-checkpoint-schema.sql`, with both REVOKE statements extended to include `service_role`, preceded by:

```sql
CREATE ROLE surf_king_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE surf_king_app NOLOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT surf_king_runtime TO surf_king_app;
```

Do not reapply the migration to the existing project. Verified initial generation 0/empty rooms, two RLS policies, effective schema/table access denied to anon, authenticated and service_role, runtime/app SELECT and checkpoint UPDATE only (no INSERT/DELETE), no elevated role flags and no accessible non-system relations outside the private schema. A rollback-only CAS test using SET LOCAL ROLE surf_king_app was rejected by the connector's impersonation permission; no mutation occurred. Owner subsequently reported local credential setup and successful room creation, Resume and multi-client play. Independent dedicated-login CAS and restart acceptance remain pending. Security advisor reported leaked-password protection disabled; no Auth changes in this migration.

The dedicated app role was initially NOLOGIN until the operator configured a strong password locally. Using an authorized administrator's private PostgreSQL session (e.g. psql), set the role password with `\password surf_king_app` and enable it with `ALTER ROLE surf_king_app LOGIN;`. Never pass the password in a chat, committed SQL, command-line argument, build variable or shared log. The app must not use the administrator login, service-role key, or a Data API schema exposure. Do not grant the app elevated privileges to work around an access error.

Copy the exact session pooler hostname from the project's Connect panel (port 5432; custom username `surf_king_app.<project-ref>`), or the direct hostname when IPv6 is available (username `surf_king_app`). Download the project's database CA from Supabase; the driver enforces TLS certificate and hostname validation. See https://supabase.com/docs/guides/database/connecting-to-postgres and https://supabase.com/docs/guides/platform/ssl-enforcement. Keep these server-only variables in the ignored `.env.development.local`: `SURF_KING_ONLINE_STORAGE=postgres`, `SURF_KING_DB_HOST`, `SURF_KING_DB_USER`, `SURF_KING_DB_PASSWORD`, `SURF_KING_DB_CA_FILE`. Never prefix with REACT_APP_. Restart the existing localhost app. A failed initialization returns unavailable rather than starting a fresh memory universe; fix configuration and restart. Graceful shutdown in production will call service.stop(); CRA process termination closes its sockets. A schema missing row is a failure, not automatic provisioning. No hosted activation yet. The driver integration tests use a separate disposable PostgreSQL instance; real Supabase end-to-end testing awaits the dedicated credential, trusted CA and connection. Validate login, start one authorized match, submit a legal move, restart the Node service, verify identical match ID/revision/own hand and retry the original command, and confirm outsider denial. Keep the environment private; do not activate hosted access for this test.

## Production Node entry candidate (#179)

The approved initial hosting target is a single Render Free Node web service (not a static site) plus the existing Supabase PostgreSQL/Auth project. Build using `npx --yes yarn@1.22.22 install --frozen-lockfile && npm run build:hosted`; run `npm run serve:hosted`; the process binds `0.0.0.0:$PORT` (default 10000), and `/healthz` indicates startup readiness. The default configuration serves only the compiled SPA; the room endpoint is absent. No automatic deployment configuration is included.

For a future explicitly authorized private hosted pilot, supply the final exact `https://<service>.onrender.com/` as `REACT_APP_ONLINE_AUTH_REDIRECT_URL`, the existing Supabase URL and publishable key, `REACT_APP_ONLINE_AUTH_ENABLED=true` and `REACT_APP_ONLINE_ROOMS_HOSTED=true` at build time and runtime. Server-only runtime configuration requires `SURF_KING_HOSTED_ROOMS=true`, `SURF_KING_ONLINE_STORAGE=postgres`, and the dedicated TLS database configuration from #177. Missing/invalid config or initial storage failure prevents online startup; there is no memory fallback. Configure the exact callback in the provider only with explicit authorization; hosted Guest linking remains disabled. The hosted gateway trusts the platform's TLS termination header only within the configured origin/host boundary and still verifies every bearer identity. Real proxy and provider behavior must be exercised before exposure. Invite fragments are not retained across OAuth; sign in before opening the invitation. Do not place credentials in build flags, logs, repo or chat.

Official deployment constraints: https://render.com/docs/web-services and https://render.com/docs/free . Free Render sleeps after 15 minutes without inbound traffic, and its disk is ephemeral. Autonomous bot work pauses while the instance is suspended and is re-armed from durable state at startup. No always-on or zero-cost capacity guarantee; do not generate artificial keepalive traffic. The Node entry increment creates no service and performs no deployment; the separately authorized development schema migration is recorded above.

### Read-only match history

The authenticated room API accepts `{ action: 'history', roomId, matchId, beforeRevision: null }` or a positive exclusive backward revision cursor. It checks current membership and exact match identity, including terminal retention/expiry. A successful response contains `{ history: { matchId, revision, events, nextBeforeRevision } }`, not a room snapshot. Pages contain at most 50 chronological committed actions; the shared UI presents newest first and loads older pages explicitly. Revision overlap deduplicates polls; a gap resets the cursor rather than suggesting uninterrupted coverage. Opening the panel does not submit a move or restore a state.

All human viewers receive the same public action data, including bot actions. New records include round and allowlisted revealed card faces, public hex/target, resolved combat dice and losses, terrain and fall details where available. Older records preserve action identity only. No raw action arguments, hand index/identity, card draw, receipt identifier, private snapshot, deck order or RNG is published. Online has no fork/restore capability. Local timeline semantics are unchanged. Visual event replay across missed polls is still separate from this history endpoint.

### Bounded public presentation catch-up

The existing authorized match view carries a bounded `visualFrames` window of up to 12 committed actions. Each frame has `fromRevision`, `revision` and only public renderer-relevant state: positions, energy, fallen markers, terrain, public protections and public visual outcome fields. No hands, raw engine snapshot, hidden RNG or command receipts. Frames are committed atomically with the action ledger and current private state; older checkpoints without the window remain supported. An uninterrupted predecessor chain recovers skipped polls; the shared terrain queue plays each action group at its own public visual endpoint without changing the authoritative command state. First observation and uncovered gaps (or an excessive backlog) settle at the latest snapshot rather than fabricating movements. Online older visual revisions are read-only; server progression does not await animation. This is a bounded catch-up mechanism, not indefinite animation replay or synchronized wall-clock playback.

### Terminal rematch

An authenticated member can send `{ action: 'rematch', roomId, matchId, revision }` only from a finished match. The current terminal host may create a separate private lobby using the frozen controller/setup template. Other remaining original members can explicitly join that lobby through their own result; normal invite admission, readiness, host permissions and bot configuration apply. The previous match is never reset and non-participating members retain their existing authorized result until departure/expiry. A solo rematch creates a separate room, match ID, seed and empty ledger immediately. The normal admission transaction transfers only the requesting member; failure retains prior membership. A private source reference permits idempotent recovery of an already transferred member, without exposing invite secrets on retry (the host may rotate its invite). Resume can show a recovered rematch lobby. Active abandonment follows SK-DEC-103; temporary absence never releases membership.

### Automatic recovery on entering Play Online

After a saved authenticated profile is restored, entry performs one optional authenticated `mine` read. An unfinished match opens the existing Resume Game flow automatically. Finished matches, lobbies, failed discovery and disabled rooms do not redirect. Explicit mode selections and incoming invitations take precedence; returning to the online profile suppresses automatic re-entry for that identity during the mounted visit. Late responses cannot supersede an explicit mode choice. Resume itself still fetches the current authorized server view; no client-side match IDs or player data are stored for recovery. Real server-process restart and cross-device identity verification remain separate acceptance gates.


### Bounded reconnection

While the room is mounted, use one sequential authenticated membership poll: 5 seconds after a successful read, doubling after a failed read to a maximum of 30 seconds. A command in flight skips the poll without increasing failure backoff. Explicit refresh remains available. Disconnects retain the last authorized board but disable commands. The room adapter bounds identity verification, same-origin HTTP and response decoding to 30 seconds; it aborts HTTP on timeout and prevents dispatch after late verification. A timed-out write may have committed: do not automatically retry it; use the existing command receipt/revision and fresh membership read. These client timing defaults are provisional and do not change retention, bot authority, identity or rules. Render cold start and live process restart remain acceptance gates.


### Confirmed active-match abandonment (SK-DEC-103)

The active room exposes `canAbandon` only to authorized members. The online match footer's Abandon match action requires confirmation of the consequence (Medium bot takeover or last-human closure). The authenticated action has exact fields `action: abandon`, `roomId`, `matchId`, `revision`, `expectedRevision`, `confirmed: true`; no supplied seat or subject. Verify both revisions and live match membership. For a remaining human, the seat becomes a Medium server bot and the departing subject is removed atomically, including host succession. The authority increments the revision and records an allowlisted public abandonment event/receipt/frame, without changing engine state except revision. The effective controllers are persisted in the match checkpoint. Last-human departure stops bots and removes the room. A lost acknowledgement is resolved by the authenticated membership read; stale retries cannot act on another match. No auto-replacement on navigation, network loss, logout or refresh. Remaining members keep their authorized match; departing members cannot access history or issue commands. A rematch uses the current effective controller layout. No local rules or rendering changes.


### One-command durable local playtest

With the existing ignored development environment and locked dependencies already configured, run from the checkout:

```sh
bash start-online.sh
```

The launcher uses Node 22+, CRA's existing env-file precedence, localhost:3002 only, and the explicit Auth/room/ PostgreSQL flags. A read-only preflight uses the pinned dedicated TLS connection and existing checkpoint repository to confirm the singleton row; no credentials, checkpoint or player data are printed. It closes the client before starting the existing CRA app, never installs dependencies, falls back to memory, kills other servers, starts a tunnel, deploys or provisions anything. A port conflict or missing/invalid configuration fails before startup. The existing app still independently initializes the real authority; the preflight alone does not establish process restart, write or provider acceptance.

Recovery acceptance: use two signed-in browser contexts with a human-only Dynamic Random match (no bot can advance the state during the check). Play one legal move and inspect history and own hand; stop the launcher with Ctrl+C, rerun it without changing credentials or browser session, reopen Play Online and verify the same room, turn, positions, resources, own hand and history. Submit another legal action, verify the other context converges, and verify an unrelated signed-in account cannot recover the match. Then exercise explicit cancellation and confirmed abandonment: Medium takeover preserves the remaining game; the departing account starts another match; final human departure closes the original room. Record outcomes in #177/#171/#160/#138 without posting tokens, private cards or raw checkpoint data. Keep separate real-device Google cross-device recovery and hosted proxy/provider gates. Do not start a second server against the same checkpoint.
