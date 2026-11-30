// This adapter consumes an already authorized projection; it never receives an
// engine client or decides legality. The gateway owns identity and command IDs.
export function createOnlineSession(source) {
    let view = source.getView()
    let pending = false
    let error = null
    const listeners = new Set()
    let unsubscribe
    const notify = () => listeners.forEach(listener => listener())
    return {
        getPresentation: () => view?.state ?? null,
        getSnapshot: () => view,
        viewerSeat: () => view?.viewerSeat ?? null,
        subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener) },
        start: () => {
            if (unsubscribe) return
            unsubscribe = source.subscribe(next => {
                if (!next || (view && next.revision < view.revision)) return
                view = next
                notify()
            })
        },
        stop: () => { if (unsubscribe) unsubscribe(); unsubscribe = undefined },
        movesFor: (expected, _controllers, locked) => Object.fromEntries((expected?.moveNames || []).map(name => [name, (...args) => {
            if (locked || pending || view !== expected || !view.connected) return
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
