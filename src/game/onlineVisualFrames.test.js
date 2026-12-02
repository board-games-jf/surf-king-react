import { selectOnlineVisualFrames } from './onlineVisualFrames'

const frame = (fromRevision, revision) => ({ fromRevision, revision, visual: { ruleset: 'R1' } })
test('selects only uninterrupted missing actions using explicit predecessor revisions', () => {
    const frames = [frame(0, 2), frame(2, 5), frame(5, 6), frame(6, 9)]
    expect(selectOnlineVisualFrames(frames, 2, 9)).toEqual(frames.slice(1))
    expect(selectOnlineVisualFrames(frames, 9, 9)).toEqual([])
    expect(selectOnlineVisualFrames(frames, 3, 9)).toBeNull()
    expect(selectOnlineVisualFrames(frames.filter((_, i) => i !== 2), 2, 9)).toBeNull()
    expect(selectOnlineVisualFrames(frames, 0, 10)).toBeNull()
    expect(selectOnlineVisualFrames(frames, 9, 6)).toBeNull()
    expect(selectOnlineVisualFrames([frames[1], frames[1]], 2, 5)).toBeNull()
    expect(selectOnlineVisualFrames(undefined, 0, 9)).toBeNull()
})
