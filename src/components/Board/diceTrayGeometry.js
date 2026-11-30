// A rounded cube is the Minkowski sum of an inner cube and a sphere.
// Cache the unit mesh; only projection and lighting change during a throw.
export const DIE_RADIUS = .16
const CORE = 1 - DIE_RADIUS
const SEGMENTS = 3
const signs = [-1, 1]
const axes = [0, 1, 2]
const normalize = p => {
    const length = Math.hypot(...p)
    return p.map(v => v / length)
}
const average = points => normalize(axes.map(i => points.reduce((sum,p) => sum+p[i],0)))
function arc(a,b,sa,sb) {
    return Array.from({length: SEGMENTS+1},(_,i) => {
        const angle = Math.PI*i/(2*SEGMENTS)
        const n = [0,0,0]
        n[a] = sa*Math.cos(angle)
        n[b] = sb*Math.sin(angle)
        return n
    })
}
function buildBevels() {
    const patches = []
    for (const axis of axes) {
        const [a,b] = axes.filter(i => i !== axis)
        for (const sa of signs) for (const sb of signs) {
            const normals = arc(a,b,sa,sb)
            const vertex = (n,end) => axes.map(i => i===axis ? end*CORE : CORE*(i===a?sa:sb)+DIE_RADIUS*n[i])
            for (let i=0;i<SEGMENTS;i++) {
                const n=normals[i], next=normals[i+1]
                patches.push({normal:average([n,next]),vertices:[vertex(n,-1),vertex(next,-1),vertex(next,1),vertex(n,1)]})
            }
        }
    }
    for (const x of signs) for (const y of signs) for (const z of signs) {
        const s=[x,y,z]
        const center=normalize(s)
        const rim=[...arc(0,1,x,y).slice(0,-1),...arc(1,2,y,z).slice(0,-1),...arc(2,0,z,x).slice(0,-1)]
        const vertex=n=>n.map((v,i)=>CORE*s[i]+DIE_RADIUS*v)
        for(let i=0;i<rim.length;i++) {
            const a=rim[i],b=rim[(i+1)%rim.length]
            patches.push({normal:average([center,a,b]),vertices:[vertex(center),vertex(a),vertex(b)]})
        }
    }
    return patches
}
export const DIE_BEVELS = buildBevels()

// Broad diffuse light and restrained upper-left specular reflection.
export function dieLighting([x,y,z]) {
    const diffuse=Math.max(0, -.38*x+.79*y+.48*z)
    const specular=Math.max(0, -.21*x+.91*y+.36*z)**9
    return { shade:.43+.48*diffuse, shine:.05+.25*specular }
}
