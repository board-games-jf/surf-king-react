import * as THREE from 'three'
import layoutManifest from '../../layout/board-layout.json'
import { HEX_STATUS_COLORS, HEX_HAZARD_GLYPHS, sampleHexDanger } from '../../contract/hexStatus'
import { getTargetHighlightStyle, getTargetBlockStyle, TARGET_BLOCK_SYMBOL_PATHS, getMixedTargetBorderPaths, getHexHoverColors, stepHexHover, HEX_SELECTION_COLOR, TARGET_HIGHLIGHT_STYLES, getHexTargetSegments, stepHexTarget, HEX_SELECTION_RIPPLE_SECONDS } from '../../contract/targetHighlight'

// Small, shared, camera-facing icon texture, independent of DOM/canvas support.
function createBlockTexture(symbol, color, medallion = false) {
    const size = 64
    const pixels = new Uint8Array(size * size * 4)
    const rgb = color.slice(1).match(/../g).map(v => parseInt(v, 16))
    const segments = (HEX_HAZARD_GLYPHS[symbol] || TARGET_BLOCK_SYMBOL_PATHS[symbol]).flatMap(path =>
        path.slice(1).map((point, i) => [path[i], point]))
    const distance = (x, y, [a, b]) => {
        const dx = b[0] - a[0], dy = b[1] - a[1]
        const t = Math.max(0, Math.min(1, ((x-a[0])*dx + (y-a[1])*dy)/(dx*dx+dy*dy)))
        return Math.hypot(x-a[0]-t*dx, y-a[1]-t*dy)
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const u = (x+.5)/size, v = 1-(y+.5)/size
        const radius = Math.hypot(u-.5,v-.5)
        if (radius > .48) continue
        const glyph = segments.some(segment => distance(u,v,segment) < (medallion ? .035 : .045))
        const ink = radius > .43 || glyph
        const rgba = medallion ? (radius > .45 ? [255,104,104,70] : radius > .40 ? [255,192,153,255] : glyph ? [255,208,174,255] : [113,58,64,255]) : [...(ink ? rgb : [21,54,64]), 255]
        pixels.set(rgba, (y*size+x)*4)
    }
    const texture = new THREE.DataTexture(pixels, size, size)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.magFilter = THREE.LinearFilter
    texture.minFilter = THREE.LinearFilter
    texture.needsUpdate = true
    return texture
}

// A soft radial texture gives the floating plate a reflection on the water.
function createReflectionTexture() {
    const size = 64
    const pixels = new Uint8Array(size * size * 4)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const distance = Math.hypot((x + .5) / size * 2 - 1, (y + .5) / size * 2 - 1)
        const alpha = Math.pow(Math.max(0, 1 - distance), 2) * 150
        pixels.set([255, 255, 255, Math.round(alpha)], (y * size + x) * 4)
    }
    const texture = new THREE.DataTexture(pixels, size, size)
    texture.magFilter = texture.minFilter = THREE.LinearFilter
    texture.needsUpdate = true
    return texture
}

