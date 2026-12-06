import { DIE_RADIUS, DIE_BEVELS, dieLighting } from './diceTrayGeometry'

// Screen-space projection and choreography, independent of game RNG.
const PI = Math.PI
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
const lerp = (a, b, t) => a + (b - a) * t
export const TABLE_WIDTH = 600
export const TABLE_HEIGHT = 244
export const SETTLE_MS = 240
// Keep the complete confrontation inside the existing 1800 ms combat cue.
export const CONFRONT_MS = 1500

export function confrontationPose(pose, { side, index, pairCount, outcome, progress }) {
    if (!pairCount || index >= pairCount || ['unpaired','unknown'].includes(outcome)) return pose
    const t = clamp((progress - .18 - index * .68 / pairCount) / (.68 / pairCount))
    if (t <= 0) return pose
    // Each pair gets its own resting lane; unmatched dice retain the throw pose.
    const lane = (index - (pairCount - 1) / 2) * (4 * pose.half + 30)
    const impactX = lane + side * pose.half * 1.12
    const lost = side < 0 ? outcome === 'loss' : outcome === 'win'
    const finalX = lane + side * (pose.half * 1.38 + (lost ? 4 : 0))
    const approach = Math.min(1, (t / .45) ** 2)
    const settle = clamp((t - .45) / .55)
    const ease = 1 - (1 - settle) ** 3
    const recoil = Math.sin(Math.PI * settle) * (1 - settle)
    return { ...pose, x: lerp(lerp(pose.x, impactX, approach), finalX, ease) + side * recoil * (lost ? 20 : 6),
        z: lerp(pose.z, -100, approach), h: pose.h + (lost ? 9 : 2) * recoil }
}
export const DICE_FACES = [
    { normal: [0,1,0], u: [1,0,0], v: [0,0,1], pips: 1 },
    { normal: [0,-1,0], u: [1,0,0], v: [0,0,-1], pips: 6 },
    { normal: [0,0,1], u: [1,0,0], v: [0,-1,0], pips: 2 },
    { normal: [0,0,-1], u: [-1,0,0], v: [0,-1,0], pips: 5 },
    { normal: [1,0,0], u: [0,0,-1], v: [0,-1,0], pips: 3 },
    { normal: [-1,0,0], u: [0,0,1], v: [0,-1,0], pips: 4 },
]
const PIPS = [[], [[0,0]], [[-.46,-.46],[.46,.46]], [[-.46,-.46],[0,0],[.46,.46]],
    [[-.46,-.46],[.46,-.46],[-.46,.46],[.46,.46]],
    [[-.46,-.46],[.46,-.46],[0,0],[-.46,.46],[.46,.46]],
    [[-.46,-.55],[.46,-.55],[-.46,0],[.46,0],[-.46,.55],[.46,.55]]]
export function rotatePoint([x,y,z], [a,b,c]) {
    ;[x,y] = [x*Math.cos(c)-y*Math.sin(c), x*Math.sin(c)+y*Math.cos(c)]
    ;[y,z] = [y*Math.cos(a)-z*Math.sin(a), y*Math.sin(a)+z*Math.cos(a)]
    ;[x,z] = [x*Math.cos(b)+z*Math.sin(b), -x*Math.sin(b)+z*Math.cos(b)]
    return [x,y,z]
}
export function topOrientation(value, classic, yaw = 0) {
    const pips = classic ? value + 1 : value
    const turns = { 1: [0,0], 2: [-PI/2,0], 3: [0,PI/2], 4: [0,-PI/2], 5: [PI/2,0], 6: [PI,0] }
    const [a,c] = turns[pips] || turns[1]
    return [a,yaw,c]
}
function bounce(t) {
    const arc = [[0,.32,66], [.32,.57,30], [.57,.76,12], [.76,.9,4]].find(([a,b]) => t >= a && t < b)
    if (!arc) return 0
    const [a,b,h] = arc
    const u = (t-a)/(b-a)
    return 4*h*u*(1-u)
}
export function sampleTableDie({ side, index, count, many, value, classic, rolling, progress }) {
    const half = many ? 19 : 29
    const spacing = many ? 43 : 78
    const center = many ? 148 : 104
    const targetX = side*center + (index-(count-1)/2)*spacing
    const targetZ = index%2 ? 13 : -5
    const yaw = side*(.24 + index*.11)
    const rest = [.24, yaw, side*.18]
    const delay = index*.025+(side>0?.035:0)
    const t = rolling ? clamp((progress-delay)/(1-delay)) : 1
    const q = 1-(1-t)**2.25
    const launchX = clamp(targetX + side*(115-index*11), -248, 248)
    const x = lerp(launchX,targetX,q) + side*12*Math.sin(q*2*PI)*(1-q)
    const z = targetZ + 47*(1-q) - 19*Math.sin(q*PI)
    const h = bounce(t)
    const spin = (1-t)**1.55
    const angles = rolling ? [rest[0]+spin*PI*(4+index%2),rest[1]+side*spin*PI*(3+index%2),rest[2]+spin*PI*3] :
        topOrientation(value,classic,yaw).map((angle,i)=>lerp(rest[i],angle,1-(1-clamp(progress))**3))
    return { x,z,h,half,angles,visible: !rolling || progress >= delay }
}
const corners = [[-1,-1],[1,-1],[1,1],[-1,1]]
function project([x,y,z]) { return [TABLE_WIDTH/2+x, 176+z*.66-y*.76] }
const poly = points => points.map(p=>p.map(v=>v.toFixed(2)).join(',')).join(' ')
export function projectTableDie(pose, classic) {
    const { x,z,h,half,angles } = pose
    const rotate = p => rotatePoint(p,angles)
    // Keep the rounded body in contact with the same animated floor.
    const core = half*(1-DIE_RADIUS)
    const verts = []
    for(const a of [-core,core]) for(const b of [-core,core]) for(const c of [-core,core]) verts.push(rotate([a,b,c]))
    const y = h-Math.min(...verts.map(p=>p[1]))+half*DIE_RADIUS
    const screen = p => { const r=rotate(p); return project([r[0]+x,r[1]+y,r[2]+z]) }
    const visible = n => n[1]*.76+n[2]*.66
    const bevels = DIE_BEVELS.map(patch => {
        const n=rotate(patch.normal)
        return { visibility:visible(n), ...dieLighting(n),
            outline:poly(patch.vertices.map(p=>screen(p.map(v=>v*half)))) }
    }).filter(p=>p.visibility>1e-6)
    const faces = DICE_FACES.map((face,index)=>{
        const n=rotate(face.normal)
        const visibility=visible(n)
        const point=(u,v,offset=0)=>face.normal.map((f,i)=>f*(half+offset)+half*(face.u[i]*u+face.v[i]*v))
        const pips=classic?face.pips-1:face.pips
        const circle=(u,v,r)=>poly(Array.from({length:16},(_,i)=>screen(point(u+r*Math.cos(i*PI/8),v+r*Math.sin(i*PI/8),.12))))
        const dots=PIPS[pips].map(([u,v])=>({
            rim:circle(u,v,.169), well:circle(u,v,.132)
        }))
        return { index,visibility,...dieLighting(n),
            outline:poly(corners.map(([u,v])=>screen(point(u*(1-DIE_RADIUS),v*(1-DIE_RADIUS))))), dots }
    }).filter(f=>f.visibility>1e-6).sort((a,b)=>a.visibility-b.visibility)
    return { faces, bevels, shadow:project([x,0,z]), half, height:h, valuePoint:project([x,0,z+half*.7]) }
}
