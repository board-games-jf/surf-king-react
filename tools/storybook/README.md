# Surf King — local Storybook

The development-only visual source of truth for the **current** Surf King UX/UI direction. Read [UX/UI guidelines](../../docs/UX_UI.md) and [coverage inventory](DESIGN_REVIEW.md). Legacy is comparison/regression, not the visual target. Approval of the direction does not mean production adoption or browser validation is complete.

## Run

From repository root, `./storybook.sh` (or `npm run storybook` after installing dependencies), then open http://localhost:6006. Build locally with `npm run build:storybook`. The workspace uses separate Storybook tooling, loopback and no telemetry, credentials, hosted service or deployment. The game server can continue running. Node/npm and Yarn Classic are required; review and commit the isolated tooling lock before merge, then use `npm --prefix tools/storybook ci`. The root lock remains unchanged.

## Catalog

| Group | Responsibility and current coverage |
| --- | --- |
| Foundations | Visual direction: original brand, semantic colors, player colors, typography, spacing. |
| Components | Energy (shared meter, values, resolved changes and density); Interface toolkit; Player HUD (round, roster, active/waiting viewer resources); Participant controller (responsive direct choices); Cards (actual R1Card, uniform 5:7 full faces, original artwork grouped by functional tone, interactive/selected/blocked/new/combined and state comparison). |
| Patterns | Surfboard HUD (opening, empty/full hand, waiting viewer, waiting hand open, waiting card detail, active hand collapsed, recovery, post-movement dice and end turn); Card inspection (waiting, Classic opening phase); Hex inspection (free/risky movement, mixed actions, full hex, protected opponent, Classic blocked terrain and fixed dice). Uses real controls and shared coastal surfaces; isolated commands are inert. |
| Screens | Home (public and development); Online / Match setup; Online / Private room (waiting, ready, member, reconnecting, rematch). |
| Journeys | Online entry (new and returning player), with local scenario actions. |
| Gameplay | Match: real seeded Classic, Fixed, Dynamic Random and Dynamic Draft (both renderers after setup), coastal roster and main-action chrome, global game mode, board view and theme; player controls, seven-player and bot scenarios. Detailed feedback and result redesign pending. |
| Assets & Studio | 3D library: obstacles; surfers, boards, poses and hands; board catalog; animation studio and effects. Real application tools and model factories. |
| Legacy | Previous foundations, local entry, online prototypes, HUD, card inspection, discard, turn dock and playable seeded match presentations. Existing editions and rule behavior remain supported. |

## File organization

