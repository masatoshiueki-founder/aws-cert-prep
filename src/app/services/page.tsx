'use client'

import { useState } from 'react'
import { awsServices, AWSService } from '@/data/services'

const CATEGORIES = ['All', ...Array.from(new Set(awsServices.map(s => s.category)))]

export default function ServicesPage() {
  const [selected, setSelected] = useState<AWSService | null>(null)
  const [category, setCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [flashMode, setFlashMode] = useState(false)
  const [flashIdx, setFlashIdx] = useState(0)
  const [showBack, setShowBack] = useState(false)

  const filtered = awsServices.filter(s => {
    const matchCat = category === 'All' || s.category === category
    const matchSearch = s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.tagline.toLowerCase().includes(search.toLowerCase())
    return matchCat && matchSearch
  })

  // Flash card mode
  if (flashMode && filtered.length > 0) {
    const card = filtered[flashIdx % filtered.length]
    return (
      <div style={{ maxWidth: 600, margin: '2rem auto', padding: '0 1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <button className="btn-ghost" onClick={() => setFlashMode(false)}>← Back to Grid</button>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{(flashIdx % filtered.length) + 1} / {filtered.length}</span>
        </div>

        <div
          className="card"
          onClick={() => setShowBack(v => !v)}
          style={{ minHeight: 320, cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: 'center', userSelect: 'none', transition: 'border-color 0.2s' }}
        >
          {!showBack ? (
            <>
              <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>{card.emoji}</div>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.5rem' }}>{card.name}</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{card.category}</p>
              <p style={{ marginTop: '1rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Tap to reveal</p>
            </>
          ) : (
            <div style={{ textAlign: 'left' }}>
              <p style={{ fontStyle: 'italic', color: 'var(--accent)', marginBottom: '1rem', fontSize: '0.95rem' }}>&ldquo;{card.tagline}&rdquo;</p>
              <ul style={{ paddingLeft: '1.2rem', color: 'var(--text-muted)', fontSize: '0.85rem', lineHeight: 2 }}>
                {card.keyFacts.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
              <div style={{ marginTop: '1rem', background: 'rgba(248,81,73,0.08)', border: '1px solid var(--red)', borderRadius: 8, padding: '0.75rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                ⚠️ <strong style={{ color: 'var(--red)' }}>Common Mistake:</strong> {card.commonMistake}
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem', justifyContent: 'center' }}>
          <button className="btn-ghost" onClick={() => { setFlashIdx(i => Math.max(0, i - 1)); setShowBack(false) }}>← Prev</button>
          <button className="btn-primary" onClick={() => { setFlashIdx(i => i + 1); setShowBack(false) }}>Next →</button>
        </div>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '2rem 1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>AWS Service Reference Cards</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Key facts, use cases, and common mistakes</p>
        </div>
        <button className="btn-primary" onClick={() => { setFlashMode(true); setFlashIdx(0); setShowBack(false) }}>
          🃏 Flash Card Mode
        </button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search services…"
          style={{ padding: '0.4rem 0.9rem', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', fontSize: '0.85rem', flex: '1', minWidth: 160 }}
        />
        {CATEGORIES.map(cat => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            style={{ padding: '0.3rem 0.8rem', borderRadius: 6, fontSize: '0.8rem', border: `1px solid ${category === cat ? 'var(--accent)' : 'var(--border)'}`, background: category === cat ? 'rgba(248,152,32,0.1)' : 'transparent', color: category === cat ? 'var(--accent)' : 'var(--text-muted)', cursor: 'pointer' }}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
        {filtered.map(svc => (
          <div
            key={svc.id}
            className="card"
            onClick={() => setSelected(selected?.id === svc.id ? null : svc)}
            style={{ cursor: 'pointer', transition: 'border-color 0.15s', borderColor: selected?.id === svc.id ? 'var(--accent)' : 'var(--border)' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '1.5rem' }}>{svc.emoji}</span>
              <div>
                <div style={{ fontWeight: 600 }}>{svc.name}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--accent)', fontWeight: 500 }}>{svc.category}</div>
              </div>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>{svc.tagline}</p>

            {selected?.id === svc.id && (
              <div style={{ marginTop: '1rem', borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
                {/* Key facts */}
                <h4 style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent2)', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Key Facts</h4>
                <ul style={{ paddingLeft: '1rem', fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.8, marginBottom: '0.8rem' }}>
                  {svc.keyFacts.map((f, i) => <li key={i}>{f}</li>)}
                </ul>

                {/* Use cases */}
                <h4 style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--green)', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Use Cases</h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginBottom: '0.8rem' }}>
                  {svc.useCases.map(u => (
                    <span key={u} style={{ background: 'rgba(63,185,80,0.1)', border: '1px solid rgba(63,185,80,0.3)', color: 'var(--green)', borderRadius: 20, padding: '0.15rem 0.55rem', fontSize: '0.72rem' }}>{u}</span>
                  ))}
                </div>

                {/* Common mistake */}
                <div style={{ background: 'rgba(248,81,73,0.08)', border: '1px solid rgba(248,81,73,0.3)', borderRadius: 8, padding: '0.6rem 0.8rem', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.8rem' }}>
                  ⚠️ <strong style={{ color: 'var(--red)' }}>Exam Trap:</strong> {svc.commonMistake}
                </div>

                {/* Vs comparisons */}
                {svc.vs && svc.vs.length > 0 && (
                  <>
                    <h4 style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--yellow)', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>vs. Comparisons</h4>
                    {svc.vs.map(v => (
                      <div key={v.name} style={{ background: 'var(--bg3)', borderRadius: 6, padding: '0.5rem 0.75rem', marginBottom: '0.4rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        <strong style={{ color: 'var(--yellow)' }}>{svc.name} vs {v.name}:</strong> {v.difference}
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
