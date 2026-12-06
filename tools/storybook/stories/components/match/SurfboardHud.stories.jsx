import React from 'react'
import { useReviewMode } from '../../../preview/ReviewTheme'
import ReviewApplicability from '../../../preview/ReviewApplicability'
import TurnDockPreview from '../../../preview/TurnDockPreview'
import CoastalGameSurface from '../../../preview/CoastalGameSurface'
import SurfboardCommandStates from '../../../preview/SurfboardCommandStates'

function TurnDockReview(args) {
    const { edition } = useReviewMode()
    return <ReviewApplicability editions={args.postMovement || args.conquest || args.recovery || args.movePhase || args.matchMessage || args.handNames ? ['dynamic', 'fixed'] : ['dynamic', 'fixed', 'classic']}>
        <CoastalGameSurface><TurnDockPreview isolated key={[edition, args.energy, args.cardCount, args.waiting, args.postMovement, args.conquest, args.conquestOutcome, args.recovery, args.initialHandOpen, args.initialInspectionIndex, args.movePhase, args.commandState, args.matchMessage, args.tabletopResults, args.handNames].join(':')} {...args} edition={edition}/></CoastalGameSurface>
    </ReviewApplicability>
}

export default { tags: ['autodocs'],
    title: 'Components/Match/Surfboard HUD', id: 'current-turn-dock',
    component: TurnDockReview,
    args: { energy: 3, cardCount: 2, waiting: false, postMovement: false, recovery: false },
    argTypes: {
        energy: { control: { type: 'range', min: 0, max: 5, step: 1 } },
        cardCount: { control: { type: 'range', min: 0, max: 5, step: 1 } },
        waiting: { control: 'boolean' },
        postMovement: { control: 'boolean' },
        conquest: { control: false },
        conquestOutcome: { control: false },
        recovery: { control: false },
        initialHandOpen: { control: false },
        initialInspectionIndex: { control: false },
        handNames: { control: false },
        movePhase: { control: false },
        matchMessage: { control: false },
        commandState: { control: { type: 'select' }, options: ['ready', 'dice', 'attack'] },
    },
    parameters: { docs: { description: { component:
        'The actual surfboard HUD and edition-specific controls, centered on a neutral themed canvas without the map, roster, round progress or public card piles. Only the deck and its own disclosures are included. The intrinsic-width deck restores the original curved ivory inventory rail keycap and its interaction states from the pre-redesign reference 92d014cf, with the original compact centering when inventory is the only command. Original card icon and count remain dynamic; a legal end-turn nose is independent. Only phase-relevant commands are rendered; temporarily unavailable Attack remains visible and gray, with an explanation on hover, focus or tap. Empty inventory remains visible and disabled. Free and card-funded recovery reuse the original artwork in stationary measured rail bands, with equal-width narrow energy capsules containing one or three separate yellow lightning symbols and no visible number. Press feedback uses cavity shading without shifting the art, corner or energy capsule; the outer rail and curved seams remain. The remaining nose is a recessed turquoise surface, not an extra command. Compact fallback remains available when wrapping; only the real card consumes inventory. Each story shows a distinct disclosure or turn state; use the global theme, mode and viewport controls. Desktop command controls use 54px or 60px at the existing two-axis thresholds; full R1 hand cards use independent 120px or 132px widths to avoid covering the board. Compact controls retain 48px. Opening turn preserves the selected edition rules. The Move nose toggles optional destinations and the movement hint appears above the deck only during targeting. Required Current steps reuse the approved wood texture, with a distinct required border and a non-cancellable pressed Move command. The post-movement decision is R1-only. Selecting a targeted card temporarily collapses the hand and shows a content-sized wood Select Hex or Choose Opponent prompt with adjacent Expand/Minimize and Close icon controls. Reopening or hiding the hand preserves targeting; ending the selection restores the previous hand visibility. Confirmation-only cards retain their full information and ordinary hand toggle behavior. Drop In still replaces the disclosure. Hand disclosure and card inspection use real UI interactions; board commands are inert and resource overrides are visual fixtures, not legal match snapshots. The production source is PlayerControlDock and the shared edition controls; scenario args belong to the review adapter. Preserve accessible names, keyboard focus, pointer feedback and stable geometry. Use Gameplay/Match for rule execution, Strategic Draft and real map rendering.' } } },
}

export const RoundOne = { name: 'Opening turn' }
export const EmptyHand = { name: 'Empty hand', args: { cardCount: 0 } }
export const WaitingEmptyHand = { name: 'Waiting / empty hand', args: { waiting: true, cardCount: 0, initialHandOpen: true } }
export const FullHand = { name: 'Full hand', args: { cardCount: 5, energy: 5 } }
export const Waiting = { name: 'Waiting viewer', args: { waiting: true } }
export const AttackBeforeDice = { name: 'Attack / before first roll (R1)', args: { movePhase: 'use_card', energy: 4, cardCount: 3, initialHandOpen: false },
    parameters: { docs: { description: { story: 'The existing double-chevron Move command occupies the pointed nose. Toggle it to show the contextual hint above the deck; Attack replaces movement selection and vice versa. The real board highlights and movement dispatch are tested in the shared Board; isolated fixture commands are inert.' } } } }
