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

The server-only PostgreSQL repository accepts an injected parameterized query executor and does a single generation-checked update of a bounded private checkpoint. The asynchronous coordinator restores an isolated candidate for each request or eligible bot tick, commits state/RNG, membership, receipts and events together before acknowledging, and reloads after conflicts or uncertain outcomes. Missing storage is not treated as an empty universe. A failed create/rotate acknowledgement may require a new invite; engine command retries retain original receipts. A single external timer discovers eligible bot work after successful commits and restart; bounded retry stops after repeated storage failure until successful access. The existing gateway can await this service, but the development middleware remains memory-only. No production driver, database credentials or actual schema are configured. The SQL fixture under scripts/fixtures is for isolated review/CI only (not a migration); it demonstrates private unexposed schema, dedicated runtime role and RLS. Aggregate limits (64 rooms, 8 MiB) are prototype bounds; production schema, connection, retention and capacity require review. Do not apply to a live Supabase project or deploy without explicit authorization.

## Existing Supabase development connection candidate (#177)

The existing surf-king-dev project is active (read-only metadata/schema preflight); the private schema and roles do not exist yet. After owner approval of the bounded checkpoint schema, an operator applies the reviewed SQL fixture as a tracked migration with a dedicated NOLOGIN runtime group role, then creates a non-privileged login `surf_king_app` inheriting that role using a locally generated strong password. Do not use the project administrator password, service-role key, or expose the schema in the Data API. Do not send the password to GitHub or chat.

Copy the exact session pooler hostname from the project's Connect panel (port 5432; custom username `surf_king_app.<project-ref>`), or the direct hostname when IPv6 is available (username `surf_king_app`). Download the project's database CA from Supabase; the driver enforces TLS certificate and hostname validation. See https://supabase.com/docs/guides/database/connecting-to-postgres and https://supabase.com/docs/guides/platform/ssl-enforcement. Keep these server-only variables in the ignored `.env.development.local`: `SURF_KING_ONLINE_STORAGE=postgres`, `SURF_KING_DB_HOST`, `SURF_KING_DB_USER`, `SURF_KING_DB_PASSWORD`, `SURF_KING_DB_CA_FILE`. Never prefix with REACT_APP_. Restart the existing localhost app. A failed initialization returns unavailable rather than starting a fresh memory universe; fix configuration and restart. Graceful shutdown in production will call service.stop(); CRA process termination closes its sockets. A schema missing row is a failure, not automatic provisioning. No hosted activation yet. The driver integration tests use a separate disposable PostgreSQL instance; real Supabase end-to-end testing awaits schema approval and configured credentials.