```text
tools/storybook/
  .storybook/
  stories/
    foundations/
    components/
    patterns/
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

Add one story declaration per subject, with state stories or Controls for variants. Add patterns/gameplay directories only when coverage exists. Use descriptive stable titles, no numbered proposal names. Do not duplicate source components, model geometry, game rules or locale catalogs. Preserve Legacy story IDs for regression where possible; split current stories have new IDs. Shared preview modules are temporary until production adoption, when both surfaces must use the same source. Keep player-facing copy translated in all five locales; technical documentation belongs outside the player canvas.

## Review and boundaries

Use the native Storybook **Theme**, **Game mode** and **Board view** toolbar controls. Theme is independent of mode and story. Game mode selects Classic, Fixed, Dynamic Random or Dynamic Draft; Board view selects 2D or 3D in playable matches. Isolated patterns use Dynamic post-setup rules for both Dynamic setups; only Gameplay/Match runs the actual draft. State stories are shared across editions unless behavior truly differs. Inapplicable states show a developer-only explanation rather than silently substitute an edition. Changing mode or view resets a seeded playable preview; changing theme does not. The selection is global rather than tied to the scenario, and the in-game header switches use the same global. Legacy and technical Assets & Studio retain their original presentation. Use the viewport toolbar for narrow portrait, typical phone, short portrait, landscape, tablet and desktop. Review Light/Dark and all five locales. The original R1Card remains a current shared component with 5:7 full-face proportions; do not restyle or replace it as part of the redesign. Component gallery/inspection states remain separate from match authority.

Public Home shows Google/Guest directly and only online play; Development Home includes local play. Online setup supports 2–7 players, Hard defaults, All bots/All humans, stable directly selectable controller options and responsive multi-column seats. Private lobby uses scoped fixture projections, host-only commands, readiness and revisioned actions. No real sign-in, room, invite or match is created. Sample invitation is deliberately invalid. Resume/Join actions are scenario-only; actual recovery and route gating remain migration work. Legal links open existing draft documents.

The ambient scene uses slow curved bird flights, gentle shoreline and independent ripples; pause and reduced-motion apply. Run `node --test tools/storybook/preview/birdFlight.test.mjs` for the geometry contract.

Assets & Studio mounts the original technical tools, with memory-only routing and appearance saves. The tools retain their existing technical UI; their inclusion does not approve their old styling for player screens. Existing application routes are not removed until parity and migration are verified. Review models, board shapes, both hands, poses, effects and playback using the actual implementation, not copies.

Current and Legacy Gameplay share the same PlayableMatch review wrapper and real local rule engine, all four setups and 2D/3D, supported player counts and bots. Draft setup remains 2D. Components/Player HUD shares the real round, roster and personal-resource components with Gameplay/Match and provides isolated active/waiting, three-edition and compact seven-player review in both themes. Patterns/Hex inspection uses the real shared HexInspector, adaptive placement and edition queries with curated public fixture states and inert confirmation capture. Real board targeting remains in Gameplay/Match. Patterns/Surfboard HUD and Patterns/Card inspection share their exact review fixtures with Legacy and the real control components with Gameplay/Match. Theme switching is presentation-only; the current match candidate retains existing gameplay labels (localization migration pending). Live bot scheduling is not deterministic; isolated stories do not prove rule outcomes. See [older online preview contract](ONLINE_UX.md) for historical coverage.

## Validation

The current match HUD is composed from the real RoundStatus, PlayerHud, PlayerSidebar, PlayerControlDock, PersonalResources, EnergyMeter and shared HandInventoryIcon. Review the color-coded initiative, player medallions, original card-back inventory and tactile action controls in Gameplay/Match; the same scoped HUD stylesheet is used by isolated component/pattern stories. The candidate preserves the existing map and controls, uses no constant animation and respects reduced motion.

Personal resources review in Components/Player HUD, Patterns/Surfboard HUD and Gameplay/Match uses the same persistent SurfboardHudCore in PlayerControlDock: real edition-specific actions on the left, contrast-safe medallion precisely centered over the upper rail, identity and shared EnergyMeter below it, original inventory on the right. The opening action and guidance share one centerline. Dense decision rows and trays favor the action side on roomy desktop; compact layouts keep the existing attached action row, and card faces retain the existing safe shared hand region pending visual review. The SVG is the only board surface and preserves its visible longitudinal stringer. The rail defines the safe content region: dense actions (including post-movement) move into the attached action row; no labels or buttons may cross the actual SVG outline. The avatar is the only intentional overlap. Shared combat energy is not styled by generic dice span rules. Recovery, combat results and conquest decisions use a scrollable detail tray above the unchanged core. Only insufficient dock width (440px or less in this candidate) moves ordinary actions into an attached row above the same board. Short or wide canvases use compact density without changing the three-zone arrangement when the dock fits. The actual controls supply slots, not duplicate commands. A temporary SurfboardHudContext isolates the current candidate from Legacy until adoption. The disclosure stories initialize real hand state (open, closed, inspected), rather than relying on play-time DOM clicks. Future profile photos/portraits and complete localization remain pending; no rule changes.

Energy review uses the actual EnergyMeter in the component catalog, roster, personal resources, contextual hex inspection, Drop In targets and combat results. A single icon, segments and numeric value share theme tokens; compact density retains the icon/value. Rule capacities come from the selected edition. Signed terrain/card deltas and physical 3D effects describe changes rather than current energy and remain separate. Verify all modes, both themes, small/large layouts, loss/gain and reduced motion.

The current gameplay theme uses paired semantic surface/text tokens for the complete shared chrome, including nested read-only notices, dock, inspectors, combat results, history and camera. Card art, physical dice and identity colors are independent. The computed-color regression checks cover the reported read-only notice, dock, history and available-action heading; the actual 2D match is also sampled for contextual inspection. Visual approval and remaining states still require browser review.

The PR workflow builds Storybook, runs shared setup tests and Chromium checks, and retains screenshots; no deploy. New browser checks cover the current catalog, responsive setup, private lobby, 5:7 card and real 3D tools. Storybook CI 47106000669 passed on efea77d4. The subsequent theme/catalog changes require exact-head browser/Jest/build and visual review. Track gaps and adoption in #198, #129 and existing scoped issues.
