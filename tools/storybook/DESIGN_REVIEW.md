# UX/UI review inventory — #198 / #129

Baseline: main `8ff768f0`. This is a coverage map, not a completed catalog. Follow [the approved UX/UI direction](../../docs/UX_UI.md); the production baseline is comparison inventory only. Story names below refer to the current Storybook sidebar.

| Surface | Real source / route | Story coverage | Next gap |
| --- | --- | --- | --- |
| Brand, typography, palette, actions | MatchSetup.css, R1Hud.css, playerBoardColors, Fab, PanelHeader | Design Proposal / Surf King / 01–02; Design System / Foundations (comparison) | Extract shared candidate tokens and primitives after review |
| Homepage | HomePage / #/ | Design Proposal / Surf King / 03–04; Screens / Local entry / Home (comparison) | Adopt approved direction in production, enforce environment boundary |
| Local setup | MatchSetup / #/local | Screens / Local entry (new, four actual setups) | Local resume, leave confirmation, error and empty states |
| Identity / profile / online entry | OnlineAuthRoute, OnlineEntry / #/online | Design Proposal / Surf King / 05–06; Online / UX Preview (older prototype) | Actual screens with injected service fixtures; role/error/loading coverage |
| Private rooms / lobby / resume / reconnect | PrivateRooms | Design Proposal / Surf King / 08 - Private room; Online / UX Preview (older prototype) | Adopt real room adapter, verify invite validity, host/member, recovery, abandonment and rematch |
| Gameplay / draft / renderer | SessionBoard, LocalHistoryGame, DraftBoard, Board | Gameplay / Match (seeded real engine) | Deterministic advanced scenarios, online scoped presentation |
| Cards / hand / discard | R1Card, ViewerHand, HandCardInformation, DiscardPanel | Components / Cards, Card inspection, Discard | All card states, private visibility, newly received cards |
| HUD / turn actions / resources | PlayerHud, PlayerControlDock, R1Controls, ClassicControls | Components / Turn Dock, Player HUD | Recovery, combat choices, camera, inspector, history |
| Combat / dice / effects / victory | DiceTray, MatchVictory, shared presentation queue | Playable match only | Isolated actual components and legal command scenarios |
| Surfer customization | SurferStudioPage / #/customize (aliases /surfers, /art-review) | Missing | Appearance, poses, hands, asset loading, keyboard/touch |
| Catalogs / studio | ObstacleGalleryPage, BoardCatalogPage / #/obstacles, #/catalog, #/animations | Missing | Actual model preview, playback and responsive inspector |
| Privacy / terms | Public standalone /privacy, /terms | Home links to existing static documents (drafts) | Legal operator approval; themed review if needed |
| Not found | Error / wildcard route | Missing | Verify current routing and return-home interaction |

## Review workflow

Open the existing local Storybook at http://localhost:6006 using `./storybook.sh` from the checked-out branch. Start with Design Proposal / Surf King (especially 03 - Public home and 06 - Returning player), in both themes. Use the viewport toolbar. Design System / Foundations and Screens / Local entry are comparison inventory, not the target. The home story uses the bundled English locale and records link destinations; it does not navigate away or contact an online service. Setup stories use the real MatchSetup component, showing the actual submitted configuration without starting a game. No changes to production code, rules, dependencies or existing story IDs.

Known differences to review: legacy Material UI Fab on Home, separate tropical setup surfaces, maritime HUD variables, global system typography and mixed home copy. Player colors remain authoritative. Do not equate color swatches with tested contrast. Existing online previews remain explicitly design-only. Full screen/component state inventory, visual review, accessibility checks and regression baselines are ongoing, not completed by this increment. Track delivery in #198 and reuse #129/#82/#138 and existing scoped issues.
