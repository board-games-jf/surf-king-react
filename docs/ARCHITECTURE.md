# Architecture

## Online alpha target (not implemented)

[ONLINE_ARCHITECTURE.md](ONLINE_ARCHITECTURE.md) is the dedicated owner-approved target direction and delivery contract (SK-DEC-089–092) for private multiplayer, solo online versus bots, mixed seats and Google/guest identity ([#135](https://github.com/board-games-jf/surf-king-react/issues/135)). It distinguishes verified existing seams from approved server authority/privacy requirements and proposed transport and storage mechanisms. No online implementation or infrastructure is established by this document; accepted decisions and actual code remain authoritative.

### Configurable identity entry (#157)

The explicitly configured `/online` route now loads the official pinned Supabase JS adapter on demand, while local play does not initialize Auth. The bootstrap strips the exact configured application-base PKCE callback before HashRouter starts and retains its code once in memory. The adapter verifies the subject with `getUser()`, keeps credentials inside the SDK, and exposes only the verified subject, guest status and cosmetic profile to the entry screen. Nickname/avatar metadata is user-editable and is never authorization; room/match buttons stay disabled. Local Google/Guest sign-in has owner-reported acceptance; profile persistence, hosted HTTPS and guarded linking need further provider/browser validation. SK-DEC-095 permits explicitly configured HTTPS builds (loopback HTTP for local testing); no credentials in version control, no technical subjects in player-facing UI, and no default hosted enablement. SDK sessions and attempt markers are scoped by provider and app path outside the legacy local entry. Guest-to-Google linking remains available by default only in the existing development entry pending provider validation and provider-side policy review; no production seat, room, transport or match recovery contract is implemented. See [ONLINE_AUTH_ENTRY.md](ONLINE_AUTH_ENTRY.md).

## Local gameplay Storybook (#129)

Owner-approved development-only tooling, initial candidate built and exercised in Chromium on the previous base; synchronized validation pending. The isolated tools/storybook workspace imports the production React components and shared CSS/art directly; the match stories mount LocalHistoryGame with seeded existing game definitions and normal local commands. No duplicate rendering or rule engine, persistence integration, hosted service or production route. Storybook's viewport iframe provides actual CSS viewport dimensions. The existing Strategic Draft setup remains 2D; both match renderers are available after setup. Isolated presentation stories do not claim legal game state. Advanced seeded command sequences and visual regression baselines are pending. Root yarn.lock is unchanged; a separate verified tooling lock is required before merge.

## Cross-edition and cross-view parity (#82)

**Approved architecture, partially implemented.** Keep authoritative game engines separate from shared session, interaction and presentation. Classic uses its own original rules, Fixed Board uses reference R1, Dynamic Board uses adaptive R1 with optional Strategic Draft. An edition adapter should expose legal actions/targets, public resources and resolved outcomes to shared components; it must not reproduce or reinterpret rule logic in renderers. Both views consume the same normalized presentation contract. Equivalent feedback may use different choreography (e.g. 2D route highlight versus 3D spiral); unsupported mechanics are not introduced just for parity.

```mermaid
flowchart TD
    C[Classic engine] --> A[Edition adapter contract]
    R[Fixed Board R1 engine] --> A
    D[Dynamic Board R1 engine] --> A
    A --> S[Shared session, history and interaction]
    S --> P[Shared HUD, cards and public feedback]
    P --> V2[2D view]
    P --> V3[3D view]
```

Current implementation: edition-aware public queries, shared local session/history, shared HUD and inspection, and the queued public presentation contract are available in the playtest branch after #92. Classic retains edition-specific action controls; the remaining action rail, 3D strategic draft, shared-cell visual offsets and real edition/view regression coverage are pending. See #82 for the acceptance matrix. Do not use R1 queries to reinterpret Classic rules.

Phase B (#149) extracts `SessionBoard`, which selects the existing draft or gameplay board and receives state, moves, viewer seat and presentation controls from its caller. `createLocalSession` owns the local engine client, lifecycle, local viewer selection, guarded human and bot dispatch and local-only restore. The history shell retains full private snapshots and local persistence; the bot scheduler uses the local session rather than accessing the engine client. Local snapshots may contain all hands, deck and RNG, so neither the adapter nor presentation is an online privacy boundary. `createOnlineSession` is an unconnected client-side port: an injected source must provide a server-authorized viewer-scoped state, viewer seat, revision, connection status and permitted move names, and submit an intent with that revision. It blocks stale, disconnected and concurrent submissions, reports errors and never applies speculative state. The source and future gateway own authenticated actor derivation, command IDs, retries, safe errors and projection validation; no transport or production authority is implemented. Online history must contain public events only. Compatibility of the existing board's rule queries with sanitized projections remains to be demonstrated in Phase D.

`SessionBoard` consumes either session's viewer and command boundary. `SessionLiveBoard` subscribes to a live session and currently permits only Strategic Draft: its real draft component is tested with a view that excludes deck and hands. It deliberately rejects normal gameplay because Board and its controls still calculate targets and card legality from `G`; a scoped online gameplay view must use authoritative server-supplied legal queries before this guard can be removed. The test source is not an authenticated gateway or evidence of wire privacy.

## Development private rooms (#160)

The branch adds a process-local room service in `src/server/privateRooms.cjs` with synchronous membership/revision checks, digest-only expiring invitations, explicit seat projections and human-only host transfer. A loopback-only candidate HTTP gateway in `src/server/privateRoomGateway.cjs` uses the existing Supabase SDK's server-verified token identity through the opt-in CRA middleware. The browser Auth adapter sends the bearer token only to the fixed same-origin API; no subject, role, credentials or raw room state cross into player-facing views. `PrivateRooms` consumes snapshots and commands, reuses `MatchSetup`, and polls only authenticated room membership. No engine execution or production storage/transport, hosted room activation or durable presence/recovery. See [PRIVATE_ROOMS.md](PRIVATE_ROOMS.md).

## Live private draft start (#165)

The development room service can accept a server-owned authority factory. The locked Webpack shipped with react-scripts compiles the existing edition engine and `createDraftMatch` into an ignored Node cache artifact; no new game implementation or package. Ready human-only Dynamic Strategic Draft lobbies start exactly one match; membership stays frozen. The authority initializes and executes private candidate states with the existing boardgame.io engine, commits state/events/receipts together in process memory, and sends only draft placements and authorized move names. `SessionLiveBoard` consumes those scoped views through the existing session adapter. Match commands identify their actor through the authenticated room membership, not a client-provided seat. Normal gameplay, other edition starts, bots, durable transactions, active-match exit and deployment are not implemented by this slice.

## Live Dynamic Random gameplay (#167 candidate)

The authority factory accepts only the owner-approved Dynamic Random configuration (SK-DEC-098); room admission and shared setup enforce the same restriction. `r1OnlineContract` enumerates versioned legal intents from existing edition queries and emits an explicit public projection plus the authenticated viewer's own hand; non-viewer hand and deck contents are never sent. Public counts are materialized as inert placeholders only in the browser presentation adapter. Both views use the original shared Board, R1 controls and card/terrain feedback. Off-turn and disconnected actions are locked; same-revision polls retain presentation identity. All local editions and setup options remain unchanged. The earlier online Draft increment is historical, not an available setup in this candidate. Server bots, complete ordered event catch-up, persistence and hosted transport remain separate gates.

## Online bot execution (#169 candidate)

Dynamic Random admits human and bot controllers using the same real engine. The server-owned match closure schedules one work item for the committed revision and acting bot seat, rechecks it, passes the existing actor-scoped decision view into `chooseR1BotAction`, and applies the resulting intent through the same revision/receipt boundary as a human. No public bot command entry, raw policy input or client scheduler. Start solo via an authenticated implicit private room without an invite; mixed rooms retain normal readiness. The viewer receives only public bot status and their own hand. Process-local timer, provisional pacing and safe failure pause; durable scheduling/restart and ordered missed events remain pending.

## Private restart checkpoints (#171 candidate)

The server authority exports a versioned private checkpoint (setup, seed, full engine state including RNG, receipts, events and paused bot status). The room service exports server-only room membership and invite digests plus match checkpoints, validates compatible stored envelopes before scheduling any restored bot work, and can invalidate its old tickets. Checkpoints are trusted server-storage inputs only, never player-facing commands or projections. Explicit Resume Game uses the existing verified member lookup; no nickname or invite-based recovery. The current development server is still memory-only. A future transactional repository must commit changes before publication/acknowledgement; restore capability by itself does not satisfy this requirement.

## Transactional checkpoint storage candidate (#173)

A server-only repository loads a versioned aggregate and conditionally replaces it with a parameterized PostgreSQL generation CAS. The asynchronous room coordinator creates a detached room/match service from the committed checkpoint, captures bot callbacks rather than executing real timers inside candidates, executes the existing command and commits the entire private checkpoint before releasing an authorized response. A stale/unknown write fails closed; the next request reloads storage, so original command receipts survive an uncertain acknowledgement. Both bot and human work use this path; one external timer is armed from committed eligible work. The existing loopback gateway awaits either the synchronous development service or asynchronous coordinator. Default development wiring remains memory-only. The SQL fixture is a bounded single-row alpha prototype, not a selected production schema; dedicated role, private schema and RLS tested only in isolated CI. A production driver/connection strategy, live schema approval, capacity/retention, ordered event replay and actual database restart verification remain separate gates.

## Supabase development connection (#177)

The explicit server-only PostgreSQL mode wires the pinned Postgres.js driver to the existing transactional coordinator. The development project host and dedicated login are checked; a copied session-pooler host or exact direct host, port 5432, trusted CA and strict hostname verification are required. No connection secrets in React environment values, no privileged admin login, no silent fallback on database startup failure. The default development path is still in-memory. CI exercises the real driver against a separate PostgreSQL 17 container; the existing Supabase development project now has migration 20261201231858 applied with RLS and dedicated NOLOGIN roles. The owner subsequently reported successful local credential configuration and online room play; independent live login/write/restart acceptance is pending. The development aggregate schema is bounded, not a final production data model. See PRIVATE_ROOMS.md.

## Production Node entry candidate (#179)

One Node HTTP process serves the compiled HashRouter SPA and static assets, with health/startup readiness and graceful shutdown. Hosted room commands reuse the same authenticated gateway and provider verification as localhost, with an explicit Render HTTPS origin/proxy policy rather than loopback admission. Both server and browser flags must be enabled and the durable service initialized; default builds serve only the local game and do not expose the room API. No source maps, dotfiles, stock engine routes or filesystem paths outside the built app are served. No new engine, rule implementation, data service or transport. Real Render proxy behavior, hosted auth/security, durable database configuration, missed-event recovery and release acceptance remain open.

## Local participant controllers and autonomous commands (#84)

```mermaid
flowchart LR
  Setup[Participant controllers] --> Scheduler[Local scheduler]
  Scheduler --> View[Actor-scoped public view and own hand]
  View --> R1[R1 legal queries and policy]
  View --> Classic[Classic legal queries and policy]
  R1 --> Rank[Shared scored command selection]
  Classic --> Rank
  Rank --> Cmd[Serializable move and args]
  Cmd --> Transport[Local snapshot-guarded transport]
  Transport --> Engine[Authoritative edition engine]
  Engine --> State[Shared state and history]
  State --> Scheduler
  State --> UI[2D and 3D shared Board and HUD]
  Future[Future server scheduler and transport] -.-> View
  Cmd -.-> Future
```

The `src/game/bots` modules are UI-independent and receive sanitized views (public occupancy, own hand, no deck, opponent card identities, or random plugin). The shared ranking uses deterministic decision variation; R1 policy enumerates authoritative targets and exact duel outcomes, chooses dice, evaluates terrain and threat, and plans energy/card combos and mandatory two-step finishes. It can attack the same or different opponents repeatedly; no-progress penalties alter preferences, not legality. Classic uses the original `canManeuver`, `canClassicDropIn` and `classicCardOptions` contracts; boundary guards keep existing terrain rays on-board and terminate cycles, and card consumption follows the played card identity. Valid existing Classic moves remain governed by its original engine.

Bot card conservation (#84 / SK-DEC-079): `controllers` shares a non-mutating terrain projection and raw-benefit gate before difficulty variation. R1 compares an Island's forecast landing with the ordinary movement baseline and calls the same policy on the projected maneuver phase. Classic forecasts its remaining card slot, combat pass and maneuver with original legal queries. R1 Surf Current forecasts the two selected mandatory steps on safe predictable terrain; random redirects and damaging paths are conservatively excluded. These are bounded local tactical forecasts, not a new authoritative move engine, persistent plan, or multi-turn search. Both views consume the same actual commands.

`useLocalBots` and `localBotTransport` schedule and execute ordinary commands only for active bot seats, cancel timers on state/preview changes and reject stale snapshot identity. `actionPresentationTiming` shares dice-roll time with human actions and waits for fresh card/dice/travel/fall/recovery events (not persisted cues). Shared PlayerSidebar and edition controls keep bot hands hidden and show public counts; shared history renders executed actions. The local session supplies a public BotHudContext for the shared player list and Strategic Draft: active bot status, pause and speed controls, without a separate recent-action overlay. Fast mode shortens visual waits. No synthetic moves or future RNG access. Local browser still holds full match state; this is policy/UI isolation, not online security. A future authoritative online host must build views server-side, authenticate seat ownership, validate versioned commands and schedule bots itself. No online service is implemented.

## Terrain consequences in local history (#69)

`describeAction` compares adjacent state snapshots for newly emitted `cycloneTravelEvent` and `terrainEnergyEvent`, matching the acting player and entry action. It stores ordered terrain details with stable cell IDs and actual energy deltas, including a zero Island gain at cap and an energy-to-zero fall. `HistoryAction` renders these inside the same timeline node using existing terrain art, hex badges and effect chips; no synthetic moves, no new engine metadata, no replay or RNG changes. Historical labels use the node's active-cell IDs. Jumping and obstacle placement do not trigger terrain history effects.

## Responsive match roster (#64)

In the current Storybook candidate, `MatchHud` owns responsive roster disclosure and composes independent `PlayerHud` (player list), `MatchStatus` (round/count/disclosure) and `MatchUtilities` (presentation-only utilities); `PlayerSidebar` filters the same keyed public player cards by active turn when collapsed, and retains the camera focus and bot controls when expanded. Desktop defaults expanded, compact layouts collapsed; the roster uses available viewport height (portrait retains a viewport-relative map-space budget). Only the player cards scroll when needed; the expanded bot controls remain outside the scrollport. `PlayerEnergy` is shared with `PersonalResources`, which reads a session-supplied viewer seat, not the acting seat. `PlayerControlDock` owns the single centered control surface and composes the resource row with edition-specific actions. Its intrinsic content width is capped at the available space and 620px, with wrapping for narrow screens; waiting identity, energy and hand toggle can share one compact row. Ordinary R1 turns and recovery use two content-sized columns (resources and wrapping actions) when the viewport exceeds 570px, and one intrinsic column on smaller screens. Guidance may sit beside the action controls when there is room and wraps below on compact screens. Recovery includes the existing hand toggle, free recovery and eligible Lifeguard option in one wrapping action row, with no forced full-width track. Expanded dice and mandatory decisions may use additional rows. The R1 action rail, compact/expanded conquest choice, dice detail, finish and recovery render within the dock; the hand and contextual inspection remain separate transient content. The R1 hand toggle owns the visible count during the viewer's turn. Shared `useViewerHand` resolves the human viewer and separates read-only disclosure from permission to act; `ViewerHand` renders only that viewer's card faces, with hover/focus/tap inspection of edition-specific effects and no gameplay callbacks, and `ViewerHandToggle` owns the visible count while waiting/locked. Classic uses the same read-only hand and shell with its existing phase actions; its active hand has separate Info controls that remain available even for disabled gameplay buttons. A bot dice shield does not intercept viewer controls; board bot guards remain. Local hot-seat disclosure resets when the viewer changes. No rule or dice timing changes. The local session derives the sole human seat or follows hot-seat initiative; all-bot matches have no personal bar. Online identity remains unimplemented. Classic and both R1 editions use the same identity/resource presentation; existing hand and move guards are unchanged. `LocalHistoryGame` owns mutually exclusive History/Map disclosure; the existing camera controls portal into its utility host, and 2D exposes view switching only. History and Map form a fixed bottom-right vertical utility rail with 44px icon buttons, independent of hand and dock height. The shared match root reserves horizontal space for the rail in R1 and Classic; very narrow phones center the dock in the remaining space. ResizeObserver still tracks the dock for expanded utility panels and discard inspection without resizing the R1 canvas. Transient notices share the upper feedback stack and fade without a translation animation. Shared Chevron conventions remain; Studio and draft-specific controls are unchanged. Full browser and device verification is pending. At widths up to 480px the same dock shortens labels and hides redundant visual segments while preserving identity, counters, accessible action names and primary touch targets. `DiscardPanel` renders only public discarded cards using `R1Card`, with selection scoped to the displayed pile and cleared on closing/reshuffling. R1 uses existing edition-sensitive card text and Classic uses its own dispatch summaries. The panel scrolls above compact utilities and has no gameplay callbacks; Classic exposes it from its discard count, R1 from its existing 2D/3D discard interaction.

## Cyclone travel presentation (#79, #101)

R1 arrival now resolves a bounded chain of legal redirects per entry, independent of the next selected movement step. It publishes the action's ordered `cycloneTravelEvents` and retains the monotonically sequenced `cycloneTravelEvent` for legacy consumers. The shared cue collector validates contiguous fresh routes against the pre/post authoritative positions, then queues each route before final terrain energy and lifecycle events. History reuses that collector. Both renderers consume the existing route sampler through the session queue; local human controls are held until staged R1 routes finish, with existing bot gating/fast playback unchanged. No extra moves or card draws; no changes to Classic traversal or Jumping immunity. Full client and visual acceptance remain pending.

R1 emits `cycloneTravelEvent` only after choosing a real redirect exit; the public snapshot copies its sequence, player and stable from/via/to IDs. `createScene` accepts a fresh matching route for an existing actor, samples the 1.75-second approach/spiral/ejection path in `surferMotion`, and lands at the actual shared-cell target. Falling and terrain energy feedback are timed after arrival; subsequent authoritative cell updates can interrupt the visual route, and reduced motion skips it. Initial snapshots and stale or mismatched events do not initiate travel. The renderer consumes no gameplay RNG and does not select a destination or delay engine turns. No Classic/2D changes.

## Local match setup and optional Strategic Draft (#75)

`matchSetup.js` shares adaptive format metadata and initiative-slot starting resources between `MatchSetup` and the R1 setup engine. Random and reference setup retain identical state and RNG. The separate `SurfKingR1StrategicDraft` game definition starts with unassigned player cells and a serializable draft queue/available IDs, rejects normal moves during drafting, validates each claim, auto-assigns the final cell and resumes round one at the original initiative leader. `LocalHistoryGame` renders the shared SVG `DraftBoard` while the draft exists, without hands or normal action controls; selection is stored and restored in the same branching snapshot history as gameplay. The normal Board/3D snapshot pipeline is only mounted after all positions exist. No new server, routes or external assets.

## R1.12.1 adaptive pilot (#66; experimental branch)

The adaptive local game uses the same R1 engine and history client, selected by game definition. Stable IDs and the 53-cell state array are preserved; adaptive adjacency/distance queries derive from versioned 22/34/50-cell masks for new matches and retain the original 23/37/53 masks for saved states. The serialized boardSize selects the exact topology. New masks omit canonical row 13 (IDs 46–48 where active), so each beach has one neighbor. The same active IDs govern local and online commands, public snapshots and rendering; the 53-cell backing array is unchanged. Shared finishGate presentation offsets place noninteractive gold posts on new narrow beaches in both views. The 3D finish-post factory allocates shared geometry once per scene and samples the existing ocean height and crest phase in the scene frame loop for anchored sway, foam, spray and stylized reflection. It updates only visible gates and uses static reduced-motion samples. The SVG equivalent uses scoped CSS animations with reduced-motion overrides; no rule, network, RNG or targeting data changes. Reference R1 keeps its original deck/ranges/setup. A public snapshot exposes active IDs without private card data. The SVG grid filters cells; the 3D scene groups cell meshes, hides inactive labels, filters raycast targets and status overlays, and rebuilds depth geometry for the active mask. Scenery is independent of playable geometry. `src/map/layout/hexNumber.js` derives a presentation-only 1-based ordinal from canonical active IDs, shared by SVG labels, Three.js label textures, contextual feedback, target shortcuts and match-history formatting. History derives the label from each node's snapshot and retains the actual engine destination IDs; inactive cells have no display number. Reference/legacy numbering is unchanged. The current branch retains the existing camera and ocean; fit/refinement and actual 2D/3D browser validation remain pending. See #66 and the R1.12.1 consolidated candidate. The narrowed course and its finish effects are candidate #176 changes; exact-head integration and visual review remain pending.

**Reference main baseline before PR #14:** `6daa1705` (2026-11-15). Deployment status is not established by merge state.

## Existing browser architecture (C4-style L2)

```mermaid
flowchart TB
  Player[Local player] --> SPA[React SPA and HashRouter]
  SPA --> Game[Local boardgame.io client]
  Game --> Controller[Board controller]
  Game --> Engine[SurfKingGame engine]
  Controller --> SVG[2D SVG HexGrid]
  Controller --> Snapshot[Public map snapshot adapter]
  Snapshot --> Three[3D Three.js board]
  Server[Separate server entry] --> Engine
```

- The local game client and standalone server entry do not establish live online multiplayer.
- `src/components/Board/Board.js` owns UI actions, the selected 2D/3D view, and card handling.
- `src/map/contract/createPublicMapSnapshot.js` exposes cell/obstacle positions, players and turn metadata to rendering, not private card/deck data.
- Both 2D and 3D share `src/map/layout/board-layout.json` (53 cells); authoritative geometry remains provisional.
- `src/map/views/Board3D/createScene.js` controls camera, cell raycast, scene updates, animation, cleanup and live obstacle groups.
- Gameplay rules and scoring remain inside `src/game/SurfKingGame.js`, not Three.js.

## 3D obstacle model component (PR #14, L3)

```mermaid
flowchart LR
  Snapshot[Public snapshot] --> Scene[Live 3D scene]
  Scene --> Factory[createObstacleModel]
  Gallery[Development Storybook obstacle gallery] --> Factory
  Factory --> Shark[Shark fin + water]
  Factory --> Stone[Layered stone]
  Factory --> Island[Sandy island + palm]
  Factory --> Storm[Storm cloud + rain]
  Factory --> Cyclone[Animated waterspout]
```

- `obstacleModels.js` builds Three.js meshes for the five existing obstacle identifiers; `sharkModel.js` remains the dedicated dorsal-fin component.
- `createScene.js` instantiates the same factory from the authoritative public snapshot; no mock placements or image sprites are used in a match.
- The development Storybook obstacle story previews exactly these factories in a separate WebGL scene without modifying game state.
- Player models and coastal scenery continue using the existing `surfModels.js` and `createCoastalScenery.js` code.

## Interactive 3D board catalog (Issue #15, merged PR #16)

The development Storybook board catalog uses the existing `Board3D` component rather than an independent renderer. A pure `catalogState.js` fixture creates 53 cells, model placements, surfer positions and a public snapshot matching the renderer contract. Its click tools operate only on local React state, not the real `boardgame.io` match.

```mermaid
flowchart LR
  Tools[Catalog palette and fixture] --> Snapshot[Renderer-compatible snapshot]
  Snapshot --> Board3D[Existing Board3D]
  Board3D --> Scene[Existing createScene]
  Scene --> Models[Shared obstacle, surfer and scenery models]
  Scene --> Camera[Optional focusCell camera API]
```

This is a visual design sandbox with illustrative placements, not an alternate rules engine or authoritative gameplay state. PR #16 is merged into `main`; real browser validation is still pending. Merge does not establish deployment.

## Current obstacle visual refinement (Issue #13, in review)

`obstacleModels.js` keeps a single model factory for match, gallery and catalog. Stone and Island procedural meshes match the silhouettes/palette of the repository card images; Shark, Storm and Cyclone use foam/wakes directly above the scene ocean without opaque blue water cylinders. Storm flashes select among prebuilt branched lightning geometries; Cyclone and Shark use bounded deterministic multi-frequency motion. No per-frame meshes are allocated. All visual effects remain outside the game-state and rule engine.


## Current technical-tool boundary (SK-DEC-109)

The development-only Storybook Assets & Studio library owns obstacle inspection, the interactive board catalog, free-joint/finger rig review, and Animation Studio. Its internal MemoryRouter and in-memory appearance storage preserve cross-tool navigation without touching player profiles or match state. Application hash routes `/obstacles`, `/animations`, `/catalog`, `/surfers` and `/art-review` are retired in this candidate; `/customize` retains local player appearance, preset poses, board choice and persisted profiles without technical editing or catalog navigation. Home keeps local play and customization in local development. The game still uses the shared model factories and Board3D. The historic prototype descriptions below refer to earlier iterations, not current entry routes.

## Historical surfer gallery and cosmetic creator (Issue #20, draft PR #21)

The existing `createSurferModel()` procedural Three.js model now accepts optional normalized cosmetic choices while preserving its original six-argument game rendering contract. The same constructor is used in live play and `SurferViewer`; no gameplay state enters the studio.

- `/#/surfers` selects four sample outfits and boards using a reusable WebGL preview.
- `/#/customize` adjusts presentation, hairstyle, hair/skin/surfwear colors, board silhouette and board color; changes rebuild actual geometry. `surferStyle.js` validates options.
- The preview uses shared scene primitives with OrbitControls. The UI contains CSS-drawn tropical scenery and an **approximation** of the approved wooden/crown logo rather than the exact screenshot asset.
- `Guardar visual` stores a versioned cosmetic object in the current browser's localStorage. **Selections are not associated with a player ID or match snapshot yet**, and have no gameplay effects.
- WebGL, mobile presentation, live-game style transfer and production build remain unverified.

```mermaid
flowchart LR
  Creator[Surfer gallery / creator] --> Choices[surferStyle cosmetic options]
  Choices --> Preview[SurferViewer]
  Preview --> Factory[createSurferModel]
  Match[Live 3D match] --> Factory
  Factory --> Three[Three.js meshes]
  Creator --> Store[Browser-local preview save]
```
## Isolated rigged GLB character evaluation (Issue #22)

The existing `/#/surfers` studio gallery has an opt-in compare control between the merged procedural `SurferViewer` and a separate `RiggedBaseViewer`. The new component lazy-loads Three.js `GLTFLoader` and reads `/assets/surfers/quaternius-male-base.glb` **from this repository**, fitting the imported skinned mesh to a studio frame. At the time of PR #23 this was a gallery-only experiment; PR #25 added the studio style, and Issue #26 now brings that shared style to `createScene.js`. The game rules and public map snapshot remain unchanged.

```mermaid
flowchart LR
  Gallery[Surfer gallery] --> Compare{Preview choice}
  Compare --> Old[Existing procedural viewer]
  Compare --> New[RiggedBaseViewer]
  New --> Loader[Three.js GLTFLoader]
  Loader --> Asset[Bundled GLB + original CC0 license]
  Match[Local match] --> OldModel[Existing createSurferModel]
```

The GLB candidate is a static neutral base with rigging, **not a final animated or customizable surfer**. Browser/WebGL validation and art review are pending. Rollback is simple: remove the gallery comparison and asset without affecting local matches.

## Styled GLB studio preview (Issue #24, merged PR #25)

`riggedSurferArt.js` adds cosmetic materials and removable accessory meshes around the **existing skinned** Quaternius GLB. It retains the imported skeleton and humanoid geometry; changing a style replaces temporary materials/accessories, not the asset or game state. `RiggedBaseViewer` caches one loaded GLB and supports a styled view and untouched base view. The studio `/#/customize` now defaults to the styled GLB with an explicit procedural fallback; the gallery offers all three modes.

```mermaid
flowchart LR
  Style[Existing cosmetic options] --> Studio[Surfer studio]
  Studio --> Viewer[RiggedBaseViewer]
  Viewer --> GLB[Local skinned GLB]
  Viewer --> Art[removable styling + cosmetic board]
  Studio --> Old[Original procedural SurferViewer]
  Match[Local match] --> OriginalMatch[Unchanged procedural game actors]
```

The imported body is male-only. No final female GLB, retargeted surfing animation or player-profile persistence exists. Issue #26 adds the same styled preview to board actors without connecting saved player profiles. This preview does not affect game rules or board-identity colors. Real WebGL validation remains pending.
## Shared 3D board GLB surfers (Issue #26, merged PR #27)

The existing `createScene.js` public-snapshot renderer now uses the same styled GLB art as the studio. `riggedSurferArt.js` is located in `src/map/views/Board3D/` and is shared by `RiggedBaseViewer` and the board. For board mode, the cosmetic board sits flat under the rider's feet, the figure has a side-on stance, and the whole actor is scaled to an ordinary 53-cell hex.

`riggedBoardSurfers.js` loads the **local** CC0 GLB once per scene, then uses `SkeletonUtils.clone` to give every active surfer independent bones; source geometry stays shared. Seven established player colors are preserved on the boards, while the rider's hair/outfit use the existing preset styles. These presets are previews, **not** saved player profiles or gameplay attributes.

```mermaid
flowchart TD
  Snapshot[Public game or catalog snapshot] --> Scene[Shared Board3D createScene]
  Scene --> Fallback[Procedural surfer - shown if asset loading fails]
  Scene --> Loader[One local GLTFLoader request]
  Loader --> Template[Shared licensed GLB template]
  Template --> Clone[SkeletonUtils independent rider clones]
  Clone --> Art[Shared styled GLB decorator - board mode]
  Art --> Scene
  Studio[Surfer creator] --> Art
```

On successful loading, clones attach to the **existing actor groups**, retaining cell movement, camera focus and object identity. The procedural meshes remain hidden during loading and are shown as fallback if loading, validation or styling fails. Async completion checks scene disposal; individual actor removal destroys only owned accessory geometry/materials and the independent procedural geometry, **never shared source GLB geometry or pooled materials**. No changes to rules, movement, player snapshots, obstacles or the 2D renderer.

**Pending:** Jest/build/WebGL/mobile checks, final surf stance review, genuine female rig, performance measurement. The GLB preview is not a full player-customization-to-match integration.
## Distinct gender models and stance controller (Issue #28, unmerged)

The character studio and shared `Board3D` renderer retain the same skinned-model pipeline but now select **different locally bundled Quaternius male and female assets**. `riggedBoardSurfers.js` loads one GLB of each gender per scene, upgrades eligible actor groups after each load, and independently clones each rig with `SkeletonUtils.clone`. Missing/invalid models continue to use the existing procedural fallback for that character, without altering other players or game state.

`RiggedBaseViewer` loads the selected gender asset, remounting on gender changes to ignore stale asynchronous callbacks. `surferPoses.js` supplies pure, deterministic bone-offset samples for **standing**, **relaxed** and **surfing** poses. `riggedSurferArt.js` applies offsets relative to each asset's bind-pose quaternions, keeping the underlying skinned body and facial geometry; disposal restores the original skeleton. The studio pose selector is local preview state, **not saved with a cosmetic profile**. Board riders always use the surfing preset.

```mermaid
flowchart LR
  Choice[Gender and preview pose] --> Studio[Character studio]
  Studio --> Gender[Local male or female GLB]
  Gender --> Decorator[Shared riggedSurferArt]
  Poses[surferPoses standing / relaxed / surfing] --> Decorator
  Snapshot[Game/catalog snapshot] --> Board[Shared Board3D renderer]
  Board --> Templates[Male + female GLB loader]
  Templates --> Clones[Independent skinned skeletons]
  Clones --> Decorator
  Board --> Fallback[Existing procedural fallback]
```

The female GLB is separately authored from the same CC0 pack; source and texture-free packaging are documented in `DATA_SOURCES.md`. This is **not** a validated motion-capture animation set, final facial-expression system or gameplay ability mechanic. Browser/WebGL bone-axis and foot-to-board alignment remain pending.
## Selected athlete integration (Issue #33, merged PR #36)

`/#/customize` is the single visible surfer creator; older gallery and review URLs redirect to it. It loads the unchanged textured Female Athlete GLB by default and uses `athleteSurferArt.js` for standing, relaxed and surfing poses and the curved board factory from PR #35. The approved male GLB is acquired before startup/build/test by a local preparation script that checks exact size/hash, then both characters are selectable from the same local asset registry. The creator persists gender in the existing browser-local style and sends the selected character and board type to the catalog. Relaxed poses share a bounded right-forearm wave with reduced-motion support. Geometry and textures are preserved. Board shape and paint are cosmetic, and the saved browser style is not a player profile.

```mermaid
flowchart LR
  Studio[Unified creator] --> Art[Shared athlete art and poses]
  Catalog[Catalog and local 3D game] --> Loader[Shared GLB template and independent clones]
  Loader --> Art
  Art --> Board[Curved board factory]
  Catalog --> Fallback[Procedural fallback]
```

The catalog can receive the selected board shape from the creator; game board colors still identify players. The local 3D board uses both approved models for the corresponding presets, retaining procedural fallback. No changes to match rules or public snapshot schema. Hair, skin and clothing are baked into the current texture/mesh and are not yet independent customization options. The owner accepted the integrated baseline; see HANDOFF.md for successful tests, desktop WebGL and deferred release QA.

## Snapshot-driven board motion (Issue #37, merged PR #38)

The shared 3D scene uses a presentation-only sampler in `surferMotion.js` to interpolate authoritative cell changes with smooth acceleration/deceleration and a bounded S-shaped lateral offset. Idle carving is centered on each cell and blended with travel; tangent yaw and longitudinal board bank are visual only. The snapshot projects the engine's existing `fellOffTheBoard` marker to a public boolean. Each actor tracks a retargetable fall progress. Shared athlete art interpolates precomputed local skeletal poses: alternating weight transfer during carving and staged loss of balance on a fixed rider pivot during falls. Hip shifts use leg IK to retain original ankle positions at keyframes. The initial board rocks and anchored stumble transition into chest-level water immersion and an independently pitched board beside the rider. The ocean height sampler mirrors the existing vertex shader; the actual opaque ocean hides geometry below its surface. Small visual offsets are applied only within the logical cell. Full water recovery selects a separate remount timeline, with independent board flattening, a curved near-rail approach, shoulder-derived local yaw to face the board before support, rider elevation, alternating lifted-leg targets and a crouch-to-riding sequence. The local yaw fades back to the approved surf stance; the fall pose is unchanged. A bounded two-bone arm IK correction targets the moving near-side deck during the press phase, then releases. Physical grip, exact hand/foot contact and buoyancy are not simulated. Reduced motion resolves directly to target. The catalog supplies isolated preview state through the same snapshot contract, with controls for both riders. No game logic, private cards or legal move calculations are added to the renderer.

## R1 local playtest branch (#42)

The local setup offers the experimental `SurfKingR1` alongside the original `SurfKingGame`. R1 keeps authoritative deck, turn, energy, fall, targeting, and winner logic in `src/game/r1/SurfKingR1.js`, with adjacency derived from the existing layout manifest. The boardgame.io random plugin owns all gameplay randomness, including the one-time full player-order shuffle. Each round repeats that order. Island is persistent terrain, with its energy effect handled only on ordinary entry. The shared Board selects R1 controls and publishes R1 legal destinations plus a presentation-only targetHighlight descriptor (kind, cellIds, preview). Both renderers use a common palette from the map contract. The target descriptor optionally includes blocked opponent IDs and reason codes from read-only engine diagnostics; SVG and pooled WebGL icons distinguish protection, minimum energy and other restrictions. Legal targets and action dispatch remain separate from inspection. Self-card and Surf Current first-step previews never enable extra actions. The 2D grid draws inset transparent polygons without intercepting clicks; the 3D scene maintains a full-board overlay pool with shared geometry and materials. Movement previews query the engine using a hypothetical maneuver phase without changing state or click eligibility. 2D and 3D remain views of a single state. Legacy moves and card assets are unchanged. R1 controls derive the visible round order from the authoritative once-shuffled match order and completed-turn count. The floating HUD (`R1Controls.js`, `R1Hud.css`) uses the shared lightweight player identity palette, energy meters, original card art and a collapsible bottom card dock with contextual details. The map occupies a single full-viewport grid row; the HUD is absolutely positioned with pointer input only on its interactive islands, so changing hand/selection content cannot resize the canvas. Card confirmation and inspection are presentation state; the same engine queries and move handlers remain authoritative. The lightweight r1CardFeedback helper derives availability, reason, next action and preview IDs from current engine eligibility. Board scopes hover/focus preview by player and round and publishes it through the existing shared highlight descriptor, while actual target clicks use only the committed selection; committed actions and maneuver phases take precedence. Hex inspection uses the shared r1HexFeedback helper, authoritative legal target queries and public terrain/occupant data. SVG hover events and the existing 3D raycast emit cell IDs; Board owns hover and phase-scoped invalid-click inspection, and the HUD displays nonblocking contextual feedback without changing the action dispatcher or scene lifetime. Shared r1FeedbackVisuals components reuse card/terrain art and SVG pictograms for compact range, energy, hazard and action labels; full descriptions remain accessible. Card inspection, action context and hand share one adaptive vertical scroll region. Panels use intrinsic content height; the entire dock is bounded by the actual match height and safe-area margins. The primary action bar remains outside the inner scroll region and the dock itself provides fallback overflow. Horizontal lists retain automatic overflow. The underlying map keeps its fixed viewport. The hex island mounts only for hover or a pinned hex; dismissing the pin clears the 3D selection ring. Match event messages and dice results are separate. Direct attack cards cap damage at target energy minus one and never invoke the fall/card-transfer path; the engine excludes one-energy targets from card targeting but retains them for Drop In. Terrain-entry falls remain possible. The attack controls share the engine's range and eligibility checks; Drop In uses two graph edges, can repeat without initiation cost while energy is at least two; the engine validates the selected dice count against the two-die cap and energy minus one, compares descending matched pairs, and applies both energy losses. The UI shows the pair results. A lethal Drop In stores a single pending swap decision and blocks other moves until resolved. Keeping position restores the previous phase; exchanging occupancy atomically consumes the movement allowance, resolves attacker terrain entry, and either ends the turn or permits the unused non-movement card allowance in a dedicated phase. Nonlethal Drop In preserves the pre-movement phase (including a pending card), and card receipt overflow is discarded automatically using game RNG; blocked actions display the reason, and selected opponent cells use the existing legal-target highlights and named buttons. The public snapshot exposes the R1 active-turn marker ID (null on game over); the 3D scene owns a single rotating surfboard-shaped marker that follows the active actor. The 2D board shows the same current-player marker. Initial test/build CI passed; the follow-up visual checks and updated CI remain pending. No online rollout is authorized.

## R1 shared-hex trial (SK-DEC-044)

R1 occupancy is derived exclusively from player cellPosition, not the legacy single cell.player field. Movement queries enforce capacity two; obstacle placement requires zero occupants. Attack and Change queries return individual player IDs plus deduplicated cell IDs for highlights. Action handlers accept an explicit target player ID and reject ambiguous cell-only requests; the controller offers named target buttons and pins ambiguous hex inspection instead of acting. The public snapshot already supports multiple players in the same cell. SVG renders separate colored number markers, and Three.js spaces shared actors and uses player-colored markers for individual targeting without changing logical cell IDs. Both renderers retain the shared legal-cell highlight descriptor and blocked reason codes. Hang Loose and Amulet are separate active-card types; their expiry uses existing begin-turn discard. Legacy rules are unchanged.

## Browser-local athlete appearance mapping (Issue #40)

`localSurferProfiles.js` stores only a validated `{character, boardType}` mapping for local player IDs 0–6, plus the last edited player. The unified creator continues to store its older global preview draft for compatibility. At 3D scene creation, the existing board pipeline resolves a player's saved appearance before choosing the independent approved male/female skinned clone and board silhouette. The seven player board colors remain fixed; no saved profile enters the public snapshot or game engine. Changes become visible when the 3D scene remounts. Missing/invalid storage preserves existing presets. Appearance beyond character and board shape requires separately authored materials and is not provided here.

```mermaid
flowchart LR
  Creator[Unified creator] --> Local[Browser-local cosmetic mapping]
  Local --> Board[Existing 3D scene and catalog]
  Board --> Rig[Approved male or female rig clone]
  Board --> Shape[Cosmetic board silhouette]
  Game[Authoritative game state] --> Board
```

## Limits and validation

- Static concept illustrations guided the visual direction but are **not exact exported 3D models**.
- One existing licensed local Quaternius GLB is reused in the scene; no new external runtime services or assets are required for Issue #26.
- Jest, strict build and desktop WebGL checks passed for PR #38; mobile and production-performance review remains deferred in #33. See [HANDOFF.md](HANDOFF.md).
- No changes to authoritative turn logic, 2D fallback, backend architecture or hosting.

## R1 card artwork (Issue #44)
`r1CardArt.js` maps current R1 card names to locally bundled WebP art and presentation-only functional colors; terrain inspection reuses matching card art plus Shark. `R1Controls` renders live names and short effects, `r1FeedbackVisuals` retains effect/range SVG icons, and `R1Hud.css` owns the frame and visual state. No rule data or text is baked into the artwork. Legacy art, board geometry, selection, targeting and layout dimensions remain unchanged. The common back is bundled but not used by a new control.

R1 first-arrival victory (#48): the engine sets the winner before advancing the turn order; the public map snapshot optionally exposes the winner ID. Individual restriction labels use the shared map palette, replacing ambiguous per-cell glyphs when an opponent is identified. The HUD and both map views identify the winner without changing target eligibility.

Shared-hex inspection (#48, SK-DEC-047) retains terrain and all public occupants in one read-only HUD model, with independent state and target diagnostics per occupant. The selected-card descriptor includes individual legal player IDs. Both views reuse the same inspection panel; no private hands are projected into it and existing action dispatch is unchanged.

## Local R1 presentation events and card raft (#50 / #42)

The local review branch projects public card-play events and active defenses from the R1 match into the shared 3D scene. The event records the acting player, targets and actual energy delta; it is presentation data and does not change move validation or damage. The 3D scene uses it to play the existing card effects and animate a discarded card to the raft. The raft and its card piles are scene objects; the 2D view retains screen-space piles. Active protections remain sourced from the authoritative player state. This integration is unmerged and requires manual match and mobile visual validation.

The local R1 terrain feedback event also reports the actual Island energy gain, including zero at the energy cap. The HUD presents the gain or full-energy state, and the 3D board uses the existing energy effect after arrival when energy increases. Jumping does not publish an Island entry event.

## Layered hex interaction (#57, unmerged)

The first slice extends the existing target-highlight contract with shared perimeter paths used by SVG `HexGrid` and the pooled Three.js `createTargetHighlights`. Simultaneous movement/Drop In feedback occupies two contiguous halves of one outline; local ribbon glow uses shared geometry and materials, with no center fill on mixed cells. All action targets share the same floating relief regardless of action count; occupied targets stay near water. The existing raycast feeds one pooled hover overlay, retaining both semantic colors with a 150 ms transition. A separate gold halo follows the selected cell and two water-plane rings animate independently; reduced motion resolves hover immediately and holds static ripples. SVG uses the same semantic colors and CSS interaction layers. Contextual action selections and pinned inspection share a phase-scoped selected cell; closing clears it. Board derives a shared read-only hex status descriptor from engine occupancy/capacity and target IDs plus shared terrain presentation metadata. Both renderers keep hazard, capacity and blocked cues independent of action/selection layers. The 3D status pool reuses geometry, icon textures and materials; SVG uses local CSS animations. Full cells do not suppress legal attacks, safe Jumping suppresses entry-danger cues, and only fully unavailable cells receive dimming/lock. The selected ordinary hex opens a shared `HexInspector` reusing `HexInspectionBody`; `r1HexActions` derives movement and individual Drop In options from engine queries, displays terrain entry delta separately from variable duel risk, and clamps the panel to the map viewport. Board rechecks the chosen option on explicit confirmation, then calls quickManeuver or enters existing dice selection. Hover and committed-card inspection remain in the HUD; keyboard shortcuts remain unchanged. This branch depends on draft PR #56; no changes to game rules or snapshot dispatch.


Round HUD clarity (#60, SK-DEC-049): `getR1RoundOrder` preserves the engine order; `r1HudState` derives completed/current slots and card rail state. `cardVisualEvent` includes round and turn slot metadata so only actual card use displays a completion check. Existing card art, legality queries and dispatch are unchanged. Responsive player shortcuts retain camera focus; the gold movement row is guidance, not a new action button. The shared sidebar derives one-based ordinals and the immediate upcoming slot from the same round order, and displays only each player's current `cards.length` using the existing cards glyph. This applies to the local 2D/3D and historical state without projecting card identities into the sidebar or changing engine state.


Visual feedback refinement (#62 / SK-DEC-081): `r1DropInOdds` enumerates all four legal sorted-d6 matchup tables once using the engine's `r1DropInLosses` (matched ties favor defense in both R1 editions), then derives cumulative knockdown probability and maximum matched-pair loss from actual energy and selected dice. The Board odds adapter maps the unchanged probability to equal coral/amber/mint thirds (SK-DEC-051) without modifying the rule module or bot policy. `DropInAdvantage` is reused by the contextual inspector and existing dice chooser. It is advisory, not part of engine legality. The hex status descriptor carries terrain identity and shared normalized medallion paths are used in SVG and Three.js; the existing status overlays remain presentation-only.


R1 card context (SK-DEC-056): `CardContextPanel` composes the existing card feedback, artwork and legal target callbacks. A native disclosure contains numbered hex shortcuts; individual player shortcuts remain inline. The existing Board target descriptor and engine dispatch are unchanged. Shared scrollbar tokens live in `src/index.css` and apply to native scroll containers across screens.


R1 card presentation and victory (SK-DEC-057): `R1Card` provides the common DOM face and thumbnail variants, while the Three.js raft retains its canvas textures. `createVictoryFireworks` owns a fixed pool of six outlined camera-facing trail meshes, driven by the scene frame loop and public winner ID. It samples varied heights near the winner's finish lane, preferring candidates inside the current camera frame and away from overlapping burst centers without changing camera controls. Visual randomness is independent of the game RNG; reduced motion, rewind and scene disposal clear the effect.


Surf Current (SK-DEC-058): `current_first` and `current_second` require legal movement; `passR1` rejects both phases. First-step beach arrival or fall terminates movement through existing turn resolution. The HUD does not offer voluntary finish and exposes keyboard destinations for both steps. SK-DEC-075 removes the pre-first-step attack exception: playing Surf Current immediately locks gameplay to the two movement steps; legal attacks, cards, swaps and pass are unavailable in both phases.

## Edition parity: implemented first slice (#82)

`src/game/editionPresentation.js` is the shared entry point for edition selection, legal movement projection, energy cap, round order, winner and history argument adaptation. The local session/history client is common to all editions; original Classic phase moves still dispatch their original arguments. Classic stochastic operations use the boardgame.io random plugin in a live match, preserving zero-based dice, shuffle/draw/discard and other sampling algorithms; standalone helper callers can supply an RNG or use the original default. No rule balance was changed. `PlayerSidebar` and `R1Card` are now reused in Classic and R1. Classic-only art uses original images. Both renderers consume the movement highlight IDs and player identity data. The Classic controls still own phase-specific dispatch; full card/attack legality, contextual inspection, public terrain/card outcome event normalization, equivalent effects and draft view parity are pending. This is an incremental migration, not a claim of full parity.

## Edition parity: contextual targets and terrain outcomes (#82)

The Classic engine now exposes `canClassicDropIn` and `classicCardOptions`, reusing the placement, damage/protection, removal, recovery and phase predicates used by the original move implementation. `editionPresentation.classicTargetHighlight` converts these into the same semantic cell-ID contract consumed by the SVG and WebGL views. One Classic selection state dispatches the original nested card arguments, with unavailable targets rejected before dispatch. Tsunami preserves the previous local UI's interior column subset. R1 queries and dispatch remain unchanged.

Classic terrain traversal collects a public, ordered, action-scoped `classicTerrainEvents` batch with stable sequence IDs and affected players. Energy amounts measure actual incremental terrain impact relative to the clamped movement-only baseline; normal movement cost remains separate. Chained Cyclone steps are preserved in history; the existing singular public route/energy cues feed the 3D scene and shared 2D notice. Live cues intentionally simplify multi-rider/chain animation (latest event, first obstacle to final destination); the history stores the complete batch. R1 continues to use its existing engine events and energy HUD. No extra randomness, synthetic moves or rule changes. Full shared contextual inspector/action rail and multi-event visual scheduling are still pending, as are 3D draft selection and full browser validation.

## Edition parity: shared contextual inspector and round status (#82)

`editionHexInspection.js` provides a common read-only inspection shape (info, options, blocks). R1 delegates its existing queries; Classic uses its own legal movement, card and attack predicates, with the engine's `classicMovementCost` shared between movement and preview. It describes fixed energy-based dice, a one-space cell, the four-energy cap and Classic terrain semantics without rolling or simulating random outcomes. Classic confirmations re-query the option and translate it into the original move signature. Both renderers use the same Board click and confirmation path. `HexInspectionBody`, `EnergyMeter`, `HexInspector` and `RoundStatus` are shared visual primitives, with R1 defaults preserved. Classic's phase/action rail remains distinct, and live multi-event scheduling, 2D marker choreography and 3D draft picking are not yet unified. No new rules, balance or RNG changes.

## Animation Studio workspace and victory prototype (#50 / #85)

The animation catalog uses a shared `StudioWorkspace` with a searchable `studioLibraryState` registry, viewport-height layout, contextual inspector and transport. Existing card/terrain events and catalog snapshots remain unchanged. Persistent board actions select, add, move, focus, remove, clear and reset; direct hex selection and the identity dropdown are equivalent accessible paths. The redundant Scene category and setup/location panels are removed. Surfer animations/appearance, card previews/hand interaction, and environmental placement/playback live in their own contextual inspector. Only victory renders the timeline transport; card and terrain previews reuse the same existing event handlers. Preview player character and board-shape overrides are browser-memory-only; player identity colors and saved appearance defaults are reused, without writing profiles. The standard board catalog retains its original layout.

Victory opens a dedicated single-actor `VictoryStudio` in that workspace. Its `victoryMotion` module maps an absolute playhead to clip/stage, continuous shoreward movement and camera pose, bounded wave/spray, standing blend, gesture and sway. `Board3D` forwards the playhead to the opt-in studio scene; the game renderer and authoritative state do not use it. The scene reuses the existing athlete rigs, wave mesh, pooled foam/spray, coastal scenery, fireworks and original R1 card-back art. Only victory supports arbitrary seeking, pause, speed and loop; other existing events keep their trigger-based playback. The victory-only shoreline sampler shares the coastal mesh dimensions; the dedicated curled victory wave advances toward negative Z independently of the camera, while rider elevation and pitch sample the leading face. A playhead-driven foam wipe joins the continuous surfing shot to a stationary sand champion shot. Anatomical facing, grounded standing pose, the same selected hull, deck stripe and identity color, scaled relative to measured athlete height across both studio shots and planted in sand after the cut using the rotated hull's lowest vertex, with a 10-degree lean, fixed hero heading and an asymmetric raised-arm gesture with optional finger-joint curl avoid simulated foot stepping and grip. The studio camera bypasses OrbitControls during playback. Full browser/build/Jest and visual acceptance are pending; no live match integration.

The victory wave now uses an authored blue/cyan palette with vertex-painted white foam, and the final emblem/title/name overlay uses staggered absolute-playhead samples rather than an independent CSS animation.

Victory-only scenery proportions and placement use `victoryStageLayout`; normal board scenery and gameplay models keep their original scales. The decorative scene board is omitted in the studio victory shot. Hero camera framing uses the actual selected board world bounds and padded pose joint bounds, fitting both within a playhead-dependent safe rectangle that reserves the right side for the result overlay.

The playtest branch retains the shared edition-aware PlayerSidebar and masked board. The Studio's opt-in absolute victory playhead remains isolated from ordinary match movement; both scene paths coexist with Cyclone travel and stable hex IDs.

## Shared action playback (#82)

The local session owns `useTerrainPlayback`; direct Board callers use the same hook locally. `terrainPresentation.js` collects fresh public terrain cues by comparing adjacent game snapshots, orders Classic batches by sequence ID, and orders the independent R1 route and energy IDs by cause. It projects temporary renderer-only positions for chained routes and publishes one current cue to both views and R1 HUD. Existing Three.js movement and terrain sprites reuse shared durations; SVG shows staged endpoints and notices. Normal bot scheduling waits for the queue to drain, while fast bot actions skip the sequence. Preview and fork reset playback; no engine state, history, RNG, legal actions or bot policy is changed. Reduced motion uses final positions and ordered notices. Newer authoritative actions supersede staged visual positions, and a view mounted mid-cue does not replay a started 3D clip. The queue now also consumes fresh, whitelisted `cardVisualEvent` cues before terrain consequences of the same accepted action. Classic records actual public card outcomes only after successful execution; R1 uses existing metadata. Both views display the same card notice and 3D reuses the existing samplers. Classic Tsunami preserves displacement/terrain outcomes rather than imitating R1 direct damage, and Classic Jumping has no movement clip. Latest-action stage keys prevent obsolete positions from replaying. Under SK-DEC-096, newly accepted travel replaces stale cosmetic cues when no causal route, lifecycle, combat or victory sequence remains; same-action dependencies remain ordered. Ordinary glide uses 600ms in both views. The session can retain one already started Surf Current clip on its original absolute timestamp while travel runs, expiring it independently without blocking the queue. R1 mandatory-step guidance stays in the control dock rather than a floating message; ordinary match messages use the dock and meaningful outcome feedback remains. Normal bot scheduling waits for card and terrain cues. Both engines also record a persistent public combat result after actual damage, before forced swaps, terrain or turn cleanup. Shared history and the queued combat notice consume this result without changing the existing dice HUD. Lifecycle stages derive only from the authoritative fallen marker, group simultaneous transitions and release existing fall/remount samplers after earlier cues; ordinary movement delays water entry. The 2D board shows equivalent status feedback. A final public victory cue uses the existing edition winner resolver and runs after prior effects; only the visual reveal is delayed, never engine completion or legal actions. The map exposes the winner reason and activates existing beach fireworks only for beach wins, not Dominion. Both views render the same short winner notice. The Studio cinematic prototype (merged #86) retains its own absolute playhead; the scene now contains both the isolated studio path and match queue; the shared cue supplies player identity and reason for that future bridge. Cinematic/Studio integration, continuous 2D motion and frame-accurate resume remain pending.

### Shared cinematic match review (#82 / #85)

`VictoryScene` is the same opt-in cinematic viewport used by Studio and the local match. Both consume the existing victoryMotion samples, single-actor visual snapshot and result artwork; Studio retains its editing/transport controls. On a fresh authoritative beach win, `useTerrainPlayback` queues the existing 8.4-second cinematic after preceding effects and owns the absolute start timestamp and guarded skip. The Board replaces its normal 3D canvas during that cue, with no second concurrent canvas; switching views uses the same timestamp. 2D and reduced motion show the shared static result without mounting a cinematic WebGL canvas, as do Dominion and cinematic asset/renderer failure. Reduced motion uses the short two-second result hold. The engine winner, saved appearance, actual board positions and history remain authoritative. This is a local draft for visual review: the cinematic is illustrative, not a reconstruction of the winning move. General Studio event/queue integration and frame-accurate movement resume outside victory remain pending.

### Studio effect playback (#82 / #50)

The existing Studio preview controls build isolated plans through `studioPlayback` (14 normalized R1-style card examples and glide/fall/recovery). `useStudioPlayback` and the match session reuse `useCueClock` and the same guarded queue advancement; each owner has independent state. The Studio projects staged catalog snapshots and sends the shared cardVisualEvent to the existing 3D dispatcher, replacing per-card props and page-owned Surf Current/Lifeguard timers. The prepared final placement is retained when stopped; reset/clear replace it. Ambient idle/Shark and CSS hand interaction are continuous rather than queued, and the existing manually seekable victory transport still consumes the shared VictoryScene. The catalog does not run game rules or mutate match/profile state. Full timeline seeking for non-victory effects, Classic-specific and combined-effect preview scenarios, and 2D Studio playback remain follow-ups, not implemented here.

### Shared match travel sampling (#82)

Ordinary authoritative position changes become movement descriptors on the current queued action (or a dedicated 950ms wait); each recorded Cyclone segment has its own 1750ms route descriptor. The projected map snapshot contains only player identity, visual origin/destination/obstacle, stage key, duration and session-owned start timestamp. Pending positions are held until their active stage; superseded stage keys cannot restart old routes. SVG markers render in a noninteractive top-level overlay and use the same glide/Cyclone planar samplers as the 3D scene. 3D remounts use the current elapsed fraction for these routes rather than relying on a new frame counter. Both views settle at the authoritative destination; reduced motion omits the descriptors. Renderer-specific slot offsets, height and pose are not identical. Dedicated Jumping/Change/Surf Current clips keep existing 3D timing, with simplified SVG glide; full card/terrain sprite and lifecycle resume is not yet implemented. Background timer throttling can still delay advancement between stages. No rules, RNG, history or legal cell selection is changed.

### Absolute-time lifecycle and visual effects (#82)

Active, non-superseded stages project lifecycle descriptors and card/terrain effect timestamps alongside travel descriptors. Both renderers sample the existing fall/remount easing from the session timestamp (2D marker opacity, 3D pose). Jumping and Change share their planar jump/swap paths; Surf Current follows only the positions actually resolved by the engine. The 3D dispatcher maps session wall time to its monotonic effect clock for existing card and terrain sprite samplers; an expired cue cannot start a new clip, and superseded timed clips run their existing cleanup. A matching discard flight resumes only within its 900ms window and only while the real top discard still matches; an unknown previous face is not invented. Studio card effects use the same timestamp contract, retaining the full clip across its prepared Surf Current/Lifeguard stages. The renderer can keep idle and ambient motion independent. Absolute stage sampling is implemented, but background-tab catch-up across multiple queued stages, shared-cell origin offsets, exact asset-loading behavior and non-card Studio pose seeking remain pending. Visual/real client verification is mandatory before acceptance.

### Queue catch-up after browser suspension (#82)

The match and Studio queue owners store an absolute start for the current cue. `cueQueueClock` advances all expired stages in one guarded transition using the existing queue reducer, carrying each deadline forward rather than restarting the next cue at wake time. A new action is appended only after settling the existing elapsed queue; an empty queue starts at arrival. Skip starts the next stage immediately, and stale callbacks are guarded by head identity and start timestamp. `useCueClock` now only schedules wake-ups (timer, visibilitychange, focus and pageshow), with cleanup on replacement/unmount. This is wall-clock catch-up, not pause-on-hide or persistent playback across a full reload. Normal bots retain the queue-empty gate; no rule, transport or bot policy is changed. Actual browser suspension and renderer/model behavior still require manual acceptance.



Local match persistence candidate (#109 / PR #141): `LocalPage` owns the local-only versioned save lifecycle and per-session/generation guard; `localMatchStorage` validates setup, snapshot/RNG shape and history topology. `LocalHistoryGame` hydrates a new client with the saved active branch before subscribing or scheduling bots, commits accepted history and renderer choices synchronously, and does not persist previews or visual playback. The same renderer-independent boundary supports Classic, Fixed and Dynamic Random/Draft. Explicit leave and unreadable-save recovery require confirmation; write failures are visible. Local browser storage contains private full state and is not an authoritative online snapshot; compare-before-write is not atomic across tabs. Standalone CI verified reload/leave across all four setups, 3D reload on non-draft setups, sequential stale-tab rejection, actual Chromium quota failure and retry. Single-active-tab local storage scope; combined CI, simultaneous multi-writer atomicity, browser capacity beyond the tested sample and pending-phase/device acceptance remain open.

Local match result (#93): the finite victory cue still drains normally. Once prior cues finish, the local session renders a dedicated result viewport with the same MatchVictory component, then retains its clamped final playhead after the queue expires. Historical previews do not expose match-end actions; fast bots and existing 2D/Dominion/reduced-motion/renderer fallback use the static result. LocalPage owns rematch/leave; a keyed session remount creates a new client/history/queue and tears down old subscriptions and timers. Setup and current renderer persist on rematch, saved profiles are untouched. Studio transport and online room behavior are unchanged. Visual and full dependency-enabled validation remain pending.


Chained conquest (#97 / SK-DEC-074): R1 uses existing `swap_card` (unused card) and new `swap_attack` (spent card) phases after normal movement is consumed. Both use the existing authoritative Drop In target query; optional repeated swaps preserve the prior card allowance and resolve actual terrain. The shared HUD, highlights, contextual actions and bots consume those queries; movement cards/normal maneuvers stay unavailable. Classic is unchanged. Existing terminal outcomes and automatic completion when no choices remain are preserved.

## Free joint posing in the surfer creator (#118)

The `/#/customize` viewer owns a temporary `freePoseEditor` instance over the actual imported skin joints. Each joint stores its entry quaternion and three absolute local-space rotation offsets; reset restores entry rotations. The viewer pauses preset gestures while editing, displays the selected joint's local axes, and discards edits on exit, preset, player or character changes. Camera and board styling remain available. The editor does not change `athleteSurferArt`, the shared match/Studio renderer, local profile format, or game state. It exposes only existing joints, not simulated finger articulation, IK or collision constraints. Desktop/mobile actual-asset validation is pending.

## Experimental finger articulation in the creator (#121)

The creator can attempt a one-time preview-only extension of each locally loaded approved skinned asset when free posing starts. `fingerGeometry` identifies five persistent distal components in welded hand-weighted bind-local surface topology and rejects ambiguous shapes; `previewFingerRig` derives three local joints per digit, preserves all original body inverses, redistributes existing hand influence within the four-slot skinning limit and requires all new joints to have weights. It checks sampled neutral vertex deformation and rolls back an invalid candidate. Original source GLBs and shared game/Studio assets are unchanged. The existing `freePoseEditor` discovers accepted joints and consumes the reusable `handGestures` offset library (open, fist, shaka, thumbs-up, victory, relaxed). The creator provides explicit wrist/finger selection, independent per-side flexion reversal, atomic bilateral presets only when both hands are available, hand-only reset and close-up camera controls. Presets do not modify wrist/body offsets; reset restores the selected hand including the wrist. The proportion gate accepts a shorter outer pinky only if its branch is strongly aligned and its base distinct; other branch, weighting and neutral checks remain. Finger hinges use the inferred palm plane and opposite left/right flexion signs; gesture offsets also encode thumb opposition and digit spread. Palm-facing close-up uses the accepted wrist-local normal. PR #189 verified both real assets expose 30 weighted finger joints; owner rejected fist appearance. The creator-only contactFist solver retains derived wrist-local joint frames, estimates digit thickness and proximal palm targets from rest vertices, and searches bounded local rotations using forward kinematics and approximate palm/neighbor clearance penalties. Thumb opposition targets the curled index/middle separately. Normal fist, shaka, thumbs-up and victory use the contact solver; mixed gestures specify extended digit directions in the anatomical palm frame and fold other digits toward contact targets. Open aligns all five digits to a modest anatomical spread; relaxed uses progressively palm-facing segment directions per digit. Thumb opposition uses a reachable contact target and curved seed. All six normal presets use the same wrist-local geometry; reversed flexion and authored rigs without metadata retain the existing offsets. Extended digits use analytic per-phalange alignment in the wrist-local target direction, compensating upstream rotations even in a bent rest chain. Victory uses a wider V target. The editor samples actual skinned vertices in three interior bands and at the tip to report segment direction, extension and separation in wrist space alongside centerline metrics. All six gestures report rendered band bend, palm-relative displacement and target error. These are pose proxies, not mesh collision guarantees. Human gesture acceptance remains pending. Inference is heuristic, not authored anatomical rigging, and individual asset/gesture quality is not yet verified. Missing/fused/ambiguous fingers keep the original hand. The creator's hand close-up temporarily filters triangles by wrist/descendant skin influence, hides unrelated meshes, frames the reachable hand volume and offers palm/back views. It restores original geometry and visibility when leaving review. This is the existing weighted mesh, not a replacement hand. Folded poses share a palm-relative segment arc regularizer alongside contact and clearance.


Strategic Draft bot policy (#84 / SK-DEC-086): `r1DraftPolicy` consumes the existing sanitized `r1DecisionView` and authoritative `r1Neighbors`/`isBeach` queries. Reverse BFS computes minimum distance and shark-free distance; a shortest-path DAG counts route alternatives. Medium scores public rival proximity and own resources; Hard adds a bounded two-step forward corridor overlap estimate. Deterministic public-state tie keys do not consume RNG. `r1Policy` delegates only in the draft phase; engine, human moves, Random/Fixed/Classic and renderer/session contracts are unchanged. This is a heuristic, not a balance guarantee.
