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
    const bend = Math.min(height * .36, 30)
    const a = Math.max(0, Math.min(width, start))
    const b = Math.max(a, Math.min(width, end))
    const curve = x => x === 0 || x === width ? x : x + bend
    return {
        path: `M${a} 0 H${b} Q${curve(b)} ${height / 2} ${b} ${height} H${a} Q${curve(a)} ${height / 2} ${a} 0Z`,
        seam: b === width ? null : `M${b} 0 Q${curve(b)} ${height / 2} ${b} ${height}`,
    }
}

// Keep the carved ivory insert independent of the outer rail and deck length.
export function surfboardTailFace(width, height, tailEnd) {
    const sx = Math.min(height / 128, width / 240, tailEnd / 120)
    const sy = height / 128
    const p = (x, y) => `${x * sx} ${y * sy}`
    const edge = `M${p(69,0)} C${p(51,17)} ${p(35,38)} ${p(29,55)} Q${p(43,59)} ${p(51,62)} Q${p(57,64)} ${p(51,66)} Q${p(43,69)} ${p(29,73)} C${p(35,90)} ${p(51,111)} ${p(69,128)}`
    return { edge, path: `${edge} H${width} V0Z`, tipX: 54 * sx, shoulderX: 29 * sx, centerY: height / 2 }
}

// A slightly inset, rounded face follows the same direction of curvature
// as its rail band. Fit the original illustration without stretching it.
export function surfboardAttackFace(height, start, end) {
    const bend = Math.min(height * .36, 30)
    const inset = Math.min(height * .012, (end - start) * .04)
    const top = height * 8 / 128 + inset
    const bottom = height * 120 / 128 - inset
    const offset = 2 * bend * (top / height) * (1 - top / height)
    const left = start + offset + inset
    const right = end + offset - inset
    const mid = height / 2
    // Exact subcurve of the rail seam between the face's top and bottom.
    // This leaves a constant horizontal inset instead of exposing wedges.
    const sideBend = bend * ((bottom - top) / height) ** 2
    const path = `M${left} ${top} H${right} Q${right+sideBend} ${mid} ${right} ${bottom} H${left} Q${left+sideBend} ${mid} ${left} ${top}Z`
    const faceWidth = right - left + sideBend / 2
    const faceHeight = bottom - top
    // The source curl is right of center. Fit to the visible face (not the
    // full deck height), then center its focal mass as far as cover permits.
    const scale = Math.max(faceWidth / 180, faceHeight / 120)
    const width = 180 * scale, imageHeight = 120 * scale
    const x = Math.max(left + faceWidth - width, Math.min(left, left + faceWidth / 2 - width * .56))
    const y = top - (imageHeight - faceHeight) * .4
    return { path, left, top, faceWidth, faceHeight, x, y, width, height: imageHeight }
}


// Expand the original silhouette symmetrically around its centerline so the
// point stays coincident with the main outline and the lower rim fits the SVG.
export function surfboardRimDepth(height) {
    const scaleY = 1.02
    return { scaleY, translateY: height * (1 - scaleY) / 2 }
}
