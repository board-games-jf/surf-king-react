# Surf King — local Storybook

Development-only visual review of existing game components. The official Storybook React/Webpack workspace is separate from the CRA application dependencies and root yarn.lock. It does not create an account, use a hosted visual-testing service, or deploy anything.

## Run from the repository root

```sh
./storybook.sh
```

The launcher installs missing game and Storybook dependencies, using the separate npm lock when available, then starts Storybook. It keeps the current checkout and does not stop the game server. Node.js/npm and Yarn Classic (for initial game setup) must be installed.

Open http://localhost:6006. The local server binds to loopback, with telemetry disabled. The existing game can continue running on its normal port.

To build for local validation: `npm run build:storybook`. Output is ignored under tools/storybook/storybook-static. The existing surfer asset preparation runs before starting or building Storybook.

The separate tooling lock is pending the first successful network-enabled install. Review and commit tools/storybook/package-lock.json before merge; subsequent installations should use `npm --prefix tools/storybook ci`. The root lock is unchanged.

## Catalog

Read [the canonical UX/UI direction](../../docs/UX_UI.md) before adding or redesigning player-facing stories. The current candidate is Design Proposal / Surf King; old production-style stories are comparison inventory.

- **Design Proposal / Surf King** (#198): modern, calm coastal visual direction derived from the original crown and ocean artwork, with clean surfaces and restrained vivid accents, reusable candidate components and responsive Public Home (online-only) and Development Home (local/online). Light is the default, with a working Light/Dark toggle on all proposal screens. Development tools are shown in the development preview; public availability of non-play tools is not decided here. The existing Foundations and Local entry stories are comparison inventory, not the design target. Candidate navigation is story-local; no actual services.

- Design System / Foundations: actual setup/HUD palette, player colors, existing brand/type and action styles.
- Screens / Local entry: actual homepage and four local setup variants; story-only link capture/configuration output.
- [UX/UI coverage inventory](DESIGN_REVIEW.md) (#198): existing coverage, prototype boundaries and remaining gaps.

- Gameplay / Match: real seeded LocalHistoryGame sessions for Classic, Fixed, Dynamic Random and Strategic Draft, with 2D/3D starting view, player-count Controls, seven-player and solo-bot examples.
- Components / Cards: existing card artwork and selected/blocked state.
- Components / Turn Dock: full production R1Controls with 3/5 energy and 2/5 cards, round-one disabled Drop In and movement guidance. Fixed and Dynamic previews, empty/full hand and waiting viewer; adjust energy and card count in Controls and toggle the actual hand. Board commands are inert in these visual fixtures.
- Components / Player HUD: actual resource dock and roster, including active/waiting viewers and Classic.
- Components / Card inspection: actual Fixed, Dynamic and Classic hand inspection while waiting, plus the Classic opening phase with unavailable play actions.
- Components / Discard: empty and populated Classic display with public sample cards and interactive inspection.

Use the viewport toolbar for 320px, 390px, short portrait, landscape, tablet and desktop layouts. Use the Storybook remount toolbar action or change match Controls to restart the seeded scenario. Draft uses the existing 2D setup screen; the chosen renderer takes effect after the draft. Bot scheduling is live, so screenshots of bot actions are not yet deterministic.

Isolated stories demonstrate visual state; they do not simulate rule outcomes. Match stories use the real rule engine, commands, board, history and camera controls. Advanced deterministic recovery/combat/terrain/victory scenarios, isolated camera controls, screenshot comparison baselines and broader component coverage are follow-ups in #129.

## Validation

The pull-request workflow builds the local Storybook, exercises component stories including card inspection and the Fixed/Dynamic turn dock at six viewport sizes, runs all eight edition/view initial-match combinations in Chromium, and retains review screenshots. No deployment step. The first successful install also retains the resolved tooling lock for review.

References: https://storybook.js.org/docs/8/get-started/frameworks/react-webpack5 and https://storybook.js.org/docs/8/essentials/viewport.

Public Home offers Google and Guest directly, with inline nickname and post-sign-in play choices. The Online identity and Returning player stories reuse Home. Profile editing is optional; the Google fixture illustrates a verified callback with successfully saved defaults, not a real provider call. Real profile persistence and session checks remain prerequisites. Guest warnings and existing nickname normalization are retained.

The proposed Home uses the original Big wave and Hang loose art as a decorative ocean scene alongside the unchanged card-back logo, with day/dusk tokens and a reduced-motion-safe entrance. It retains direct sign-in and the compact play menu.

Public and Development Home use a full-screen BeachAmbient landscape with independent slow shoreline and ripple loops, randomized decorative bird flights and a pause/resume control. Reduced motion disables animation. No gameplay RNG, provider, network or new dependency is involved.

The ambient art refinement uses gradient shading and static fine grain, varied bird waypoints, smooth glides and separately articulated wings. The visual treatment remains a Storybook candidate, not a fully painted background asset.

Proposed player-facing Home stories now use product copy only; simulation notes are in story documentation rather than in the game screen. The quiet footer links to existing Privacy Policy and Terms of Service documents in public/; those documents retain their draft notices. Authentication and play actions remain local fixtures, not a connected game. Developer destination screens remain navigation-only.

**07 - Online setup** previews the unified Play journey (SK-DEC-107), reusing the existing production PlayerControllerPicker with translated labels and candidate styling. Start game and Create private room emit existing setup payloads to scenario Actions (no real service). Join and resume are scenario actions, and the sample waiting lobby is not an authoritative room. Review 2–7 players, bulk presets, mixed controllers and Hard defaults before production adoption.

**08 - Private room** previews the same lobby reached by Create private room from the unified setup. Storybook Controls select waiting, ready, member, reconnecting or rematch; Actions record scoped fixture commands. The sample invitation cannot admit anyone to a real room. Host seat edits, invite replacement and own-seat readiness are local scenario interactions, not connected services. Start emits a request only; it does not fabricate a live match. Review both themes and all five languages, then migrate the approved presentation into the real PrivateRooms adapter without duplicating authority.

**09 - Participant controller** isolates the same responsive ControllerCarousel used in online setup and private lobby, including a locked seat. Resize the available container to review full cards, compact icon/strength cards, and wrapped rows. All four options remain available (three for bots-only). Option B emphasizes difficulty using taller cards and separate strength bars. Every card always selects its own value; no chevrons, hidden choices or cycling. Repeated selection and resizing never submit a change. Setup and lobby use the same control and adaptive multi-column participant layouts. Header branding is a reusable compact Brand using the original art without captions. The Home, journey, setup, lobby and shared UI modules are independent components; story declarations compose them. The legacy production picker still uses its existing popover by default pending migration.

The ambient bird layer now follows randomized continuous cubic paths (including broad return turns), with a 120-second minimum route duration. `node --test tools/storybook/stories/birdFlight.test.mjs` checks path geometry and the decorative timing contract independently of the React/browser build. Visual pacing and pause/reduced-motion checks remain part of the Home browser review.
