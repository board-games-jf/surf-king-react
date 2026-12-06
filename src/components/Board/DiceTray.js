import React, { useEffect, useId, useLayoutEffect, useState } from 'react'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'
import { DICE_ROLL_MS } from '../../game/actionPresentationTiming'
import { TABLE_WIDTH, TABLE_HEIGHT, SETTLE_MS, CONFRONT_MS, sampleTableDie, projectTableDie, confrontationPose } from './diceTrayMotion'
import './DiceTray.css'
import { getDicePairs, dieOutcome } from './diceCombatPairs'

function materialColor(hex, shade, shine = 0) {
    const n = parseInt((hex || '#e5e5e5').slice(1),16)
    return 'rgb(' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v=>
        Math.round(Math.min(255,(v*shade+9)*(1-shine)+255*shine))).join(',') + ')'
}
function useProgress(duration, reduced, phaseKey) {
    const [progress,setProgress] = useState(reduced ? 1 : 0)
    useLayoutEffect(()=>{
        setProgress(reduced ? 1 : 0)
        if (reduced) return
        const start = performance.now()
        let request
        const tick = now => {
            const p = Math.min(1,(now-start)/duration)
            setProgress(p)
            if (p < 1) request = requestAnimationFrame(tick)
        }
        request = requestAnimationFrame(tick)
        return ()=>cancelAnimationFrame(request)
    },[duration,reduced,phaseKey])
    return progress
}
function ProjectedDie({ die, color, classic, rolling, shadowId }) {
    const id = useId()
    const { faces, bevels, shadow, half, height, valuePoint } = projectTableDie(die.pose, classic)
    const contact = Math.max(.12,.63-height*.006)
    return <g className="sk-table-die" data-value={rolling ? undefined : die.value} data-player={die.id} data-combat-outcome={die.outcome}>
        <ellipse cx={shadow[0]} cy={shadow[1]+3} rx={half*1.48+height*.13} ry={half*.61+height*.045}
            fill={'url(#'+shadowId+')'} opacity={Math.max(.16,.68-height*.0045)}/>
        <ellipse cx={shadow[0]} cy={shadow[1]+2} rx={half*.89} ry={half*.27}
            fill={'url(#'+shadowId+')'} opacity={contact}/>
        <defs>
            {faces.map(face=><React.Fragment key={face.index}>
                <linearGradient id={id+'-face-'+face.index} x1="0" y1="0" x2=".85" y2="1">
                    <stop offset="0" stopColor={materialColor(color,face.shade,face.shine+.10)}/>
                    <stop offset=".46" stopColor={materialColor(color,face.shade,face.shine*.45)}/>
                    <stop offset="1" stopColor={materialColor(color,face.shade*.80,0)}/>
                </linearGradient>
                <linearGradient id={id+'-rim-'+face.index} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={materialColor(color,face.shade*.43)}/>
                    <stop offset=".55" stopColor={materialColor(color,face.shade*.78)}/>
                    <stop offset="1" stopColor={materialColor(color,face.shade,face.shine+.22)}/>
                </linearGradient>
            </React.Fragment>)}
            <linearGradient id={id+'-pip'} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#071b26"/>
                <stop offset="1" stopColor="#243f4c"/>
            </linearGradient>
        </defs>
        {bevels.map((patch,i)=>{
            const fill=materialColor(color,patch.shade,patch.shine)
            return <polygon key={i} points={patch.outline} fill={fill} stroke={fill} strokeWidth=".45" strokeLinejoin="round"/>
        })}
        {faces.map(face=><g key={face.index}>
            <polygon points={face.outline} fill={'url(#'+id+'-face-'+face.index+')'}
                stroke={materialColor(color,face.shade,face.shine)} strokeWidth=".35" strokeLinejoin="round"/>
            {face.dots.map((dot,i)=><g key={i}>
                <polygon points={dot.rim} fill={'url(#'+id+'-rim-'+face.index+')'}/>
                <polygon points={dot.well} fill={'url(#'+id+'-pip)'}/>
            </g>)}
        </g>)}
        {!rolling && <text x={valuePoint[0]} y={valuePoint[1]+15} className="sk-table-value">{die.value}</text>}
        {['win','loss'].includes(die.outcome) && <g transform={'translate('+(valuePoint[0]+23)+' '+(valuePoint[1]-27)+')'}><circle r="10" fill={die.outcome === 'win' ? '#287650' : '#a6433f'} stroke="#fff9ef" strokeWidth="1.5"/><path d={die.outcome === 'win' ? 'M-5 0 L-1 4 L5 -4' : 'M-4 -4 L4 4 M4 -4 L-4 4'} stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/></g>}
        {die.outcome === 'loss' && <text x={valuePoint[0]} y={valuePoint[1]-45} className="sk-table-damage">−1 ⚡</text>}
    </g>
}
function DiceAnimation({ model, reduced, cueKey }) {
    const { attackerId, defenderId, attackerDice, defenderDice, rolling, classic } = model
    const shadowId = useId()
    const hasRecordedLoss = Number.isInteger(model.attackerLoss) && Number.isInteger(model.defenderLoss)
    const pairs = rolling ? [] : getDicePairs(attackerDice, defenderDice, hasRecordedLoss ? model : null)
    const pairCount = Math.min(attackerDice.length, defenderDice.length)
    const progress = useProgress(rolling ? DICE_ROLL_MS : CONFRONT_MS, reduced, rolling ? 'rolling' : cueKey)
    const settle = rolling ? progress : Math.min(1, progress * CONFRONT_MS / SETTLE_MS)
    const many = Math.max(attackerDice.length,defenderDice.length)>2
    const teams = [{ id:attackerId, dice:attackerDice, side:-1, label:'Attacker' },{ id:defenderId, dice:defenderDice, side:1, label:'Defender' }]
    const dice = teams.flatMap(({id,dice,side})=>dice.map((value,index)=>{
        const pair = pairs[index]
        const pose = sampleTableDie({side,index,count:dice.length,many,value,classic,rolling,progress:settle})
        const compared = !rolling && hasRecordedLoss && index < pairCount && progress >= .18 + (index + .45) * .68 / pairCount
        const outcome = compared ? dieOutcome(pair, side < 0) : undefined
        return {id,value,index,side,outcome,pose:rolling ? pose : confrontationPose(pose,{side,index,pairCount,outcome:pair?.result,progress})}
    }))
        .filter(d=>d.pose.visible).sort((a,b)=>a.pose.z-b.pose.z)
    return <div className="sk-table-dice" data-rolling={rolling} data-confrontation-settled={!rolling && progress >= .86}
        role={rolling ? undefined : 'status'} aria-hidden={rolling ? true : undefined}
        aria-label={rolling ? undefined : 'Settled dice: Attacker, Player '+(attackerId+1)+': '+attackerDice.join(', ')+'; Defender, Player '+(defenderId+1)+': '+defenderDice.join(', ') + (hasRecordedLoss ? '; −'+model.attackerLoss+' ⚡ / −'+model.defenderLoss+' ⚡' : '')}>
        <svg viewBox={'0 0 '+TABLE_WIDTH+' '+TABLE_HEIGHT} aria-hidden="true">
            <defs><radialGradient id={shadowId}><stop offset="0" stopColor="#001822"/><stop offset=".52" stopColor="#001822" stopOpacity=".63"/><stop offset="1" stopColor="#001822" stopOpacity="0"/></radialGradient></defs>
            {(!reduced || !rolling) && dice.map(d=><ProjectedDie key={d.side+':'+d.index} die={d} color={PLAYER_BOARD_COLORS[d.id]} classic={classic} rolling={rolling} shadowId={shadowId}/>)}
            {teams.map(t=><g key={t.side}>
                <rect x={TABLE_WIDTH/2+t.side*(many?148:104)-82} y="216" width="164" height="24" rx="12" fill="#0b3543e8" stroke={PLAYER_BOARD_COLORS[t.id]} strokeWidth="1.6"/>
                <text x={TABLE_WIDTH/2+t.side*(many?148:104)} y="232" className="sk-table-label">Player {t.id+1} · {t.label}</text>
            </g>)}
            <text x={TABLE_WIDTH/2} y="174" className="sk-table-versus">{rolling && reduced ? 'Rolling dice…' : 'VS'}</text>
        </svg>
    </div>
}
// The match root owns the animation, independent of board view and dock.
export const DICE_HANDOFF_MS = 1000

export default function DiceTray({ model, reduced = false, cueKey, continuityKey }) {
    // Keep the last rolling pose across a bounded same-snapshot result gap.
    // A changed snapshot, cancellation or new result invalidates the hold.
    const [held, setHeld] = useState(null)
    if (model?.rolling && continuityKey != null) {
        if (held?.model !== model || held?.key !== continuityKey) setHeld({ model, key: continuityKey })
    } else if (held && (model || held.key !== continuityKey)) setHeld(null)
    const waiting = !model && held?.key === continuityKey ? held?.model : null
    useEffect(() => {
        if (!waiting) return
        const timer = setTimeout(() => setHeld(null), DICE_HANDOFF_MS)
        return () => clearTimeout(timer)
    }, [waiting])
    const visible = model || waiting
    if (!visible) return null
    // No remount on rolling -> resolved: the same keyed physical dice settle.
    return <DiceAnimation model={visible} reduced={reduced} cueKey={cueKey}/>
}
