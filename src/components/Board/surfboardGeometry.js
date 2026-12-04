// The original 360 × 128 surfboard template: preserve its curved tail,
// shoulders, tapered nose, double rail and center stringer. Only the straight
// span between the shoulders changes with the content.
export function surfboardGeometry(width, height) {
    const w = Math.max(width, 80), h = Math.max(height, 60)
    const sy = h / 128
    const sx = Math.min(sy, w / 240)
    const left = 120 * sx, right = w - 110 * sx
    const x = n => n <= 120 ? n * sx : n >= 250 ? w - (360 - n) * sx : left + (n - 120) / 130 * (right - left)
    const p = (a, b) => `${x(a)} ${b * sy}`
    return {
        width: w, height: h,
        outline: `M${p(24,10)} Q${p(68,3)} ${p(120,3)} L${p(250,3)} Q${p(318,3)} ${p(355,64)} Q${p(318,125)} ${p(250,125)} L${p(120,125)} Q${p(68,125)} ${p(24,118)} Q${p(0,64)} ${p(24,10)}Z`,
        rail: `M${p(28,15)} Q${p(72,8)} ${p(120,8)} L${p(250,8)} Q${p(313,8)} ${p(348,64)} Q${p(313,120)} ${p(250,120)} L${p(120,120)} Q${p(72,120)} ${p(28,113)} Q${p(7,64)} ${p(28,15)}Z`,
        stringer: `M${p(10,64)} H${x(350)}`,
    }
}

// All neighboring bands use the same curved boundary. Clamp the bend for
// narrow controls and leave the outer edges to the original rail clip.
export function surfboardBand(width, height, start, end) {
    const bend = Math.min(height * .24, 18)
    const a = Math.max(0, Math.min(width, start))
    const b = Math.max(a, Math.min(width, end))
    const curve = x => x === 0 || x === width ? x : x + bend
    return {
        path: `M${a} 0 H${b} Q${curve(b)} ${height / 2} ${b} ${height} H${a} Q${curve(a)} ${height / 2} ${a} 0Z`,
        seam: b === width ? null : `M${b} 0 Q${curve(b)} ${height / 2} ${b} ${height}`,
    }
}

// A slightly inset, rounded face follows the same direction of curvature
// as its rail band. Fit the original illustration without stretching it.
export function surfboardAttackFace(height, start, end) {
    const bend = Math.min(height * .24, 18)
    const inset = Math.min(height * .036, (end - start) * .06)
    const top = height * 8 / 128 + inset
    const bottom = height * 120 / 128 - inset
    const offset = 2 * bend * (top / height) * (1 - top / height)
    const left = start + offset + inset
    const right = end + offset - inset
    const round = Math.min(height * .065, (right - left) / 5)
    const mid = height / 2
    const sideBend = bend * ((bottom - top) / height) ** 2
    const path = `M${left+round} ${top} H${right-round} Q${right} ${top} ${right} ${top+round} Q${right+sideBend} ${mid} ${right} ${bottom-round} Q${right} ${bottom} ${right-round} ${bottom} H${left+round} Q${left} ${bottom} ${left} ${bottom-round} Q${left+sideBend} ${mid} ${left} ${top+round} Q${left} ${top} ${left+round} ${top}Z`
    const faceWidth = right - left + sideBend / 2
    const faceHeight = bottom - top
    // The source curl is right of center. Fit to the visible face (not the
    // full deck height), then center its focal mass as far as cover permits.
    const scale = Math.max(faceWidth / 498, faceHeight / 332)
    const width = 498 * scale, imageHeight = 332 * scale
    const x = Math.max(left + faceWidth - width, Math.min(left, left + faceWidth / 2 - width * .64))
    const y = top - (imageHeight - faceHeight) * .25
    return { path, left, top, faceWidth, faceHeight, x, y, width, height: imageHeight }
}
