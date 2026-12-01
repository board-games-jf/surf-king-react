// Materialize only public counts for the existing Board's array-based display.
// These placeholders exist solely in the browser presentation, never on wire.
// The actual actor's cards and public rule inputs are sufficient for the shared
// R1 queries; the server's legalIntents remain the final command allowlist.
export function onlinePresentation(view) {
    const state = view?.state
    if (!state || view.stage !== 'gameplay') return state ?? null
    if (view.protocolVersion !== 1 || state.G?.ruleset !== 'R1' || !Array.isArray(view.legalIntents)) return null
    const { G, ctx } = state
    const players = Object.fromEntries(Object.entries(G.players).map(([id, player]) => {
        const { hand, handCount, ...publicPlayer } = player
        const own = String(id) === String(view.viewerSeat)
        if (!Number.isInteger(handCount) || handCount < 0 || handCount > 5 ||
            (own ? !Array.isArray(hand) || hand.length !== handCount : hand !== undefined)) throw new Error('Invalid scoped hand')
        return [id, { ...publicPlayer, cards: own ? hand : Array.from({ length: handCount }, () => ({ hidden: true })) }]
    }))
    if (!Number.isInteger(G.deckCount) || G.deckCount < 0 || G.deckCount > 100) throw new Error('Invalid public deck count')
    return { G: { ...G, players, deck: Array(G.deckCount).fill(null) }, ctx }
}

// This adapter consumes an already authorized projection; it never receives an
// engine client or decides legality. The gateway owns identity and command IDs.
export function createOnlineSession(source) {
    let view = source.getView()
    let presentation = onlinePresentation(view)
    let pending = false
    let error = null
    const listeners = new Set()
    let unsubscribe
    const notify = () => listeners.forEach(listener => listener())
    const matches = (a, b) => a && b && a.id === b.id && a.revision === b.revision && a.viewerSeat === b.viewerSeat
    return {
        getPresentation: () => presentation,
        getSnapshot: () => view,
        viewerSeat: () => view?.viewerSeat ?? null,
        subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener) },
        start: () => {
            if (unsubscribe) return
            unsubscribe = source.subscribe(next => {
                if (!next || (view && (next.id !== view.id || next.viewerSeat !== view.viewerSeat || next.revision < view.revision))) return
                // A poll of the same revision must not reset animation state or
                // invalidate an in-progress dice selection.
                if (!matches(view, next)) presentation = onlinePresentation(next)
                view = next
                notify()
            })
        },
        stop: () => { if (unsubscribe) unsubscribe(); unsubscribe = undefined },
        movesFor: (expected, _controllers, locked) => Object.fromEntries((expected?.moveNames || []).map(name => [name, (...args) => {
            if (locked || pending || !matches(view, expected) || !view.connected) return
            while (args.length && args[args.length - 1] === undefined) args.pop()
            if (Array.isArray(view.legalIntents) && !view.legalIntents.some(intent =>
                intent.type === name && JSON.stringify(intent.args) === JSON.stringify(args))) return
            pending = true
            error = null
            notify()
            Promise.resolve().then(() => source.submit({ expectedRevision: expected.revision, action: { type: name, args } }))
                .catch(reason => { error = reason })
                .finally(() => { pending = false; notify() })
        }])),
        isPending: () => pending,
        canAct: () => Boolean(view?.connected && !pending && view.moveNames?.length),
        getError: () => error,
    }
}
