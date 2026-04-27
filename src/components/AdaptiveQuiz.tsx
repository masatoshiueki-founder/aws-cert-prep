'use client'

import { useState, useEffect } from 'react'
import type { Domain } from '@/data/questions'
import type { SkillLevel } from '@/app/plan/types'
import { loadProgress, saveProgress, recordAnswer } from '@/lib/progress'

interface GeneratedQuestion {
  id: string
  domain: string
  difficulty: string
  services: string[]
  scenario: string
  question: string
  options: { key: string; text: string }[]
  correct: string
  explanation: string
  wrongExplanations?: Record<string, string>
  examTrap?: string
}

interface Props {
  domain: Domain
  services: string[]
  skillLevel: SkillLevel
  accuracyRate: number
  count: 5 | 10
  onFinish: () => void
}

type QuizState = 'loading' | 'ready' | 'answering' | 'done'

const DIFFICULTY_COLORS = { easy: 'var(--green)', medium: 'var(--yellow)', hard: 'var(--red)' }

export default function AdaptiveQuiz({ domain, services, skillLevel, accuracyRate, count, onFinish }: Props) {
  const [quizState, setQuizState] = useState<QuizState>('loading')
  const [questions, setQuestions] = useState<GeneratedQuestion[]>([])
  const [idx, setIdx] = useState(0)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [revealed, setRevealed] = useState(false)
  const [error, setError] = useState('')
  const [score, setScore] = useState(0)

  useEffect(() => {
    generateQuiz()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function generateQuiz() {
    setQuizState('loading')
    setError('')
    try {
      const res = await fetch('/api/generate-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          weakDomains: [domain],
          weakServices: services,
          skillLevel,
          accuracyRate,
          count,
        }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      if (!Array.isArray(data.questions) || data.questions.length === 0) throw new Error('No questions returned')
      setQuestions(data.questions)
      setIdx(0)
      setAnswers({})
      setRevealed(false)
      setScore(0)
      setQuizState('ready')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'クイズ生成に失敗しました')
      setQuizState('ready')
    }
  }

  function handleSelect(key: string) {
    if (revealed) return
    setAnswers(a => ({ ...a, [idx]: key }))
    setRevealed(true)

    const q = questions[idx]
    const correct = key === q.correct
    if (correct) setScore(s => s + 1)

    // Record in progress
    const progress = loadProgress()
    const updated = recordAnswer(progress, `ai-${q.id}-${idx}`, domain, correct, {
      question: q.question,
      scenario: q.scenario,
      services: q.services,
      correctText: `${q.correct}. ${q.options.find(o => o.key === q.correct)?.text ?? ''}`,
    })
    saveProgress(updated)
  }

  function next() {
    if (idx + 1 >= questions.length) {
      setQuizState('done')
    } else {
      setIdx(i => i + 1)
      setRevealed(false)
    }
  }

  // ── Loading ────────────────────────────────────────────────────────────────
  if (quizState === 'loading') {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
        <div style={{ fontSize: '2rem', marginBottom: '1rem', animation: 'spin 1s linear infinite', display: 'inline-block' }}>⟳</div>
        <p style={{ color: 'var(--text-muted)' }}>AIがあなたの弱点に特化した問題を生成中…</p>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>{count}問 · {domain}</p>
      </div>
    )
  }

  // ── Error ──────────────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
        <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>⚠️</div>
        <p style={{ color: 'var(--red)', marginBottom: '1rem' }}>{error}</p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
          <button className="btn-primary" onClick={generateQuiz}>再試行</button>
          <button className="btn-ghost" onClick={onFinish}>戻る</button>
        </div>
      </div>
    )
  }

  // ── Done ───────────────────────────────────────────────────────────────────
  if (quizState === 'done') {
    const pct = Math.round((score / questions.length) * 100)
    const pass = pct >= 72
    return (
      <div className="card" style={{ textAlign: 'center', padding: '2rem', borderColor: pass ? 'var(--green)' : 'var(--red)' }}>
        <div style={{ fontSize: '3rem', marginBottom: '0.75rem' }}>{pass ? '🎉' : '📚'}</div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: pass ? 'var(--green)' : 'var(--red)', marginBottom: '0.4rem' }}>{pct}%</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>{score} / {questions.length} 正解</p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
          <button className="btn-primary" onClick={generateQuiz}>もう一度（新問題）</button>
          <button className="btn-ghost" onClick={onFinish}>学習プランに戻る</button>
        </div>
      </div>
    )
  }

  // ── Answering ──────────────────────────────────────────────────────────────
  const q = questions[idx]
  if (!q) return null
  const userAnswer = answers[idx]
  const isCorrect = userAnswer === q.correct
  const diffColor = DIFFICULTY_COLORS[q.difficulty as keyof typeof DIFFICULTY_COLORS] ?? 'var(--text-muted)'

  return (
    <div>
      {/* AI生成バナー */}
      <div style={{ background: 'rgba(63,185,80,0.08)', border: '1px solid rgba(63,185,80,0.3)', borderRadius: 8, padding: '0.5rem 1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', color: 'var(--green)' }}>
        <span>✨</span>
        <span style={{ fontWeight: 600 }}>AI生成問題</span>
        <span style={{ color: 'var(--text-muted)' }}>— あなたの弱点「{domain}」に特化した問題です</span>
        <span style={{ marginLeft: 'auto', color: 'var(--text-muted)' }}>{idx + 1} / {questions.length}</span>
      </div>

      <div className="card" style={{ marginBottom: '1rem' }}>
        {/* Meta */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
          <span style={{ background: 'rgba(88,166,255,0.1)', color: 'var(--accent2)', border: '1px solid var(--accent2)', borderRadius: 20, padding: '0.15rem 0.7rem', fontSize: '0.75rem', fontWeight: 600 }}>
            {q.domain}
          </span>
          <span style={{ background: `${diffColor}22`, color: diffColor, border: `1px solid ${diffColor}`, borderRadius: 20, padding: '0.15rem 0.7rem', fontSize: '0.75rem', fontWeight: 600 }}>
            {q.difficulty}
          </span>
          {q.services?.map(s => (
            <span key={s} style={{ background: 'var(--bg3)', color: 'var(--text-muted)', borderRadius: 20, padding: '0.15rem 0.6rem', fontSize: '0.72rem' }}>{s}</span>
          ))}
        </div>

        {/* Scenario */}
        <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '0.8rem', lineHeight: 1.6, background: 'var(--bg3)', padding: '0.75rem 1rem', borderRadius: 8, borderLeft: '3px solid var(--accent)' }}>
          {q.scenario}
        </p>

        {/* Question */}
        <p style={{ fontWeight: 600, fontSize: '1rem', marginBottom: '1.2rem', lineHeight: 1.6 }}>{q.question}</p>

        {/* Options */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {q.options.map(opt => {
            const isSel = userAnswer === opt.key
            const isCorr = opt.key === q.correct
            let borderColor = 'var(--border)'
            let bg = 'transparent'
            let color = 'var(--text)'
            if (revealed) {
              if (isCorr) { borderColor = 'var(--green)'; bg = 'rgba(63,185,80,0.08)'; color = 'var(--green)' }
              else if (isSel) { borderColor = 'var(--red)'; bg = 'rgba(248,81,73,0.08)'; color = 'var(--red)' }
            }
            return (
              <button
                key={opt.key}
                onClick={() => handleSelect(opt.key)}
                disabled={revealed}
                style={{ display: 'flex', gap: '0.75rem', padding: '0.85rem 1rem', borderRadius: 8, border: `1px solid ${borderColor}`, background: bg, color, cursor: revealed ? 'default' : 'pointer', textAlign: 'left', fontSize: '0.9rem', lineHeight: 1.5, transition: 'border-color 0.15s' }}
              >
                <span style={{ fontWeight: 700, minWidth: 20 }}>{opt.key}.</span>
                <span>{opt.text}</span>
                {isCorr && revealed && <span style={{ marginLeft: 'auto' }}>✓</span>}
                {isSel && !isCorr && revealed && <span style={{ marginLeft: 'auto' }}>✗</span>}
              </button>
            )
          })}
        </div>
      </div>

      {/* Explanation after answer */}
      {revealed && (
        <div className="card" style={{ marginBottom: '1rem', borderColor: isCorrect ? 'var(--green)' : 'var(--red)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <span>{isCorrect ? '✅' : '❌'}</span>
            <span style={{ fontWeight: 700, color: isCorrect ? 'var(--green)' : 'var(--red)' }}>
              {isCorrect ? '正解！' : `不正解 — 正解は ${q.correct}`}
            </span>
          </div>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.7, marginBottom: q.wrongExplanations ? '0.75rem' : 0 }}>
            {q.explanation}
          </p>

          {/* Wrong explanations */}
          {q.wrongExplanations && (
            <div style={{ background: 'var(--bg3)', borderRadius: 8, padding: '0.75rem', marginBottom: q.examTrap ? '0.75rem' : 0 }}>
              {q.options.filter(o => o.key !== q.correct).map(o => (
                <div key={o.key} style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.35rem', lineHeight: 1.5 }}>
                  <strong style={{ color: 'var(--red)' }}>{o.key}:</strong> {q.wrongExplanations?.[o.key] ?? '—'}
                </div>
              ))}
            </div>
          )}

          {q.examTrap && (
            <div style={{ background: 'rgba(248,152,32,0.08)', border: '1px solid rgba(248,152,32,0.3)', borderRadius: 8, padding: '0.6rem 0.8rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              ⚠️ <strong style={{ color: 'var(--accent)' }}>試験の罠:</strong> {q.examTrap}
            </div>
          )}
        </div>
      )}

      {revealed && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn-primary" onClick={next}>
            {idx + 1 >= questions.length ? '結果を見る' : '次の問題 →'}
          </button>
        </div>
      )}
    </div>
  )
}
