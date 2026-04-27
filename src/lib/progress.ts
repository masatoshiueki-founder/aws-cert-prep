'use client'

import { CardState, createCardState } from './spaced-repetition'
import { Domain } from '@/data/questions'

const STORAGE_KEY = 'awscert_progress_v1'

export interface DomainStats {
  correct: number
  total: number
}

export interface Flashcard {
  id: string
  front: string          // サービス名 or 問題要約
  back: string           // 記憶フック or 解説
  service: string
  createdAt: string
}

export interface WrongConcept {
  questionId: string
  services: string[]
  domain: Domain
  question: string       // 元の問題文（変形生成に使用）
  scenario: string       // 元のシナリオ
  correct: string        // 正解の選択肢テキスト
  wrongAt: string        // ISO date
}

export interface ProgressData {
  cards: Record<string, CardState>
  domainStats: Record<Domain, DomainStats>
  streak: number
  lastStudiedDate: string
  totalStudyMinutes: number
  examScores: { date: string; score: number; total: number }[]
  bookmarkedIds: string[]
  // F04: 不正解トラッキング
  wrongConcepts: WrongConcept[]
  // F08: フラッシュカード
  flashcards: Flashcard[]
}

function todayStr(): string {
  return new Date().toISOString().split('T')[0]
}

export function loadProgress(): ProgressData {
  if (typeof window === 'undefined') return defaultProgress()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultProgress()
    const parsed = JSON.parse(raw) as ProgressData
    // migrate older saves that lack new fields
    return {
      ...defaultProgress(),
      ...parsed,
      wrongConcepts: parsed.wrongConcepts ?? [],
      flashcards: parsed.flashcards ?? [],
    }
  } catch {
    return defaultProgress()
  }
}

export function saveProgress(data: ProgressData): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

function defaultProgress(): ProgressData {
  return {
    cards: {},
    domainStats: {
      'Secure Architectures': { correct: 0, total: 0 },
      'Resilient Architectures': { correct: 0, total: 0 },
      'High-Performing Architectures': { correct: 0, total: 0 },
      'Cost-Optimized Architectures': { correct: 0, total: 0 },
    },
    streak: 0,
    lastStudiedDate: '',
    totalStudyMinutes: 0,
    examScores: [],
    bookmarkedIds: [],
    wrongConcepts: [],
    flashcards: [],
  }
}

export function getOrCreateCard(progress: ProgressData, questionId: string): CardState {
  if (!progress.cards[questionId]) {
    progress.cards[questionId] = createCardState(questionId)
  }
  return progress.cards[questionId]
}

export function recordAnswer(
  progress: ProgressData,
  questionId: string,
  domain: Domain,
  correct: boolean,
  questionMeta?: { question: string; scenario: string; services: string[]; correctText: string }
): ProgressData {
  const updated = { ...progress }
  const today = todayStr()

  // Update streak
  if (updated.lastStudiedDate !== today) {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    const yesterdayStr = yesterday.toISOString().split('T')[0]
    updated.streak = updated.lastStudiedDate === yesterdayStr ? updated.streak + 1 : 1
    updated.lastStudiedDate = today
  }

  // Update domain stats
  const ds = { ...updated.domainStats[domain] }
  ds.total += 1
  if (correct) ds.correct += 1
  updated.domainStats = { ...updated.domainStats, [domain]: ds }

  // F04: 不正解をトラッキング（重複なし、最新10件保持）
  if (!correct && questionMeta) {
    const already = updated.wrongConcepts.some(w => w.questionId === questionId)
    if (!already) {
      const entry: WrongConcept = {
        questionId,
        services: questionMeta.services,
        domain,
        question: questionMeta.question,
        scenario: questionMeta.scenario,
        correct: questionMeta.correctText,
        wrongAt: new Date().toISOString(),
      }
      updated.wrongConcepts = [entry, ...updated.wrongConcepts].slice(0, 20)
    }
  }

  return updated
}

export function removeWrongConcept(progress: ProgressData, questionId: string): ProgressData {
  return {
    ...progress,
    wrongConcepts: progress.wrongConcepts.filter(w => w.questionId !== questionId),
  }
}

export function toggleBookmark(progress: ProgressData, questionId: string): ProgressData {
  const ids = progress.bookmarkedIds.includes(questionId)
    ? progress.bookmarkedIds.filter(id => id !== questionId)
    : [...progress.bookmarkedIds, questionId]
  return { ...progress, bookmarkedIds: ids }
}

export function addFlashcard(progress: ProgressData, card: Omit<Flashcard, 'id' | 'createdAt'>): ProgressData {
  const newCard: Flashcard = {
    ...card,
    id: `fc-${Date.now()}`,
    createdAt: new Date().toISOString(),
  }
  return {
    ...progress,
    flashcards: [newCard, ...progress.flashcards].slice(0, 100),
  }
}

export function removeFlashcard(progress: ProgressData, id: string): ProgressData {
  return { ...progress, flashcards: progress.flashcards.filter(f => f.id !== id) }
}

export function addExamScore(progress: ProgressData, score: number, total: number): ProgressData {
  const newScore = { date: new Date().toISOString(), score, total }
  return {
    ...progress,
    examScores: [...progress.examScores, newScore].slice(-20),
  }
}

export function getAccuracy(stats: DomainStats): number {
  if (stats.total === 0) return 0
  return Math.round((stats.correct / stats.total) * 100)
}

export function getOverallAccuracy(domainStats: Record<Domain, DomainStats>): number {
  const totals = Object.values(domainStats).reduce(
    (acc, s) => ({ correct: acc.correct + s.correct, total: acc.total + s.total }),
    { correct: 0, total: 0 }
  )
  return getAccuracy(totals)
}
