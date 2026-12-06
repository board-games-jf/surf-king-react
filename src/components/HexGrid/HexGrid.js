import { hexNumber } from '../../map/layout/hexNumber'
import { FINISH_POST_OFFSETS, hasFinishGate } from '../../map/layout/finishGate'
import React, { useId } from 'react'
import { BOARD_LAYOUT } from '../../map/layout/boardLayout'
import manifest from '../../map/layout/board-layout.json'
import { TARGET_BLOCK_SYMBOL_PATHS, getMixedTargetBorderPaths, getHexHoverColors, HEX_SELECTION_COLOR, TARGET_HIGHLIGHT_STYLES, getHexTargetSegments } from '../../map/contract/targetHighlight'
import { HEX_STATUS_COLORS, HEX_HAZARD_GLYPHS } from '../../map/contract/hexStatus'
import { seaColor } from '../../constants/Colors'
import './HexGrid.css'

const radius = manifest.hexRadius
const halfHeight = Math.sqrt(3) * radius / 2
const points = [
    [radius, 0], [radius / 2, halfHeight], [-radius / 2, halfHeight],
    [-radius, 0], [-radius / 2, -halfHeight], [radius / 2, -halfHeight],
].map((point) => point.join(',')).join(' ')
const mixedBorderPaths = getMixedTargetBorderPaths(radius).map(path => path.map(point => point.join(',')).join(' '))
const halfWidth = Math.max(...BOARD_LAYOUT.map(({ x }) => Math.abs(x))) + radius + .06
const halfDepth = Math.max(...BOARD_LAYOUT.map(({ z }) => Math.abs(z))) + halfHeight + .06

