# UX/UI coverage inventory — #198 / #129

Current direction: [UX/UI guidelines](../../docs/UX_UI.md), SK-DEC-109. Legacy stories are regression/comparison, not the target. Current design approval does not imply production adoption or full coverage.

| Surface | Real source | Current catalog | Remaining work |
| --- | --- | --- | --- |
| Brand, tokens, actions | Existing assets, shared preview, original player colors | Foundations / Visual direction; Components / Actions, Forms & Selection, Feedback, Surfaces & Overlays | Shared coastal primitives and native language picker now live under src; current candidates reuse them. Legacy screen adoption and rendered review pending |
| Cards | R1Card, r1CardArt, R1Hud.css | Components / Cards / Faces | Owner selected the native 48px bottom-energy layout; validate its adoption in the live recovery dock and catalog |
| Participant controller | PlayerControllerPicker | Components / Forms & Selection / Participant controller | Adopt shared direct-choice presentation |
| Home | HomePage | Screens / Home | Real environment gate, auth, persistence |
| Identity and profile | OnlineAuthRoute, OnlineEntry | Screens / Home; Journeys / Online entry (returning player) | Real adapter, errors, recovery |
| Setup | MatchSetup, PlayerControllerPicker, LocalSetupFrame | Screens / Online / Match setup; Screens / Local / Match setup | Current local setup uses shared coastal shell, choices and existing compact picker; recovery and setup localized. Preserve current local semantics; actual screenshot, all-locale and device review pending. Legacy setup remains comparison. |
| Lobby | PrivateRooms | Screens / Online / Private room | Real membership, invite, readiness, reconnect and start |
| Match, draft, renderer | LocalHistoryGame, SessionBoard, DraftBoard, Board | Gameplay / Match; Legacy / Gameplay / Match | Playable coastal HUD composition uses shared roster, round, medallion, inventory and action controls; feedback, camera, inspector, history and localization review remain pending; Gameplay / Result now reviews the existing MatchVictory with coastal actions and localized labels; detailed result redesign and actual visual approval remain pending |
| Personal identity | PersonalResources, PlayerControlDock, EnergyMeter | Components / Players / Player HUD; Components / Match / Surfboard HUD | Persistent shared SVG deck, overlapping centered medallion, restored stringer, explicit rail-safe content placement; recovery/combat/conquest in attached tray, dense/compact action row, shared combat-energy contrast and silhouette containment checks, real initial disclosure states; owner review pending |
| Energy | EnergyMeter, PlayerEnergy adapter | Components / Players / Energy | Verify shared meter in roster, personal resources, hex inspector, Drop In targets and combat; signed event deltas are not current capacity meters |
| Hand inspection/discard/turn/HUD | Actual shared game components | Components / Players / Player HUD; Gameplay / Match (shared live components); Legacy / Gameplay | Coastal round/roster/resource band, Components / Match / Surfboard HUD and Components / Cards / Inspection; action hierarchy and shared read-only panel candidate; playable-card details, discard, combat and feedback design/localization pending; Components / Match / Hex inspection covers shared contextual options and confirmation using real edition queries |
| Obstacles | ObstacleGalleryPage, live model factory | Assets & Studio / 3D library / Obstacles | Verify all models, controls and route migration |
| Surfboards, surfers, pose/hand rig | SurferStudioPage, ArtReviewPage | Assets & Studio / 3D library / Surfers, boards, poses and hands | Verify GLB, both hands, pose and persistence isolation; distinguish player customization |
| Full 3D board | BoardCatalogPage, Board3D | Assets & Studio / 3D library / Board catalog | Verify tool parity and route migration |
| Animation and effects | BoardCatalogPage animationStudio, VictoryStudio | Assets & Studio / 3D library / Animation studio and effects | Verify full playback library and route migration |
| Match status and utilities | MatchHud, RoundStatus, MatchUtilities, RulesPageContent | Components / Match / Status; Components / Match / Utilities; Screens / Rules | Shared guide and controls; complete rendered, locale and production adoption review |
| Legal and not found | Static legal routes, ErrorPage | Home links to drafts | Legal approval, localized document/error review |

Use the global Theme, Game mode and Board view controls rather than duplicate shared state stories; retain edition-specific scenarios only when a genuine rule difference exists. Review current stories in both themes and five languages across the supported viewport matrix. Keep old screens in Legacy until equivalent production migration and regression coverage. Technical tooling routes remain during parity review. Test story index/title consistency, keyboard/touch, translated text expansion, contrast, reduced motion, actual WebGL loading, state preservation, and no private data or real service calls. Current 3D stories reuse production tools rather than replicate their internals. No live match authority is proven by fixtures.

See [catalog](README.md) for folder ownership and run instructions; #198 tracks delivery, #129 tooling, #82 gameplay parity, #138 online and existing asset issues.

## Visual approval evidence

Responsive approval requires real rendering at both constrained and spacious sizes, in isolation and actual screen context. Check component-specific proportions, density/reflow, maximum useful size, localized readability, accessibility, board visibility and state preservation; the Surfboard HUD scale is not a universal UI scale (SK-DEC-114).

Use screenshots of the actual shared components, not generated concept images, to request implementation approval. Cite the commit and story, inspect the native-size rendering in relevant themes and contexts, and record any deviations explicitly. The `storybook-review` CI artifact includes focused `cards-energy-comparison-*` and `cards-recovery-live-dock-*` images at high device pixel density without changing CSS dimensions. Compare the rendered result to the approved direction; passing layout assertions does not prove visual equivalence. The owner selected the bottom energy position. It is the shared gameplay default; the former top layout remains only in the comparison story.
