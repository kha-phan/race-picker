import { afterEach, describe, expect, it, vi } from 'vitest'
import { chooseWinner, chooseWinners, secureIndex, shuffled } from './random'

describe('secureIndex', () => {
  afterEach(() => vi.restoreAllMocks())

  it('returns an integer within the requested range', () => {
    for (let i = 0; i < 100; i++) {
      const result = secureIndex(7)
      expect(Number.isInteger(result)).toBe(true)
      expect(result).toBeGreaterThanOrEqual(0)
      expect(result).toBeLessThan(7)
    }
  })

  it('rejects invalid ranges', () => {
    expect(() => secureIndex(0)).toThrow(RangeError)
    expect(() => secureIndex(-1)).toThrow(RangeError)
    expect(() => secureIndex(1.5)).toThrow(RangeError)
  })
})

describe('chooseWinner', () => {
  it('returns one of the supplied participants', () => {
    const team = ['Alex', 'Kha', 'Sam']
    expect(team).toContain(chooseWinner(team))
  })

  it('supports a single participant', () => {
    expect(chooseWinner(['Only player'])).toBe('Only player')
  })

  it('rejects an empty team', () => {
    expect(() => chooseWinner([])).toThrow(RangeError)
  })
})

describe('shuffled', () => {
  it('preserves every participant without mutating the source', () => {
    const source = ['A', 'B', 'C', 'D']
    const result = shuffled(source)
    expect([...result].sort()).toEqual([...source].sort())
    expect(source).toEqual(['A', 'B', 'C', 'D'])
  })

  it('returns an independent array', () => {
    const source = ['A']
    expect(shuffled(source)).not.toBe(source)
  })
})

describe('chooseWinners', () => {
  it('returns the requested number of distinct participants', () => {
    const team = ['Alex', 'Kha', 'Sam', 'Emma', 'David']
    const winners = chooseWinners(team, 3)
    expect(winners).toHaveLength(3)
    expect(new Set(winners).size).toBe(3)
    winners.forEach(person => expect(team).toContain(person))
  })

  it('allows selecting the whole team', () => {
    const team = ['Alex', 'Kha', 'Sam']
    expect(chooseWinners(team, 3).sort()).toEqual(team.sort())
  })

  it('rejects invalid winner counts', () => {
    expect(() => chooseWinners(['Alex'], 0)).toThrow(RangeError)
    expect(() => chooseWinners(['Alex'], 2)).toThrow(RangeError)
    expect(() => chooseWinners(['Alex'], 1.5)).toThrow(RangeError)
  })
})
