// SM-2 algorithm implementation for spaced repetition

export interface CardState {
  questionId: string
  interval: number      // days until next review
  easeFactor: number    // difficulty multiplier (≥ 1.3)
  repetitions: number   // consecutive correct answers
  nextReview: number    // Unix timestamp (ms)
  lastSeen: number      // Unix timestamp (ms)
}

const MIN_EASE = 1.3
const INITIAL_EASE = 2.5

/** Quality scores: 0–5 (0-2 = fail, 3-5 = pass) */
export function updateCardState(card: CardState, quality: 0 | 1 | 2 | 3 | 4 | 5): CardState {
  const now = Date.now()
  let { interval, easeFactor, repetitions } = card

  if (quality < 3) {
    // Failed — reset to beginning
    repetitions = 0
    interval = 1
  } else {
    // Passed
    if (repetitions === 0) {
      interval = 1
    } else if (repetitions === 1) {
      interval = 6
    } else {
      interval = Math.round(interval * easeFactor)
    }
    repetitions += 1
  }

  // Update ease factor
  easeFactor = Math.max(
    MIN_EASE,
    easeFactor + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)
  )

  const nextReview = now + interval * 24 * 60 * 60 * 1000

  return { ...card, interval, easeFactor, repetitions, nextReview, lastSeen: now }
}

export function createCardState(questionId: string): CardState {
  return {
    questionId,
    interval: 1,
    easeFactor: INITIAL_EASE,
    repetitions: 0,
    nextReview: Date.now(),
    lastSeen: 0,
  }
}

export function isDue(card: CardState): boolean {
  return Date.now() >= card.nextReview
}

export function getDueCards(cards: Record<string, CardState>): CardState[] {
  return Object.values(cards)
    .filter(isDue)
    .sort((a, b) => a.nextReview - b.nextReview)
}
