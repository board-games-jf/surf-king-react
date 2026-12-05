import intl from 'react-intl-universal'

const english = {
    presentation: 'Match victory presentation', player: 'Player {number}', wins: '{name} wins!',
    dominion: 'LAST SURFER STANDING', beach: 'BEACH CHAMPION',
    emblem: 'Surf King official crown and wave emblem', loading: 'Loading surfer model…',
    backToBoard: 'Back to board', playAgain: 'Play again', joinRematch: 'Join rematch',
    leave: 'Leave room', skip: 'Skip celebration', continue: 'Continue to result',
    switchView: 'Switch to {view} view', fallback: '3D celebration unavailable. Showing the match result.',
    fireworks: 'Launch fireworks', reopen: 'View result',
}

export function resultText(key, values = {}) {
    const fallback = english[key].replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''))
    return intl.get('ui.result.' + key, values).d(fallback)
}