function createPlateSides(outlineGeometry) {
    const outline = outlineGeometry.getAttribute('position')
    const vertices = []
    if (outline) for (let i = 0; i + 1 < outline.count; i++) {
        const x1 = outline.getX(i), z1 = outline.getZ(i)
        const x2 = outline.getX(i + 1), z2 = outline.getZ(i + 1)
        vertices.push(x1, 0, z1, x2, 0, z2, x2, -.07, z2, x1, 0, z1, x2, -.07, z2, x1, -.07, z1)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    geometry.computeVertexNormals()
    return geometry
}

// Relief uses neutral glass and a fixed water reflection, independent of action hue.
const WATER_LEVEL = .205
const TARGET_LIFT = .20
const OCCUPIED_LIFT = .025
const HOVER_LIFT = .035

// A flat ribbon has a predictable world-space width (WebGL line widths do not).
// The two halves meet exactly, with shared geometry/materials for every cell.
function createBorderRibbon(path, halfWidth) {
    const vertices = []
    const edge = (p, offset) => {
        const radius = Math.hypot(...p)
        const scale = (radius + offset) / radius
        return [p[0] * scale, 0, p[1] * scale]
    }
    for (let i = 0; i + 1 < path.length; i++) {
        const a = edge(path[i], halfWidth), b = edge(path[i + 1], halfWidth)
        const c = edge(path[i], -halfWidth), d = edge(path[i + 1], -halfWidth)
        vertices.push(...a, ...b, ...c, ...c, ...b, ...d)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    return geometry
}

// Presentation-only pool, sized to the complete board rather than movement's
// six neighbors. Shared geometry/materials are disposed by the scene.
export function createTargetHighlights(cells, shapeGeometry, outlineGeometry) {
    const group = new THREE.Group()
    group.name = 'target-highlights'
    const mixedPaths = getMixedTargetBorderPaths(layoutManifest.hexRadius)
    const mixedCoreGeometries = mixedPaths.map(path => createBorderRibbon(path, .045))
    const mixedGlowGeometries = mixedPaths.map(path => createBorderRibbon(path, .11))
    const sideGeometry = createPlateSides(outlineGeometry)
    const reflectionGeometry = new THREE.PlaneGeometry(3.2, 3.2)
    const reflectionTexture = createReflectionTexture()
    const interactionGroup = new THREE.Group()
    interactionGroup.name = 'hex-interaction-effects'
    const hover = new THREE.Group()
    hover.name = 'hex-hover-glow'
    hover.visible = false
    const hoverMaterials = mixedPaths.map(() => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide,
        transparent: true, depthWrite: false, toneMapped: false }))
    const hoverGlowMaterials = hoverMaterials.map(material => material.clone())
    mixedPaths.forEach((_, i) => {
        const glow = new THREE.Mesh(mixedGlowGeometries[i], hoverGlowMaterials[i])
        glow.renderOrder = 7
        const core = new THREE.Mesh(mixedCoreGeometries[i], hoverMaterials[i])
        core.position.y = .008
        core.renderOrder = 8
        hover.add(glow, core)
    })
    interactionGroup.add(hover)
    const halo = new THREE.Group()
    halo.name = 'hex-selection-halo'
    halo.visible = false
    const haloMaterial = new THREE.MeshBasicMaterial({ color: HEX_SELECTION_COLOR, transparent: true,
        opacity: .96, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })
    const haloGlow = haloMaterial.clone()
    haloGlow.opacity = .22
    mixedPaths.forEach((_, i) => {
        const glow = new THREE.Mesh(mixedGlowGeometries[i], haloGlow)
        glow.renderOrder = 6
        const core = new THREE.Mesh(mixedCoreGeometries[i], haloMaterial)
        core.position.y = .008
        core.renderOrder = 7
        halo.add(glow, core)
    })
    interactionGroup.add(halo)
    const ripples = new THREE.Group()
    ripples.name = 'hex-selection-ripples'
    ripples.visible = false
    const rippleGeometry = new THREE.RingGeometry(.96, 1, 48)
    for (let i = 0; i < 2; i++) {
        const ripple = new THREE.Mesh(rippleGeometry, new THREE.MeshBasicMaterial({
            color: '#d8fff2', transparent: true, opacity: 0, depthWrite: false,
            side: THREE.DoubleSide, toneMapped: false,
        }))
        ripple.rotation.x = -Math.PI / 2
        ripple.renderOrder = 2
        ripples.add(ripple)
    }
    interactionGroup.add(ripples)
    const cellById = new Map(cells.map(cell => [cell.id, cell]))
    let requestedHover = null, shownHover = null, hoverProgress = 0
    let selectedId = null, selectedElapsed = 0
    // Independent status layers; all geometry, materials and textures are pooled.
    const statusGroup = new THREE.Group()
    statusGroup.name = 'hex-status-effects'
    const statusMaterial = (color, opacity) => new THREE.MeshBasicMaterial({
        color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    })
    const shadeMaterial = statusMaterial('#15313a', .48)
    const hazardMaterial = statusMaterial(HEX_STATUS_COLORS.danger, .75)
    const hazardRippleMaterial = statusMaterial(HEX_STATUS_COLORS.danger, .16)
    const statusSprite = (symbol, color, medallion = false) => new THREE.SpriteMaterial({
        map: createBlockTexture(symbol, color, medallion), transparent: true, depthWrite: false, toneMapped: false,
    })
    const dangerBadge = statusSprite('danger', HEX_STATUS_COLORS.danger, true)
    const terrainBadges = Object.fromEntries(Object.keys(HEX_HAZARD_GLYPHS).map(terrain => [terrain, statusSprite(terrain, HEX_STATUS_COLORS.danger, true)]))
    const lockBadge = statusSprite('lock', HEX_STATUS_COLORS.blocked)
    const oneBadge = statusSprite('occupancyOne', HEX_STATUS_COLORS.occupied)
    const twoBadge = statusSprite('occupancyTwo', HEX_STATUS_COLORS.full)
    const statuses = new Map(cells.map(cell => {
        const marker = new THREE.Group()
        marker.position.set(cell.x, 0, cell.z)
        const shade = new THREE.Mesh(shapeGeometry, shadeMaterial)
        shade.rotation.x = -Math.PI / 2
        shade.position.y = .20
        shade.scale.setScalar(.96)
        shade.renderOrder = 1
        const danger = new THREE.Group()
        danger.position.y = .215
        danger.scale.set(.81, 1, .81)
        mixedCoreGeometries.forEach(geometry => {
            const edge = new THREE.Mesh(geometry, hazardMaterial)
            edge.renderOrder = 4
            danger.add(edge)
        })
        const ripple = new THREE.Mesh(rippleGeometry, hazardRippleMaterial)
        ripple.rotation.x = -Math.PI / 2
        ripple.position.y = .21
        ripple.renderOrder = 2
        function badge(material, x, z) {
            const sprite = new THREE.Sprite(material)
            sprite.position.set(x * layoutManifest.hexRadius, .38, z * layoutManifest.hexRadius)
            sprite.scale.set(.48, .48, 1)
            sprite.renderOrder = 12
            return sprite
        }
        const warning = badge(dangerBadge, -.56, -.32)
        const lock = badge(lockBadge, 0, -.70)
        const occupancy = badge(oneBadge, 0, .69)
        marker.add(shade, danger, ripple, warning, lock, occupancy)
        marker.visible = false
        statusGroup.add(marker)
        return [cell.id, { marker, shade, danger, ripple, warning, lock, occupancy, state: null, progress: 0 }]
    }))
    // Keep the alternate shared occupancy texture reachable during scene disposal.
    const unusedStatusResources = new THREE.Group()
    unusedStatusResources.visible = false
    unusedStatusResources.add(new THREE.Sprite(twoBadge), ...[dangerBadge, ...Object.values(terrainBadges)].map(material => new THREE.Sprite(material)))
    statusGroup.add(unusedStatusResources)
    let lastElapsed = null
    const blockedMaterials = new Map()
    function materials(code) {
        const style = getTargetBlockStyle(code)
        const key = style.symbol + style.color
        if (!blockedMaterials.has(key)) blockedMaterials.set(key, {
            fill: new THREE.MeshBasicMaterial({ color: style.color, transparent: true,
                opacity: .08, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
            stroke: new THREE.LineBasicMaterial({ color: style.color, transparent: true,
                opacity: .85, depthWrite: false, toneMapped: false }),
            icon: new THREE.SpriteMaterial({ map: createBlockTexture(style.symbol, style.color),
                transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
        })
        return blockedMaterials.get(key)
    }
    // All three icon variants are referenced by the scene for its lifetime.
    // Hidden holders let the existing scene disposal collect every material.
    const icons = ['protected', 'hangloose', 'minimum', 'range'].map(materials)
    const markers = new Map(cells.map(cell => {
        const marker = new THREE.Group()
        marker.position.set(cell.x, WATER_LEVEL, cell.z)
        marker.scale.set(.91, 1, .91)
        marker.visible = false
        const layers = []
        // Fixed-color pooled half-perimeters let one action exit while another
        // enters. A common half is never reset, recolored or hidden.
        for (const [kind, style] of Object.entries(TARGET_HIGHLIGHT_STYLES)) {
            mixedPaths.forEach((_, half) => {
                const layer = new THREE.Group()
                layer.name = 'target-' + kind + '-' + half
                const coreMaterial = new THREE.MeshBasicMaterial({ color: style.color, transparent: true,
                    opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
                const glowMaterial = coreMaterial.clone()
                const glow = new THREE.Mesh(mixedGlowGeometries[half], glowMaterial)
                glow.renderOrder = 2
                const core = new THREE.Mesh(mixedCoreGeometries[half], coreMaterial)
                core.position.y = .008
                core.renderOrder = 3
                layer.add(glow, core)
                layer.visible = false
                marker.add(layer)
                layers.push({ kind, half, layer, coreMaterial, glowMaterial, progress: 0, active: false, strength: 1 })
            })
        }
        // One translucent plate per cell, never one per action. Its neutral tint
        // cannot change when a different semantic half enters or exits.
        const relief = new THREE.Group()
        relief.name = 'target-relief'
        const topMaterial = new THREE.MeshPhysicalMaterial({
            color: '#bdf7eb', transparent: true, opacity: 0, depthWrite: false,
            roughness: .28, metalness: .04, clearcoat: .55, side: THREE.DoubleSide, toneMapped: false,
        })
        const top = new THREE.Mesh(shapeGeometry, topMaterial)
        top.rotation.x = -Math.PI / 2
        top.position.y = -.006
        top.renderOrder = 1
        const sideMaterial = new THREE.MeshBasicMaterial({ color: '#b4e8df', transparent: true,
            opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
        const sides = new THREE.Mesh(sideGeometry, sideMaterial)
        sides.renderOrder = 1
        const reflectionMaterial = new THREE.MeshBasicMaterial({ color: '#d8fff2', map: reflectionTexture,
            transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
        const reflection = new THREE.Mesh(reflectionGeometry, reflectionMaterial)
        reflection.rotation.x = -Math.PI / 2
        reflection.renderOrder = 0
        relief.add(top, sides, reflection)
        relief.visible = false
        marker.add(relief)
        marker.userData.relief = { group: relief, top, sides, reflection, progress: 0 }
        const block = new THREE.Group()
        block.name = 'target-blocked'
        const surface = new THREE.Mesh(shapeGeometry, icons[0].fill)
        surface.rotation.x = -Math.PI / 2
        surface.renderOrder = 2
        const outline = new THREE.LineLoop(outlineGeometry, icons[0].stroke)
        outline.position.y = .005
        outline.renderOrder = 3
        const icon = new THREE.Sprite(icons[0].icon)
        icon.position.set(.65, .88, 0)
        icon.scale.set(.65, .65, 1)
        icon.renderOrder = 999
        block.add(surface, outline, icon)
        block.visible = false
        marker.add(block)
        marker.userData.layers = layers
        marker.userData.block = block
        group.add(marker)
        return [cell.id, marker]
    }))
    // Retain every shared blocked material for existing scene disposal.
    const resources = new THREE.Group()
    resources.visible = false
    icons.forEach(m => resources.add(new THREE.Mesh(shapeGeometry, m.fill),
        new THREE.LineLoop(outlineGeometry, m.stroke), new THREE.Sprite(m.icon)))
    if (group.children.length) group.children[0].add(resources)
    return {
        group,
        interactionGroup,
        statusGroup,
        setStatuses(states = []) {
            const byId = new Map(states.map(state => [state.id, state]))
            statuses.forEach((entry, id) => {
                const state = byId.get(id)
                if (entry.state?.count !== state?.count) entry.progress = 0
                entry.state = state || null
                entry.marker.visible = !!(state && (state.danger || state.blocked || state.count))
                entry.shade.visible = entry.lock.visible = !!state?.blocked
                entry.danger.visible = entry.warning.visible = !!state?.danger
                entry.warning.material = terrainBadges[state?.terrain] || dangerBadge
                entry.occupancy.visible = false
                entry.occupancy.material = state?.full ? twoBadge : oneBadge
                entry.ripple.visible = false
            })
        },
        setHover(id) { requestedHover = cellById.has(id) ? id : null },
        setSelection(id) {
            const next = cellById.has(id) ? id : null
            if (next !== selectedId) selectedElapsed = 0
            selectedId = next
            halo.visible = ripples.visible = next !== null
        },
        update(highlight, useIndividualLabels = false, occupiedCells = new Set()) {
            const style = getTargetHighlightStyle(highlight?.kind)
            const ids = new Set(style ? highlight.cellIds : [])
            const attackIds = new Set(highlight?.attackCellIds || [])
            const blocked = new Map((highlight?.blocked || []).filter(item => item.playerId == null).map(item => [item.id, item.code]))
            const labeledCells = new Set((highlight?.blocked || []).filter(item => item.playerId != null).map(item => item.id))
            markers.forEach((marker, id) => {
                const valid = ids.has(id)
                const attackable = attackIds.has(id)
                const code = blocked.get(id)
                const segments = getHexTargetSegments(valid ? highlight.kind : null, attackable)
                const legal = valid || attackable
                marker.userData.active = legal || !!code
                marker.userData.legal = legal
                marker.userData.occupied = occupiedCells.has(id)
                marker.userData.blocked = code
                marker.userData.hoverColors = getHexHoverColors(valid ? style?.color : null,
                    attackable ? getTargetHighlightStyle('attack').color : null, code ? getTargetBlockStyle(code).color : null)
                for (const entry of marker.userData.layers) {
                    entry.active = segments[entry.half] === entry.kind
                    if (entry.active) entry.strength = highlight?.preview && valid && entry.kind === highlight.kind ? .9 : 1
                }
                const block = marker.userData.block
                block.visible = !!code
                if (code) {
                    const m = materials(code)
                    const [surface, outline, icon] = block.children
                    surface.material = m.fill
                    outline.material = m.stroke
                    surface.visible = outline.visible = !legal
                    icon.material = m.icon
                    icon.visible = !(useIndividualLabels && labeledCells.has(id))
                    // Make dynamically discovered block variants reachable for disposal.
                    if (!resources.children.some(child => child.material === m.icon)) {
                        resources.add(new THREE.Mesh(shapeGeometry, m.fill), new THREE.LineLoop(outlineGeometry, m.stroke), new THREE.Sprite(m.icon))
                    }
                }
                marker.visible = marker.userData.active || marker.userData.relief.progress > 0 || marker.userData.layers.some(entry => entry.progress > 0)
            })
        },
        animate(elapsed, reduced) {
            const dt = lastElapsed === null ? 0 : Math.max(0, elapsed - lastElapsed)
            lastElapsed = elapsed
            if (requestedHover !== null && requestedHover !== shownHover) {
                shownHover = requestedHover
                hoverProgress = 0
            }
            hoverProgress = stepHexHover(hoverProgress, requestedHover !== null, dt, reduced)
            markers.forEach((marker, id) => {
                const { relief, legal, occupied, block } = marker.userData
                relief.progress = stepHexTarget(relief.progress, legal, dt, reduced)
                const progress = relief.progress
                const eased = progress * progress * (3 - 2 * progress)
                const extra = reduced || shownHover !== id ? 0 : hoverProgress * (occupied ? .008 : HOVER_LIFT)
                const lift = eased * ((occupied ? OCCUPIED_LIFT : TARGET_LIFT) + extra)
                marker.position.y = WATER_LEVEL + lift
                relief.group.visible = progress > 0
                relief.top.material.opacity = .10 * progress
                relief.sides.material.opacity = .34 * progress
                // Keep reflection and blocked glyphs at water level as the plate rises.
                relief.reflection.position.y = -.008 - lift
                relief.reflection.material.opacity = .26 * progress
                relief.reflection.scale.setScalar(.85 + .15 * eased)
                block.position.y = -lift
                for (const entry of marker.userData.layers) {
                    entry.progress = stepHexTarget(entry.progress, entry.active, dt, reduced)
                    entry.layer.visible = entry.progress > 0
                    entry.coreMaterial.opacity = entry.progress * entry.strength
                    entry.glowMaterial.opacity = entry.progress * entry.strength * .22
                }
                marker.visible = marker.userData.active || marker.userData.relief.progress > 0 || marker.userData.layers.some(entry => entry.progress > 0)
            })
            const hazard = sampleHexDanger(elapsed, reduced)
            hazardMaterial.opacity = hazard.opacity
            hazardRippleMaterial.opacity = hazard.rippleOpacity
            statuses.forEach((entry, id) => {
                if (!entry.marker.visible) return
                entry.ripple.visible = !!entry.state.danger && (entry.state.activeDanger || id === requestedHover || id === selectedId)
                entry.ripple.scale.setScalar(layoutManifest.hexRadius * hazard.scale)
                entry.progress = stepHexHover(entry.progress, true, dt, reduced)
                const size = .48 * (.8 + .2 * entry.progress)
                entry.occupancy.scale.set(size, size, 1)
            })
            hover.visible = shownHover !== null && hoverProgress > 0
            if (hover.visible) {
                const cell = cellById.get(shownHover)
                const marker = markers.get(shownHover)
                const active = marker.userData.active
                const colors = marker.userData.hoverColors || getHexHoverColors()
                hover.position.set(cell.x, Math.max(.215, marker.visible ? marker.position.y + .025 : .215), cell.z)
                hover.scale.set(active ? .91 : .97, 1, active ? .91 : .97)
                colors.forEach((color, i) => {
                    hoverMaterials[i].color.set(color)
                    hoverMaterials[i].opacity = hoverProgress
                    hoverGlowMaterials[i].color.set(color)
                    hoverGlowMaterials[i].opacity = .56 * hoverProgress
                })
            }
            if (selectedId !== null) {
                const cell = cellById.get(selectedId)
                const marker = markers.get(selectedId)
                halo.position.set(cell.x, Math.max(.235, marker.visible ? marker.position.y + .025 : .235), cell.z)
                halo.scale.set(1.015, 1, 1.015)
                ripples.position.set(cell.x, .21, cell.z)
                if (!reduced) selectedElapsed += dt
                ripples.visible = reduced || selectedElapsed < HEX_SELECTION_RIPPLE_SECONDS
                ripples.children.forEach((ripple, i) => {
                    const phase = reduced ? .25 + i * .4 : Math.max(0, Math.min(1, selectedElapsed / HEX_SELECTION_RIPPLE_SECONDS * 1.2 - i * .2))
                    const size = layoutManifest.hexRadius * (.48 + phase * .37)
                    ripple.scale.setScalar(size)
                    ripple.material.opacity = .28 * (1 - phase)
                })
            }
        },
    }
}
