'use client'

import { useEffect, useState } from 'react'
import { loadProgress, saveProgress, removeFlashcard } from '@/lib/progress'
import type { ProgressData, Flashcard } from '@/lib/progress'

export default function FlashcardsPage() {
  const [progress, setProgress] = useState<ProgressData | null>(null)
  const [flippedIds, setFlippedIds] = useState<Set<string>>(new Set())
  const [quizMode, setQuizMode] = useState(false)
  const [quizIdx, setQuizIdx] = useState(0)
  const [quizFlipped, setQuizFlipped] = useState(false)
  const [filter, setFilter] = useState('all')

  useEffect(() => { setProgress(loadProgress()) }, [])

  if (!progress) return null

  const allServices = Array.from(new Set(progress.flashcards.map(f => f.service)))
  const filtered = filter === 'all' ? progress.flashcards : progress.flashcards.filter(f => f.service === filter)

  function toggleFlip(id: string) {
    setFlippedIds(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function handleDelete(id: string) {
    if (!progress) return
    const updated = removeFlashcard(progress, id)
    saveProgress(updated)
    setProgress(updated)
  }

  // ── Quiz Mode ──────────────────────────────────────────────────────────────
  if (quizMode && filtered.length > 0) {
    const card = filtered[quizIdx % filtered.length]
    const isLast = quizIdx >= filtered.length - 1
    return (
      <div style={{ maxWidth: 580, margin: '2rem auto', padding: '0 1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <button className="btn-ghost" onClick={() => setQuizMode(false)}>← グリッドに戻る</button>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            {(quizIdx % filtered.length) + 1} / {filtered.length}
          </span>
        </div>

        {/* Progress bar */}
        <div style={{ background: 'var(--bg3)', borderRadius: 4, height: 4, marginBottom: '1.5rem', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${((quizIdx % filtered.length) / filtered.length) * 100}%`, background: 'var(--accent)', borderRadius: 4, transition: 'width 0.3s' }} />
        </div>

        {/* Card */}
        <div
          className="card"
          onClick={() => setQuizFlipped(v => !v)}
          style={{
            minHeight: 300,
            cursor: 'pointer',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            textAlign: 'center',
            userSelect: 'none',
            transition: 'border-color 0.2s',
            borderColor: quizFlipped ? 'var(--accent2)' : 'var(--border)',
            gap: '1rem',
            padding: '2rem',
          }}
        >
          {!quizFlipped ? (
            <>
              <span style={{ background: 'var(--bg3)', color: 'var(--accent)', borderRadius: 20, padding: '0.2rem 0.75rem', fontSize: '0.75rem', fontWeight: 700 }}>{card.service}</span>
              <h2 style={{ fontSize: '1.4rem', fontWeight: 700 }}>{card.front}</h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>タップして裏面を見る</p>
            </>
          ) : (
            <>
              <span style={{ background: 'rgba(88,166,255,0.1)', color: 'var(--accent2)', borderRadius: 20, padding: '0.2rem 0.75rem', fontSize: '0.75rem', fontWeight: 700 }}>答え</span>
              <p style={{ fontSize: '1rem', lineHeight: 1.7, fontWeight: 500 }}>{card.back}</p>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem', justifyContent: 'center' }}>
          <button
            className="btn-ghost"
            onClick={() => { setQuizIdx(i => Math.max(0, i - 1)); setQuizFlipped(false) }}
            disabled={quizIdx === 0}
          >
            ← 前へ
          </button>
          {isLast ? (
            <button className="btn-primary" onClick={() => { setQuizIdx(0); setQuizFlipped(false) }}>
              🔁 最初からやり直す
            </button>
          ) : (
            <button className="btn-primary" onClick={() => { setQuizIdx(i => i + 1); setQuizFlipped(false) }}>
              次へ →
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto', padding: '2rem 1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.3rem' }}>フラッシュカード</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            {progress.flashcards.length}枚保存済み — Study Modeや学習プランの「もっと聞く」で追加されます
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            className="btn-primary"
            onClick={() => { setQuizMode(true); setQuizIdx(0); setQuizFlipped(false) }}
            disabled={filtered.length === 0}
          >
            🃏 フラッシュカード練習
          </button>
        </div>
      </div>

      {/* Filters */}
      {allServices.length > 0 && (
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => setFilter('all')}
            style={{ padding: '0.3rem 0.8rem', borderRadius: 6, fontSize: '0.8rem', border: `1px solid ${filter === 'all' ? 'var(--accent)' : 'var(--border)'}`, background: filter === 'all' ? 'rgba(248,152,32,0.1)' : 'transparent', color: filter === 'all' ? 'var(--accent)' : 'var(--text-muted)', cursor: 'pointer' }}
          >
            すべて ({progress.flashcards.length})
          </button>
          {allServices.map(svc => (
            <button
              key={svc}
              onClick={() => setFilter(svc)}
              style={{ padding: '0.3rem 0.8rem', borderRadius: 6, fontSize: '0.8rem', border: `1px solid ${filter === svc ? 'var(--accent)' : 'var(--border)'}`, background: filter === svc ? 'rgba(248,152,32,0.1)' : 'transparent', color: filter === svc ? 'var(--accent)' : 'var(--text-muted)', cursor: 'pointer' }}
            >
              {svc} ({progress.flashcards.filter(f => f.service === svc).length})
            </button>
          ))}
        </div>
      )}

      {/* Empty state */}
      {filtered.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>📇</div>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem' }}>フラッシュカードがまだありません</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', lineHeight: 1.7 }}>
            Study Mode で問題を解いた後「もっと聞く」→「フラッシュカードを作る」、<br />
            または学習プランの「スマートサマリー」から記憶フックを保存できます。
          </p>
        </div>
      )}

      {/* Card grid */}
      {filtered.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '1rem' }}>
          {filtered.map((card: Flashcard) => {
            const isFlipped = flippedIds.has(card.id)
            return (
              <div
                key={card.id}
                className="card"
                style={{ cursor: 'pointer', minHeight: 160, display: 'flex', flexDirection: 'column', transition: 'border-color 0.15s', borderColor: isFlipped ? 'var(--accent2)' : 'var(--border)', position: 'relative' }}
              >
                {/* Delete button */}
                <button
                  onClick={e => { e.stopPropagation(); handleDelete(card.id) }}
                  style={{ position: 'absolute', top: 8, right: 8, background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.9rem', lineHeight: 1, padding: '0.2rem' }}
                  title="削除"
                >
                  ✕
                </button>

                <div onClick={() => toggleFlip(card.id)} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  {/* Service tag */}
                  <div style={{ marginBottom: '0.6rem' }}>
                    <span style={{ background: 'var(--bg3)', color: 'var(--accent)', borderRadius: 20, padding: '0.15rem 0.55rem', fontSize: '0.7rem', fontWeight: 700 }}>{card.service}</span>
                  </div>

                  {!isFlipped ? (
                    <>
                      <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '0.3rem' }}>{card.front}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>タップして答えを見る →</div>
                    </>
                  ) : (
                    <>
                      <div style={{ fontSize: '0.75rem', color: 'var(--accent2)', fontWeight: 700, marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>答え</div>
                      <div style={{ fontSize: '0.88rem', lineHeight: 1.6 }}>{card.back}</div>
                    </>
                  )}
                </div>

                {/* Date */}
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
                  {new Date(card.createdAt).toLocaleDateString('ja')} に保存
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
