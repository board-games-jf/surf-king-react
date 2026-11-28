import { createVictorySnapshot, nextVictoryStage, victoryWinnerName, VICTORY_STAGES, VICTORY_TIMING } from './victoryStudioState'
describe('isolated victory studio', () => {
  test.each(['0','1','2','3','4','5','6'])('uses a single selected player %s through every stage', player => {
    for (const stage of VICTORY_STAGES) {
      const snapshot = createVictorySnapshot(player, stage)
      expect(snapshot.players).toHaveLength(1)
      expect(snapshot.players[0].id).toBe(player)
      expect(snapshot.players[0].fallen).toBe(false)
      expect(snapshot.winnerPlayerId).toBe(['celebrate','result'].includes(stage) ? player : null)
      expect(snapshot.cells.every(cell => cell.obstacleType === null)).toBe(true)
      expect(snapshot.activePlayerId).toBeNull()
    }
  })
  test('moves to the finish, clears the winner on replay, and contains no match actions', () => {
    expect(createVictorySnapshot('1','wave').players[0].cellId).toBe(43)
    expect(createVictorySnapshot('1','result').players[0].cellId).toBe(50)
    expect(createVictorySnapshot('1','ready').winnerPlayerId).toBeNull()
    expect(JSON.stringify(createVictorySnapshot('1','result'))).not.toMatch(/moves|deck|gameState/)
    expect(createVictorySnapshot('99','invalid').studioPhase).toBe('ready')
  })
  test('advances once through the stages and skips motion when requested', () => {
    expect(VICTORY_STAGES.map(stage => nextVictoryStage(stage))).toEqual(['wave','arrival','celebrate','result','result'])
    expect(nextVictoryStage('ready', true)).toBe('result')
    expect(Object.values(VICTORY_TIMING).reduce((sum,value) => sum + value, 0)).toBe(7000)
  })
  test('uses a bounded dynamic name with a player fallback', () => {
    expect(victoryWinnerName('  Kai  ','1')).toBe('Kai')
    expect(victoryWinnerName('   ','6')).toBe('Player 7')
    expect(victoryWinnerName('x'.repeat(80),'0')).toHaveLength(40)
  })
})
