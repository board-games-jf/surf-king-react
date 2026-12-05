# Surf King — local Storybook

The development-only visual source of truth for the **current** Surf King UX/UI direction. Read [UX/UI guidelines](../../docs/UX_UI.md) and [coverage inventory](DESIGN_REVIEW.md). Legacy is comparison/regression, not the visual target. Approval of the direction does not mean production adoption or browser validation is complete.

## Run

From repository root, `./storybook.sh` (or `npm run storybook` after installing dependencies), then open http://localhost:6006. Build locally with `npm run build:storybook`. The workspace uses separate Storybook tooling, loopback and no telemetry, credentials, hosted service or deployment. The game server can continue running. Node/npm and Yarn Classic are required; review and commit the isolated tooling lock before merge, then use `npm --prefix tools/storybook ci`. The root lock remains unchanged.

## Catalog

| Group | Responsibility and current coverage |
| --- | --- |
| Foundations | Visual direction: original brand, semantic colors, player colors, typography, spacing. |
| Components | Actions (button, icon button, close button); Forms & Selection (text field, selection control, participant controller, language picker); Feedback (status badge, notice); Surfaces & Overlays (panel); Players (energy, player HUD); Cards (faces, compact, backs, states and inspection); Match (status, surfboard HUD, hex inspection and utilities). Isolated real components and inert commands. |
| Screens | Home (public and development); Rules (full page, shared with the Match Utilities modal); Online / Match setup; Online / Private room (waiting, ready, member, reconnecting, rematch). |
| Journeys | Online entry (returning player); new-player entry is exercised in Screens/Home / Public home. |
| Gameplay | Match: real seeded Classic, Fixed, Dynamic Random and Dynamic Draft (both renderers after setup), coastal roster and main-action chrome, global game mode, board view and theme; player controls, seven-player and bot scenarios. Gameplay / Result reviews the existing persistent MatchVictory with shared coastal controls and five-language labels; detailed feedback and result redesign remain pending. |
| Assets & Studio | 3D library: obstacles; surfers, boards, poses and hands; board catalog; animation studio and effects. Real application tools and model factories. |
| Legacy | Previous foundations, local entry, online prototypes, HUD, card inspection, discard, turn dock and playable seeded match presentations. Existing editions and rule behavior remain supported. |

## File organization

```text
tools/storybook/
  .storybook/
  stories/
    foundations/
    components/
      actions/
      forms/
      feedback/
      surfaces/
      players/
      cards/
      match/
    screens/
    journeys/
    gameplay/
    assets/
    legacy/
  preview/      # shared current review components and styles
  fixtures/     # game seeds, room projections, scenario metadata
  smoke.cjs
  online-smoke.cjs
  DESIGN_REVIEW.md
```

Add one story declaration per subject, grouped by responsibility. Use Controls and a single state gallery for interchangeable visual states; retain separate entry states only when they demonstrate distinct interaction or rule contexts. Do not duplicate the public Home journey or cards in generic component groups. Use each dedicated primitive story; the former Interface toolkit aggregate is retired. Home frame, shell, beach motion, sign-in, signed-in profile, Play/Join/Resume menu and participant setup are shared under `src/components/CoastalHome`; Storybook injects scenario callbacks and the real app uses the configured Auth and room adapters. PrivateLobby also lives in `src/components/CoastalHome`; the Storybook fixture remains a non-live projection, while the app uses the existing authorized server projection and commands. Current action, field, notice, badge, panel and language picker implementations live in src/components/Board/CoastalPrimitives.js, CoastalPrimitives.css and CoastalLanguagePicker.js. Current screen candidates consume them; migration of legacy player screens is still pending. Documentation must state purpose, source, public inputs, meaningful interaction states, accessibility, theme, responsiveness and limitations. Use Autodocs for individual components; scenario controls are fixture inputs, not necessarily the production API. Historical design comparisons belong in Legacy. Component stories must mount only the reviewed component and its own disclosures; use the shared ReviewCanvas for foundations and standalone coastal primitives, or CoastalGameSurface for real gameplay components. Both consume the global theme; only actual player screens mount the Shell header. The current gameplay surface and styles are shared with the application through `src/components/Board/CoastalMatchSurface.js`; Storybook provides its own preference adapter. Keep unrelated match chrome out of component stories. Full-match context belongs in Gameplay/Match. Independently reviewable reusable widgets belong in Components, even if they compose other components. Screens show individual product contexts, Journeys connect screens, Gameplay executes real match rules, and Assets & Studio owns technical inspection tools. Do not introduce a separate Patterns group for component states or reserve empty navigation groups. Use descriptive stable titles, no numbered proposal names. Do not duplicate source components, model geometry, game rules or locale catalogs. Preserve Legacy story IDs for regression where possible; split current stories have new IDs. Shared preview modules are temporary until production adoption, when both surfaces must use the same source. Keep player-facing copy translated in all five locales; technical documentation belongs outside the player canvas.

