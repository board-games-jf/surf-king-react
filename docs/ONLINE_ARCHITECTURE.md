# Online Alpha — Target Architecture and Delivery Contract

**Status: owner-approved product direction and architecture boundaries (2026-11-30; SK-DEC-089–098); implementation incremental.** [Issue #135](https://github.com/board-games-jf/surf-king-react/issues/135). This document is the single detailed online design reference; it does not describe shipped online functionality or authorize cloud provisioning, merge or deployment. The owner authorized phased implementation; unresolved runtime and policy details below remain proposals. Accepted decisions in DECISIONS.md, approved scope in MVP.md and AGENTS.md take precedence. Update this document and record owner-approved changes in DECISIONS.md before implementing deviations.

## 1. Product intent and boundaries

Owner direction: enable private playtests with friends, online solo against existing bots, and mixed human/bot rooms. Private rooms must be invisible to unrelated online users; the host manages bots and ownership passes only to another human when the host leaves. Future direction: instant Quick Play with available humans, without manual public room browsing, using the supported player counts. Google and guest entry through Supabase Auth are approved; OAuth configuration and SDK compatibility must be verified. Keep local play fully offline, without an account or service dependency. Free-tier-first (SK-DEC-003) is an existing decision, not a guarantee of zero hosting cost. The approved decisions are enumerated in DECISIONS.md. Implementation mechanisms not explicitly approved remain proposals.

The approved alpha scope includes (implementation details remain subject to gates):
- Invite-only rooms; create, join, configure, ready/start, reconnect, resume, finish, rematch or leave. SK-DEC-107 unifies these entries into Play with a shared participant setup. Any human opponent requires an invite-only room and readiness; all-bot opponents use the existing implicit private solo start. The Join and Resume actions retain verified admission and recovery. The legacy Friends/Bots production routes remain until migration. Hard is the default for newly configured bots; existing bot difficulties are preserved by All bots, and All humans converts opponent draft slots only. No replacement of admitted humans; explicit abandonment retains the separate Medium takeover policy. Players need not manage a room to play solo. One human can start with bots; more humans can fill seats. Keep the supported Dynamic Random formats and player counts (2–7).
- Dynamic Board Random is the only supported online setup (SK-DEC-098): Duel, Competition and Dominion, 2–7 players, independently selectable 2D/3D per device. The online setup and server admission must exclude Classic, Fixed Board and Strategic Draft. Preserve those configurations and shared presentation locally.
- Human/Easy/Medium/Hard controllers, the same card effects, legal actions, random outcomes, history, visual feedback, personal hand and victory presentation as local.
- Guest (anonymous identity, not a shared account), Google sign-in, nickname; owner of a Google account can resume from a different device. Guests can resume using their retained browser session, not by guessing a room code or nickname. Explicit Guest-to-Google linking is approved by default; preserving match seats and history remains a gated future capability, not assumed automatic.
- Durable ongoing matches and ordered public history; reconnect on refresh, temporary network loss and process restart. Persist authoritative state before acknowledging accepted commands. Browser-local camera, selection and animation preferences are never canonical match state.
- No public matchmaking implementation in first alpha (preserve the entry boundary for future Quick Play); no rankings, chat, payments, friend graph, competitive anti-cheat analytics, spectators or asynchronous notifications in first alpha. Profile cosmetics may be introduced incrementally; persistent statistics and email login are later proposals. Local history branching remains local only.

## 2. Existing evidence and gaps

Baseline inspected on main, 2026-11-30; recent main merge #132 (d5a09b1e), Storybook #130; open UI PRs #133/#134 and documentation #12. Recheck main each task.
- package.json uses boardgame.io ^0.49.12; src/server/index.js registers only SurfKingGame (Classic); the online route in src/Routes.js is commented out. A server entry is not working multiplayer.
- src/game/editionPresentation.js resolves SurfKingGame, SurfKingR1, SurfKingR1Adaptive, SurfKingR1StrategicDraft. Existing edition-specific legality, RNG, phases and setup are authoritative. Audit random sources including Classic; no second game engine.
- LocalHistoryGame constructs a local boardgame.io Client, restores full state for history branching, and resolves viewer through resolveLocalViewerSeat. LocalHistoryGame.test.js exercises history, draft, bots and view switching; these are not network/privacy tests.
- src/pages/LocalPage/useLocalBots.js schedules existing pure policy functions using actor-scoped decision views and local snapshot guards. This is not a trusted online scheduler.
- Shared Board, HUD, card inspection, terrain/effect events, victory, match setup and Storybook can be reused. Audit dependencies on complete G, deck.length, card arrays, embedded cell/player references, raw history snapshots, current actor and local-only callbacks. No playerView/redaction contract was identified in the inspected game definitions; prove it with wire-level tests, never infer security from hidden UI.
- Pending work #82 (parity), #84 (bots), #108 (personal HUD), #109 (local restoration), #126 (CI baseline). Coordinate overlapping PRs and retain local regression coverage.

## 3. Proposed system boundaries (C4 L2)

```mermaid
flowchart LR
    Human[Human player] --> Web[React SPA: local and online]
    Web -->|Local commands| Local[Local session / boardgame.io client]
    Web -->|Google or guest identity| Auth[Supabase Auth]
    Auth -->|Identity session| Web
    Web -->|HTTPS commands and WSS updates| Server[Node authoritative match service]
    Server -->|Verify identity tokens| Auth
    Server -->|Private transactional storage| DB[(Supabase PostgreSQL)]
    Local --> Engine[Shared engine and bot policy modules]
    Server --> Engine
```

These are logical boundaries, not independent deployable services. Start with one Node process serving the built SPA and same-origin API/socket endpoints where feasible; separate hosting only if validated. A browser never connects directly to authoritative storage. Supabase Auth is the approved identity provider; Supabase PostgreSQL is the selected durable storage provider under SK-DEC-097; its adapter/schema remain to be implemented. Neither is an engine or transport dependency. SK-DEC-093 accepts the existing boardgame.io edition engines and a thin server-owned authenticated command coordinator; do not expose the stock multiplayer endpoints. Use explicit viewer-scoped projections and atomically commit private state/RNG, ordered public events, revision and actor-keyed receipt before acknowledgement/publication. Same-origin HTTP plus an authorized server update channel is a candidate, not an accepted transport selection; the selected hosting providers do not change this gate. Do not build competing command channels. See [Phase A feasibility evidence](ONLINE_RUNTIME_FEASIBILITY.md); full packet privacy, production transaction/restart and dependency remediation remain mandatory gates. No framework migration, microservices, message broker or Redis required for this alpha.

## 4. Component boundaries (C4 L3)

```mermaid
flowchart TB
    UI[Shared React gameplay shell: Board / HUD / History / Victory] --> Contract[Session interface]
    Contract --> LocalAdapter[Local session adapter]
    Contract --> OnlineAdapter[Online session adapter]
    LocalAdapter --> LocalEngine[Local boardgame.io runtime]
    OnlineAdapter --> Gateway[Authenticated room / match gateway]
    Gateway --> Rooms[Room and seat service]
    Gateway --> Commands[Serialized command coordinator]
    Bots[Server bot scheduler] --> Commands
    Commands --> Engine[Edition engine adapter]
    Commands --> Project[Actor-specific view / public events]
    Commands --> Store[Transactional match repository]
    Rooms --> Store
    Project --> OnlineAdapter
```

Logical contracts (names illustrative, do not prescribe folder migrations):
- Domain / edition adapter: rule definitions, setup validation, authoritative legal actions/targets, move execution, terminal outcome and event normalization. No React, WebSocket, OAuth, database, network timing or browser APIs in rules. Audit dependencies before extraction; preserve the engine's exact gameplay semantics.
- Session: stable viewer seat, actor-scoped snapshot, legal actions, dispatch, connection status, history, lifecycle and capability flags. Local session adapts full local state, owns hot-seat/undo/fork; online adapter is remote-only, uses verified seat and cannot restore arbitrary states. Reuse shared UI and presentation; a transport swap must not require a second Board.
- Gateway / identity: token validation, invite and seat authorization, room visibility, input limits, error mapping, connection/subscription lifecycle. Never trust client-provided user ID, seat, controller, role, clock or game state.
- Command coordinator: one authority per match; authorize, validate expected revision, invoke engine, record committed result, publish scoped views. The engine is the sole game-rule validator; transport checks are additional security checks, not replicated rules.
- Projection: explicit allowlists for public and viewer-private data and events; derive legal actions server-side from full state, provide only authorized viewer queries; no full state passed to online UI, bot view, socket, log or browser storage.
- Storage adapter: private engine state, room membership, idempotency receipts, normalized history and version metadata. No renderer or raw client access.
- Bots: pure existing strategy modules; separate local and server schedulers, common legal action contract. Bot is an internal controller, never a fake login.

Suggested dependency direction: presentation -> session contract -> local/online adapter; server gateway -> application services -> domain contracts; infrastructure implements ports. New module boundaries should fit existing src/game and src/server structures. Do not introduce global abstractions without a tested consumer. Avoid importing server-only dependencies into the SPA bundle.

## 5. Identity, access, room and match lifecycle

Approved identity provider: Supabase Auth with Google OAuth and anonymous sign-in. Verify current official provider docs, pricing, redirect URL allowlist, OAuth consent/testing and session/linking behavior before provisioning. No Gmail scopes, passwords, contacts or unnecessary profile data. Use provider stable subject as user ID, never display name/email as identity. Store nickname and optional cosmetics separately. On first Google sign-in, seed the editable nickname and initial avatar from the provider name and photo when available; retain the player's saved choices on subsequent sign-ins. Guests choose a nickname and start with a default avatar. Missing or unavailable provider fields fall back to nickname entry and a default avatar. Do not expose email or provider credentials to other players. Validate JWT signature, issuer, audience, expiry and subject server-side with supported provider verification; handle refresh, expiry and sign-out, close revoked/expired sessions as appropriate. Do not authorize using user-editable metadata. Keep tokens out of URLs/logs; use supported PKCE callback flow and secure session storage. HashRouter callback and ngrok redirects must be verified explicitly. SK-DEC-095 separates identity availability from multiplayer: Google/Guest, profile and session may be enabled through an explicit environment configuration with a publishable key, exact same-origin application-base redirect and HTTPS outside loopback. Keep technical subjects out of the player-facing UI; they remain internal authorization inputs. Hosted linking remains gated by SK-DEC-094 provider validation and provider-side policy. No actual hosted configuration or deployment is approved; see [ONLINE_AUTH_ENTRY.md](ONLINE_AUTH_ENTRY.md).

Guest entry asks only for the chosen display nickname and creates/restores a distinct Supabase anonymous authenticated subject. The nickname is not a credential, seat claim, account lookup or recovery factor. Proposed nickname policy: require a nonempty bounded normalized name, reject conflicting case-insensitive names within the same room (including bot labels), and allow the same display name in unrelated private rooms; global reserved handles, if desired, are a separate future feature. Enforce nickname checks atomically on the server, not merely in UI. Guest access requires abuse throttling and invitation authorization; a room code grants only an opportunity to join, not control of an existing seat. If guest session is cleared, signed out, or the player switches browsers/devices, the anonymous account cannot be recovered by nickname. Show this limitation before guest play and provide an explicit 'Secure your profile with Google' conversion while the original guest session still exists. Do not silently create a new guest on a failed resume or grant a seat because a nickname matches. For the alpha, do not implement guest PINs, recovery codes or token-transfer links without separate approval and a threat model. Supabase supports linking an OAuth identity from an authenticated guest session. The approved conversion must preserve the stable subject and eventual seat where supported, verify success before claiming cross-device recovery, and never silently switch to a different subject. Existing-account collisions require an explicit safe policy (defer until tested; never silently transfer ownership). If collision handling is unavailable, fail safely and keep the original guest session. Cross-device recovery must not be promised for an unlinked guest.

Proposed room state:
```mermaid
stateDiagram-v2
    [*] --> Lobby
    Lobby --> Lobby: join / configure / ready
    Lobby --> InProgress: authorized start, valid occupied seats
    Lobby --> Closed: cancel / expiry
    InProgress --> Finished: engine terminal outcome
    InProgress --> Abandoned: explicit authorized policy
    Finished --> Closed: last human departure / 24h deadline
    Finished --> Lobby: create separate rematch room
    Closed --> [*]
```

- Room host is a lobby administrator, not game authority. Only the host may configure available seats, add/remove bots or change their difficulty before start, rotate invite and start only valid setup. No private room appears in public discovery or matchmaking. Human seats require unique membership; bots need no ready confirmation. All-bot online rooms are deferred; require at least one human. No forced takeover on disconnect or seat reassignment after start; an absent active human pauses progression until reconnect. SK-DEC-103 permits Medium bot takeover only after explicit confirmed voluntary abandonment. Other clients can inspect public state and own hands while waiting.
- Use opaque random invite secrets; store digest, expiry/revocation and rate-limit attempts. No public room listings. Keep credentials and invite secrets out of telemetry and referrers. Validate room membership on every command, snapshot, history request and socket subscription; joining a lobby and joining an existing seat are distinct operations. Joining/starter races must be serialized.
- Freeze edition, rulesVersion, setup, seat IDs/controllers and cosmetics snapshot at start, except the explicit Medium takeover under SK-DEC-103. Stable authenticated viewerSeat is independent of currentPlayer. All ready/start checks server-side. On host disconnect, match remains server-owned; no host-only execution. Host ownership must transfer only to another human, never a bot, on explicit departure. Proposed deterministic selection: longest-standing connected eligible human (stable join sequence tie-breaker); transfer and membership change in one transaction, old host privileges revoked immediately. For transient disconnect, reserve seat and apply a configurable grace period before transferring administration to an eligible connected human; reconnect does not reclaim host automatically. Presence uses server-observed session/heartbeat, not browser claims. If no eligible human remains in a lobby after departure/grace, close it; for an in-progress match retain durable state and suspend as appropriate rather than delete it. Separate room administration from seat participation: a departing active human is never silently replaced; only confirmed abandonment under SK-DEC-103 changes effective control. Other absences reserve the seat. Host transfer does not alter game state or rules; test simultaneous leaves, two tabs, reconnect, empty rooms, and stale host commands. Rematch creates new match ID, independent history and seed; use prior setup only as a template. Never mutate finished results.
- Accepted terminal lifecycle (SK-DEC-101): a finished match never blocks new admission. A successful fresh create/join/solo or explicit leave releases the authenticated subject atomically; remaining members retain the result until their departure or the server-authoritative completion timestamp plus 24 hours. Never extend the deadline on reads/restarts. Startup/request transactions prune expired checkpoints; no access after deadline even if cleanup has not yet committed. Legacy terminal checkpoints without timestamps receive one persisted viewing window at first upgraded observation. No timed expiry for active matches. Previously delivered browser data cannot be retroactively revoked. Mid-match abandonment follows SK-DEC-103: confirm, atomically revoke the member, preserve the frozen seat and resources with a Medium bot if other humans remain, or close the room if the last human leaves. The public history records takeover; no automatic departure.
- Proposed logical API: createRoom, joinRoom(invite), configureRoom, setReady, startMatch, getMatchView, submitCommand, subscribe, getHistory, resume, leave/rematch. Actual REST/socket route names and SDK choice decided in the spike. No generic arbitrary engine dispatch exposed.

### Entry strategies and future Quick Play (design seam only)

Owner direction: Quick Play should eventually find available players automatically, without creating or browsing public rooms manually. Private invitations are the initial playtest path. Keep UI entry choices separate from match authority: Play with Friends -> private lobby; Play vs Bots -> implicit private lobby/start; Resume -> authorized existing match; future Quick Play -> matchmaking queue -> automatically assembled match. No public room list required. Quick Play is visible on the online entry screen, disabled and labelled Coming Soon; no queue or active click path exists in the alpha.

Future proposed matchmaking contract: enqueue/cancel/status/accept assignment using authenticated subject, compatible rulesVersion, edition and allowed player-count preferences; prevent duplicate queue entries and conflicting assignments. A server-owned matchmaker groups available humans using compatible counts and a bounded wait, creates an internal reserved room/match through the same room and match services, and atomically assigns seats. Private rooms never enter that pool. Admission is explicit (invite vs system assignment), not a mutable public visibility toggle. No second engine, bot scheduler or game screen. Do not equate signed-in/present users with queued users. Avoid fragmenting a small population across many playlists; propose one default Dynamic Board casual pool initially, expand options as demand warrants. Example policy for later review: start when a compatible group reaches target size or after a short window with a valid smaller group (2–7 within supported formats); never resize an active match. If insufficient humans, offer continue waiting, cancel, or explicitly opt into bot fill/solo; label bots, never silently present them as humans. No exact wait thresholds, matchmaking rating, region policy, party queue or ranking approved. A future queue needs atomic reservation, cancellation/timeout cleanup, abuse limits, fairness and load tests. Do not implement queues, new services or matchmaking infrastructure in the private alpha. Host management applies to private lobbies; a future automatically assembled match need not expose a human host.

## 6. Versioned command and view contract

Conceptual, not a wire schema yet; choose JSON schemas and validate every input/output before public exposure. Keep revision separate from rulesVersion, protocolVersion and storage schemaVersion.

```json
{
  "protocolVersion": 1,
  "matchId": "opaque-match-id",
  "commandId": "unique-id-per-intent",
  "expectedRevision": 18,
  "action": { "type": "quickManeuver", "args": [28] }
}
```

Server derives actor from authenticated membership, validates schema/size/allowed command name and argument types, checks match lifecycle, seat/controller, current phase/active player, expected revision and edition, then invokes authoritative move. Example move is illustrative only; actual legality always from engine. No client RNG, result, raw ctx/G, playerID override, seed, undo, reset, admin or internal event command. Avoid exposing boardgame.io unguarded lobby/game endpoints; security checks must cover all engine entry points.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Gateway / Coordinator
    participant E as Engine
    participant D as Storage
    C->>S: Auth + commandId + expectedRevision + intent
    S->>D: Read receipt / lock or compare revision
    S->>S: Authenticate + authorize + validate
    S->>E: Execute legal intent as bound seat
    E-->>S: Candidate state + resolved events
    S->>D: Atomic state + history + receipt commit
    D-->>S: Durable success
    S-->>C: Ack + actor-scoped view
    S-->>C: Ordered updates to authorized subscriptions
```

- Match command processing serialized or compare-and-swap protected, including bots. Read idempotency receipt for the same authenticated actor/match/commandId before rejecting a stale retry; same ID with different intent is a conflict. Persist acceptance, resulting revision and command fingerprint; no repeated effect. Rejected/invalid actions must not advance canonical game state or consume RNG. If stock runtime cannot provide required atomicity, document and test alternative adapter before use.
- Accepted action increments a monotonic revision exactly once at the contract level (map engine _stateID if needed; do not assume one-to-one). Ack only after durable commit; if send fails, retry returns same receipt. Broadcast only after commit; a lost notification is repaired by snapshot sync. On DB failure, do not publish or claim success; retry from last committed RNG and state. No speculative online result, optimistic dice rolls, or prediction of hidden information. UI may show pending affordance only.
- Proposed errors: UNAUTHENTICATED, FORBIDDEN, ROOM_NOT_FOUND, INVALID_SETUP, INVALID_ACTION, NOT_ACTIVE, STALE_REVISION, COMMAND_CONFLICT, MATCH_FINISHED, RATE_LIMITED, TEMPORARY_UNAVAILABLE, VERSION_UNSUPPORTED. Map details safely, never leak existence or private state to unauthorized callers. Stale revision -> resync, user may explicitly retry a new intent; do not automatically replay stale actions.
- Snapshot envelope: matchId, revision, rulesVersion, protocolVersion, lifecycle, viewerSeat, public board/cells/terrain/positions/energy/status/turn/round/deckCount/public discard/handCounts/results, own hand, own legal actions/targets/reasons and ordered public events. All shapes must be explicit, edition-aware, testable. Opponent hand count is public; faces are private. Public card-play events may identify a revealed played card, not future draws, private card indices, or hidden selection. Nested object aliases must not retain secrets.
- Use full sanitized snapshots initially (small turn-based state); optimize deltas only with measurements. Never expose deck order, opponent hands, RNG seed/state, plugin internals, undo/redo snapshots, raw action log, credentials or private bot strategy inputs. Server projections must cover REST, sockets, reconnection, history, errors, caches and logs. No security reliance on hidden CSS or on a boardgame.io default playerView. Server-side legal query results must be scoped and not reveal hidden state through reason text.
- Shared presentation consumes authoritative ordered events with stable IDs, deduplicates replayed IDs, preserves card/dice/terrain/conquest/fall/victory sequence, and recovers after skipped events via current snapshot. Animation timing is local; no animation acknowledgement required to progress server state. Disable action input until local presentation allows it, but server legality never depends on client animations. Independent camera/2D/3D. Online history is read-only and uses safe public events, not restorable private snapshots. Existing local RESET/fork remains local.

The public R1 gameplay projection includes the optional `dropResult.conquestOutcome` (`kept` or `swapped`) only after the authoritative acting player's valid `resolveSwap`. It is visible to every seat, survives checkpoint/reconnect for the current roll, and is replaced on a new attack or cleared at turn start. Old snapshots omit it. The HUD toggle is local presentation state; it submits no command and does not change server authorization, retries, or revisions.

## 7. Persistence, reconnection and failure behavior

Proposed logical data model (not migrations; choose store after spike):
- profiles: subject ID, nickname, optional cosmetic preferences, timestamps; no provider secrets.
- rooms: opaque ID, host subject, lobby config/version, visibility/admission policy, status, invite digest/expiry; members: room ID, seat ID, subject, ready, role, stable join sequence, server-observed presence; unique seat and subject per room; bot seats have controller and no subject.
- matches: room/match ID, immutable setup/seat map, edition, rulesVersion, schemaVersion, protocolVersion, revision, lifecycle, private serialized engine state including RNG/plugin state, terminal result, timestamps.
- match_events: match ID, revision, sequence, safe public event payload, stable event ID. Internal private diagnostics separate and minimal; no raw private snapshot history exposed.
- command_receipts: match ID, actor key, command ID, fingerprint, committed revision/result reference; unique idempotency key.
- DB invariants: foreign keys/unique constraints, conditional update or row lock for revisions, transaction covering state/events/receipts. Store migration and backup/restore procedures; validate exact RNG restoration. Supabase PostgreSQL selected under SK-DEC-097; a local test storage adapter must have equivalent contract, not claim durability from memory. In-memory transport spike explicitly not releasable. For Supabase, authoritative tables private/unexposed; no direct anon/authenticated access; if any profile API is exposed, least privilege and RLS ownership tests, no service-role key in browser. Use server credentials via environment, never repository secrets.

Refresh or accidental tab/browser closure never counts as explicit leave or abandonment. On entry to a match URL, after identity restoration automatically fetch and resume the same authorized match/seat without a manual rejoin. On return to Play Online, automatically resume the sole unfinished active match if there is no explicit competing navigation intent; if several exist, show Resume Game with authorized choices rather than guess. Preserve an explicit incoming invite or deliberate navigation away; do not trap users in auto-redirect loops. On a new device, sign in with the same Google identity and discover unfinished matches from the server (not browser storage). Guests recover only with a retained session or explicitly validated account linking. On socket loss show reconnecting, keep last view as stale, prevent actions, retry with bounded exponential backoff; refresh auth, bind same verified seat, fetch latest authorized snapshot and missing safe events. Deduplicate revisions/event IDs; ignore out-of-order old updates, snapshot resync for gaps. Retry uncertain commands using original ID; do not replay acknowledged actions. Restore after page refresh and server restart. On new device, authenticated Google account can discover authorized unfinished matches; guest device loss is documented. Multiple tabs for same seat allowed only with revision guards; no double move; session expiration needs reauthentication. No automatic turn advancement when a human disconnects. Server restarts recover matches and bot work from stored state; no persisted JS timer handle. Recovery tests must include commit-before-ack failure and RNG equivalence.

Proposed version policy: each match pins edition/rules version and schema. Incompatible rules changes must not silently reinterpret saved matches; preserve compatible runtime or explicitly finish/archive old alpha matches with owner-approved migration policy. Protocol handshake rejects unsupported clients with refresh message. Define retention, cleanup, export/delete, guest expiry and backup policy before external release. Avoid indefinite retention of personal data. No production SLA promised.

## 8. Server bots

Reuse chooseR1BotAction and existing actor-scoped controller views for Dynamic Random online; retain Classic policy locally. Server scheduler discovers eligible bot seat at committed revision, schedules one work item keyed by match/revision/seat, re-reads current state, validates match/seat/revision, computes intent from sanitized view and submits through same coordinator. Idempotency + revision guard prevents duplicate timers/processes from performing two actions. Internal bot identity cannot be impersonated by clients. No access to opposing cards, future deck, RNG or private opponent information even though server owns full state. Use bounded delay for presentation pacing and bounded retry/error reporting; do not tie bot progress to client connectivity, animations or host tab. Stop on finish/abandon; recover pending bot work on restart. If bot cannot choose a legal action, report and pause safely rather than invent a move or bypass rules. Online pause/speed controls are room-wide policies only if explicitly approved; local bot controls remain unchanged. Test solo online (one human + bots), mixed rooms, repeated Drop In, recovery and terminal behavior.

## 9. Hosting, security and operations

First development target: localhost two independent browser contexts, then same-origin HTTPS/WSS behind a private ngrok tunnel after explicit deployment authorization. Use the owner's existing single `node configurar-surf-king.cjs start` command, with the standard npm startup lifecycle providing the configured durable preflight, safe failure, shutdown and no implicit public exposure; do not auto-start tunnels, install dependencies or create cloud resources without owner approval. Existing local scripts remain independent. The owner selected one Render Free Node web service serving the compiled SPA and same-origin authenticated API, with Supabase Auth and PostgreSQL for durable storage (SK-DEC-097). No separate Vercel frontend is needed for the initial alpha. Free Render services sleep after 15 minutes without inbound traffic and have ephemeral disks; persist authoritative rooms/matches/events/receipts externally before hosted play. The free tiers are for limited private testing, not an availability or permanent zero-cost guarantee. See [Render free services](https://render.com/docs/free), [Render web services](https://render.com/docs/web-services), and [Supabase pricing](https://supabase.com/pricing). Use a production Node entry point binding the platform PORT; never expose CRA, the stock boardgame.io lobby, or local development endpoints. Add health/readiness and graceful shutdown. Manual deployment only after explicit authorization; do not enable automatic deployment. No concrete transport, SQL schema, connection strategy or project/region selected here. Validate free limits, cold starts, storage durability, OAuth callback origins, websocket support, timeout/connection limits and dependency advisories with current official docs. Do not promise free always-on service. No deploy on merge. No cloud accounts created by this design.

Minimum external exposure gate: TLS, strict allowed origins/hosts, authentication and authorization on every endpoint, explicit route allowlist, bounded message/body sizes, rate limits for auth/room/commands, non-guessable IDs, invite revocation, schema validation, safe errors, redacted structured logs (match/revision/command correlation, no tokens or private payloads), dependency/security audit, environment validation and secret rotation instructions. Restrict CORS (not a substitute for auth), prevent cross-site WebSocket hijacking, and use CSRF protections when cookie auth is used. Use minimal Google scopes and avoid collecting emails unless needed. Add health/readiness endpoints without secrets or private metadata, metrics for rejected/stale commands, reconnects, bot stalls and commit failures. Single instance initially; multiple instances require explicit distributed coordination and subscription fanout proof. Document rollback and restore; never expose development/debug/Storybook endpoints on external server.

## 10. Acceptance gates and implementation sequence

Each phase requires its own issue/branch/tests/PR. The owner authorized incremental implementation after design review; service provisioning, merge and deployment still require separate explicit authorization. Implementation issue must reference this contract and approved decisions, name affected layer(s), include relevant edition/view matrix and document deviations before review. No UI/engine duplicate allowed; tests must verify real boundary, not just mocked UI. Approved delivery order; each execution issue remains individually scoped:

| Phase | Deliverable | Exit evidence |
| --- | --- | --- |
| A. Runtime feasibility | Inspect lock/dependencies, supported boardgame.io extension/auth/view/storage hooks; real two-client Classic/R1 network experiment, deterministic restore incl. Classic randomness, compare Nakama only if blockers justify | Real process integration, versioned state/command prototype, packet privacy audit, atomic persistence feasibility, decision record; no public exposure |
| B. Shared session | Extract minimum common session and presentation contracts; preserve local behavior, viewer identity, draft, history/fork, all edition/view feedback | Existing Jest/build + real browser regression + Storybook matrix; no backend dependency for local |
| C. Identity and rooms | Auth adapter/test identity locally; Google/guest configuration only with authorization, private invite and seat lifecycle | Two isolated sessions, unauthorized joins/commands/subscriptions rejected, start/host-transfer races, bot management permissions, private discovery isolation, no credential leakage |
| D. Match authority and privacy | Network coordinator, Dynamic Random only, server-generated legal targets, scoped events and history | Two real clients synchronize each move; malicious playerID, hidden state probes, illegal/stale/duplicate commands rejected; local parity |
| E. Persistence and recovery | Durable atomic match/receipt/history, reconnect/resume, version gates | Restart/refresh/two-tab/gap/commit-before-ack/DB-failure tests, restore RNG/outcomes; guest limits explained |
| F. Online bots and polish | Server scheduler, human/bot combinations, shared animation ordering and victory | Online solo and mixed play, three difficulties, stale scheduler and restart tests; 2D/3D parity |
| G. Private playtest | One-command dev startup, operator checklist, approved tunnel/host and real friends test | All earlier gates green, dependency/security review, devices/networks checked, explicit owner deploy authorization |

Coverage matrix: local Classic, Fixed, Dynamic Random and Dynamic Draft × 2D/3D gameplay; online Dynamic Random only × 2D/3D gameplay, all supported player counts/formats, representative human-only, solo+Easy/Medium/Hard and mixed seats. Reject unsupported online editions/positions at admission. Local Draft setup remains current shared 2D unless separately approved. Add deterministic engine fixtures, protocol schema tests, privacy allowlist + adversarial serialization tests, authenticated integration against real server/storage, two isolated browser contexts with independent seats, network interruptions, duplicate/reordered messages, multi-tab race, host disconnect, session expiry, invite revocation and bot stale/restart. Include card visibility outside own turn (private only), energy/turn, dice, terrain effects, repeated attacks, recovery, victory and read-only history. Test narrow phone and desktop and at least one real remote connection before external acceptance. Record which checks ran, exact results, pending limitations. Existing local CI issues must not be hidden. No release on isolated stubs alone.

## 11. AI contributor checklist and decision backlog

Before every online-related task:
1. Read AGENTS.md, required docs and this target; check current main, issues/PRs, code and tests. Verify relevant external SDK/API documentation.
2. Identify accepted decisions vs proposals; do not infer approval from this draft. Stop at required owner decisions instead of silently choosing a conflicting design.
3. Identify the smallest issue-scoped change and dependency boundaries; preserve local functionality and all editions/views. Use existing code, no parallel game implementations. Specify actor and data visibility for every new field/event/action.
4. Test authorization, stale/retry behavior, private data and local parity; record real results and update HANDOFF, architecture and decisions as applicable.
5. No direct main commits, merge, external service creation, deployment, auto-deploy or paid resources without explicit authorization. No credentials in docs or code. Keep project contents in English.

Remaining decisions: concrete transport and storage implementation after further validation; nickname uniqueness scope and account-linking UX/collision policy; remaining disconnect/grace policies; future matchmaking preferences and retention; version compatibility and persistence adapter; tunnel/hosting and spending authorization. Supabase Auth is approved, while PostgreSQL hosting/persistence implementation remains a candidate. Confirm specific UX (room ready/rematch) with playtest feedback. Changes in gameplay rules are governed separately by existing approved editions. Record subsequent decision IDs and convert only the next phase into execution issues; do not treat product approval as blanket authorization for unverified technical mechanisms.

## References

- [Current architecture](ARCHITECTURE.md), [MVP](MVP.md), [decisions](DECISIONS.md), [handoff](HANDOFF.md), [roadmap](ROADMAP.md).
- Existing source: [server](../src/server/index.js), [routes](../src/Routes.js), [edition adapter](../src/game/editionPresentation.js), [local session](../src/pages/LocalPage/LocalHistoryGame.js), [local bots](../src/pages/LocalPage/useLocalBots.js), [viewer policy](../src/game/viewerSeat.js), [local tests](../src/pages/LocalPage/LocalHistoryGame.test.js).
- Provider verification entry points for feasibility phase (not evidence of completed compatibility tests): https://boardgame.io/documentation/ , https://supabase.com/docs/guides/auth/social-sign-in/auth-google , https://supabase.com/docs/guides/auth/auth-anonymous , https://supabase.com/docs/guides/auth/auth-identity-linking , https://supabase.com/docs/guides/database/postgres/row-level-security .

## Product reference patterns (research, not dependencies)

- [Board Game Arena FAQ](https://en.boardgamearena.com/faq): automatic opponents and manually hosted real-time tables.
- [Nintendo Mario Kart 8 Deluxe multiplayer guide](https://en-americas-support.nintendo.com/app/answers/detail/a_id/29175/): separate worldwide/regional and friends entry points.
- [Rocket League matchmaking support](https://www.epicgames.com/help/c-37599050/c-32343914/a22789165): select playlists and find a match. These patterns inform entry UX only; do not copy unrelated game rules or assume their internal architecture.
