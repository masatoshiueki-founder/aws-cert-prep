'use client'

import { useState, useEffect, useRef } from 'react'
import { questions, Question } from '@/data/questions'
import { loadProgress, saveProgress, addExamScore } from '@/lib/progress'

const EXAM_DURATION = 130 * 60 // 130 minutes in seconds
const EXAM_SIZE = Math.min(questions.length, 25) // use all available (cap at 25 for demo)

type ExamState = 'intro' | 'running' | 'results'

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export default function ExamPage() {
  const [state, setState] = useState<ExamState>('intro')
  const [examQuestions, setExamQuestions] = useState<Question[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [flagged, setFlagged] = useState<Set<number>>(new Set())
  const [current, setCurrent] = useState(0)
  const [timeLeft, setTimeLeft] = useState(EXAM_DURATION)
  const [showReview, setShowReview] = useState(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [])

  function startExam() {
    const q = shuffle(questions).slice(0, EXAM_SIZE)
    setExamQuestions(q)
    setAnswers({})
    setFlagged(new Set())
    setCurrent(0)
    setTimeLeft(EXAM_DURATION)
    setShowReview(false)
    setState('running')

    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          clearInterval(timerRef.current!)
          finishExam()
          return 0
        }
        return t - 1
      })
    }, 1000)
  }

  function finishExam() {
    if (timerRef.current) clearInterval(timerRef.current)
    setState('results')

    const prog = loadProgress()
    const score = examQuestions.filter(q => answers[q.id] === q.correct).length
    const updated = addExamScore(prog, score, examQuestions.length)
    saveProgress(updated)
  }

  function toggleFlag(i: number) {
    setFlagged(prev => {
      const next = new Set(prev)
      next.has(i) ? next.delete(i) : next.add(i)
      return next
    })
  }

  const mm = String(Math.floor(timeLeft / 60)).padStart(2, '0')
  const ss = String(timeLeft % 60).padStart(2, '0')
  const timerColor = timeLeft < 600 ? 'var(--red)' : timeLeft < 1800 ? 'var(--yellow)' : 'var(--green)'
  const answered = Object.keys(answers).length

  // ── Intro ──────────────────────────────────────────────────────────────
  if (state === 'intro') {
    return (
      <div style={{ maxWidth: 600, margin: '4rem auto', padding: '0 1.5rem' }}>
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>⏱</div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.5rem' }}>Mock Exam Simulator</h1>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', lineHeight: 1.7 }}>
            Simulates the SAA-C03 exam experience.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginBottom: '2rem' }}>
            <InfoBox label="Questions" value={String(EXAM_SIZE)} />
            <InfoBox label="Time Limit" value="130 min" />
            <InfoBox label="Pass Score" value="72%" />
          </div>
          <ul style={{ textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 2, marginBottom: '2rem', paddingLeft: '1.2rem' }}>
            <li>Questions are randomized each attempt</li>
            <li>Flag questions for review before submitting</li>
            <li>Timer auto-submits when time runs out</li>
            <li>Results show per-domain breakdown</li>
          </ul>
          <button className="btn-primary" style={{ width: '100%', padding: '0.9rem' }} onClick={startExam}>
            Start Exam
          </button>
        </div>
      </div>
    )
  }

  // ── Results ────────────────────────────────────────────────────────────
  if (state === 'results') {
    const score = examQuestions.filter(q => answers[q.id] === q.correct).length
    const pct = Math.round((score / examQuestions.length) * 100)
    const pass = pct >= 72

    // Domain breakdown
    const domainResults: Record<string, { correct: number; total: number }> = {}
    for (const q of examQuestions) {
      if (!domainResults[q.domain]) domainResults[q.domain] = { correct: 0, total: 0 }
      domainResults[q.domain].total++
      if (answers[q.id] === q.correct) domainResults[q.domain].correct++
    }

    return (
      <div style={{ maxWidth: 780, margin: '2rem auto', padding: '0 1.5rem' }}>
        <div className="card" style={{ textAlign: 'center', marginBottom: '1.5rem', borderColor: pass ? 'var(--green)' : 'var(--red)' }}>
          <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>{pass ? '🎉' : '📚'}</div>
          <h1 style={{ fontSize: '2rem', fontWeight: 700, color: pass ? 'var(--green)' : 'var(--red)' }}>{pct}%</h1>
          <p style={{ color: 'var(--text-muted)', marginBottom: '0.5rem' }}>{score} / {examQuestions.length} correct</p>
          <p style={{ fontWeight: 600, color: pass ? 'var(--green)' : 'var(--red)' }}>{pass ? '✓ PASS' : '✗ FAIL — Target ≥72%'}</p>
        </div>

        {/* Domain breakdown */}
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Domain Breakdown</h2>
          {Object.entries(domainResults).map(([domain, stats]) => {
            const acc = Math.round((stats.correct / stats.total) * 100)
            const color = acc >= 72 ? 'var(--green)' : 'var(--red)'
            return (
              <div key={domain} style={{ marginBottom: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem', fontSize: '0.85rem' }}>
                  <span>{domain}</span>
                  <span style={{ fontWeight: 600, color }}>{acc}% ({stats.correct}/{stats.total})</span>
                </div>
                <div style={{ background: 'var(--bg3)', borderRadius: 4, height: 6 }}>
                  <div style={{ height: '100%', width: `${acc}%`, background: color, borderRadius: 4 }} />
                </div>
              </div>
            )
          })}
        </div>

        {/* Review wrong answers */}
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>
            Incorrect Answers ({examQuestions.filter(q => answers[q.id] !== q.correct).length})
          </h2>
          {examQuestions
            .filter(q => answers[q.id] !== q.correct)
            .map((q, i) => (
              <div key={q.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '1rem', marginBottom: '1rem' }}>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.3rem' }}>{i + 1}. {q.domain}</p>
                <p style={{ fontWeight: 600, marginBottom: '0.5rem', fontSize: '0.9rem' }}>{q.question}</p>
                <p style={{ fontSize: '0.85rem', color: 'var(--red)', marginBottom: '0.3rem' }}>
                  Your answer: {answers[q.id] ? `${answers[q.id]}. ${q.options.find(o => o.key === answers[q.id])?.text}` : 'Not answered'}
                </p>
                <p style={{ fontSize: '0.85rem', color: 'var(--green)', marginBottom: '0.5rem' }}>
                  Correct: {q.correct}. {q.options.find(o => o.key === q.correct)?.text}
                </p>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>{q.explanation}</p>
              </div>
            ))}
        </div>

        <div style={{ display: 'flex', gap: '1rem' }}>
          <button className="btn-primary" onClick={startExam}>Retake Exam</button>
          <a href="/" style={{ padding: '0.6rem 1.4rem', borderRadius: 8, border: '1px solid var(--border)', color: 'var(--text-muted)', textDecoration: 'none', fontSize: '0.9rem' }}>
            Back to Dashboard
          </a>
        </div>
      </div>
    )
  }

  // ── Running ────────────────────────────────────────────────────────────
  const q = examQuestions[current]

  return (
    <div style={{ maxWidth: 780, margin: '0 auto', padding: '1.5rem' }}>
      {/* Top bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0.75rem 1.2rem' }}>
        <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          Question <strong style={{ color: 'var(--text)' }}>{current + 1}</strong> / {examQuestions.length}
          &nbsp;&nbsp;·&nbsp;&nbsp;
          Answered: <strong style={{ color: 'var(--green)' }}>{answered}</strong>
          &nbsp;&nbsp;·&nbsp;&nbsp;
          Flagged: <strong style={{ color: 'var(--yellow)' }}>{flagged.size}</strong>
        </span>
        <span style={{ fontFamily: 'monospace', fontSize: '1.1rem', fontWeight: 700, color: timerColor }}>
          {mm}:{ss}
        </span>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button onClick={() => setShowReview(v => !v)} className="btn-ghost" style={{ fontSize: '0.8rem', padding: '0.3rem 0.8rem' }}>
            {showReview ? 'Hide' : 'Review Panel'}
          </button>
          <button onClick={finishExam} style={{ background: 'var(--red)', color: '#fff', border: 'none', borderRadius: 8, padding: '0.3rem 0.8rem', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>
            Submit
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: showReview ? '1fr 220px' : '1fr', gap: '1.5rem' }}>
        {/* Question */}
        <div>
          <div className="card">
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
              <span style={{ background: 'rgba(88,166,255,0.1)', color: 'var(--accent2)', border: '1px solid var(--accent2)', borderRadius: 20, padding: '0.15rem 0.7rem', fontSize: '0.75rem', fontWeight: 600 }}>{q.domain}</span>
              <button
                onClick={() => toggleFlag(current)}
                style={{ marginLeft: 'auto', background: flagged.has(current) ? 'rgba(210,153,34,0.15)' : 'transparent', border: `1px solid ${flagged.has(current) ? 'var(--yellow)' : 'var(--border)'}`, color: flagged.has(current) ? 'var(--yellow)' : 'var(--text-muted)', borderRadius: 6, padding: '0.2rem 0.7rem', fontSize: '0.8rem', cursor: 'pointer' }}
              >
                {flagged.has(current) ? '🚩 Flagged' : '⚑ Flag'}
              </button>
            </div>

            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '0.8rem', lineHeight: 1.6, background: 'var(--bg3)', padding: '0.75rem 1rem', borderRadius: 8, borderLeft: '3px solid var(--accent)' }}>
              {q.scenario}
            </p>
            <p style={{ fontWeight: 600, fontSize: '1rem', marginBottom: '1.2rem', lineHeight: 1.6 }}>{q.question}</p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {q.options.map(opt => {
                const sel = answers[q.id] === opt.key
                return (
                  <button
                    key={opt.key}
                    onClick={() => setAnswers(a => ({ ...a, [q.id]: opt.key }))}
                    style={{ display: 'flex', gap: '0.75rem', padding: '0.85rem 1rem', borderRadius: 8, border: `1px solid ${sel ? 'var(--accent)' : 'var(--border)'}`, background: sel ? 'rgba(248,152,32,0.1)' : 'transparent', color: sel ? 'var(--accent)' : 'var(--text)', cursor: 'pointer', textAlign: 'left', fontSize: '0.9rem', lineHeight: 1.5, transition: 'all 0.1s' }}
                  >
                    <span style={{ fontWeight: 700, minWidth: 20 }}>{opt.key}.</span>
                    <span>{opt.text}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Navigation */}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1rem' }}>
            <button className="btn-ghost" onClick={() => setCurrent(c => Math.max(0, c - 1))} disabled={current === 0}>
              ← Previous
            </button>
            <button className="btn-ghost" onClick={() => setCurrent(c => Math.min(examQuestions.length - 1, c + 1))} disabled={current === examQuestions.length - 1}>
              Next →
            </button>
          </div>
        </div>

        {/* Review panel */}
        {showReview && (
          <div className="card" style={{ alignSelf: 'start', position: 'sticky', top: 70 }}>
            <h3 style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.8rem' }}>Question Navigator</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '4px' }}>
              {examQuestions.map((_, i) => {
                const ans = answers[examQuestions[i].id]
                const isFlagged = flagged.has(i)
                const bg = i === current ? 'var(--accent)' : ans ? 'var(--green)' : 'var(--bg3)'
                const color = i === current ? '#000' : ans ? '#000' : 'var(--text-muted)'
                return (
                  <button
                    key={i}
                    onClick={() => setCurrent(i)}
                    style={{ width: '100%', aspectRatio: '1', borderRadius: 4, border: `1px solid ${isFlagged ? 'var(--yellow)' : 'var(--border)'}`, background: bg, color, fontSize: '0.7rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    {i + 1}
                  </button>
                )
              })}
            </div>
            <div style={{ marginTop: '1rem', fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
              <span>🟠 Current</span>
              <span>🟢 Answered</span>
              <span>⬜ Unanswered</span>
              <span>🟡 Flagged border</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function InfoBox({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ background: 'var(--bg3)', borderRadius: 8, padding: '0.8rem', textAlign: 'center' }}>
      <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--accent)' }}>{value}</div>
      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>{label}</div>
    </div>
  )
}
