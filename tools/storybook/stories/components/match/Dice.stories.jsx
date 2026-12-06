import React from 'react'
import DiceTray from '../../../../../src/components/Board/DiceTray'
import DiceComparison from '../../../../../src/components/Board/DiceComparison'
import { DICE_ROLL_MS } from '../../../../../src/game/actionPresentationTiming'
import SurfboardDiceIcon from '../../../../../src/components/Board/SurfboardDiceIcon'
import CoastalGameSurface from '../../../preview/CoastalGameSurface'

const base={attackerId:0,defenderId:2,attackerDice:[4,1],defenderDice:[5],attackerLoss:1,defenderLoss:0,rolling:false,classic:false}
function DiceReview({model,reduced}) {
    const [play,setPlay]=React.useState(0)
    return <CoastalGameSurface><div style={{padding:20,maxWidth:600,margin:'auto'}}>
        <DiceTray model={model} reduced={reduced} cueKey={String(play)}/>
        <button type="button" onClick={()=>setPlay(p=>p+1)}>Replay</button>
    </div></CoastalGameSurface>
}
export default {tags:['autodocs'],title:'Components/Match/Dice',component:DiceReview,args:{model:base,reduced:false}}
export const OfficialIcon={render:()=> <CoastalGameSurface><div className="surf-match" style={{padding:24}}><span className="r1-dice-option-face" style={{width:64,height:68}}><SurfboardDiceIcon/></span></div></CoastalGameSurface>}
export const Confrontation={parameters:{docs:{description:{story:'Paired physical dice stay near their impact positions after a small damped recoil. Unmatched dice remain at rest. Replay uses the same recorded values.'}}}}
export const TradingBlows={args:{model:{...base,attackerDice:[6,2],defenderDice:[5,4],attackerLoss:1,defenderLoss:1}}}
export const DefenderWinsTie={args:{model:{...base,attackerDice:[4],defenderDice:[4]}}}
export const HistoricalFreeTie={args:{model:{...base,attackerDice:[4],defenderDice:[4],attackerLoss:0}}}
export const Classic={args:{model:{...base,classic:true,attackerDice:[5,0],defenderDice:[4,0],attackerLoss:1,defenderLoss:1}}}
export const ReducedMotion={args:{reduced:true}}

function ContinuousThrow() {
    const [run,setRun]=React.useState(0)
    const [stage,setStage]=React.useState('rolling')
    const scope=React.useMemo(()=>({run}),[run])
    React.useEffect(()=>{
        setStage('rolling')
        const gap=setTimeout(()=>setStage('gap'),DICE_ROLL_MS)
        const result=setTimeout(()=>setStage('result'),DICE_ROLL_MS+120)
        return ()=>{clearTimeout(gap);clearTimeout(result)}
    },[run])
    const pending={...base,attackerDice:[null,null],defenderDice:[null],rolling:true}
    return <CoastalGameSurface><div style={{padding:20,maxWidth:600,margin:'auto'}}>
        <DiceTray model={stage==='rolling'?pending:stage==='result'?base:null} continuityKey={scope} cueKey={'combat:'+run}/>
        <button type="button" onClick={()=>setRun(r=>r+1)}>Replay</button>
    </div></CoastalGameSurface>
}
export const ThrowToConfrontation={render:()=> <ContinuousThrow/>}

function StaticDice({attackDice,defenseDice,result,density='compact'}) {
    return <CoastalGameSurface><div className="surf-match" style={{padding:24,width:'100%',maxWidth:density==='compact'?300:420,boxSizing:'border-box'}}>
        <DiceComparison attackDice={attackDice} defenseDice={defenseDice} result={result} attackerId={0} defenderId={2} density={density}/>
    </div></CoastalGameSurface>
}
const paired = (attackDice,defenseDice,attackerLoss,defenderLoss,density='compact') => ({
    render:StaticDice,args:{attackDice,defenseDice,result:{attackerLoss,defenderLoss},density}
})
export const ResultOneByOne = paired([4],[2],0,1)
export const ResultTwoByOne = paired([6,1],[4],0,1)
export const ResultOneByTwo = paired([4],[5,1],1,0)
export const ResultMixed = paired([6,2],[5,3],1,1,'full')
export const ResultMixedCompact = paired([6,2],[5,3],1,1)
export const ResultDoubleWin = paired([6,5],[4,2],0,2)
export const ResultDefenderTie = paired([5,3],[5,3],2,0)
export const ResultHistoricalTie = paired([5,3],[5,3],0,0)
export const ResultClassic = paired([5,3,1,0],[4,3,2,0],3,1)
export const ResultUnknown = {render:StaticDice,args:{attackDice:[5,3],defenseDice:[5,2],result:null}}
