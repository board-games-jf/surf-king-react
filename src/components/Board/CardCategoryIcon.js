import React from 'react'

// Presentation families, not engine card categories. All symbols use one
// maritime visual language. Attack is a breaking impact wave, not a weapon.
export default function CardCategoryIcon({ tone, className }) {
    const symbols = {
        attack: <><path d="M2 19c4-1 5-7 9-11 4-5 10-4 12 1-5-3-9 0-7 4 1 3 4 4 7 3M2 22c4-2 6-2 10 0s7 1 11-1"/><path d="m3 5 2 2M8 2l1 3M20 2l-2 2"/></>,
        obstacle: <><path d="m3 16 6-10 4 5 3-3 5 8M2 19c3-2 5-2 8 0s5 2 8 0 4-1 5 0M2 22c3-2 5-2 8 0s5 2 8 0 4-1 5 0"/></>,
        recovery: <><path d="M3 10a9 9 0 0 1 15-5l2 2V3m1 11a9 9 0 0 1-15 5l-2-2v4"/><path d="m13 5-6 8h5l-1 6 6-9h-5z" fill="currentColor" stroke="none"/></>,
        protection: <><path d="m12 2 8 3v6c0 5-4 8-8 11-4-3-8-6-8-11V5z"/><path d="M7 14c2-1 2-4 5-5 3-1 5 2 4 3-2-2-4 0-2 2l3 1"/></>,
        jump: <><path d="M3 14Q10 1 21 8m-5-1 5 1-2-5M2 21c4-3 7 2 11 0s5-3 10 0"/><path d="M7 15c2-3 7-5 10-5-1 4-5 7-10 5Z" fill="currentColor" stroke="none"/></>,
        move: <><path d="M2 7c5-3 7 3 12 0l5-3m-3 0 4-1-1 5M2 13c5-3 7 3 12 0l5-3m-3 0 4-1-1 5M2 19c5-3 7 3 12 0l5-3m-3 0 4-1-1 5"/></>,
    }
    return <svg className={className} data-card-symbol={tone} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{symbols[tone]}</svg>
}
