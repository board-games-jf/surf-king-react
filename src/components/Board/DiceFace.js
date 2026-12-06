import React from 'react'

const DIE_PIPS = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
}

export default function DiceFace({ value, lost, outcome }) {
    return (
        <span className="r1-die" data-lost={outcome ? outcome === 'loss' : lost} data-outcome={outcome} data-empty={value == null} data-value={value} aria-hidden="true">
            {value == null
                ? '–'
                : value === 0 ? <span className="sk-dice-zero">0</span>
                : Array.from({ length: 9 }, (_, index) => (
                      <i key={index} className="r1-die-pip" data-visible={DIE_PIPS[value]?.includes(index) || false} />
                  ))}
            {value != null && ['win','loss'].includes(outcome) && <span className="sk-dice-mark" data-outcome={outcome}>{outcome === 'win' ? '✓' : '×'}</span>}
        </span>
    )
}

