# Phase A — Stock runtime feasibility (#137)

**Status: source findings; first real-network characterization tests added, execution pending. Not an online implementation or a runtime selection.** Baseline main `6b851f5`; approved SK-DEC-089–092 and [online architecture](ONLINE_ARCHITECTURE.md).

## Locked dependencies and current boundary

- `boardgame.io` 0.49.12; `koa` 2.13.4; `koa-body` 5.0.0; `koa-socket-2` 2.0.0 (Socket.IO 3.1.2); direct Socket.IO and client 4.5.2; Engine.IO 4.1.2 and 6.2.0. Versions from repository yarn.lock, not latest releases. Node 20 is the existing CI target; runtime compatibility still needs an actual locked install/test. Legacy `node -r esm` startup has not been validated. Server registers Classic only; online route disabled. Existing edition adapter resolves all four definitions.
- Security: locked Koa is in the affected 2.x range of [GHSA-593f-38f6-jp5m / CVE-2025-25200](https://github.com/advisories/GHSA-593f-38f6-jp5m) (fixed in 2.15.4 for that advisory). No public endpoint. A full locked dependency audit and remediation review remain required; this is not an exhaustive audit. No dependency upgrade in this spike.

## Verified upstream source at the locked version

| Boundary | Finding | Implication |
| --- | --- | --- |
| [Server](https://github.com/boardgameio/boardgame.io/blob/v0.49.12/src/server/index.ts) / [auth](https://github.com/boardgameio/boardgame.io/blob/v0.49.12/src/server/auth.ts) | Custom credential generation/verification, storage and transport hooks; default auth permits matches without seat credentials. | Test lobby credentials are not stable user identity; all production paths need explicit authorization. |
| [Game config](https://github.com/boardgameio/boardgame.io/blob/v0.49.12/src/core/game.ts) / [filter](https://github.com/boardgameio/boardgame.io/blob/v0.49.12/src/master/filter-player-view.ts) | Default playerView returns G unchanged; current definitions supply no playerView. Filter projects current state, but forwards initialState unchanged; log redaction depends on move flags. Classic cells can contain full nested player objects. | Raw deck/hands, initial RNG state and private move args may cross the wire; superficial filtering of players alone cannot satisfy the contract. |
| [Master](https://github.com/boardgameio/boardgame.io/blob/v0.49.12/src/master/master.ts) | Stock sync allows null/undefined playerID and can create matches on demand; update checks credentials for its separate playerID argument, then dispatches the action payload. Checks active player and engine state ID. Publishes before storage writes; state/log and metadata are separate operations. | Must verify actor binding and block unapproved entry points. Stale state ID is not a durable command receipt. Stock broadcast order does not meet the approved commit-before-publish contract. |
| [Socket transport](https://github.com/boardgameio/boardgame.io/blob/v0.49.12/src/server/transport/socketio.ts) / [in-memory DB](https://github.com/boardgameio/boardgame.io/blob/v0.49.12/src/server/db/inmemory.ts) | Per-match process queue and pub/sub; in-memory state/log/metadata maps. | No restart durability, distributed coordination or atomic receipt guarantee. |

Classic uses `randomFor(ctx)` for game-path random choices when the plugin is present; standalone helpers retain Math.random defaults. R1 uses the plugin directly. Existing history test demonstrates local R1 replay intent, not network or durable restoration. Audit every Classic path and prove serialization/restore under actual dependency execution, including a random-consuming action and failure/restart.

## First experiment and evidence status

Run `CI=true npm test -- --watchAll=false --runInBand src/server/onlineRuntimeSpike.test.js` after locked install. The suite uses a real in-process HTTP/Socket.IO server bound only to 127.0.0.1 on an ephemeral port, isolated InMemory DB, two independent sockets and synthetic lobby credentials per edition. It checks same-process synchronization, wrong seat credentials, wrong revision, unknown move, duplicate replay, reconnect, and **characterizes known unsafe stock packets** (opponent hand/deck, initial RNG/deck, spectator sync). A passing leak assertion is a reproduced blocker, not an acceptance pass. No production route, auth provider, rule, renderer or engine duplicate introduced. The existing read-only CI runs all Jest, strict build and browser smoke; this test is not a browser or separate-process restart test.

Actual execution: pending. Local checkout failed to resolve github.com; Yarn absent. No Jest/build or integration result claimed. All four definitions are covered by test cases, not yet validated. Existing #82/#84/#108/#109/#126 remain separate; local parity regression and browser matrix need CI evidence.

## Remaining Phase A work / proposal for review

Retain the existing engine as candidate; do not expose the unmodified stock lobby, sync, event, chat or update channels. Investigate a minimal single-authority adapter over the same reducer/engine with verified actor binding, explicit versioned commands, projection allowlists for every envelope, and transaction covering state + public events + receipts before publication. This is a feasibility recommendation, not an accepted transport or storage decision. Demonstrate illegal arguments, spoofed payload actor, retries/conflicts, unauthenticated subscriptions and raw log/alias privacy; prove RNG-equivalent persisted restoration and commit-before-ack failure in a real restart-capable experiment. Compare an alternate runtime only if evidence shows the existing engine cannot meet the contract. Keep Phase A open; no next phase, provisioning, merge or deployment.