export const PostMovement = { name: 'Post-movement decision (R1)', args: { postMovement: true, energy: 4 } }
export const ConquestDecision = {
    name: 'Conquest / Swap or Stay (R1)',
    args: { conquest: true, energy: 3, cardCount: 3, initialHandOpen: false },
    parameters: { docs: { description: { story: 'Close the dice result to inspect the mandatory compact conquest decision. The existing Dice command stays on the rail, unpressed while the result is closed and pressed while it is open. The header has no Back action for the terminal result and no duplicate command, and Swap/Stay retain legible contrast in both themes. Uses the real shared HUD and a deterministic R1 presentation fixture; game commands are inert.' } } },
}

export const ConquestKept = {
    name: 'Conquest / Position kept (R1)',
    args: { conquest: true, conquestOutcome: 'kept', energy: 3, cardCount: 5, initialHandOpen: false },
}
export const ConquestSwapped = {
    name: 'Conquest / Positions swapped (R1)',
    args: { conquest: true, conquestOutcome: 'swapped', energy: 3, cardCount: 5, initialHandOpen: false },
}

// Entry states use the real controls' initial presentation state. No
// DOM polling or simulated click is needed to display the correct story.
export const WaitingHandOpen = {
    name: 'Waiting / hand open', args: { waiting: true, initialHandOpen: true },
}
export const WaitingCardDetail = {
    name: 'Waiting / card detail', args: { waiting: true, initialHandOpen: true, initialInspectionIndex: 0 },
}
export const ActiveHandCollapsed = {
    name: 'Active / hand collapsed (R1)', args: { initialHandOpen: false },
}
export const Recovery = { name: 'Recovery (R1)', args: { recovery: true, energy: 0, cardCount: 5 } }

export const FreeRecovery = { name: 'Recovery / free only (R1)', args: { recovery: true, energy: 0, cardCount: 0 } }
export const CurrentFirst = { name: 'Current / first step (R1)', args: { movePhase: 'current_first' } }
export const CurrentSecond = { name: 'Current / second step (R1)', args: { movePhase: 'current_second' } }


// Dedicated command review using the real R1 controls and the existing
// deterministic post-movement fixture. Theme and viewport remain global.
export const Commands = {
    name: 'Commands / interactive states (R1)',
    args: { postMovement: true, energy: 4, commandState: 'ready' },
    parameters: { docs: { description: { story:
        'Review enabled, hover, keyboard focus and pressed feedback directly on the real command buttons. Select ready, dice or attack in Controls to start with the closed deck, an open result or active opponent selection. Attack selection keeps Dice available to reopen the previous result and closes targeting when selected. Legal End turn remains enabled and cancels optional targeting before passing; Cards can replace targeting too. All command slots stay in place. No game moves are executed.' } } },
}

export const CommandsAttackSelected = {
    name: 'Commands / attack selected (R1)',
    args: { postMovement: true, energy: 4, commandState: 'attack' },
}

export const CommandStateGallery = {
    name: 'Commands / state gallery (R1)',
    render: () => <SurfboardCommandStates/>,
    parameters: { controls: { disable: true }, docs: { description: { story:
        'Compare Normal, Hover, Pressed, Disabled and Keyboard focus across the real Cards, Dice, Attack, End turn and Recovery controls. Uses shared CSS selectors and native disabled fieldsets, not cloned artwork or fabricated rule outcomes. Fixed and Dynamic use the same presentation; Classic has no R1 command set.' } } },
}

export const AttackUnavailable = { name:'Attack / insufficient energy (R1)', args:{movePhase:'use_card',energy:1,cardCount:3,initialHandOpen:false} }

export const OperationalConquest = { name:'Combat / operational conquest (R1)', args:{conquest:true,tabletopResults:true,energy:3,cardCount:3,initialHandOpen:false}, parameters:{docs:{description:{story:'The settled tabletop result opens the existing detailed comparison automatically, including the legal conquest decision. Close and reopen using the same Dice command; the tray follows the result content, independent of the deck width.'}}} }

export const ContextualAlert = { name: 'Feedback / match alert (R1)', args: { movePhase: 'use_card', initialHandOpen: false, matchMessage: 'Big wave: Player 1 loses 2 energy.' }, parameters: { docs: { description: { story: 'The real transient match message shares the Select Hex material and expires using the normal production timer. Fixed and Dynamic use the same controls.' } } } }

export const CardTargeting = { name: 'Cards / compact targeting (R1)', args: { movePhase: 'use_card', energy: 3, cardCount: 4, initialHandOpen: true }, parameters: { docs: { description: { story: 'Select a playable Island or Stone card. The actual R1 controls collapse the hand and show a compact target prompt by default. Inspect the noninteractive target instruction, readable ink and adjacent 44px plus/minus and Close buttons. Expand Details with plus, inspect numbered shortcuts, minimize with minus, reopen the hand and cancel independently. Switch to Energy x2 to compare the confirmation-only panel. Review both themes and viewport sizes. Use Gameplay/Match to validate actual board clicks.' } } } }

export const LockedCardInspection = { name: 'Cards / locked Jumping (R1)', args: { cardCount: 3, handNames: ['Big wave', 'Jumping', 'Sunburn'], initialHandOpen: true, movePhase: 'swap_card' }, parameters: { docs: { description: { story: 'Inspect the unavailable Jumping card after a conquest swap. Its real effect chips and availability explanation span the entire information panel below the thumbnail header without displacing the hand. Review narrow, short and wide layouts in both themes.' } } } }
