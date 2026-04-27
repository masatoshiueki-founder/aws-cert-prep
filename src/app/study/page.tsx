'use client'

import { useEffect, useState, useCallback, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { questions, Question } from '@/data/questions'
import {
  loadProgress, saveProgress, recordAnswer, toggleBookmark,
  addFlashcard, removeWrongConcept, getOverallAccuracy,
} from '@/lib/progress'
import { getDueCards, updateCardState } from '@/lib/spaced-repetition'
import type { ProgressData } from '@/lib/progress'

function autoDifficultyFilter(accuracy: number, totalAnswered: number): 'easy' | 'medium' | 'hard' | null {
  if (totalAnswered < 5) return null          // not enough data yet
  if (accuracy < 60) return 'easy'
  if (accuracy > 80) return 'hard'
  return null
}

// ────────────────────────────────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────────────────────────────────

type Phase =
  | 'question'
  | 'revealed'
  | 'ai-loading'
  | 'ai-shown'
  | 'deepdive-loading'
  | 'deepdive-shown'
  | 'variation-loading'
  | 'variation-shown'
  | 'done'

interface DeepDiveResult {
  analogy: string
  hook: string
  nextPatterns: string[]
  flashcardFront: string
  flashcardBack: string
}

interface VariationQuestion {
  scenario: string
  question: string
  options: { key: string; text: string }[]
  correct: string
  explanation: string
  wrongExplanations: Record<string, string>
  examTrap: string
  // meta
  originalQuestionId: string
  services: string[]
}

const DIFFICULTY_COLORS = {
  easy: 'var(--green)',
  medium: 'var(--yellow)',
  hard: 'var(--red)',
}

// ────────────────────────────────────────────────────────────────────────────
// Main Study Component
// ────────────────────────────────────────────────────────────────────────────

function StudyContent() {
  const searchParams = useSearchParams()
  const focusId = searchParams.get('q')

  const [progress, setProgress] = useState<ProgressData | null>(null)
  const [queue, setQueue] = useState<Question[]>([])
  const [idx, setIdx] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>('question')
  const [filter, setFilter] = useState<'all' | 'due' | 'bookmarked'>('all')
  const [domainFilter, setDomainFilter] = useState('all')
  const [autoAdjustDismissed, setAutoAdjustDismissed] = useState(false)

  // F02: AI explain
  const [aiText, setAiText] = useState('')

  // F08: Deep dive
  const [deepDive, setDeepDive] = useState<DeepDiveResult | null>(null)
  const [flashcardSaved, setFlashcardSaved] = useState(false)

  // F04: Variation question
  const [variation, setVariation] = useState<VariationQuestion | null>(null)
  const [variationSelected, setVariationSelected] = useState<string | null>(null)
  const [variationRevealed, setVariationRevealed] = useState(false)
  const [pendingVariation, setPendingVariation] = useState<string | null>(null) // questionId

  const buildQueue = useCallback((prog: ProgressData, mode: typeof filter, domain: string) => {
    let pool = [...questions]
    if (domain !== 'all') pool = pool.filter(q => q.domain === domain)

    if (mode === 'due') {
      const dueCards = getDueCards(prog.cards)
      const dueIds = new Set(dueCards.map(c => c.questionId))
      const due = pool.filter(q => dueIds.has(q.id))
      pool = due.length > 0 ? due : pool
    } else if (mode === 'bookmarked') {
      const bmIds = new Set(prog.bookmarkedIds)
      pool = pool.filter(q => bmIds.has(q.id))
      if (pool.length === 0) pool = [...questions]
    }

    // Auto difficulty adjustment
    const totalAnswered = Object.values(prog.domainStats).reduce((s, d) => s + d.total, 0)
    const overall = getOverallAccuracy(prog.domainStats)
    const diffFilter = autoDifficultyFilter(overall, totalAnswered)
    if (diffFilter) {
      const filtered = pool.filter(q => q.difficulty === diffFilter)
      if (filtered.length >= 3) pool = filtered
    }

    // Shuffle
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]]
    }
    return pool
  }, [])

  useEffect(() => {
    const prog = loadProgress()
    setProgress(prog)
    if (focusId) {
      const q = questions.find(q => q.id === focusId)
      setQueue(q ? [q, ...questions.filter(x => x.id !== focusId)] : questions)
    } else {
      setQueue(buildQueue(prog, filter, domainFilter))
    }
  }, [focusId, filter, domainFilter, buildQueue])

  const current = queue[idx]

  // ── Answer handler ────────────────────────────────────────────────────────
  function handleSelect(key: string) {
    if (phase !== 'question') return
    setSelected(key)
    setPhase('revealed')
    if (!current || !progress) return

    const correct = key === current.correct
    const correctOption = current.options.find(o => o.key === current.correct)

    const updated = recordAnswer(
      progress,
      current.id,
      current.domain,
      correct,
      {
        question: current.question,
        scenario: current.scenario,
        services: current.services,
        correctText: `${current.correct}. ${correctOption?.text ?? ''}`,
      }
    )

    // Spaced repetition update
    const card = updated.cards[current.id] ?? {
      questionId: current.id, interval: 1, easeFactor: 2.5,
      repetitions: 0, nextReview: Date.now(), lastSeen: 0,
    }
    updated.cards[current.id] = updateCardState(card, correct ? 4 : 1)

    // F04: if wrong, note that we have a pending variation for this question
    if (!correct) setPendingVariation(current.id)

    saveProgress(updated)
    setProgress(updated)
  }

  // ── AI Explain ────────────────────────────────────────────────────────────
  async function askAI() {
    if (!current) return
    setPhase('ai-loading')
    setAiText('')
    try {
      const res = await fetch('/api/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: current.question,
          scenario: current.scenario,
          options: current.options,
          correct: current.correct,
          selected,
        }),
      })
      const data = await res.json()
      setAiText(data.explanation ?? 'No explanation available.')
    } catch {
      setAiText('AI解説を利用するには .env.local に ANTHROPIC_API_KEY を設定してください。')
    }
    setPhase('ai-shown')
  }

  // ── F08: Deep Dive ────────────────────────────────────────────────────────
  async function askDeepDive() {
    if (!current) return
    setPhase('deepdive-loading')
    setDeepDive(null)
    setFlashcardSaved(false)
    try {
      const correctOption = current.options.find(o => o.key === current.correct)
      const res = await fetch('/api/deep-dive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: current.question,
          scenario: current.scenario,
          correct: current.correct,
          correctText: correctOption?.text ?? '',
          services: current.services,
          domain: current.domain,
        }),
      })
      const data: DeepDiveResult = await res.json()
      setDeepDive(data)
    } catch {
      setDeepDive({
        analogy: 'AI深掘りを利用するには .env.local に ANTHROPIC_API_KEY を設定してください。',
        hook: '—',
        nextPatterns: ['—'],
        flashcardFront: current.services[0] ?? '',
        flashcardBack: '',
      })
    }
    setPhase('deepdive-shown')
  }

  // ── F08: Save Flashcard ───────────────────────────────────────────────────
  function saveFlashcard() {
    if (!deepDive || !current || !progress) return
    const updated = addFlashcard(progress, {
      front: deepDive.flashcardFront,
      back: deepDive.flashcardBack,
      service: current.services[0] ?? current.domain,
    })
    saveProgress(updated)
    setProgress(updated)
    setFlashcardSaved(true)
  }

  // ── F04: Generate Variation ───────────────────────────────────────────────
  async function generateVariation() {
    const targetId = pendingVariation
    if (!targetId || !progress) return

    const wrongEntry = progress.wrongConcepts.find(w => w.questionId === targetId)
    if (!wrongEntry) return

    setPhase('variation-loading')
    setVariation(null)
    setVariationSelected(null)
    setVariationRevealed(false)

    try {
      const res = await fetch('/api/generate-variation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originalQuestion: wrongEntry.question,
          originalScenario: wrongEntry.scenario,
          services: wrongEntry.services,
          domain: wrongEntry.domain,
          correctConcept: wrongEntry.correct,
        }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setVariation({ ...data, originalQuestionId: targetId, services: wrongEntry.services })
    } catch (e) {
      console.error(e)
      setVariation(null)
      setPhase('ai-shown') // fallback
      return
    }
    setPhase('variation-shown')
  }

  function handleVariationSelect(key: string) {
    if (variationRevealed) return
    setVariationSelected(key)
    setVariationRevealed(true)
  }

  function dismissVariation() {
    if (!variation || !progress) return
    // Remove from wrongConcepts since user attempted the variation
    const updated = removeWrongConcept(progress, variation.originalQuestionId)
    saveProgress(updated)
    setProgress(updated)
    setPendingVariation(null)
    setVariation(null)
    setPhase('ai-shown')
  }

  // ── Next Question ─────────────────────────────────────────────────────────
  function nextQuestion() {
    if (idx + 1 >= queue.length) {
      setPhase('done')
    } else {
      setIdx(i => i + 1)
      setSelected(null)
      setPhase('question')
      setAiText('')
      setDeepDive(null)
      setFlashcardSaved(false)
      setVariation(null)
      setVariationSelected(null)
      setVariationRevealed(false)
      setPendingVariation(null)
    }
  }

  function handleBookmark() {
    if (!progress || !current) return
    const updated = toggleBookmark(progress, current.id)
    saveProgress(updated)
    setProgress(updated)
  }

  function restart() {
    if (!progress) return
    setQueue(buildQueue(progress, filter, domainFilter))
    setIdx(0)
    setSelected(null)
    setPhase('question')
    setAiText('')
    setDeepDive(null)
    setFlashcardSaved(false)
    setVariation(null)
    setVariationSelected(null)
    setVariationRevealed(false)
    setPendingVariation(null)
  }

  // ── Loading / Done ────────────────────────────────────────────────────────

  if (!progress || !current) {
    return <div style={{ padding: '2rem', color: 'var(--text-muted)' }}>読み込み中…</div>
  }

  // Compute auto-adjust info for banner
  const totalAnswered = Object.values(progress.domainStats).reduce((s, d) => s + d.total, 0)
  const overallAcc = getOverallAccuracy(progress.domainStats)
  const diffSuggestion = autoDifficultyFilter(overallAcc, totalAnswered)

  if (phase === 'done') {
    return (
      <div style={{ maxWidth: 700, margin: '4rem auto', padding: '0 1.5rem', textAlign: 'center' }}>
        <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🎉</div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.5rem' }}>セッション完了！</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '0.5rem' }}>{queue.length} 問を完了しました。</p>
        {progress.flashcards.length > 0 && (
          <p style={{ color: 'var(--accent2)', marginBottom: '1.5rem', fontSize: '0.88rem' }}>
            📇 フラッシュカード {progress.flashcards.length} 枚保存済み
          </p>
        )}
        <button className="btn-primary" onClick={restart}>新しいセッションを開始</button>
      </div>
    )
  }

  const isCorrect = selected === current.correct
  const isBookmarked = progress.bookmarkedIds.includes(current.id)
  const isVariationMode = phase === 'variation-loading' || phase === 'variation-shown'

  // ── F04: Variation Question Panel ─────────────────────────────────────────

  if (isVariationMode) {
    return (
      <div style={{ maxWidth: 780, margin: '0 auto', padding: '2rem 1.5rem' }}>
        {/* F04 バナー */}
        <div style={{ background: 'rgba(248,152,32,0.1)', border: '1px solid var(--accent)', borderRadius: 10, padding: '0.75rem 1.2rem', marginBottom: '1.2rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ fontSize: '1.3rem' }}>🔄</span>
          <div>
            <div style={{ fontWeight: 700, color: 'var(--accent)', fontSize: '0.9rem' }}>以前間違えた概念の別バージョンです</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>同じAWSサービス・概念を、別のシナリオで再確認しましょう</div>
          </div>
        </div>

        {phase === 'variation-loading' && (
          <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
            <div style={{ fontSize: '1.5rem', marginBottom: '0.75rem' }}>⟳</div>
            <p style={{ color: 'var(--text-muted)' }}>AIが変形問題を生成中…</p>
          </div>
        )}

        {phase === 'variation-shown' && variation && (
          <>
            <div className="card" style={{ marginBottom: '1rem' }}>
              {/* Services */}
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                {variation.services.map(s => (
                  <span key={s} style={{ background: 'var(--bg3)', color: 'var(--text-muted)', borderRadius: 20, padding: '0.15rem 0.6rem', fontSize: '0.72rem' }}>{s}</span>
                ))}
                <span style={{ background: 'rgba(248,152,32,0.15)', color: 'var(--accent)', borderRadius: 20, padding: '0.15rem 0.6rem', fontSize: '0.72rem', fontWeight: 600 }}>AI生成</span>
              </div>

              {/* Scenario */}
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '0.8rem', lineHeight: 1.6, background: 'var(--bg3)', padding: '0.75rem 1rem', borderRadius: 8, borderLeft: '3px solid var(--accent)' }}>
                {variation.scenario}
              </p>

              {/* Question */}
              <p style={{ fontWeight: 600, fontSize: '1rem', marginBottom: '1.2rem', lineHeight: 1.6 }}>{variation.question}</p>

              {/* Options */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {variation.options.map(opt => {
                  const isSel = variationSelected === opt.key
                  const isCorr = opt.key === variation.correct
                  let borderColor = 'var(--border)'
                  let bg = 'transparent'
                  let color = 'var(--text)'
                  if (variationRevealed) {
                    if (isCorr) { borderColor = 'var(--green)'; bg = 'rgba(63,185,80,0.08)'; color = 'var(--green)' }
                    else if (isSel) { borderColor = 'var(--red)'; bg = 'rgba(248,81,73,0.08)'; color = 'var(--red)' }
                  }
                  return (
                    <button
                      key={opt.key}
                      onClick={() => handleVariationSelect(opt.key)}
                      disabled={variationRevealed}
                      style={{ display: 'flex', gap: '0.75rem', padding: '0.85rem 1rem', borderRadius: 8, border: `1px solid ${borderColor}`, background: bg, color, cursor: variationRevealed ? 'default' : 'pointer', textAlign: 'left', fontSize: '0.9rem', lineHeight: 1.5 }}
                    >
                      <span style={{ fontWeight: 700, minWidth: 20 }}>{opt.key}.</span>
                      <span>{opt.text}</span>
                      {isCorr && variationRevealed && <span style={{ marginLeft: 'auto' }}>✓</span>}
                      {isSel && !isCorr && variationRevealed && <span style={{ marginLeft: 'auto' }}>✗</span>}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Variation explanation */}
            {variationRevealed && (
              <div className="card" style={{ marginBottom: '1rem', borderColor: variationSelected === variation.correct ? 'var(--green)' : 'var(--red)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.8rem' }}>
                  <span style={{ fontSize: '1.2rem' }}>{variationSelected === variation.correct ? '✅' : '❌'}</span>
                  <span style={{ fontWeight: 700, color: variationSelected === variation.correct ? 'var(--green)' : 'var(--red)' }}>
                    {variationSelected === variation.correct ? '正解！概念を理解しています' : `不正解 — 正解は ${variation.correct}`}
                  </span>
                </div>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: 1.7, marginBottom: '0.75rem' }}>
                  {variation.explanation}
                </p>
                {/* Wrong explanations */}
                {variation.wrongExplanations && (
                  <div style={{ background: 'var(--bg3)', borderRadius: 8, padding: '0.75rem', marginBottom: '0.75rem' }}>
                    {variation.options.filter(o => o.key !== variation.correct).map(o => (
                      <div key={o.key} style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.4rem', lineHeight: 1.5 }}>
                        <strong style={{ color: 'var(--red)' }}>{o.key}が不正解な理由:</strong> {variation.wrongExplanations[o.key] ?? '—'}
                      </div>
                    ))}
                  </div>
                )}
                {variation.examTrap && (
                  <div style={{ background: 'rgba(248,152,32,0.08)', border: '1px solid rgba(248,152,32,0.3)', borderRadius: 8, padding: '0.6rem 0.8rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    ⚠️ <strong style={{ color: 'var(--accent)' }}>試験の罠:</strong> {variation.examTrap}
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button className="btn-ghost" onClick={dismissVariation}>スキップして次へ</button>
              {variationRevealed && (
                <button className="btn-primary" onClick={dismissVariation}>次の問題へ →</button>
              )}
            </div>
          </>
        )}
      </div>
    )
  }

  // ── Standard Question View ────────────────────────────────────────────────

  return (
    <div style={{ maxWidth: 780, margin: '0 auto', padding: '2rem 1.5rem' }}>
      {/* ── 難易度自動調整バナー ── */}
      {diffSuggestion && !autoAdjustDismissed && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem',
          padding: '0.65rem 1rem', borderRadius: 10,
          background: diffSuggestion === 'easy' ? 'rgba(88,166,255,0.08)' : 'rgba(248,152,32,0.08)',
          border: `1px solid ${diffSuggestion === 'easy' ? 'rgba(88,166,255,0.35)' : 'rgba(248,152,32,0.35)'}`,
        }}>
          <span style={{ fontSize: '1.1rem' }}>{diffSuggestion === 'easy' ? '🌱' : '🚀'}</span>
          <div style={{ flex: 1 }}>
            <span style={{ fontWeight: 600, fontSize: '0.85rem', color: diffSuggestion === 'easy' ? 'var(--accent2)' : 'var(--accent)' }}>
              {diffSuggestion === 'easy'
                ? `難易度自動調整: 正答率${overallAcc}% → Easy問題を優先表示中`
                : `難易度自動調整: 正答率${overallAcc}% → Hard問題を優先表示中`}
            </span>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginLeft: '0.5rem' }}>
              {diffSuggestion === 'easy' ? '基礎を固めてから次のレベルへ' : 'シナリオ問題で実力を伸ばしましょう'}
            </span>
          </div>
          <button
            onClick={() => setAutoAdjustDismissed(true)}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.8rem', padding: '0.2rem 0.5rem', borderRadius: 4 }}
          >
            非表示
          </button>
        </div>
      )}
      {/* Header controls */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginRight: 'auto' }}>
          {idx + 1} / {queue.length}
        </span>
        {/* Mode filter */}
        {(['all', 'due', 'bookmarked'] as const).map(f => (
          <button
            key={f}
            onClick={() => { setFilter(f); setIdx(0); setSelected(null); setPhase('question') }}
            style={{ padding: '0.3rem 0.8rem', borderRadius: 6, fontSize: '0.8rem', border: `1px solid ${filter === f ? 'var(--accent)' : 'var(--border)'}`, background: filter === f ? 'rgba(248,152,32,0.1)' : 'transparent', color: filter === f ? 'var(--accent)' : 'var(--text-muted)', cursor: 'pointer' }}
          >
            {f === 'all' ? '全問題' : f === 'due' ? '🔁 Due' : '🔖 ブックマーク'}
          </button>
        ))}
        <select
          value={domainFilter}
          onChange={e => { setDomainFilter(e.target.value); setIdx(0); setSelected(null); setPhase('question') }}
          style={{ padding: '0.3rem 0.6rem', borderRadius: 6, fontSize: '0.8rem', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', cursor: 'pointer' }}
        >
          <option value="all">全ドメイン</option>
          <option value="Secure Architectures">Security</option>
          <option value="Resilient Architectures">Resilience</option>
          <option value="High-Performing Architectures">Performance</option>
          <option value="Cost-Optimized Architectures">Cost</option>
        </select>
      </div>

      {/* Question Card */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        {/* Meta */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ background: 'rgba(88,166,255,0.1)', color: 'var(--accent2)', border: '1px solid var(--accent2)', borderRadius: 20, padding: '0.15rem 0.7rem', fontSize: '0.75rem', fontWeight: 600 }}>
            {current.domain}
          </span>
          <span style={{ background: `${DIFFICULTY_COLORS[current.difficulty]}22`, color: DIFFICULTY_COLORS[current.difficulty], border: `1px solid ${DIFFICULTY_COLORS[current.difficulty]}`, borderRadius: 20, padding: '0.15rem 0.7rem', fontSize: '0.75rem', fontWeight: 600 }}>
            {current.difficulty}
          </span>
          {current.services.map(s => (
            <span key={s} style={{ background: 'var(--bg3)', color: 'var(--text-muted)', borderRadius: 20, padding: '0.15rem 0.6rem', fontSize: '0.72rem' }}>{s}</span>
          ))}
          <button onClick={handleBookmark} style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.1rem' }}>
            {isBookmarked ? '🔖' : '📎'}
          </button>
        </div>

        {/* Scenario */}
        <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '0.8rem', lineHeight: 1.6, background: 'var(--bg3)', padding: '0.75rem 1rem', borderRadius: 8, borderLeft: '3px solid var(--accent)' }}>
          {current.scenario}
        </p>

        {/* Question */}
        <p style={{ fontWeight: 600, fontSize: '1rem', marginBottom: '1.2rem', lineHeight: 1.6 }}>{current.question}</p>

        {/* Options */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {current.options.map(opt => {
            const isSel = selected === opt.key
            const isCorr = opt.key === current.correct
            let borderColor = 'var(--border)'
            let bg = 'transparent'
            let color = 'var(--text)'
            if (selected) {
              if (isCorr) { borderColor = 'var(--green)'; bg = 'rgba(63,185,80,0.08)'; color = 'var(--green)' }
              else if (isSel) { borderColor = 'var(--red)'; bg = 'rgba(248,81,73,0.08)'; color = 'var(--red)' }
            }
            return (
              <button
                key={opt.key}
                onClick={() => handleSelect(opt.key)}
                disabled={!!selected}
                style={{ display: 'flex', gap: '0.75rem', padding: '0.85rem 1rem', borderRadius: 8, border: `1px solid ${borderColor}`, background: bg, color, cursor: selected ? 'default' : 'pointer', textAlign: 'left', fontSize: '0.9rem', lineHeight: 1.5, transition: 'border-color 0.15s' }}
              >
                <span style={{ fontWeight: 700, minWidth: 20 }}>{opt.key}.</span>
                <span>{opt.text}</span>
                {isCorr && selected && <span style={{ marginLeft: 'auto' }}>✓</span>}
                {isSel && !isCorr && selected && <span style={{ marginLeft: 'auto' }}>✗</span>}
              </button>
            )
          })}
        </div>
      </div>

      {/* Explanation + AI Section */}
      {selected && (
        <div className="card" style={{ marginBottom: '1rem', borderColor: isCorrect ? 'var(--green)' : 'var(--red)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.8rem' }}>
            <span style={{ fontSize: '1.2rem' }}>{isCorrect ? '✅' : '❌'}</span>
            <span style={{ fontWeight: 700, color: isCorrect ? 'var(--green)' : 'var(--red)' }}>
              {isCorrect ? '正解！' : `不正解 — 正解は ${current.correct}`}
            </span>
          </div>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: 1.7, marginBottom: '1rem' }}>
            {current.explanation}
          </p>

          {/* AI explain button */}
          {phase === 'revealed' && (
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button
                onClick={askAI}
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(88,166,255,0.1)', border: '1px solid var(--accent2)', color: 'var(--accent2)', borderRadius: 8, padding: '0.5rem 1rem', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}
              >
                🤖 AI解説を見る
              </button>
            </div>
          )}

          {/* AI loading */}
          {phase === 'ai-loading' && (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>⟳</span> AI解説を生成中…
            </div>
          )}

          {/* AI explanation shown */}
          {(phase === 'ai-shown' || phase === 'deepdive-loading' || phase === 'deepdive-shown') && aiText && (
            <div style={{ background: 'var(--bg3)', borderRadius: 8, padding: '1rem', borderLeft: '3px solid var(--accent2)', marginBottom: '0.75rem' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--accent2)', fontWeight: 700, marginBottom: '0.5rem' }}>🤖 AI解説</div>
              <p style={{ fontSize: '0.88rem', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{aiText}</p>
            </div>
          )}

          {/* ──────────────────────────────────────────────────────────────── */}
          {/* F08: もっと聞く button */}
          {/* ──────────────────────────────────────────────────────────────── */}
          {phase === 'ai-shown' && (
            <button
              onClick={askDeepDive}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(63,185,80,0.1)', border: '1px solid var(--green)', color: 'var(--green)', borderRadius: 8, padding: '0.5rem 1rem', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', marginBottom: '0.5rem' }}
            >
              🔍 もっと聞く（アナロジー・記憶フック・出題パターン）
            </button>
          )}

          {/* Deep dive loading */}
          {phase === 'deepdive-loading' && (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>⟳</span> AI深掘りを生成中…
            </div>
          )}

          {/* ──────────────────────────────────────────────────────────────── */}
          {/* F08: Deep Dive Panel */}
          {/* ──────────────────────────────────────────────────────────────── */}
          {phase === 'deepdive-shown' && deepDive && (
            <div style={{ marginTop: '0.75rem' }}>
              {/* Analogy */}
              <div style={{ background: 'var(--bg3)', borderRadius: 8, padding: '1rem', marginBottom: '0.75rem', borderLeft: '3px solid var(--green)' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--green)', fontWeight: 700, marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  🏠 日常のアナロジー
                </div>
                <p style={{ fontSize: '0.88rem', lineHeight: 1.7, color: 'var(--text)' }}>{deepDive.analogy}</p>
              </div>

              {/* Memory Hook */}
              <div style={{ background: 'rgba(248,152,32,0.08)', border: '1px solid rgba(248,152,32,0.4)', borderRadius: 8, padding: '0.85rem 1rem', marginBottom: '0.75rem', display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                <span style={{ fontSize: '1.3rem', lineHeight: 1 }}>🎯</span>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--accent)', fontWeight: 700, marginBottom: '0.3rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>1行記憶フック</div>
                  <p style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--accent)' }}>{deepDive.hook}</p>
                </div>
              </div>

              {/* Next Patterns */}
              <div style={{ background: 'rgba(88,166,255,0.06)', border: '1px solid rgba(88,166,255,0.3)', borderRadius: 8, padding: '0.85rem 1rem', marginBottom: '0.75rem' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--accent2)', fontWeight: 700, marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  📋 この概念の別出題パターン
                </div>
                <ul style={{ paddingLeft: '1.2rem', margin: 0 }}>
                  {deepDive.nextPatterns.map((p, i) => (
                    <li key={i} style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.8 }}>{p}</li>
                  ))}
                </ul>
              </div>

              {/* Flashcard save */}
              {!flashcardSaved ? (
                <button
                  onClick={saveFlashcard}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(210,153,34,0.1)', border: '1px solid var(--yellow)', color: 'var(--yellow)', borderRadius: 8, padding: '0.5rem 1rem', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}
                >
                  📇 フラッシュカードを作る（{deepDive.flashcardFront}）
                </button>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--green)' }}>
                  ✓ フラッシュカードを保存しました！（Services ページで確認できます）
                </div>
              )}
            </div>
          )}

          {/* ──────────────────────────────────────────────────────────────── */}
          {/* F04: 変形問題の提案（不正解時のみ、deepdive-shown 後） */}
          {/* ──────────────────────────────────────────────────────────────── */}
          {phase === 'deepdive-shown' && pendingVariation && (
            <div style={{ marginTop: '1rem', background: 'rgba(248,152,32,0.06)', border: '1px solid rgba(248,152,32,0.4)', borderRadius: 8, padding: '0.85rem 1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '1.3rem' }}>🔄</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--accent)', marginBottom: '0.2rem' }}>変形問題で確認する</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>同じ概念を別のシナリオで再出題します。理解度を確認しましょう。</div>
              </div>
              <button
                onClick={generateVariation}
                style={{ background: 'var(--accent)', color: '#000', fontWeight: 600, border: 'none', borderRadius: 8, padding: '0.5rem 1rem', fontSize: '0.85rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
              >
                問題を生成 →
              </button>
            </div>
          )}

          {/* F04 prompt when AI not yet asked */}
          {phase === 'revealed' && pendingVariation && !aiText && (
            <div style={{ marginTop: '0.75rem', fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>💡</span> AI解説を見た後、変形問題で理解を確認できます
            </div>
          )}
        </div>
      )}

      {/* Next button */}
      {selected && (phase === 'revealed' || phase === 'ai-shown' || phase === 'deepdive-shown') && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          {phase === 'ai-shown' && !deepDive && (
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', alignSelf: 'center' }}>
              ↑ 「もっと聞く」で深掘りできます
            </span>
          )}
          <button className="btn-primary" onClick={nextQuestion}>
            {idx + 1 >= queue.length ? 'セッション終了' : '次の問題 →'}
          </button>
        </div>
      )}
    </div>
  )
}

export default function StudyPage() {
  return (
    <Suspense fallback={<div style={{ padding: '2rem', color: 'var(--text-muted)' }}>読み込み中…</div>}>
      <StudyContent />
    </Suspense>
  )
}
