import React from 'react'

const DIE_PIPS = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
}

export default function DiceFace({ value, lost }) {
    return (
        <span className="r1-die" data-lost={lost} data-empty={value == null} data-value={value} aria-hidden="true">
            {value == null
                ? '–'
                : Array.from({ length: 9 }, (_, index) => (
                      <i key={index} className="r1-die-pip" data-visible={DIE_PIPS[value]?.includes(index) || false} />
                  ))}
        </span>
    )
}