const HexGrid = ({ cellProps, renderCell, onHexClick, onHexHover, inspectedCellId, hoveredCellId, selectedCellId, getRef, activeCellIds, overlay, cellLabel }) => {
    const gridId = useId()

    return (
        <svg className="surf-hex-grid" ref={getRef} viewBox={[-halfWidth, -halfDepth, 2 * halfWidth, 2 * halfDepth].join(' ')}>
            {BOARD_LAYOUT.filter(({ id }) => !activeCellIds || activeCellIds.includes(id)).map(({ id, x, z }) => {
                const { backgroundImage, style, highlight, attackHighlight, blocked, status } = cellProps(id)
                const patternId = `${gridId}-cell-${id}`
                const mixed = !!(highlight && attackHighlight)
                const segments = getHexTargetSegments(highlight?.kind, !!attackHighlight)
                const hoverColors = getHexHoverColors(highlight?.color, attackHighlight?.color, blocked?.color)
                const selected = selectedCellId === id

                return (
                    <g key={id} transform={`translate(${x} ${z})`} data-hex-hover={hoveredCellId === id ? 'true' : undefined}>
                        {backgroundImage && (
                            <defs>
                                <pattern id={patternId} width="1" height="1" patternContentUnits="objectBoundingBox">
                                    <image href={backgroundImage} width="1" height="1" />
                                </pattern>
                            </defs>
                        )}
                        <polygon
                            points={points}
                            fill={backgroundImage ? `url(#${patternId})` : seaColor}
                            stroke="#d4f1eb"
                            strokeWidth=".045"
                            style={style}
                            data-cell-id={id}
                            aria-label={cellLabel ? cellLabel(id) : activeCellIds ? 'Hex ' + hexNumber(id, activeCellIds) + (id >= 49 ? ' · Finish' : '') : undefined}
                            data-inspected={inspectedCellId === id ? 'true' : undefined}
                            onMouseEnter={() => onHexHover?.(id)}
                            onMouseLeave={() => onHexHover?.(null)}
                            onClick={(event) => {
                                const polygon = event.currentTarget, matrix = polygon.getScreenCTM?.()
                                const corners = matrix && polygon.points ? Array.from(polygon.points, point => ({ x: matrix.a * point.x + matrix.c * point.y + matrix.e, y: matrix.b * point.x + matrix.d * point.y + matrix.f })) : null
                                if (corners) onHexClick({ position: id }, corners)
                                else onHexClick({ position: id })
                            }}
                        />
                        {status?.blocked && <polygon points={points} transform="scale(.96)" fill="#15313a"
                            fillOpacity=".48" pointerEvents="none" data-hex-blocked="true"/>}
                        {status?.danger && <g pointerEvents="none" data-hex-danger="true">
                            <polygon points={points} transform="scale(.81)" fill="none" stroke={HEX_STATUS_COLORS.danger}
                                strokeWidth={status.lethal ? '.075' : '.045'} strokeDasharray=".14 .10" className="hex-danger-outline"/>
                            {(status.activeDanger || selected || hoveredCellId === id) && <circle r={radius * .75} fill="none"
                                stroke={HEX_STATUS_COLORS.danger} strokeWidth=".035" className="hex-danger-ripple"/>}
                        </g>}
                        <g className="hex-target-relief" data-active={String(!!(highlight || attackHighlight))}
                            data-occupied={String(!!status?.count)} pointerEvents="none" aria-hidden="true">
                            <polygon points={points} transform="translate(0 .07) scale(.91)" fill="#123d49" fillOpacity=".22"/>
                            <polygon points={points} transform="scale(.91)" fill="#bdf7eb" fillOpacity=".10" stroke="#dcfff2" strokeOpacity=".20" strokeWidth=".035"/>
                        </g>
                        <g transform="scale(.91)" pointerEvents="none"
                            data-mixed-target-border={mixed ? 'true' : undefined}
                            data-target-highlight={!mixed ? highlight?.kind || (attackHighlight ? 'attack' : undefined) : undefined}
                            data-target-preview={!mixed && (highlight || attackHighlight) ? String(!!highlight?.preview) : undefined}>
                            {Object.entries(TARGET_HIGHLIGHT_STYLES).flatMap(([kind, {color}]) =>
                                mixedBorderPaths.map((path, half) => {
                                    const active = segments[half] === kind
                                    const preview = active && highlight?.kind === kind && !!highlight.preview
                                    return <g key={kind + half} className="hex-target-half" data-active={String(active)}
                                        style={{'--hex-target-strength': preview ? .9 : 1}}>
                                        <polyline points={path} fill="none" stroke={color} strokeWidth=".20" strokeOpacity=".22" strokeLinejoin="round"/>
                                        <polyline points={path} fill="none" stroke={color} strokeWidth=".075" strokeLinejoin="round"
                                            pointerEvents="none" data-target-highlight={mixed && active ? kind : undefined}
                                            data-target-preview={mixed && active ? String(preview) : undefined}/>
                                    </g>
                                }))}
                        </g>
                        {blocked && <polygon points={points} transform={mixed ? "scale(.81)" : "scale(.91)"} fill={blocked.color}
                            fillOpacity=".07" stroke={blocked.color} strokeOpacity=".85" strokeWidth=".075"
                            strokeDasharray=".14 .10" pointerEvents="none" data-target-blocked={blocked.code}/>}
                        {selected && <g pointerEvents="none" data-hex-selection="true">
                            {[0, 1].map(i => <circle key={i} cx="0" cy="0" r={radius * .75} fill="none" stroke="#d8fff2" strokeWidth=".025" className="hex-selection-ripple" style={{ animationDelay: i ? '50ms' : '0ms' }}/>)}
                            <polygon points={points} fill="none" stroke={HEX_SELECTION_COLOR} strokeWidth=".19" strokeOpacity=".22"/>
                            <polygon points={points} fill="none" stroke={HEX_SELECTION_COLOR} strokeWidth=".065"/>
                        </g>}
                        {onHexHover && <g className="hex-hover-glow" transform={highlight || attackHighlight || blocked ? 'scale(.91)' : 'scale(.97)'} pointerEvents="none">
                            {hoverColors.map((color, index) => <React.Fragment key={index}>
                                <polyline points={mixedBorderPaths[index]} fill="none" stroke={color} strokeWidth=".20" strokeOpacity=".5" strokeLinejoin="round"/>
                                <polyline points={mixedBorderPaths[index]} fill="none" stroke={color} strokeWidth=".075" strokeLinejoin="round"/>
                            </React.Fragment>)}
                        </g>}
                        <svg x={-radius} y={-halfHeight} width={2 * radius} height={2 * halfHeight}
                            viewBox="0 0 400 340" style={{ pointerEvents: 'none' }}>
                            {renderCell(id)}
                        </svg>
                        {hasFinishGate(id, activeCellIds) && <g pointerEvents="none" aria-hidden="true" data-finish-gate={id}>
                            {FINISH_POST_OFFSETS.map(({ x, z }, i) => <g key={x} transform={`translate(${x} ${z})`}
                                style={{ '--finish-phase': `${-(id * .37 + i * .8)}s` }}>
                                <ellipse className="finish-water-reflection" cy=".13" rx=".10" ry=".22" fill="#e1ae3b"/>
                                <g className="finish-water-foam" data-finish-water="foam">
                                    <ellipse rx=".19" ry=".105" fill="none" stroke="#d9fff1" strokeWidth=".028" strokeDasharray=".22 .09"/>
                                    <ellipse className="finish-foam-outer" rx=".27" ry=".16" fill="none" stroke="#effff6" strokeWidth=".024" strokeDasharray=".12 .12"/>
                                </g>
                                <g className="finish-post-sway">
                                    <rect x="-.078" y="-.34" width=".156" height=".36" rx=".078" fill="#e1ae3b" stroke="#ffe8a4" strokeWidth=".025"/>
                                    <path d="M-.034 -.25 V-.07" stroke="#fff0b0" strokeWidth=".035" strokeLinecap="round"/>
                                </g>
                                <g className="finish-water-splash" data-finish-water="splash" fill="#e8fff5">
                                    <circle cx="-.13" cy="-.055" r=".024"/>
                                    <circle cx=".13" cy="-.035" r=".027"/>
                                    <circle cx=".07" cy="-.10" r=".019"/>
                                </g>
                            </g>)}
                        </g>}
                        {activeCellIds && <g pointerEvents="none" aria-hidden="true">
                            <rect x="-.29" y=".69" width=".58" height=".29" rx=".13" fill="#11544e" fillOpacity=".9"/>
                            <text x="0" y=".905" textAnchor="middle" fontSize=".22" fontWeight="bold" fill={id >= 49 ? '#ffe2a0' : '#fff'} data-hex-number={hexNumber(id, activeCellIds)}>{hexNumber(id, activeCellIds)}</text>
                        </g>}
                        {status && <g pointerEvents="none" className="hex-status-badges">
                            {status.danger && <g transform={`translate(${-radius * .55} ${-halfHeight * .45})`} aria-label={status.lethal ? 'Entry will cause a fall' : 'Terrain hazard'}>
                                <svg x={-radius * .23} y={-radius * .23} width={radius * .46} height={radius * .46} viewBox="0 0 1 1" data-hazard-medallion={status.terrain || 'generic'}>
                                    <circle cx=".5" cy=".5" r=".48" fill="#ff6868" opacity=".22"/>
                                    <circle cx=".5" cy=".5" r=".43" fill="#713a40" stroke="#ffc099" strokeWidth=".055"/>
                                    {(HEX_HAZARD_GLYPHS[status.terrain] || TARGET_BLOCK_SYMBOL_PATHS.danger).map((path, index) =>
                                        <polyline key={index} points={path.map(p => p.join(',')).join(' ')} fill="none" stroke="#ffd0ae" strokeWidth=".062" strokeLinecap="round" strokeLinejoin="round"/>)}
                                </svg>
                            </g>}
                            {status.blocked && <g transform={`translate(0 ${-halfHeight * .72})`} aria-label={status.full ? 'Hex full' : 'No eligible action'}>
                                <rect x="-.11" y="-.035" width=".22" height=".17" rx=".035" fill={HEX_STATUS_COLORS.blocked}/>
                                <path d="M-.075 -.035 V-.095 A.075 .075 0 0 1 .075 -.095 V-.035" stroke={HEX_STATUS_COLORS.blocked} strokeWidth=".035" fill="none"/>
                            </g>}
                        </g>}
                        {blocked && blocked.playerId == null && <svg x={radius * .25} y={-halfHeight * .88} width={radius * .52} height={radius * .52}
                            viewBox="0 0 1 1" pointerEvents="none" aria-label={blocked.reason || blocked.label}>
                            <circle cx=".5" cy=".5" r=".48" fill="#153640" stroke={blocked.color} strokeWidth=".045"/>
                            {TARGET_BLOCK_SYMBOL_PATHS[blocked.symbol].map((path, i) => <polyline key={i}
                                points={path.map(p => p.join(',')).join(' ')} fill="none" stroke={blocked.color}
                                strokeWidth=".10" strokeLinecap="round" strokeLinejoin="round"/>)}
                        </svg>}
                    </g>
                )
            })}
            {overlay}
        </svg>
    )
}

export default HexGrid
