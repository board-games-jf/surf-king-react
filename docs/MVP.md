# Minimum Viable Product (MVP)

## Approval status

**Incomplete.** Product-owner confirmation of high-level direction does not yet define full acceptance criteria or explicit exclusions. Do not treat the candidates below as implementation authorization.

## Confirmed direction

- Internationalize all player-facing UX/UI from the outset in English, European Portuguese, Brazilian Portuguese, French and Spanish. Every new message requires all five locales; existing untranslated surfaces require migration and review. Preserve rules, identifiers and original assets across languages.

- Surf King is a turn-based board game with **53 logical hexagonal cells**.
- A **hybrid 3D board** is desired: clear hex boundaries with ocean, waves, and 3D characters.
- Players should be able to choose between 2D and 3D representations of the same match without restarting it.
- Dynamic Board, Fixed Board and Classic share the current gameplay experience, including applicable HUD, cards, targeting, history, replay and effect feedback. Editions differ in authoritative rules, not interface generation. Equivalent information and interactions must be available in both views; choreography may differ. Preserve each edition's mechanics. Delivery and full parity validation are tracked in [#82](https://github.com/board-games-jf/surf-king-react/issues/82).
- Initial deployment research prioritizes **free-tier-first** development and small-scale testing, subject to platform restrictions and verification.
- The official recovery repository is `board-games-jf/surf-king-react`.

## Candidate MVP capabilities — Proposed scope, not approved

| Capability | Existing evidence | Missing definition |
| --- | --- | --- |
| Local play | `src/pages/LocalPage/index.js` | Supported devices, play-flow criteria |
| Accurate rules engine | `src/game/SurfKingGame.js` | Canonical rulebook and disputed edge cases |
| Interactive hex board | `src/components/HexGrid/HexGrid.js` | Exact 53-cell mapping and labeling |
| Hybrid 3D scene | Not present | Camera, responsiveness, performance targets |
| Switchable 2D/3D views | Not present | View switching, accessibility and fallback acceptance criteria |
| Accounts, lobby, rooms, multiplayer | Server entry exists; Auth entry configurable in #158, multiplayer disabled | Owner direction: invisible invite-only friends rooms, host bot management and human-only host succession, solo online vs bots, mixed seats, Google/guest entry; future automatic Quick Play without public room browsing; approved alpha subset below; see [online architecture](ONLINE_ARCHITECTURE.md) (#135) |
| Cards, obstacles, attacks, victory | Game logic exists | Verified completeness and acceptance tests |

## Exclusions

**Not yet approved.** Expensive water physics, advanced chat and commercial release remain candidates for later prioritization. Local bots are approved as the playtest subset below.

## Acceptance criteria and definition of done

MVP acceptance criteria are **pending owner approval**. They should eventually specify supported player flows, platforms, rule references, game lifecycle, 53-cell interactions, and online recovery/persistence.

Engineering completion for individual Issues follows [AGENTS.md](../AGENTS.md). The MVP itself has no approved Definition of Done yet.

## Approved local adaptive playtest subset

The owner approved Duel (2 players, 22 active hexes), Competition (3 players on 22; 4–5 on 34), and Dominion (6–7 players, 50). Every beach retains one direct access after removing the penultimate row in new Dynamic matches (SK-DEC-099); older 23/37/53 snapshots retain their original topology. First active beach arrival, including Cyclone redirect, wins in every format; Dominion also ends after a fall leaves exactly one standing player. Unlimited Drop In remains, including after optional conquest swaps; normal movement and movement cards remain spent after the first swap (SK-DEC-074). Surf Current commits both required movement steps upon activation; no other gameplay actions are allowed until completion (SK-DEC-075). [Issue #66](https://github.com/board-games-jf/surf-king-react/issues/66) implements the separate selectable local trial; exact starts, shark locations, compensation and card ranges remain experimental. Acceptance for this subset requires both views to show only active hexes, authoritative legal targeting, correct immediate victory, reference R1/legacy regression protection and manual testing at each player count. This does not ratify the entire MVP or authorize release.

## Approved local bot playtest subset

The owner approved configurable Human/Easy/Medium/Hard controllers, a Human/Medium/Easy/Hard four-player example, parity with human legal actions across editions and views, and modular boundaries for a later authoritative online implementation. Acceptance includes repeated legal attacks, private hands, shared action feedback and history, and validation with real human play. See [#84](https://github.com/board-games-jf/surf-king-react/issues/84). Online product direction is approved separately below; external services and release are not authorized.

## Approved private online alpha subset (SK-DEC-089–092, SK-DEC-098)

One Play entry for unified private match setup (SK-DEC-107), Join game, Resume Game, and disabled Quick Play (Coming Soon). Configure Human or Easy/Medium/Hard bots per opponent, with All humans/All bots shortcuts and Hard default. Solo starts privately; human opponents require invite-only lobby and readiness. Host bot management and human-only host succession remain unchanged. Google and guest identity through Supabase Auth; first Google entry pre-fills the editable nickname from the Google display name and the initial avatar from the Google profile photo when available, preserving saved customization on subsequent sign-ins. Guests choose a nickname and start with a default avatar. Under SK-DEC-095, identity and profile can be enabled in explicitly configured environments independently of multiplayer; technical identifiers are not player-facing. Guest-to-Google linking is approved by SK-DEC-094 but gated for hosted use until provider collision/identity-preservation validation. Local play stays offline. Automatic recovery after refresh/accidental exit/network loss; same Google identity can resume on another device. Online play supports only Dynamic Board with Random starting positions, all its supported counts/formats (2–7), 2D/3D and Easy/Medium/Hard bots. Classic, Fixed Board and Strategic Draft remain local-only. Preserve every local edition and shared presentation; no rules changes. Acceptance requires authenticated seat isolation, private cards, durable recovery, server-side commands and bots, real multi-client/device tests and the phase gates in [ONLINE_ARCHITECTURE.md](ONLINE_ARCHITECTURE.md). Finished online matches never block fresh admission; authorized result/history inspection ends no later than 24 hours after completion, or earlier on final human departure (SK-DEC-101). In-progress matches do not expire under this policy. Explicit confirmed abandonment is the only active-match departure: Medium bot takeover preserves the seat when other humans remain; last human closes the match; the departing subject can start another match (SK-DEC-103). Public matchmaking implementation is deferred. This subset does not ratify the entire MVP or authorize provisioning, merge or release.
