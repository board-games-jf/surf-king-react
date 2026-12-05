import React, { useEffect, useRef, useState } from 'react'
import { createBirdFlight, birdFlightPath } from './birdFlight.mjs'
import './beachAmbient.css'
import IllustratedBeach from './IllustratedBeach'

// Decorative only: CSS motion paths are independent of match engines and player state.
function Bird({ index, width, height }) {
    const [flight, setFlight] = useState(() => createBirdFlight(index, true))
    const [cycle, setCycle] = useState(0)
    const ready = width > 0 && height > 0
    return <div key={cycle} className="sk-beach-flight" data-route-ready={ready} data-direction={flight.direction} data-returning={flight.returning} style={{
        '--flight-path': ready ? 'path("' + birdFlightPath(flight.segments,width,height) + '")' : 'none',
        '--flight-duration': flight.duration + 's',
        '--flight-delay': flight.delay + 's',
        '--wing-duration': flight.wing + 's',
        '--wing-delay': flight.wingDelay + 's',
        '--flight-bank': flight.bank + 'deg',
        '--bank-duration': flight.bankDuration + 's',
    }} onAnimationEnd={event => {
        if (event.target !== event.currentTarget || event.animationName !== 'sk-beach-flight') return
        setFlight(createBirdFlight(index))
        setCycle(value => value + 1)
    }}>
        <div className="sk-beach-glide">
            <svg className="sk-beach-bird" width={flight.size} height={flight.size * .6} viewBox="0 0 32 19">
                <g className="sk-beach-wing sk-beach-wing--left">
                    <path d="M16 10C12 6 8 3 2 4C5 6 7 9 10 10Q13 11 16 11Z" fill="currentColor"/>
                </g>
                <g className="sk-beach-wing sk-beach-wing--right">
                    <path d="M16 10C20 6 24 3 30 4C27 6 25 9 22 10Q19 11 16 11Z" fill="currentColor"/>
                </g>
                <path d="M14.4 8.8Q16 7 17.6 8.8L17 13.5L16 15L15 13.5Z" fill="currentColor"/>
            </svg>
        </div>
    </div>
}

function SkyBirds() {
    const sky = useRef(null)
    const [size, setSize] = useState({ width: 0, height: 0 })
    useEffect(() => {
        const node = sky.current
        if (!node) return
        const update = () => {
            const width = node.clientWidth, height = node.clientHeight
            setSize(previous => previous.width === width && previous.height === height ? previous : { width, height })
        }
        update()
        if (typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', update)
            return () => window.removeEventListener('resize', update)
        }
        const observer = new ResizeObserver(update)
        observer.observe(node)
        return () => observer.disconnect()
    }, [])
    return <div ref={sky} className="sk-beach-sky-birds">{[0,1,2,3].map(index => <Bird key={index} index={index} {...size}/>)}</div>
}

export default function BeachAmbient({ illustrated = false, theme = 'light', paused = false }) {
    return <div className="sk-beach" aria-hidden="true">
        <div className="sk-beach-sun"/>
        <svg className="sk-beach-landscape" viewBox="0 0 1440 900" preserveAspectRatio="none">
            <defs>
                <linearGradient id="sk-beach-sea-paint" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop stopColor="var(--beach-ocean)"/>
                    <stop offset="60%" stopColor="var(--beach-water)"/>
                    <stop offset="100%" stopColor="var(--beach-shallow)"/>
                </linearGradient>
                <linearGradient id="sk-beach-sand-paint" x1="0%" y1="0%" x2="18%" y2="100%">
                    <stop stopColor="var(--beach-wet-sand)"/>
                    <stop offset="30%" stopColor="var(--beach-sand)"/>
                    <stop offset="100%" stopColor="var(--beach-foreground)"/>
                </linearGradient>
                <linearGradient id="sk-beach-wash-paint" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop stopColor="var(--beach-water)" stopOpacity=".1"/>
                    <stop offset="70%" stopColor="var(--beach-shallow)" stopOpacity=".85"/>
                    <stop offset="100%" stopColor="var(--beach-foam)" stopOpacity=".7"/>
                </linearGradient>
            </defs>
            <path d="M0 368Q70 318 155 350Q220 308 289 360L350 390H0Z" fill="var(--beach-island-far)"/>
            <path d="M950 390Q1020 360 1060 338Q1100 317 1150 355Q1200 311 1270 355Q1370 320 1440 353V410H950Z" fill="var(--beach-island)"/>
            <path d="M0 385Q720 373 1440 385V900H0Z" fill="url(#sk-beach-sea-paint)"/>
            <path d="M0 458Q340 444 730 459T1440 458V900H0Z" fill="url(#sk-beach-sea-paint)" opacity=".55"/>
            <g className="sk-beach-ripples" fill="none" stroke="var(--beach-reflection)" strokeLinecap="round">
                <path d="M40 423Q135 419 220 424M460 437Q570 432 690 437M1030 420Q1145 415 1250 420" strokeWidth="2"/>
                <path d="M80 505Q230 494 350 505M665 475Q785 469 885 475M1050 512Q1170 503 1370 511" strokeWidth="3" opacity=".65"/>
                <path d="M0 555Q235 540 440 553M780 548Q955 532 1110 548" strokeWidth="2" opacity=".48"/>
            </g>
            <path d="M0 693C240 653 465 710 730 681S1220 625 1440 670V900H0Z" fill="url(#sk-beach-sand-paint)"/>
            <path d="M0 703C240 663 465 720 730 691S1220 635 1440 680L1440 710C1220 670 985 694 730 722S240 697 0 737Z" fill="var(--beach-wet-sand)" opacity=".8"/>
            <g className="sk-beach-tide sk-beach-tide--back">
                <path d="M-50 610C235 582 460 628 735 600S1230 549 1490 595L1490 659C1230 613 1010 634 735 663S235 645 -50 673Z" fill="url(#sk-beach-wash-paint)" opacity=".62"/>
                <path d="M-50 673C235 645 460 691 735 663S1230 613 1490 659" stroke="var(--beach-foam)" strokeWidth="3" fill="none" opacity=".68"/>
            </g>
            <g className="sk-beach-tide sk-beach-tide--shore">
                <path d="M-50 640C235 612 465 660 730 630S1230 577 1490 625V680C1230 634 985 658 730 688S235 670 -50 710Z" fill="url(#sk-beach-wash-paint)"/>
                <path d="M-50 710C235 670 465 718 730 688S1230 634 1490 680" stroke="var(--beach-foam)" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity=".8"/>
                <path d="M-50 701C235 661 465 709 730 679S1230 625 1490 671" stroke="var(--beach-foam)" strokeWidth="1.8" strokeDasharray="23 5 7 9 42 13" strokeLinecap="round" fill="none" opacity=".42"/>
            </g>
            <g fill="none" stroke="var(--beach-wet-sand)" strokeLinecap="round" opacity=".22">
                <path d="M34 782Q92 773 140 778M300 811Q340 802 402 809M610 766Q660 758 728 761M1020 786Q1100 767 1170 779M1270 842Q1340 829 1410 835" strokeWidth="2"/>
                <path d="M188 852Q205 847 227 849M475 866Q504 858 546 861M815 835Q858 826 897 831" strokeWidth="1.2"/>
            </g>
            <path d="M0 843Q220 809 440 847T900 845T1440 821V900H0Z" fill="var(--beach-foreground)" opacity=".15"/>
        </svg>
        <div className="sk-beach-grain"/>
        <SkyBirds/>
        {illustrated && <IllustratedBeach key={theme} theme={theme} paused={paused}/>}
    </div>
}
