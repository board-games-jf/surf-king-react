import { createOnlineSession } from './createOnlineSession'

test('online commands use only the authorized view and wait for an update', async () => {
    let publish
    let finish
    const initial = { revision: 1, viewerSeat: 1, connected: true, state: { G: {}, ctx: {} }, moveNames: ['pass'] }
    const source = { getView: () => initial, subscribe: fn => { publish = fn; return jest.fn() },
        submit: jest.fn(() => new Promise(resolve => { finish = resolve })) }
    const session = createOnlineSession(source)
    session.start()
    expect(session.viewerSeat()).toBe(1)
    const moves = session.movesFor(initial, null, false)
    moves.pass()
    moves.pass()
    await Promise.resolve()
    expect(source.submit).toHaveBeenCalledTimes(1)
    expect(source.submit).toHaveBeenCalledWith({ expectedRevision: 1, action: { type: 'pass', args: [] } })
    expect(session.getPresentation()).toBe(initial.state)
    publish({ ...initial, revision: 2 })
    finish()
    await new Promise(resolve => setTimeout(resolve, 0))
    moves.pass()
    expect(source.submit).toHaveBeenCalledTimes(1)
    publish({ ...initial, revision: 0 })
    expect(session.getSnapshot().revision).toBe(2)
    const disconnected = { ...initial, revision: 3, connected: false }
    publish(disconnected)
    session.movesFor(disconnected, null, false).pass()
    expect(source.submit).toHaveBeenCalledTimes(1)
    session.stop()
})

test('reports submission errors without retrying or changing the snapshot', async () => {
    const view = { revision: 4, viewerSeat: 0, connected: true, state: { G: {}, ctx: {} }, moveNames: ['pass'] }
    const failure = new Error('unavailable')
    const source = { getView: () => view, subscribe: () => () => {}, submit: jest.fn().mockRejectedValue(failure) }
    const session = createOnlineSession(source)
    session.start()
    session.movesFor(view, null, false).pass()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(session.isPending()).toBe(false)
    expect(session.getError()).toBe(failure)
    expect(session.getSnapshot()).toBe(view)
    expect(source.submit).toHaveBeenCalledTimes(1)
    session.stop()
})
