# Surf King — UX/UI direction and review contract

**Authority:** [SK-DEC-087, SK-DEC-104 and SK-DEC-105](DECISIONS.md), [MVP](MVP.md), [online architecture](ONLINE_ARCHITECTURE.md), [Epic #198](https://github.com/board-games-jf/surf-king-react/issues/198). This guide translates the owner's approved direction into practical design rules. It does not change gameplay, identity or authorization contracts.

## 1. Design north star

Opening Surf King should feel like arriving at a peaceful tropical beach, not visiting a website or filling in a form. Modern, clean, harmonious, airy and alive. The visual experience is inviting before a match and clear during competition. Rich game art provides energy; the interface provides order.

- Preserve the Surf King name, original crown-and-wave brand in `src/assets/cards/r1/cardback.webp`, original card art, player identity colors from `src/constants/playerBoardColors`, game rules and existing supported features. Do not invent a replacement brand.
- Take atmospheric inspiration from the layered landscape and calm motion of Alto's Odyssey, not its assets or visual identity. Use original Surf King artwork and original scenery.
- Use vivid coastal colors deliberately: sky, turquoise ocean, foam, warm sand, sunny accents and occasional coral. Avoid generic corporate dashboards, sterile forms, heavy metallic controls, excessive ornaments and competing saturated surfaces.
- Use the same design language end to end. A new screen is not an excuse to introduce another visual system.

## 2. Shared foundations

Use semantic tokens for canvas, surface, raised surface, text, muted text, action/action text, selection, focus, danger, border, elevation, spacing, shape and motion. Light is luminous and tropical; Dark is a calm dusk/ocean counterpart, not a separate design. Theme changes must not recolor the original logo, cards or player identity palette. Do not use a player's assigned color as a generic action state.

The reference implementation is [coastalDirection.css](../tools/storybook/preview/coastalDirection.css), with `--sk-next-*` tokens, and [beachAmbient.css](../tools/storybook/preview/beachAmbient.css), with `--beach-*` tokens. These files are the current candidate values, not yet production contracts. Do not duplicate literal color values in new screens; extract shared tokens during adoption. Use expressive readable headings, quiet body text, solid action colors, subtle depth and generous but useful spacing.

Use a consistent primary/secondary/quiet/destructive action hierarchy, accessible icon labels, selected/disabled/loading/error/empty states, and clear focus. Keep touch targets comfortable (target 44 CSS px). On compact screens, use recognizable icons alone for familiar auxiliary controls such as Light/Dark, retaining translated accessible names, titles, selected states and adequate hit areas. Keep text for primary actions or ambiguous icons. The Home scenery toggle uses a single Play/Pause icon at every size, with a localized action label; do not add persistent explanatory text. Reuse shared icons and disclosure shapes. Never rely on color alone for meaning. Prefer fluid layouts and meaningful space use over fixed desktop dimensions, oversized cards, or hidden controls. Validate contrast rather than assume it. Test keyboard, touch and reduced motion.

### Internationalization from day one

Five required locales: English (en), Portuguese (Portugal, pt-PT), Portuguese (Brazil, pt-BR), French (fr), Spanish (es). Use the existing react-intl-universal catalogs under public/locales; retain legacy ptBR filename compatibility until migration. New player-visible strings, accessibility labels, feedback, errors, rule explanations and legal information require locale keys and all five translations in the same change. Never derive rule IDs, card IDs, state, commands or authorization from translated labels. Use interpolated messages, locale-aware pluralization, numbers/dates and layout expansion; keep names and original artwork unchanged. Provide a compact language selector with a regional flag and trailing chevron, full language autonyms in the accessible menu, and no changing trigger width. Flags are regional cues, not the sole language labels. Preserve state when switching. Allow longer translations to wrap, let controls and panels grow vertically, use shrinkable grid/flex tracks and avoid fixed heights, ellipses, horizontal clipping or locale-specific component copies. Check actual translated strings plus deliberately expanded text during review; inspect controls and content, not only page overflow. Production must persist preference and choose a supported browser locale or English fallback; verify independently of authentication. Storybook must review every locale in both themes and small viewports. No language-specific duplicated components. Legacy untranslated surfaces and legal drafts remain tracked migration gaps, not completed localization.

## 3. Home and ambient scene — owner-approved direction

The approved visual reference is Storybook **Screens / Home / Public home** and the related Development home, Online identity and Returning player stories. Keep the whole-screen coastal landscape and readable, quiet foreground controls. Use the original logo and two decorative card images in a compact shared Brand beside the Surf King name in the header, without card captions or a separate hero-art column. Give the available space to the current player task. Do not regress to a boxed static landing page or generic login form.

- Sky, sun, distant islands, ocean, warm sand, soft lighting and subtle static grain establish depth. Light = tropical day; Dark = tropical dusk.
- Shoreline foam advances and recedes slowly; independent water ripples add life. Avoid rigid bands, harsh edges and conspicuous repetitive motion.
- Birds follow slow continuous randomized cubic curves, including broad turns that reverse horizontal direction, with varied altitude, gentle banking, articulated wing beats and long glides. Use arc-length motion with conservative speeds and at least 120 seconds per complete flight, not short straight traversals or separate horizontal/vertical keyframes. New flights vary and wait offscreen. Pause and reduced motion affect all decorative motion; unsupported motion-path browsers retain static positions. Exact speed and appearance remain subject to visual review.
- Animation is decorative and never affects rules, input, auth or RNG for a match. Keep a pause/resume control; respect `prefers-reduced-motion`. Keep controls legible and usable on small and short screens. Preserve calm rather than increasing motion for its own sake.
- Legal footer: discreet centered Privacy Policy and Terms of Service links on the landscape, no duplicate branding, large footer panel or fictitious social links. Preserve real legal routes and notices. The current legal documents still require operator review.
- Keep player-facing copy concise. Storybook explanations, fixture status, debug data and implementation notes belong in story documentation/Controls, not the player screen. Component/foundation reference stories may describe their examples. Actual safety, recovery, consent, error and legal information must remain visible when relevant.

[BeachAmbient.jsx](../tools/storybook/preview/BeachAmbient.jsx) is the current decorative implementation. The scene uses SVG/CSS, not painted or video assets. The owner accepted the direction and the bird/landscape refinement; exact values and future screens still require review.

## 4. Player journey and environment

Public production play is online only. Local play belongs to the locally running development application. Keep local modes intact for development, but enforce the production boundary at routes/service configuration as well as navigation. Do not assume a hidden button is a security or environment gate. The public availability of non-play developer tools is not decided by this guide.

Avoid redundant screens, forced cosmetic editing and unnecessary choices. Show the next relevant action where the player already is.

| Situation | Intended experience |
| --- | --- |
| Signed out | Google and Guest directly on Home, without an extra Play Online screen. |
| Guest | Reveal nickname inline; explain retained browser session and inability to recover by nickname; continue after successful verified entry. |
| Google | Real OAuth consent/callback; use saved profile or valid provider defaults; show required missing fields or save errors only when necessary. |
| Signed in | One Play entry, Join game, Resume when available; Quick Play remains disabled/Coming soon. |
| Existing session/match | Restore session and prioritize recovery/Resume without asking for sign-in again unnecessarily. |
| Profile | Edit nickname/avatar on demand; keep saved preferences and Guest sign-out warning. |

The Home stories currently simulate a successful identity and profile save; play choices are local selection states, not actual room/match entry. Before production enablement, reuse the real adapter and preserve verified subject, profile persistence, membership/invite authorization, private information, pending/error/reconnect states and hosted Guest-to-Google linking gate. See the online architecture. Do not remove essential validation to reduce clicks.

### Unified online setup (SK-DEC-107)

Use a single Play button instead of separate Friends/Bots menus. Preserve Join game for an invitation and prioritize Resume for an existing match. One participant setup supports 2–7 players, host always Human, each opponent Human or Easy/Medium/Hard bot. Default new bots to Hard. All bots preserves customized bot difficulty and converts Human opponent draft slots to Hard; All humans converts opponent draft slots to Human. Only change unoccupied draft slots, never an admitted human. Reuse PlayerControllerPicker and its controlled ControllerCarousel variant: keep all direct choices Human, Easy, Medium, Hard accessible in a stable order at every width (three choices for bots-only). Owner-approved option B uses taller cards with prominent controller icons, bold localized labels and a separate one/two/three-bar difficulty indicator. When space decreases, compact the same cards to recognizable icons and strength bars; keep a visible localized selected-value summary and full translated accessible option names. Use four columns when they fit, two columns when narrow, and one only at extreme widths. Never hide choices, page or cycle them, or combine selection and navigation in the same click. Clicking an option selects exactly that option; clicking an already selected option never emits a command, changes state or resets lobby readiness. Retain the same DOM options and focus through resize. Measure available container width rather than device or viewport categories. Resizing must never change selection, emit commands or truncate essential labels. Keep localized labels, accessible destination labels, selected states and 44px touch targets. Use responsive participant grids in setup and lobby, with multiple seats per row whenever their own container can accommodate legible cards. Widen active task panels on large screens instead of retaining a narrow centered column. Review the minimum seat width and card height visually; the current candidate uses 340px seat tracks, 110px full cards, 64px compact cards, full labels from 460px and four compact columns from 204px for four choices. Below that, two columns from 100px and one column only at extreme widths. These are reviewable implementation thresholds, not universal design tokens. Prefer responsive density and wrapping over hiding short finite-choice sets or overloading a selection click. Check every locale in both themes and narrow portrait, short landscape, tablet and desktop. The same carousel must be used for editable lobby seats; locked or occupied human seats cannot be edited. Keep stable IDs, original player colors and existing presets. If all opponents are bots, emit the existing createSolo setup; otherwise create a private invite-only room and require normal readiness. No public room discovery or new matchmaking. Medium takeover after explicit abandonment remains unchanged. The Storybook candidate emits scenario actions only; production auth, invitation, admission and start commands are not connected.

### Private lobby review candidate

Use the same participant colors, ControllerCarousel, controller iconography, semantic tokens and Action hierarchy as setup. Avoid repeating a seat name and status or occupying an extra decorative artwork column. Prefer a compact roster to a wide desktop-only table. Show each seat's controller, name, occupancy, readiness and host/viewer distinction; do not identify players by color alone. Invite controls belong to the host; guests do not receive the invitation credential. Use the existing room projection and commands (room ID and revision) rather than inventing game authorization. Only host-managed bot or open seats can change controller; changing a controller resets human readiness. A human toggles only their own readiness. The start action is host-only and enabled only by the server-provided canStart projection when connected and not busy. Reconnect locks mutations; refresh and explicit lobby leave remain available as appropriate. Reuse the same lobby for rematch. Storybook's Screens / Online / Private room uses non-live scenario projections and an intentionally invalid sample invitation; no real room or match exists. This layout is a review candidate, not an approved change to server contracts.

## 5. End-to-end adoption

Storybook first: review complete player journeys and normal/edge states using actual assets and real shared components wherever available. Use injected fixtures for external service boundaries. The owner-approved current Storybook is the design reference. Superseded production appearance and earlier screen/flow stories belong under Legacy, for comparison and regression only. Original game rules, card assets, R1Card and player colors remain current. Keep diagnostic demos separate from player screens.

Incremental sequence: shared foundations/primitives; online entry and setup; private room/lobby/invite/recovery; complete match HUD/actions/cards/board/camera/feedback/history/results; local setup/draft; creator, galleries and Animation Studio; public legal and error routes. Coordinate with existing issues rather than creating duplicate tasks. The delivery sequence and acceptance matrix live in Epic #198 and [DESIGN_REVIEW.md](../tools/storybook/DESIGN_REVIEW.md).

After visual acceptance, migrate reusable components/styles into production and make Storybook consume the same implementations. Avoid a permanent second UI system. Preserve shared behavior for Classic, Fixed, Dynamic Random and Strategic Draft, 2D/3D where applicable, supported 2–7 players and bot configurations. Online remains Dynamic Random only; existing draft setup stays 2D. No game-rule changes.

### Mandatory component reuse contract

For every new screen or UX change:

1. Inspect the existing production source, stories and [coverage inventory](../tools/storybook/DESIGN_REVIEW.md). Identify the applicable component, tokens and states before writing code.
2. Reuse the existing implementation when suitable; extend its variants or compose it with other primitives when needed. Create a new primitive only for a genuinely distinct responsibility and explain why existing components cannot cover it.
3. Keep theme tokens, accessibility, interaction feedback and responsive behavior centralized. Do not copy component markup, CSS or gameplay logic into a page, story, renderer or edition. Do not add a separate light/dark implementation.
4. Review the component in Storybook with relevant states, then adopt the approved implementation in production. Inject service fixtures at the boundary, never replace shared UI or authoritative rules with duplicate story implementations.
5. Update the existing catalog/coverage entry and relevant tests. In the PR, list what was reused, extended or introduced, any migration/duplication debt and its removal path, and the affected screen/theme/edition coverage.

Temporary isolated design candidates are allowed only while reviewing or migrating a redesign; they must not become a permanent parallel UI. Do not delete the working production version until its replacement has been validated. If an exception is necessary, record its rationale, scope and removal criteria in the relevant issue/PR and obtain approval for a departure from the accepted design direction.

The candidate is split into reusable CoastalComponents (Brand, Mark, Action, HeaderAction, Panel, Seat, Shell), CoastalHome, OnlineJourney, OnlineMatchSetup and PrivateLobby. Stories compose these modules, not screen copies. ControllerCarousel lives with the existing production PlayerControllerPicker; the legacy popover remains until approved production migration. Keep this isolation temporary; the approved components must become the shared production and Storybook implementation.

### Catalog structure and preserved assets (SK-DEC-109)

Use the canonical [Storybook catalog](../tools/storybook/README.md) and its coverage map. Foundations define tokens and identity; Components are independently reviewable; Patterns compose components; Screens show individual product contexts; Journeys connect contexts; Gameplay covers real rules and renderer parity; Assets & Studio is the development-only home for real 3D models, board tools, poses, hands, effects and playback. Legacy is visibly separate and never the visual source of truth. Do not populate unused groups with placeholders.

Cards are not redesigned or relegated to Legacy. Preserve the existing R1Card implementation, original art, functional colors, title/frame structure and full-face aspect ratio **5:7** (width:height), including responsive hand sizes, as already accepted in SK-DEC-045/050/057. Thumbnails retain their existing distinct purpose. The R1 catalog groups all original faces by existing functional presentation tones and keeps neutral read-only faces separate from interaction examples. Show available, selected, hover/focus, inspectable unavailable, new and new/unavailable combinations using the real shared indicators; the used-card check remains a hand-control status, not a face badge. Do not distort artwork or duplicate the card component. Localize labels separately from stable card identifiers, maintaining legibility.

The 3D library mounts the existing obstacle gallery, surfer/board/pose/hand editor, board catalog and Animation Studio; it does not recreate geometry. Preview appearance storage is in-memory. Technical inspection routes should be migrated out of the application after browser parity and dependencies are verified; preserve any real player-facing customization. Existing routes are retained during migration. The current tool styling is inherited from the real tools and is not necessarily the new player-facing theme.

## 6. Review checklist

- Does the screen feel like the same calm, lively, contemporary Surf King game in both themes? Are logo, cards and player colors unchanged?
- Is there a clear next action, minimal necessary copy and no redundant steps? Are real errors, confirmations and recovery warnings present?
- Does the PR identify reused/extended/new components and justify any new primitive? Are common controls, semantic tokens and interaction states reused without parallel implementations? Does the design work at 320px, typical phone, short portrait, landscape, tablet and desktop?
- Are focus, keyboard, touch, accessible names, contrast, reduced motion and pause behavior validated?
- Are real rules, privacy, authorization and environment boundaries intact? Are fixture limitations documented outside the player canvas?
- Is there actual test/build/browser evidence, and separate owner visual acceptance? Is the next action recorded in HANDOFF?

## 7. Current implementation boundary

PR [#199](https://github.com/board-games-jf/surf-king-react/pull/199) contains the owner-reviewed visual direction, still on a development branch. The foundations and component toolkit are the current approved design reference, pending production adoption and regression validation. Auth, profile, play choices and developer destinations are incomplete story scenarios. Legal links open existing draft documents. No production adoption, merge or deployment has been authorized by this guide. Browser checks exist but exact-head results remain unverified. Consult the current PR and HANDOFF before continuing; do not treat approved visual direction as a completed release.
