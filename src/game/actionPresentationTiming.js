export const DICE_ROLL_MS = 1500

// Presentation timing is separate from policy and gameplay. No game RNG is used.
export function botPresentationDelay(previous, current, fast) {
    if (!previous || previous === current) return 0
    const a = previous.G, b = current.G
    if (fast) return 100
    const fallOrRecovery = Object.keys(b.players).some(id => (b.players[id].energy === 0) !== (a.players[id]?.energy === 0))
    if (b.cycloneTravelEvent && b.cycloneTravelEvent.id !== a.cycloneTravelEvent?.id) return fallOrRecovery ? 3000 : 1850
    if (fallOrRecovery) return 2200
    if (b.dropResult && b.dropResult.id !== a.dropResult?.id) return 1500
    if (b.cardVisualEvent && b.cardVisualEvent.id !== a.cardVisualEvent?.id) return 1100
    if (Object.keys(b.players).some(id => b.players[id].cellPosition !== a.players[id]?.cellPosition)) return 1100
    if (Object.keys(b.players).some(id => b.players[id].energy !== a.players[id]?.energy)) return 900
    return 300
}

