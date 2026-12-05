import React, { createContext, useContext, useId, useLayoutEffect, useRef, useState } from 'react'
import PersonalResources, { PersonalCardCount } from './PersonalResources'
import { resolveLocalViewerSeat } from '../../game/viewerSeat'
import { surfboardGeometry, surfboardBand, surfboardAttackFace, surfboardRimDepth, surfboardTailArtwork, surfboardTailWoodMask } from './surfboardGeometry'
import attackCommandArt from '../../assets/cards/r1/attack-command-reference.webp'
import inventoryTailArt from '../../assets/cards/r1/surfboard-inventory-tail.webp'

// Temporary current-review composition boundary. Legacy keeps its original
// layout until the owner approves adoption; the game controls are shared.
export const SurfboardHudContext = createContext(false)
export const useSurfboardHud = () => useContext(SurfboardHudContext)

// The deck is a decorative, noninteractive layer, never a content mask.
function SurfboardDeck({ width, height, tailEnd, noseStart, commands = [], inventoryOnly = false }) {
    const { width: w, height: h, outline, rail, stringer } = surfboardGeometry(width, height)
    const railClip = 'surfboard-rail-' + useId().replace(/:/g, '')
    const tail = Math.min(w, Math.max(0, tailEnd))
    const nose = Math.min(w, Math.max(0, noseStart ?? w))
    const bands = [
        ...(tail > 0 ? [{ kind: 'tail', start: 0, end: tail }] : []),
        ...commands,
        ...(nose < w ? [{ kind: 'nose', start: nose, end: w }] : []),
    ].map(band => ({ ...band, ...surfboardBand(w, h, band.start, band.end) }))
    const id = name => railClip + '-' + name
    const attack = bands.find(band => band.kind === 'attack')
    const face = attack && surfboardAttackFace(h, attack.start, attack.end)
    const depth = surfboardRimDepth(h)
    const tailArt = tail > 0 ? surfboardTailArtwork(w, h) : null
    const lastCommand = commands[commands.length - 1]
    const tailWood = tailArt && surfboardTailWoodMask(tailArt, tail, h)
    const tipStart = inventoryOnly ? tail : lastCommand?.kind.startsWith('recovery-') ? lastCommand.end : null
    const recoveryTip = nose === w && tipStart != null && tipStart > 0 && tipStart < w
        ? surfboardBand(w, h, tipStart, w) : null
    // Identical pixels in both layers; only the wood mask travels with the button.
    const tailMaterial = tailArt && <>
        {tail + Math.min(h * .36, 30) / 2 > tailArt.x + tailArt.width && <rect x={tailArt.x + tailArt.width} y={tailArt.y}
            width={tail + Math.min(h * .36, 30) / 2 - tailArt.x - tailArt.width} height={tailArt.height}
            fill={`url(#${id('tail-material')})`}/>}
        <image className="sk-surfboard-tail-art" href={inventoryTailArt}
            x={tailArt.x} y={tailArt.y} width={tailArt.width} height={tailArt.height}
            preserveAspectRatio="xMinYMid meet"/>
    </>
    return <div className="sk-surfboard-deck-slot" aria-hidden="true">
        <svg className="sk-surfboard-deck" focusable="false" aria-hidden="true"
            viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
            <defs>
                <clipPath id={railClip}><path d={rail}/></clipPath>
                <linearGradient id={id('rim')} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#fffdf3"/><stop offset=".2" stopColor="#fff1cd"/><stop offset=".78" stopColor="#ffe2aa"/><stop offset="1" stopColor="#e0a550"/>
                </linearGradient>
                <linearGradient id={id('ivory')} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#fff1ca"/><stop offset=".46" stopColor="#ffedc3"/><stop offset=".5" stopColor="#f6d79e"/><stop offset=".9" stopColor="#ffe5b1"/><stop offset="1" stopColor="#dba968"/>
                </linearGradient>
                <linearGradient id={id('ocean')} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#087c89"/><stop offset=".19" stopColor="#087b85"/><stop offset=".49" stopColor="#00717b"/><stop offset=".51" stopColor="#005c66"/><stop offset=".95" stopColor="#00727d"/><stop offset="1" stopColor="#004d57"/>
                </linearGradient>
                <linearGradient id={id('recovery-tip-depth')} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#003d48"/><stop offset=".24" stopColor="#086b76"/><stop offset=".49" stopColor="#1594a0"/>
                    <stop offset=".51" stopColor="#06545e"/><stop offset=".84" stopColor="#086c77"/><stop offset="1" stopColor="#46b3b9"/>
                </linearGradient>
                <linearGradient id={id('attack-bevel')} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#fff0b6"/><stop offset=".12" stopColor="#ffb16d"/>
                    <stop offset=".38" stopColor="#ff7544"/><stop offset=".65" stopColor="#b32b1b"/>
                    <stop offset="1" stopColor="#8c2c1d"/>
                </linearGradient>
                <linearGradient id={id('attack-socket')} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#79291d"/><stop offset=".45" stopColor="#b33b25"/>
                    <stop offset="1" stopColor="#8d2b1d"/>
                </linearGradient>
                <linearGradient id={id('attack-glaze')} x1="0" y1="0" x2=".22" y2="1">
                    <stop stopColor="#fff0c8" stopOpacity=".23"/><stop offset=".28" stopColor="#fff0c8" stopOpacity="0"/>
                    <stop offset=".65" stopColor="#57100c" stopOpacity="0"/><stop offset="1" stopColor="#57100c" stopOpacity=".22"/>
                </linearGradient>
                <linearGradient id={id('panel-depth')} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#263c35" stopOpacity=".12"/>
                    <stop offset=".55" stopColor="#263c35" stopOpacity=".04"/>
                    <stop offset="1" stopColor="#263c35" stopOpacity=".32"/>
                </linearGradient>
                <linearGradient id={id('ivory-bevel')} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#fffdf0"/><stop offset=".25" stopColor="#fff5d5"/><stop offset="1" stopColor="#b77c40"/>
                </linearGradient>
                <linearGradient id={id('dice-bevel')} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#82d8d8"/><stop offset=".30" stopColor="#35aab1"/><stop offset="1" stopColor="#004c56"/>
                </linearGradient>
                {/* A stationary cavity shades the moving cap, independently of its material. */}
                <linearGradient id={id('press-recess')} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#08272d" stopOpacity=".84"/>
                    <stop offset=".07" stopColor="#08272d" stopOpacity=".68"/>
                    <stop offset=".21" stopColor="#08272d" stopOpacity=".12"/>
                    <stop offset=".32" stopColor="#08272d" stopOpacity="0"/>
                    <stop offset=".77" stopColor="#08272d" stopOpacity="0"/>
                    <stop offset=".93" stopColor="#fff5ce" stopOpacity=".16"/>
                    <stop offset="1" stopColor="#fff5ce" stopOpacity=".65"/>
                </linearGradient>
                <pattern id={id('grain')} width="47" height="9" patternUnits="userSpaceOnUse">
                    <path d="M0 1 Q15 0 34 1 T47 1 M0 6 Q19 5 47 7" fill="none" stroke="#c58e50" strokeWidth=".45" opacity=".22"/>
                </pattern>
                {recoveryTip && <clipPath id={id('recovery-tip')}><path d={recoveryTip.path}/></clipPath>}
                {tailWood && <>
                    <clipPath id={id('tail-wood')}><path d={tailWood.path} transform={tailWood.transform}/></clipPath>
                    <mask id={id('tail-fixed')} maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
                        <rect width={w} height={h} fill="white"/>
                        <path d={tailWood.path} transform={tailWood.transform} fill="black"/>
                    </mask>
                </>}
                {tailArt && <pattern id={id('tail-material')} patternUnits="userSpaceOnUse"
                    x={tailArt.x + tailArt.width} y={tailArt.y}
                    width={tailArt.repeatWidth} height={tailArt.height} viewBox="0 0 128 256">
                    {/* Mirror only the straight rightmost 64 pixels, never the carved tail. */}
                    <svg width="64" height="256" viewBox="320 0 64 256" overflow="hidden" transform="translate(64 0) scale(-1 1)">
                        <image href={inventoryTailArt} width="384" height="256"/>
                    </svg>
                    <svg x="64" width="64" height="256" viewBox="320 0 64 256" overflow="hidden">
                        <image href={inventoryTailArt} width="384" height="256"/>
                    </svg>
                </pattern>}
                {face && <clipPath id={id('attack-face')}><path d={face.path}/></clipPath>}
                {bands.map(band => <clipPath key={band.kind} id={id(band.kind)}><path d={band.path}/></clipPath>)}
            </defs>
            <path className="sk-surfboard-rim-depth" d={outline} transform={`translate(0 ${depth.translateY}) scale(1 ${depth.scaleY})`} fill="#d39a50"/>
            <path className="sk-surfboard-outline" d={outline} fill={`url(#${id('rim')})`}/>
            <g clipPath={`url(#${railClip})`}>
                <path d={rail} fill={`url(#${id('ocean')})`}/>
                {recoveryTip && <g className={inventoryOnly ? 'sk-surfboard-idle-tip' : 'sk-surfboard-recovery-tip'} clipPath={`url(#${id('recovery-tip')})`}>
                    <path d={rail} fill={`url(#${id('recovery-tip-depth')})`}/>
                    <path d={rail} fill="none" stroke="#034650" strokeWidth={h * .07} opacity=".55"/>
                </g>}
                {tailArt && <g className="sk-surfboard-tail-stationary" clipPath={`url(#${id('tail')})`}>
                    <g mask={`url(#${id('tail-fixed')})`}>{tailMaterial}</g>
                </g>}
                {bands.map(band => {
                    const { kind, start, end, seam } = band
                    const cap = kind === 'tail' || kind === 'nose' ? kind : 'command'
                    const fill = kind === 'attack' ? '#c72e23' : `url(#${id(cap === 'command' ? 'ocean' : 'ivory')})`
                    return <g key={kind} className={`sk-surfboard-${cap}-cap`} data-command={kind}
                        data-band-start={start} data-band-end={end} clipPath={`url(#${id(kind)})`}>
                        <path className={`sk-surfboard-${cap}-fill`} d={rail} fill={kind === 'tail' ? 'transparent' : fill}/>
                        {kind === 'tail' ? <>
                            <g className="sk-surfboard-panel-keycap">
                                <g clipPath={`url(#${id('tail-wood')})`}>{tailMaterial}</g>
                                <path className="sk-surfboard-panel-lip" d={band.path} stroke="transparent" strokeWidth={h * .065}/>
                                {seam && <path className="sk-surfboard-panel-lip" d={seam} stroke={`url(#${id('ivory-bevel')})`} strokeWidth={h * .075}/>}
                            </g>
                        </> : kind !== 'attack' && <>
                            <path className="sk-surfboard-panel-socket" d={rail} fill={`url(#${id('panel-depth')})`}/>
                            <g className="sk-surfboard-panel-keycap">
                                <g transform={`translate(${(start + end) / 2 * .018} ${h * .008}) scale(.982 .91)`}>
                                    <path d={rail} fill={fill}/>
                                    {cap !== 'command' && <path d={rail} fill={`url(#${id('grain')})`}/>}
                                    {band.art && <image className="sk-surfboard-recovery-fill" href={band.art}
                                        x={start} y={0} width={end - start + Math.min(h * .36, 30) / 2} height={h}
                                        preserveAspectRatio={kind === 'recovery-free' ? 'xMidYMin slice' : 'xMidYMid slice'}/>}
                                    <path className="sk-surfboard-panel-lip" d={rail} stroke={`url(#${id(cap === 'command' ? 'dice-bevel' : 'ivory-bevel')})`} strokeWidth={h * .065}/>
                                    {seam && <path className="sk-surfboard-panel-lip" d={seam} stroke={`url(#${id(cap === 'command' ? 'dice-bevel' : 'ivory-bevel')})`} strokeWidth={h * .075}/>}
                                </g>
                            </g>
                        </>}
                        {kind !== 'attack' && <path className="sk-surfboard-command-recess" d={band.path}
                            fill={`url(#${id('press-recess')})`} stroke={`url(#${id('press-recess')})`} strokeWidth={h * .045}
                            clipPath={kind === 'tail' ? `url(#${id('tail-wood')})` : undefined}/>}
                        {seam && <path className="sk-surfboard-band-seam" d={seam}/>}
                    </g>
                })}
                <path className="sk-surfboard-stringer" d={stringer}/>
                {face && <g className="sk-surfboard-attack-face" clipPath={`url(#${id('attack')})`}>
                    <path className="sk-surfboard-attack-socket" d={face.path}
                        fill={`url(#${id('attack-socket')})`}/>
                    <g clipPath={`url(#${id('attack-face')})`}>
                        {/* A separate keycap sits above its dark socket. Scale
                            only its painted surface; the real button never moves. */}
                        <g className="sk-surfboard-attack-cap">
                            <g transform={`translate(${(face.left + face.faceWidth / 2) * .036} ${h * .01}) scale(.964 1)`}>
                                <g transform={`translate(0 ${face.top * .075}) scale(1 .89)`}>
                                    <g clipPath={`url(#${id('attack-face')})`}>
                                        <image className="sk-surfboard-attack-fill" href={attackCommandArt}
                                            x={face.x} y={face.y} width={face.width} height={face.height}
                                            preserveAspectRatio="xMidYMid meet"/>
                                        <path d={face.path} fill={`url(#${id('attack-glaze')})`}/>
                                    </g>
                                    <path className="sk-surfboard-attack-bevel" d={face.path}
                                        stroke={`url(#${id('attack-bevel')})`} strokeWidth={h * .07}/>
                                </g>
                            </g>
                        </g>
                    </g>
                    <path className="sk-surfboard-command-recess" d={face.path}
                        fill={`url(#${id('press-recess')})`} stroke={`url(#${id('press-recess')})`} strokeWidth={h * .045}/>
                    <path className="sk-surfboard-attack-focus" d={face.path} fill="none"/>
                </g>}
            </g>
            <path className="sk-surfboard-rail" d={rail}/>
        </svg>
    </div>
}

