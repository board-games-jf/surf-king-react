// A transport can execute this same command locally or on an authoritative server.
// Never dispatch a command calculated for a stale snapshot, including a history fork.
export function dispatchBotCommand(client, expected, command) {
    if (!command || client.store.getState() !== expected || expected.ctx.gameover || expected.G.winner != null) return false
    const move = client.moves[command.move]
    if (typeof move !== 'function') return false
    move(...command.args)
    return client.store.getState()._stateID !== expected._stateID
}
