import { initialState } from './gameFixtures'
import { getEditionHexInspection } from '../../../src/components/Board/editionHexInspection'

// Review-only public positions and obstacles. All option availability, costs,
// blocked reasons and combat estimates come from the production queries.
// These curated states are not authoritative match checkpoints.
export function hexInspectionFixture(edition, scenario) {
    const { G, ctx } = JSON.parse(JSON.stringify(initialState(edition, 3)))
    const classic = edition === 'classic'
    const actor = G.players[ctx.currentPlayer]
    const opponents = Object.values(G.players).filter(p => p.position !== actor.position)
    const place = (p, id) => {
        if (classic) {
            if (G.cells[p.cellPosition]?.player?.position === p.position) delete G.cells[p.cellPosition].player
            G.cells[id].player = p
        }
        p.cellPosition = id
    }
    G.turn = 2
    ctx.phase = 'phaseB'
    G.currentMove = classic ? 'maneuver' : 'use_card'
    actor.energy = 3
    if (classic) {
        place(actor, 15)
        place(opponents[0], 22)
        place(opponents[1], 40)
        delete G.cells[22].obstacle
        if (scenario === 'attack') {
            G.currentMove = 'drop_in'
            return { G, ctx, id: 22 }
        }
    }
    // Choose an empty reachable course cell from the real edition query.
    const ids = G.activeCellIds || G.cells.map((_, id) => id)
    const id = ids.find(id => id >= 7 && id < 49 &&
        !Object.values(G.players).some(p => p.cellPosition === id) &&
        getEditionHexInspection(G, ctx, id)?.options.some(o => o.kind === 'move'))
    if (id == null) throw new Error('Review fixture requires an eligible movement destination')
    delete G.cells[id].obstacle
    if (scenario === 'hazard' || scenario === 'mixed') G.cells[id].obstacle = { Name: 'Shark' }
    if (scenario === 'blocked') G.cells[id].obstacle = { Name: 'Stone' }
    if (scenario === 'mixed' || scenario === 'full' || scenario === 'protected') {
        place(opponents[0], id)
        if (scenario === 'full') place(opponents[1], id)
        if (scenario === 'protected') opponents[0].activeCard = [{ Name: 'Amulet' }]
    }
    return { G, ctx, id }
}
