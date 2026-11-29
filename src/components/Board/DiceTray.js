import React, { useLayoutEffect, useState } from 'react'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'
import { DICE_ROLL_MS } from '../../game/actionPresentationTiming'
import { TABLE_WIDTH, TABLE_HEIGHT, SETTLE_MS, sampleTableDie, projectTableDie } from './diceTrayMotion'
import './DiceTray.css'

function shadeColor(hex, shade) {
    const n = parseInt((hex || '#e5e5e5').slice(1),16)
    return 'rgb(' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v=>Math.min(255,Math.round(v*shade+20))).join(',') + ')'
}
function useProgress(duration, reduced) {
    const [progress,setProgress] = useState(reduced ? 1 : 0)
    useLayoutEffect(()=>{
        setProgress(reduced ? 1 : 0)
        if (reduced) return
        let start, request
        const tick = now => {
            if (start === undefined) start = now
            const p = Math.min(1,(now-start)/duration)
            setProgress(p)
            if (p < 1) request = requestAnimationFrame(tick)
        }
        request = requestAnimationFrame(tick)
        return ()=>cancelAnimationFrame(request)
    },[duration,reduced])
    return progress
}
function ProjectedDie({ die, color, classic, rolling }) {
    const { faces, shadow, half, height, valuePoint } = projectTableDie(die.pose, classic)
    return <g className="sk-table-die" data-value={rolling ? undefined : die.value} data-player={die.id}>
        <ellipse cx={shadow[0]} cy={shadow[1]+4} rx={half*1.12+height*.06} ry={half*.39+height*.025} fill="#001d2c" opacity={Math.max(.14,.52-height*.004)}/>
        {faces.map(face=><g key={face.index}>
            <polygon points={face.outline} fill={shadeColor(color,face.shade*.79)} stroke="#153b49" strokeWidth=".85" strokeLinejoin="round"/>
            <polygon points={face.inset} fill={shadeColor(color,face.shade)} stroke="#ffffff64" strokeWidth=".75" strokeLinejoin="round"/>
            {face.dots.map((dot,i)=><polygon key={i} points={dot} fill="#17333e"/>)}
        </g>)}
        {!rolling && <text x={valuePoint[0]} y={valuePoint[1]+15} className="sk-table-value">{die.value}</text>}
    </g>
}
function DiceAnimation({ model, reduced }) {
    const { attackerId, defenderId, attackerDice, defenderDice, rolling, classic } = model
    const progress = useProgress(rolling ? DICE_ROLL_MS : SETTLE_MS, reduced)
    const many = Math.max(attackerDice.length,defenderDice.length)>2
    const teams = [{ id:attackerId, dice:attackerDice, side:-1, label:'Attack' },{ id:defenderId, dice:defenderDice, side:1, label:'Defense' }]
    const dice = teams.flatMap(({id,dice,side})=>dice.map((value,index)=>({id,value,index,side,
        pose:sampleTableDie({side,index,count:dice.length,many,value,classic,rolling,progress})})))
        .filter(d=>d.pose.visible).sort((a,b)=>a.pose.z-b.pose.z)
    return <div className="sk-table-dice" data-rolling={rolling}
        role={rolling ? undefined : 'status'} aria-hidden={rolling ? true : undefined}
        aria-label={rolling ? undefined : 'Settled dice: Player '+(attackerId+1)+': '+attackerDice.join(', ')+'; Player '+(defenderId+1)+': '+defenderDice.join(', ')}>
        <svg viewBox={'0 0 '+TABLE_WIDTH+' '+TABLE_HEIGHT} aria-hidden="true">
            {(!reduced || !rolling) && dice.map(d=><ProjectedDie key={d.side+':'+d.index} die={d} color={PLAYER_BOARD_COLORS[d.id]} classic={classic} rolling={rolling}/>)}
            {teams.map(t=><g key={t.side}>
                <rect x={TABLE_WIDTH/2+t.side*(many?148:104)-61} y="216" width="122" height="24" rx="12" fill="#0b3543e8" stroke={PLAYER_BOARD_COLORS[t.id]} strokeWidth="1.6"/>
                <text x={TABLE_WIDTH/2+t.side*(many?148:104)} y="232" className="sk-table-label">Player {t.id+1} · {t.label}</text>
            </g>)}
            <text x={TABLE_WIDTH/2} y="174" className="sk-table-versus">{rolling && reduced ? 'Rolling dice…' : 'VS'}</text>
        </svg>
    </div>
}
// The match root owns the animation, independent of board view and dock.
export default function DiceTray({ model, reduced = false, cueKey }) {
    if (!model) return null
    return <DiceAnimation key={model.rolling ? 'rolling' : cueKey || 'settled'} model={model} reduced={reduced}/>
}
