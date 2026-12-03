import React, { useState } from 'react'
import './beachAmbient.css'

// Decorative only: randomness is isolated from match engines and player state.
const range = (min, max) => min + Math.random() * (max - min)
function nextFlight(index, first = false) {
    return {
        direction: (first ? index % 2 === 0 : Math.random() < .5) ? 1 : -1,
        height: range(8, 29),
        duration: range(24, 46),
        delay: first ? -range(1, 21) : range(1, 6),
        size: range(17, 29),
        drift: range(8, 27),
        wing: range(1.7, 3.2),
    }
}
function Bird({ index }) {
    const [flight, setFlight] = useState(() => nextFlight(index, true))
    const [cycle, setCycle] = useState(0)
    return <div key={cycle} className="sk-beach-flight" style={{
        top: flight.height + '%',
        '--flight-start': flight.direction === 1 ? '-8%' : '108%',
        '--flight-end': flight.direction === 1 ? '108%' : '-8%',
        '--flight-duration': flight.duration + 's',
        '--flight-delay': flight.delay + 's',
        '--flight-drift': flight.drift + 'px',
        '--wing-duration': flight.wing + 's',
    }} onAnimationEnd={event => {
        if (event.target !== event.currentTarget || event.animationName !== 'sk-beach-flight') return
        setFlight(nextFlight(index))
        setCycle(value => value + 1)
    }}>
        <svg className="sk-beach-bird" width={flight.size} height={flight.size * .6} viewBox="0 0 32 19">
            <g className="sk-beach-wings" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M2 5Q10 1 16 11Q22 1 30 5"/>
            </g>
            <path d="M14 11Q16 13 18 11" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
        </svg>
    </div>
}

export default function BeachAmbient() {
    return <div className="sk-beach" aria-hidden="true">
        <div className="sk-beach-sun"/>
        <svg className="sk-beach-landscape" viewBox="0 0 1440 900" preserveAspectRatio="none">
            <path d="M0 368Q70 318 155 350Q220 308 289 360L350 390H0Z" fill="var(--beach-island-far)"/>
            <path d="M950 390Q1020 360 1060 338Q1100 317 1150 355Q1200 311 1270 355Q1370 320 1440 353V410H950Z" fill="var(--beach-island)"/>
            <path d="M0 385Q720 373 1440 385V900H0Z" fill="var(--beach-ocean)"/>
            <path d="M0 458Q340 444 730 459T1440 458V900H0Z" fill="var(--beach-water)"/>
            <g className="sk-beach-ripples" fill="none" stroke="var(--beach-reflection)" strokeLinecap="round">
                <path d="M40 423Q135 419 220 424M460 437Q570 432 690 437M1030 420Q1145 415 1250 420" strokeWidth="2"/>
                <path d="M80 505Q230 494 350 505M665 475Q785 469 885 475M1050 512Q1170 503 1370 511" strokeWidth="3" opacity=".65"/>
                <path d="M0 555Q235 540 440 553M780 548Q955 532 1110 548" strokeWidth="2" opacity=".48"/>
            </g>
            <path d="M0 693C240 653 465 710 730 681S1220 625 1440 670V900H0Z" fill="var(--beach-sand)"/>
            <path d="M0 703C240 663 465 720 730 691S1220 635 1440 680L1440 710C1220 670 985 694 730 722S240 697 0 737Z" fill="var(--beach-wet-sand)" opacity=".8"/>
            <g className="sk-beach-tide sk-beach-tide--back">
                <path d="M-50 610C235 582 460 628 735 600S1230 549 1490 595L1490 659C1230 613 1010 634 735 663S235 645 -50 673Z" fill="var(--beach-shallow)" opacity=".62"/>
                <path d="M-50 673C235 645 460 691 735 663S1230 613 1490 659" stroke="var(--beach-foam)" strokeWidth="3" fill="none" opacity=".68"/>
            </g>
            <g className="sk-beach-tide sk-beach-tide--shore">
                <path d="M-50 640C235 612 465 660 730 630S1230 577 1490 625V680C1230 634 985 658 730 688S235 670 -50 710Z" fill="var(--beach-shallow)"/>
                <path d="M-50 710C235 670 465 718 730 688S1230 634 1490 680" stroke="var(--beach-foam)" strokeWidth="6" fill="none"/>
                <path d="M-50 701C235 661 465 709 730 679S1230 625 1490 671" stroke="var(--beach-foam)" strokeWidth="2" fill="none" opacity=".45"/>
            </g>
            <path d="M0 843Q220 809 440 847T900 845T1440 821V900H0Z" fill="var(--beach-foreground)" opacity=".48"/>
        </svg>
        <div className="sk-beach-sky-birds">{[0, 1, 2, 3].map(index => <Bird key={index} index={index}/>)}</div>
    </div>
}
