// Visual randomness only; independent of the game RNG.
export const MAX_FIREWORK_BURSTS = 5
export const FIREWORK_LIFETIME_MS = 1700

export function createFireworkBurst(id, color, random = Math.random) {
    const x = 20 + random() * 60
    const y = 18 + random() * 40
    const radius = 12 + random() * 11
    const phase = random() * Math.PI * 2
    const palette = [color, color, '#fff7db', '#ffdc85']
    const particles = Array.from({ length: 36 }, (_, index) => {
        const angle = phase + index * Math.PI * 2 / 36
        const distance = radius * (.55 + random() * .45)
        return {
            dx: Math.cos(angle) * distance,
            dy: Math.sin(angle) * distance,
            color: palette[index % palette.length],
            angle: angle * 180 / Math.PI + 90,
        }
    })
    return { id, x, y, particles }
}

export function appendFireworkBurst(bursts, burst) {
    return [...bursts, burst].slice(-MAX_FIREWORK_BURSTS)
}
