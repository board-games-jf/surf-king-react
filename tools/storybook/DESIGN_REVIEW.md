# UX/UI review inventory — #198 / #129

Baseline: main `8ff768f0`. This is a review map, not approval of a new theme or a completed catalog. Story names below refer to the current Storybook sidebar.

| Surface | Real source / route | Story coverage | Next gap |
| --- | --- | --- | --- |
| Brand, typography, palette, actions | MatchSetup.css, R1Hud.css, playerBoardColors, Fab, PanelHeader | Design System / Foundations (new) | Review differences; extract agreed semantic tokens and reusable primitives |
| Homepage | HomePage / #/ | Screens / Local entry / Home (new, actual component; links captured) | Navigation redesign; /ai has a link but no active route; mixed locale copy |
| Local setup | MatchSetup / #/local | Screens / Local entry (new, four actual setups) | Local resume, leave confirmation, error and empty states |
| Identity / profile / online entry | OnlineAuthRoute, OnlineEntry / #/online | Online / UX Preview (prototype) | Actual screens with injected service fixtures; role/error/loading coverage |
| Private rooms / lobby / resume / reconnect | PrivateRooms | Online / UX Preview (prototype) | Actual room UI, invite, host/member, abandonment, rematch |
| Gameplay / draft / renderer | SessionBoard, LocalHistoryGame, DraftBoard, Board | Gameplay / Match (seeded real engine) | Deterministic advanced scenarios, online scoped presentation |
| Cards / hand / discard | R1Card, ViewerHand, HandCardInformation, DiscardPanel | Components / Cards, Card inspection, Discard | All card states, private visibility, newly received cards |
| HUD / turn actions / resources | PlayerHud, PlayerControlDock, R1Controls, ClassicControls | Components / Turn Dock, Player HUD | Recovery, combat choices, camera, inspector, history |
| Combat / dice / effects / victory | DiceTray, MatchVictory, shared presentation queue | Playable match only | Isolated actual components and legal command scenarios |
| Surfer customization | SurferStudioPage / #/customize (aliases /surfers, /art-review) | Missing | Appearance, poses, hands, asset loading, keyboard/touch |
| Catalogs / studio | ObstacleGalleryPage, BoardCatalogPage / #/obstacles, #/catalog, #/animations | Missing | Actual model preview, playback and responsive inspector |
| Privacy / terms | Public standalone /privacy, /terms | Missing | Review actual standalone documents without duplicating text |
| Not found | Error / wildcard route | Missing | Verify current routing and return-home interaction |

## Review workflow

Open the existing local Storybook at http://localhost:6006 using `./storybook.sh` from the checked-out branch. Start with Design System / Foundations, then Screens / Local entry; use the existing viewport toolbar and the new large desktop preset. Compare current production styling rather than approving a replacement theme from these baseline swatches. The home story uses the bundled English locale and records link destinations; it does not navigate away or contact an online service. Setup stories use the real MatchSetup component, showing the actual submitted configuration without starting a game. No changes to production code, rules, dependencies or existing story IDs.

Known differences to review: legacy Material UI Fab on Home, separate tropical setup surfaces, maritime HUD variables, global system typography and mixed home copy. Player colors remain authoritative. Do not equate color swatches with tested contrast. Existing online previews remain explicitly design-only. Full screen/component state inventory, visual review, accessibility checks and regression baselines are ongoing, not completed by this increment. Track delivery in #198 and reuse #129/#82/#138 and existing scoped issues.
