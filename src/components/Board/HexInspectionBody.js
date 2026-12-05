import React from 'react'
import { hexNumber } from '../../map/layout/hexNumber'
import { HEX_CAPACITY } from '../../game/r1/SurfKingR1'
import PlayerIcon from './PlayerIcon'
import EnergyMeter from './EnergyMeter'
import { useSurfboardHud } from './PlayerControlDock'
import { HexEffects, FeedbackIcon, terrainArt, compactHexAction, VisualDetails } from './r1FeedbackVisuals'

export default function HexInspectionBody({ hexFeedback, expanded = false }) {
    const visual = useSurfboardHud()
    const capacity = hexFeedback.capacity ?? HEX_CAPACITY
    const singleAmuletBlock =
        hexFeedback?.occupants?.length === 1 &&
        hexFeedback.occupants[0].blocked === 'Amulet' &&
        hexFeedback.action === 'This opponent is protected.'
    return (
        <div className="r1-inspection-body r1-hex-elements">
            <div className="r1-inspection-heading">
                <strong>Hex {hexFeedback.number ?? hexNumber(hexFeedback.id)}</strong>
                <span
                    className="r1-hex-number"
                    aria-label={(hexFeedback.occupants?.length || 0) + ' of ' + capacity + ' spaces occupied'}
                >
                    <span className="r1-hex-capacity" aria-hidden="true">
                        {Array.from({ length: capacity }, (_, i) => (
                            <i key={i} data-occupied={i < (hexFeedback.occupants?.length || 0)} />
                        ))}
                    </span>
                    {hexFeedback.full ? ' Full' : ''}
                </span>
            </div>
            <div className="r1-hex-terrain">
                {terrainArt[hexFeedback.title] ? (
                    <img className="r1-inspection-art" src={terrainArt[hexFeedback.title]} alt="" />
                ) : (
                    <span className="r1-inspection-symbol">
                        <FeedbackIcon kind={hexFeedback.title === 'Beach' ? 'flag' : 'wave'} />
                    </span>
                )}
                <div className="r1-hex-element-body">
                    <strong>{hexFeedback.title}</strong>
                    <HexEffects info={hexFeedback} visual={visual} />
                    {hexFeedback.entry && (visual && ['Shark','Stone','Storm','Island','Cyclone','Beach'].includes(hexFeedback.title)
                        ? <VisualDetails><span className="r1-hex-entry">{hexFeedback.entry}</span></VisualDetails>
                        : <span className="r1-hex-entry">{hexFeedback.entry}</span>)}
                </div>
            </div>
            {hexFeedback.occupants?.map((p) => (
                <div
                    key={p.position}
                    className="r1-hex-occupant"
                    role="group"
                    aria-label={'Player ' + (p.position + 1) + ' details'}
                >
                    <PlayerIcon playerId={p.position} variant="r1-hex-player-avatar" />
                    <div className="r1-hex-element-body">
                        <div className="r1-hex-player-line">
                            <EnergyMeter energy={p.energy} cap={hexFeedback.energyCap ?? 5} />
                        </div>
                        {p.states
                            ?.filter((state) => !(singleAmuletBlock && state === 'Amulet · Protected'))
                            .map((state) => (
                                <span key={state} className="r1-hex-player-status">
                                    <FeedbackIcon
                                        kind={
                                            state.includes('Protected') || state.includes('shield')
                                                ? 'shield'
                                                : state === 'Winner' || state === 'Finished'
                                                ? 'flag'
                                                : 'wave'
                                        }
                                    />
                                    {state}
                                </span>
                            ))}
                        {p.eligible &&
                            !(
                                hexFeedback.occupants.length === 1 &&
                                ['Attack here', 'Drop In'].includes(compactHexAction(hexFeedback))
                            ) && (
                                <span className="r1-hex-player-status" data-eligible="true">
                                    <FeedbackIcon kind="target" />
                                    Eligible target
                                </span>
                            )}
                        {p.blocked &&
                            !singleAmuletBlock &&
                            !(
                                hexFeedback.occupants.length === 1 && p.blocked.includes(compactHexAction(hexFeedback))
                            ) && (
                                <span className="r1-hex-player-status" title={p.blocked}>
                                    <FeedbackIcon kind="blocked" />
                                    {p.blocked}
                                </span>
                            )}
                    </div>
                </div>
            ))}
            {!expanded && (
                <span className="r1-hex-action">
                    <FeedbackIcon
                        kind={
                            hexFeedback.status === 'ready'
                                ? 'active'
                                : hexFeedback.status === 'preview'
                                ? 'move'
                                : 'lock'
                        }
                    />
                    {singleAmuletBlock ? 'Amulet · Protected' : compactHexAction(hexFeedback)}
                </span>
            )}
            <span className="r1-sr-only">
                {hexFeedback.entry} {hexFeedback.occupantText} {hexFeedback.action} {hexFeedback.risk}
            </span>
        </div>
    )
}
