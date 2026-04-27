'use client'

import { useEffect, useState } from 'react'
import { loadProgress, getAccuracy, getOverallAccuracy } from '@/lib/progress'
import { questions } from '@/data/questions'
import type { ProgressData } from '@/lib/progress'
import type { Domain } from '@/data/questions'

const DOMAINS: Domain[] = [
  'Secure Architectures',
  'Resilient Architectures',
  'High-Performing Architectures',
  'Cost-Optimized Architectures',
]

const DOMAIN_COLORS: Record<Domain, string> = {
  'Secure Architectures': '#f85149',
  'Resilient Architectures': '#58a6ff',
  'High-Performing Architectures': '#3fb950',
  'Cost-Optimized Architectures': '#d29922',
}

const DOMAIN_WEIGHTS: Record<Domain, number> = {
  'Secure Architectures': 30,
  'Resilient Architectures': 26,
  'High-Performing Architectures': 24,
  'Cost-Optimized Architectures': 20,
}

function PassProbability({ domainStats }: { domainStats: ProgressData['domainStats'] }) {
  // Weighted pass probability
  const weighted = DOMAINS.reduce((sum, d) => {
    const acc = getAccuracy(domainStats[d]) / 100
    const weight = DOMAIN_WEIGHTS[d] / 100
    return sum + acc * weight
  }, 0)
  const pct = Math.round(weighted * 100)
  const color = pct >= 72 ? 'var(--green)' : pct >= 60 ? 'var(--yellow)' : 'var(--red)'
  const label = pct >= 72 ? 'Ready to pass! 🎉' : pct >= 60 ? 'Getting close — focus on weak domains' : 'Keep practicing'

  return (
    <div className="card" style={{ textAlign: 'center', borderTop: `3px solid ${color}` }}>
      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Estimated Pass Probability</div>
      <div style={{ fontSize: '2.5rem', fontWeight: 700, color }}>{pct}%</div>
      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>{label}</div>
      <div style={{ background: 'var(--bg3)', borderRadius: 8, height: 10, overflow: 'hidden', marginTop: '1rem' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 8, transition: 'width 0.6s' }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.3rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>Target: 72%</div>
    </div>
  )
}

export default function AnalyticsPage() {
  const [progress, setProgress] = useState<ProgressData | null>(null)

  useEffect(() => { setProgress(loadProgress()) }, [])
  if (!progress) return null

  const overall = getOverallAccuracy(progress.domainStats)
  const totalAnswered = Object.values(progress.domainStats).reduce((s, d) => s + d.total, 0)

  // Difficulty breakdown from questions answered
  const difficultyStats = { easy: { correct: 0, total: 0 }, medium: { correct: 0, total: 0 }, hard: { correct: 0, total: 0 } }
  for (const q of questions) {
    const card = progress.cards[q.id]
    if (!card || card.lastSeen === 0) continue
    difficultyStats[q.difficulty].total++
    if (card.repetitions > 0) difficultyStats[q.difficulty].correct++ // proxy for correct
  }

  const examHistory = progress.examScores
  const highScore = examHistory.length > 0 ? Math.max(...examHistory.map(s => Math.round((s.score / s.total) * 100))) : 0

  // Weak domains (accuracy < 70%)
  const weakDomains = DOMAINS.filter(d => {
    const stats = progress.domainStats[d]
    return stats.total > 0 && getAccuracy(stats) < 70
  })

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '2rem 1.5rem' }}>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.4rem' }}>Performance Analytics</h1>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '2rem' }}>Track your progress and identify areas for improvement</p>

      {/* Top metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
        <MetricCard label="Overall Accuracy" value={`${overall}%`} color="var(--accent)" />
        <MetricCard label="Questions Done" value={String(totalAnswered)} color="var(--accent2)" />
        <MetricCard label="Study Streak" value={`${progress.streak}d`} color="var(--green)" />
        <MetricCard label="Exams Taken" value={String(examHistory.length)} color="var(--yellow)" />
        <MetricCard label="Best Exam Score" value={highScore > 0 ? `${highScore}%` : '—'} color="var(--green)" />
        <MetricCard label="Bookmarks" value={String(progress.bookmarkedIds.length)} color="var(--accent2)" />
      </div>

      {/* Pass probability */}
      <div style={{ marginBottom: '1.5rem' }}>
        <PassProbability domainStats={progress.domainStats} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
        {/* Domain breakdown */}
        <div className="card">
          <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1.2rem' }}>Domain Accuracy</h2>
          {DOMAINS.map(domain => {
            const stats = progress.domainStats[domain]
            const acc = getAccuracy(stats)
            const color = DOMAIN_COLORS[domain]
            const status = stats.total === 0 ? '—' : acc >= 72 ? '✓' : '✗'
            const statusColor = acc >= 72 ? 'var(--green)' : 'var(--red)'

            return (
              <div key={domain} style={{ marginBottom: '1.2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', fontSize: '0.85rem' }}>
                  <span>{domain}</span>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    {stats.total > 0 && <span style={{ color: statusColor, fontWeight: 700 }}>{status}</span>}
                    <span style={{ fontWeight: 600, color }}>{stats.total > 0 ? `${acc}%` : '—'}</span>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>({stats.correct}/{stats.total})</span>
                  </div>
                </div>
                <div style={{ background: 'var(--bg3)', borderRadius: 4, height: 8, overflow: 'hidden', position: 'relative' }}>
                  <div style={{ height: '100%', width: `${acc}%`, background: color, borderRadius: 4, transition: 'width 0.5s' }} />
                  {/* Pass line at 72% */}
                  <div style={{ position: 'absolute', top: 0, bottom: 0, left: '72%', width: 2, background: 'rgba(255,255,255,0.4)' }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.2rem', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  <span>Exam weight: {DOMAIN_WEIGHTS[domain]}%</span>
                  <span>Pass line: 72%</span>
                </div>
              </div>
            )
          })}
        </div>

        {/* Exam score history */}
        <div className="card">
          <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1.2rem' }}>Mock Exam History</h2>
          {examHistory.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📝</div>
              <p style={{ fontSize: '0.85rem' }}>No exam attempts yet.<br />Head to Mock Exam to start!</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {examHistory.slice(-10).reverse().map((s, i) => {
                const pct = Math.round((s.score / s.total) * 100)
                const pass = pct >= 72
                const date = new Date(s.date).toLocaleDateString('en', { month: 'short', day: 'numeric' })
                return (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.5rem 0.75rem', background: 'var(--bg3)', borderRadius: 6 }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', minWidth: 50 }}>{date}</span>
                    <div style={{ flex: 1, background: 'var(--bg2)', borderRadius: 4, height: 8, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: pass ? 'var(--green)' : 'var(--red)', borderRadius: 4 }} />
                    </div>
                    <span style={{ fontSize: '0.88rem', fontWeight: 700, color: pass ? 'var(--green)' : 'var(--red)', minWidth: 45, textAlign: 'right' }}>{pct}%</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{s.score}/{s.total}</span>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Study recommendations */}
      <div className="card">
        <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>📋 Study Recommendations</h2>
        {totalAnswered === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Complete some questions in Study Mode to get personalized recommendations.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {weakDomains.length > 0 && (
              <Rec
                icon="🔴"
                title="Focus Areas"
                desc={`Below 70%: ${weakDomains.join(', ')}. Practice these domains specifically in Study Mode using the domain filter.`}
                color="var(--red)"
              />
            )}
            {progress.bookmarkedIds.length > 0 && (
              <Rec
                icon="🔖"
                title="Review Bookmarks"
                desc={`You have ${progress.bookmarkedIds.length} bookmarked questions. Use "Bookmarked" filter in Study Mode to review them.`}
                color="var(--yellow)"
              />
            )}
            {examHistory.length === 0 && (
              <Rec
                icon="⏱"
                title="Take a Mock Exam"
                desc="You haven't taken any mock exams yet. Exam simulation builds time-pressure experience crucial for the real exam."
                color="var(--accent)"
              />
            )}
            {examHistory.length > 0 && Math.max(...examHistory.map(s => Math.round((s.score / s.total) * 100))) < 72 && (
              <Rec
                icon="📈"
                title="Not passing yet"
                desc="Your best exam score is below 72%. Keep practicing weak domains and retake when accuracy is consistently above 75%."
                color="var(--red)"
              />
            )}
            {overall >= 80 && (
              <Rec
                icon="🎯"
                title="Looking strong!"
                desc={`Overall accuracy ${overall}%. Review the Service Cards to solidify edge cases, then schedule your exam.`}
                color="var(--green)"
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function MetricCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="card" style={{ borderTop: `3px solid ${color}` }}>
      <div style={{ fontSize: '1.5rem', fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>{label}</div>
    </div>
  )
}

function Rec({ icon, title, desc, color }: { icon: string; title: string; desc: string; color: string }) {
  return (
    <div style={{ display: 'flex', gap: '0.75rem', padding: '0.75rem', background: 'var(--bg3)', borderRadius: 8, borderLeft: `3px solid ${color}` }}>
      <span style={{ fontSize: '1.1rem' }}>{icon}</span>
      <div>
        <div style={{ fontWeight: 600, fontSize: '0.88rem', color, marginBottom: '0.2rem' }}>{title}</div>
        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>{desc}</div>
      </div>
    </div>
  )
}