// The roster owns personal resources. The deck owns commands and inventory.
function SurfboardHudCore({ inventory, actions, finish, compact }) {
    const core = useRef(null)
    const [size, setSize] = useState({ width: 360, height: 72, tailEnd: 0, noseStart: null, commands: [], inventoryOnly: false })
    const hasInventory = !!inventory, hasFinish = !!finish
    useLayoutEffect(() => {
        const node = core.current
        const tail = node.querySelector('.sk-surfboard-inventory')
        const nose = node.querySelector('.sk-surfboard-finish')
        const actionRow = node.querySelector('.sk-surfboard-actions')
        const commandButtons = [...node.querySelectorAll('.sk-surfboard-actions button:is(.r1-reopen-dice, .r1-drop-shortcut, .sk-recovery-option)')]
        const measure = () => {
            const { width, height, left, top } = node.getBoundingClientRect()
            if (!width || !height) return
            const gap = parseFloat(getComputedStyle(node).columnGap) || 0
            const tailRight = tail ? tail.getBoundingClientRect().right - left : 0
            // Keep the curved inventory edge out of non-band controls such
            // as recovery cards and mandatory movement guidance.
            const noseStart = nose ? nose.getBoundingClientRect().left - left - gap / 2 : null
            // Paint single-axis commands as contiguous slices of the same rail.
            // If content wraps vertically, retain the ordinary compact buttons
            // instead of painting a full-height band behind unrelated content.
            const visible = commandButtons.filter(button => button.getClientRects().length)
            const aligned = visible.every(button => {
                const rect = button.getBoundingClientRect()
                return Math.abs(rect.top + rect.height / 2 - top - height / 2) <= 2
            })
            const otherContent = [...node.querySelectorAll('.sk-surfboard-actions button, .sk-surfboard-actions .r1-turn-guidance > span, .sk-surfboard-actions .sk-personal-dock-guidance, .sk-surfboard-actions .surf-turn > strong')]
                .filter(element => !visible.includes(element) && element.getClientRects().length)
            const clear = visible.every(button => {
                const rect = button.getBoundingClientRect()
                return otherContent.every(element => {
                    const other = element.getBoundingClientRect()
                    return other.right <= rect.left + .5 || other.left >= rect.right - .5
                })
            })
            const hasContextActions = actionRow?.querySelector('.r1-turn-guidance:not(:empty)') ||
                (!(aligned && clear) && actionRow?.querySelector('.r1-recovery-actions'))
            const bend = Math.min(height * .36, 30) / 2
            const tailEnd = tail ? tailRight + gap / 2 - (hasContextActions ? Math.max(0, bend - gap / 2) : 0) : 0
            const commands = aligned && clear ? visible.map(button => {
                const rect = button.getBoundingClientRect()
                return {
                    kind: button.dataset.recoverySource ? 'recovery-' + button.dataset.recoverySource :
                        button.classList.contains('r1-drop-shortcut') ? 'attack' : 'dice',
                    art: button.dataset.recoverySource ? button.querySelector('img.r1-card-thumbnail')?.getAttribute('src') : undefined,
                    start: Math.max(tailEnd, rect.left - left - gap / 2),
                    end: Math.min(noseStart ?? width, rect.right - left + gap / 2),
                }
            }).filter(command => command.end > command.start) : []
            const inventoryOnly = !!tail && !nose && visible.length === 0 && otherContent.length === 0
            setSize(previous => previous.width === width && previous.height === height &&
                previous.tailEnd === tailEnd && previous.noseStart === noseStart && previous.inventoryOnly === inventoryOnly &&
                JSON.stringify(previous.commands) === JSON.stringify(commands) ? previous : { width, height, tailEnd, noseStart, commands, inventoryOnly })
        }
        measure()
        if (typeof ResizeObserver === 'undefined') return undefined
        const observer = new ResizeObserver(measure)
        for (const element of [node, tail, nose, actionRow, ...commandButtons]) if (element) observer.observe(element)
        return () => observer.disconnect()
    }, [hasInventory, hasFinish, actions, compact])
    return <div ref={core} className="sk-surfboard-core" data-compact={compact || undefined} data-finish={!!finish || undefined}
        data-integrated-commands={size.commands.length > 0 || undefined}>
        <SurfboardDeck {...size}/>
        {inventory && <div className="sk-surfboard-inventory">{inventory}</div>}
        {!compact && <div className="sk-surfboard-actions">{actions}</div>}
        {finish && <div className="sk-surfboard-finish">{finish}</div>}
    </div>
}

// Keep identity and resource ownership independent of the current acting
// player. Complex decisions occupy a separate tray above the persistent core.
export default function PlayerControlDock({ G, ctx, controllers, viewerPlayerId, showCardCount = true, inventory, details, finish, compact = false, children }) {
    const surfboard = useSurfboardHud()
    const id = viewerPlayerId === undefined ? resolveLocalViewerSeat(G, ctx, controllers) : viewerPlayerId
    const player = id == null ? null : G.players[id]
    if (id == null && React.Children.toArray(children).length === 0) return null
    if (surfboard && player) {
        return <div className="sk-personal-dock r1-glass" data-hud-layout="surfboard" role="group" aria-label="Player control dock">
            <div className="sk-surfboard-tray">{details}</div>
            <SurfboardHudCore inventory={inventory || (showCardCount ? <PersonalCardCount count={player.cards.length}/> : null)}
                compact={compact || React.Children.count(children) === 0} actions={children} finish={finish}/>
        </div>
    }
    return <div className="sk-personal-dock r1-glass" role="group" aria-label="Player control dock">
        <PersonalResources G={G} ctx={ctx} controllers={controllers} viewerPlayerId={id} showCardCount={showCardCount}/>
        {inventory}
        {details}
        {children}
    </div>
}
