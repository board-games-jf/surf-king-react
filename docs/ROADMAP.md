# Recovery Roadmap

**Status:** Proposed sequence; this is not a delivery commitment. Issues and PRs are the authoritative execution record.

| Phase | Outcome | Priority | Gate |
| --- | --- | --- | --- |
| 0. Governance | Approved `AGENTS.md` and initial truthful documentation | First | [Issue #3](https://github.com/board-games-jf/surf-king-react/issues/3), review and explicit merge approval |
| 1. Baseline health | Reproducible dependency installation, test suite and build evidence | High | Compatible isolated environment |
| 2. Gameplay validation | Compare rules against the canonical approved rulebook; create scoped issues | High | Verified rulebook and MVP criteria |
| 3. Architecture boundaries | Assess minimal rule-engine decoupling and network contracts | Medium | Tests protect existing behavior |
| 4. Hybrid 3D and view choice | Validate canonical 53-cell mapping; independently preview 3D scene; integrate 2D/3D selection | Medium | [Proposed map contract](MAP_RENDERING.md), baseline tests, rendering performance |
| 5. Multiplayer validation | Implement the approved Dynamic Random-only [online alpha direction](ONLINE_ARCHITECTURE.md) (#135, SK-DEC-098), starting by validating existing boardgame.io runtime and shared session, private identity/rooms, authority/privacy, persistence/reconnect and online bots in gated phases | Next candidate (owner requested design) | Design approval, technical evidence and individual implementation issues |
| 6. Hosted testing | Private friends playtest after security and recovery gates; use approved Render Free + Supabase Auth/PostgreSQL target (SK-DEC-097), subject to free limits and release gates | After multiplayer validation | Explicit infrastructure and deployment authorization |

No fixed dates are approved. Phases may be reordered according to test evidence and owner decisions.

Next online action: runtime feasibility spike following owner approval of the direction on 2026-11-30; no provisioning or network exposure before applicable gates. Local priorities and validation gaps remain in [HANDOFF.md](HANDOFF.md).
