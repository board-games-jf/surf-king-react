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
