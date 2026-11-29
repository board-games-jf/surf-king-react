import { appendFireworkBurst, createFireworkBurst, MAX_FIREWORK_BURSTS } from './victoryFireworkParticles'

test('visual burst geometry is bounded and uses the winner palette', () => {
    const burst = createFireworkBurst(3, '#38b4ae', () => .5)
    expect(burst).toMatchObject({ id: 3, x: 50, y: 38 })
    expect(burst.particles).toHaveLength(36)
    expect(burst.particles.some(particle => particle.color === '#38b4ae')).toBe(true)
    burst.particles.forEach(particle => expect(Math.hypot(particle.dx, particle.dy)).toBeLessThanOrEqual(23))
    let queue = []
    for (let id = 0; id < 30; id++) queue = appendFireworkBurst(queue, { id })
    expect(queue.map(item => item.id)).toEqual([25, 26, 27, 28, 29])
    expect(queue).toHaveLength(MAX_FIREWORK_BURSTS)
})
