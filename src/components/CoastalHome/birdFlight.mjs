// Normalized sky coordinates. Decorative RNG only, injectable for deterministic tests.
export function createBirdFlight(index, first = false, random = Math.random) {
    const range = (min, max) => min + random() * (max - min)
    const direction = (first ? index % 2 === 0 : random() < .5) ? 1 : -1
    const returning = first ? index >= 2 : random() < .45
    const y = range(.13, .22)
    const rise = range(.045, .075)
    const dip = range(.035, .065)
    const turn = range(.52, .78)
    const route = returning
        ? [[-.08,y],[range(.14,.23),y-rise*.4],[turn-.12,y-rise],[turn,y+.015],[turn-.12,y+dip],[range(.15,.28),y+dip*.7],[-.08,y+.02]]
        : [[-.08,y],[range(.12,.22),y-rise*.5],[range(.32,.43),y-rise],[range(.52,.63),y+dip],[range(.76,.87),y-rise*.35],[1.08,y+range(-.025,.025)]]
    const points = route.map(([x, altitude]) => [direction === 1 ? x : 1-x, altitude])
    // Shared tangents convert the waypoints into a C1-continuous cubic path.
    const segments = points.slice(1).map((end, i) => {
        const start = points[i]
        const before = points[Math.max(0,i-1)]
        const after = points[Math.min(points.length-1,i+2)]
        return {
            start,
            c1: start.map((v,k) => v + (end[k]-before[k])/6),
            c2: end.map((v,k) => v - (after[k]-start[k])/6),
            end,
        }
    })
    // Conservative control-polygon length; account for tall/narrow displays.
    const length = segments.reduce((sum, { start,c1,c2,end }) => {
        const distance = (a,b) => Math.hypot(b[0]-a[0], 2.5*(b[1]-a[1]))
        return sum + distance(start,c1) + distance(c1,c2) + distance(c2,end)
    },0)
    const duration = Math.max(120, length / range(.0065,.009))
    return { segments, direction, returning, duration,
        delay: first ? -duration*range(.19,.48) : range(8,22),
        size: range(15,24), wing: range(8,13), wingDelay: -range(0,7),
        bank: range(3,6), bankDuration: range(15,24) }
}
export function birdFlightPath(segments,width,height) {
    const point = ([x,y]) => (x*width).toFixed(2) + ' ' + (y*height).toFixed(2)
    return 'M ' + point(segments[0].start) + ' ' + segments.map(({c1,c2,end}) =>
        'C ' + point(c1) + ' ' + point(c2) + ' ' + point(end)).join(' ')
}