## Review and boundaries

Follow SK-DEC-114 and the [responsive design contract](../../docs/UX_UI.md): each current component must be reviewed at constrained and spacious sizes, preserving its own proportions and meaningful density or reflow. Use the same real component and fixtures in Storybook and integrated gameplay; do not impose Surfboard HUD dimensions on other components. Record sizing thresholds per subject and test resize without losing state, focus or actions.

Use the native Storybook **Theme**, **Game mode** and **Board view** toolbar controls. Theme is independent of mode and story. Game mode selects Classic, Fixed, Dynamic Random or Dynamic Draft; Board view selects 2D or 3D in playable matches. Isolated component scenarios use Dynamic post-setup rules for both Dynamic setups; only Gameplay/Match runs the actual draft. State stories are shared across editions unless behavior truly differs. Inapplicable states show a developer-only explanation rather than silently substitute an edition. Changing mode or view resets a seeded playable preview; changing theme does not. The selection is global rather than tied to the scenario, and the in-game header switches use the same global. Legacy and technical Assets & Studio retain their original presentation. Use the viewport toolbar for narrow portrait, typical phone, short portrait, landscape, tablet and desktop. Review Light/Dark and all five locales. R1Card remains the single shared component with 5:7 full-face proportions. The current review scope uses the owner-approved maritime family corner, ivory lower title ribbon and existing artwork; energy/reach/effects remain outside the face in contextual UI. Legacy keeps its prior styling. Recovery uses the owner-approved higher-resolution female artwork in full, thumbnail and compact modes, reviewed together in Components/Cards/Faces / Recovery artwork. Components/Cards/Faces / Compact action cards shows the real shared compact variant, both contextual recovery choices and all 15 visual identities; the gallery separates the free action from the 14 deck faces. Other individual replacement artwork remains pending. Component gallery/inspection states remain separate from match authority.

Public Home shows Google/Guest directly and only online play; Development Home includes local play. Online setup supports 2–7 players, Hard defaults, All bots/All humans, stable directly selectable controller options and responsive multi-column seats. Private lobby uses scoped fixture projections, host-only commands, readiness and revisioned actions. No real sign-in, room, invite or match is created. Sample invitation is deliberately invalid. Resume/Join actions are scenario-only; actual recovery and route gating remain migration work. Legal links open existing draft documents.

The ambient scene uses slow curved bird flights, gentle shoreline and independent ripples; pause and reduced-motion apply. Run `node --test tools/storybook/preview/birdFlight.test.mjs` for the geometry contract.

Assets & Studio mounts the original technical tools, with memory-only routing and appearance saves. The tools retain their existing technical UI; their inclusion does not approve their old styling for player screens. Existing application routes are not removed until parity and migration are verified. Review models, board shapes, both hands, poses, effects and playback using the actual implementation, not copies.

Current and Legacy Gameplay share the same PlayableMatch review wrapper and real local rule engine, all four setups and 2D/3D, supported player counts and bots. Draft setup remains 2D. Components/Players/Player HUD shares the real round, roster and personal-resource components with Gameplay/Match and provides isolated active/waiting, three-edition and compact seven-player review in both themes. Components/Match/Hex inspection uses the real shared HexInspector, adaptive placement and edition queries with curated public fixture states and inert confirmation capture. Real board targeting remains in Gameplay/Match. Components/Match/Surfboard HUD and Components/Cards/Inspection share their exact review fixtures with Legacy and the real control components with Gameplay/Match. Theme switching is presentation-only; the current match candidate retains existing gameplay labels (localization migration pending). Live bot scheduling is not deterministic; isolated stories do not prove rule outcomes. See [older online preview contract](ONLINE_UX.md) for historical coverage.

## Validation

The current match HUD is composed from the real RoundStatus, PlayerHud, PlayerSidebar, PlayerControlDock, PersonalResources, EnergyMeter and shared HandInventoryIcon. Review the color-coded initiative, player medallions, approved vertical card-back inventory and tactile action controls in Gameplay/Match; the same scoped HUD stylesheet is used by isolated component stories. The candidate preserves the existing map and controls, uses no constant animation and respects reduced motion.

