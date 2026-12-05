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

// The approved painted tail is a 384 x 256 image. Preserve its aspect
// ratio and focal notch at every deck size; extend only the straight material.
export function surfboardTailArtwork(width, height) {
    const sx = Math.min(height / 128, width / 240)
    const imageHeight = height * 112 / 128
    return {
        x: 8 * sx, y: height * 8 / 128,
        width: imageHeight * 1.5, height: imageHeight,
        repeatWidth: imageHeight / 2,
    }
}

// Pixel-derived boundary of the warm wood on the approved 384 x 256 WebP.
// This mask separates the painted wood from the stationary turquoise pixels;
// it is not replacement artwork. Its open right edge follows the material.
export function surfboardTailWoodMask(art, bandEnd, deckHeight) {
    const scale = art.height / 256
    const right = Math.max(384, (bandEnd + Math.min(deckHeight * .36, 30) / 2 - art.x) / scale + 2)
    const edge = 'M199 11 L166 12 138 14 136 16 136 20 116 24 92 28 86 32 80 36 75 40 71 44 66 48 63 52 60 56 56 60 53 64 50 68 47 72 45 76 43 80 40 84 39 88 36 92 37 94 41 96 49 100 57 104 66 108 74 112 82 116 90 120 91 122 87 124 81 128 73 132 66 136 60 140 53 144 46 148 44 150 37 152 38 156 40 160 43 164 45 168 48 172 51 176 54 180 57 184 60 188 63 192 67 196 71 200 74 204 79 208 83 212 88 216 94 220 100 224 108 228 119 232 135 236 153 238 170 239'
    return { path: `${edge} H${right} V11Z`, transform: `translate(${art.x} ${art.y}) scale(${scale})` }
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
