export function secureIndex(length: number): number {
  if (!Number.isSafeInteger(length) || length < 1) throw new RangeError('length must be a positive integer')
  const range = 0x1_0000_0000
  const limit = range - (range % length)
  const value = new Uint32Array(1)
  do { crypto.getRandomValues(value) } while (value[0] >= limit)
  return value[0] % length
}

export function chooseWinner<T>(items: readonly T[]): T {
  if (!items.length) throw new RangeError('Cannot choose from an empty list')
  return items[secureIndex(items.length)]
}

export function shuffled<T>(items: readonly T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = secureIndex(i + 1)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
/** Select a ranked set of distinct winners, uniformly via Fisher-Yates shuffle. */
export function chooseWinners<T>(items: readonly T[], count: number): T[] {
  if (!Number.isSafeInteger(count) || count < 1 || count > items.length) {
    throw new RangeError('count must be between 1 and the number of participants')
  }
  return shuffled(items).slice(0, count)
}