Components/Players/Player HUD reviews the roster; Components/Match/Surfboard HUD isolates the actual intrinsic-width SurfboardHudCore in PlayerControlDock and its contextual disclosures. Gameplay/Match integrates both with the full board and public match chrome. Three real slots compose the complete deck: inventory tail, elastic command body, optional legal end-turn/Classic Skip nose. A ResizeObserver measures the deck and end slots; the original surfboard template expands its middle span while the colored endcaps and aligned Dice/Attack command bands are cropped from the same inner rail path. Wrapped commands keep their individual backgrounds rather than cover other content. Middle commands share responsive icon-button geometry: 48px compact, 60px at 1200×650 and above, 72px at 1680×850 and above; short screens retain compact density. The original deck follows measured content, and the standalone compact card comparison remains at 48px; recovery choices share the artwork and lower contextual energy footer; the free Recovery visual card stays outside the deck, and the deck uses the approved crown-and-wave reverse and existing count, and necessary guidance remains readable over the stringer. Empty inventory remains disabled, and mandatory locks retain a count-only indicator. The underlying disclosure is resolved by surfboardDisclosure; required decisions take priority, cards/results replace each other, and the open result control is idempotent. Current R1 card selection keeps the original hand and selected face visible with its pinned information; closing information deselects without collapsing the hand, while explicitly hiding Cards cancels selection. Optional Drop In targeting replaces the underlying contextual disclosure while preserving the visible dock commands and their slots; never stack contextual panels. Dismissed cards/results can be reopened explicitly. The supplied red wave fills the attack rail band itself, without a nested border; the Dice button is also borderless over its rail band. Legacy keeps its comparison behavior. React and Chromium regressions cover real slots, legal visibility, content-sized opening/waiting decks, uniform center controls, actual outline containment and centered results. Exact-head integrated CI, rendered review and wider locale/renderer coverage remain pending.

Energy review uses the actual EnergyMeter in the component catalog, roster, personal resources, contextual hex inspection, Drop In targets and combat results. A single icon, segments and numeric value share theme tokens; compact density retains the icon/value. Rule capacities come from the selected edition. Signed terrain/card deltas and physical 3D effects describe changes rather than current energy and remain separate. Verify all modes, both themes, small/large layouts, loss/gain and reduced motion.

The current gameplay theme uses paired semantic surface/text tokens for the complete shared chrome, including nested read-only notices, dock, inspectors, combat results, history and camera. Card art, physical dice and identity colors are independent. The computed-color regression checks cover the reported read-only notice, dock, history and available-action heading; the actual 2D match is also sampled for contextual inspection. Visual approval and remaining states still require browser review.

The PR workflow builds Storybook, runs shared setup tests and Chromium checks, and retains screenshots; no deploy. New browser checks cover the current catalog, responsive setup, private lobby, 5:7 card and real 3D tools. Storybook CI 47106000669 passed on efea77d4. The subsequent theme/catalog changes require exact-head browser/Jest/build and visual review. Track gaps and adoption in #198, #129 and existing scoped issues.

Components/Cards/Faces / Card backs shows the approved full-bleed reverse in both 5:7 full and 48px compact variants. Inventory, 2D deck/reshuffle and 3D deck reuse the vertical asset; the square brand artwork is unchanged. Current compact cards share family colors and maritime symbols with full faces; contextual energy is in the lower footer below the art, not on the full face. Existing hand states are unchanged.

Visual approval uses real rendered screenshots tied to the exact commit. Legacy/Design comparisons/Card energy placement renders the same shared R1Card at 48px with both energy positions; only the approved bottom position is the gameplay default; the top position is historical. The `storybook-review` artifact includes focused comparison and live dock images. Generated concepts are not screenshots of implementation. See DESIGN_REVIEW.md for the approval contract.

The dedicated Attack command uses the approved higher-resolution, art-only red-wave WebP (SK-DEC-115) within the existing measured SVG rail; the right-aligned cover crop preserves its curl. Review `attack-art-idle-*` and `attack-art-selected-*` screenshots from the actual Storybook commit, not a regenerated mockup. Other controls and geometry are unchanged.

The current Surfboard HUD includes Commands / state gallery (R1): static normal, hover, pressed, disabled and keyboard-focus specimens of the real command/recovery controls in both R1 editions. Shared pseudo-state selectors keep the gallery aligned with live presentation; native disabled fieldsets and inert specimens prevent game actions. Use the existing interactive stories for actual event and selection testing.


### Illustrated scenery review (#220)

`Screens / Home / Illustrated scenery (review)` mounts the same production HomeFrame and CoastalShell as the default story. The local app can opt in using `/?scenery=illustrated#/`. The default scene remains unchanged. Place `beach-day.mp4`, `beach-dusk.mp4`, `beach-day.webp`, and `beach-dusk.webp` under `public/scenery/` before running the review. Those four binary assets are not yet committed. They are local conversions of the owner-selected six-frame generated loops (not a new simulation or full-resolution video); matching first-frame posters support paused/reduced-motion and playback failure. Review both themes, pause/resume, reduced motion, narrow/short/wide viewports and missing assets; no visual acceptance is claimed until the actual shared screen is rendered and observed.
