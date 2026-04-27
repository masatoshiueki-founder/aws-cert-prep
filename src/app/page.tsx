'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { loadProgress, getOverallAccuracy, getAccuracy } from '@/lib/progress'
import { questions } from '@/data/questions'
import type { ProgressData } from '@/lib/progress'
import type { Domain } from '@/data/questions'

const DOMAINS: Domain[] = [
  'Secure Architectures',
  'Resilient Architectures',
  'High-Performing Architectures',
  'Cost-Optimized Architectures',
]

const DOMAIN_WEIGHTS: Record<Domain, number> = {
  'Secure Architectures': 30,
  'Resilient Architectures': 26,
  'High-Performing Architectures': 24,
  'Cost-Optimized Architectures': 20,
}

const DOMAIN_COLORS: Record<Domain, string> = {
  'Secure Architectures': '#f85149',
  'Resilient Architectures': '#58a6ff',
  'High-Performing Architectures': '#3fb950',
  'Cost-Optimized Architectures': '#d29922',
}

function getDailyQuestion() {
  const dayIndex = Math.floor(Date.now() / (1000 * 60 * 60 * 24))
  return questions[dayIndex % questions.length]
}

export default function Dashboard() {
  const [progress, setProgress] = useState<ProgressData | null>(null)
  const [dailyQ] = useState(getDailyQuestion)

  useEffect(() => {
    setProgress(loadProgress())
  }, [])

  if (!progress) return null

  const overall = getOverallAccuracy(progress.domainStats)
  const totalAnswered = Object.values(progress.domainStats).reduce((s, d) => s + d.total, 0)

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '2rem 1.5rem' }}>
      <div style={{ marginBottom: '2.5rem' }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 700, marginBottom: '0.4rem' }}>
          AWS Solutions Architect Associate
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
          SAA-C03 — 65 questions · 130 minutes · passing score ~72%
        </p>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <StatCard label="Overall Accuracy" value={`${overall}%`} color="var(--accent)" />
        <StatCard label="Questions Answered" value={String(totalAnswered)} color="var(--accent2)" />
        <StatCard label="Study Streak" value={`${progress.streak} days`} color="var(--green)" />
        <StatCard label="Mock Exams Taken" value={String(progress.examScores.length)} color="var(--yellow)" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
        {/* Domain bars */}
        <div className="card">
          <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1.2rem' }}>Domain Performance</h2>
          {DOMAINS.map(domain => {
            const stats = progress.domainStats[domain]
            const acc = getAccuracy(stats)
            const color = DOMAIN_COLORS[domain]
            return (
              <div key={domain} style={{ marginBottom: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem', fontSize: '0.85rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{domain}</span>
                  <span style={{ fontWeight: 600, color }}>
                    {stats.total > 0 ? `${acc}%` : '—'}
                    <span style={{ color: 'var(--text-muted)', fontWeight: 400, marginLeft: '0.4rem', fontSize: '0.78rem' }}>
                      ({DOMAIN_WEIGHTS[domain]}% weight)
                    </span>
                  </span>
                </div>
                <div style={{ background: 'var(--bg3)', borderRadius: 4, height: 6, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${acc}%`, background: color, borderRadius: 4, transition: 'width 0.5s' }} />
                </div>
              </div>
            )
          })}
        </div>

        {/* Daily challenge */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 600 }}>Daily Challenge</h2>
            <span style={{ background: 'rgba(248,152,32,0.15)', color: 'var(--accent)', borderRadius: 20, padding: '0.15rem 0.6rem', fontSize: '0.75rem', fontWeight: 600 }}>
              {dailyQ.domain}
            </span>
          </div>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '0.6rem', lineHeight: 1.5 }}>
            {dailyQ.scenario.length > 150 ? dailyQ.scenario.slice(0, 150) + '…' : dailyQ.scenario}
          </p>
          <p style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '1.2rem', flex: 1, lineHeight: 1.5 }}>
            {dailyQ.question}
          </p>
          <Link
            href={`/study?q=${dailyQ.id}`}
            style={{ background: 'var(--accent)', color: '#000', fontWeight: 600, padding: '0.6rem 1.2rem', borderRadius: 8, textDecoration: 'none', fontSize: '0.9rem', textAlign: 'center' }}
          >
            Attempt Today&apos;s Challenge →
          </Link>
        </div>
      </div>

      {/* Quick actions */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
        <ActionCard href="/study" icon="📚" title="Study Mode" desc="スペーシング復習 + AI解説" color="var(--accent2)" />
        <ActionCard href="/plan" icon="🎯" title="学習プラン" desc="弱点分析・アダプティブクイズ・スマートサマリー" color="var(--accent)" />
        <ActionCard href="/exam" icon="⏱" title="Mock Exam" desc="65問・130分・本番形式シミュレーション" color="var(--red)" />
        <ActionCard href="/flashcards" icon="📇" title="フラッシュカード" desc="保存済みカードで記憶を定着" color="var(--yellow)" />
        <ActionCard href="/services" icon="🔧" title="Service Cards" desc="全AWSサービスのKey Facts" color="var(--green)" />
        <ActionCard href="/analytics" icon="📊" title="Analytics" desc="強み・弱点・合格可能性スコア" color="var(--accent2)" />
      </div>

      {/* Recent scores */}
      {progress.examScores.length > 0 && (
        <div className="card">
          <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Recent Mock Exam Scores</h2>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            {progress.examScores.slice(-8).reverse().map((s, i) => {
              const pct = Math.round((s.score / s.total) * 100)
              const pass = pct >= 72
              return (
                <div key={i} style={{ background: pass ? 'rgba(63,185,80,0.1)' : 'rgba(248,81,73,0.1)', border: `1px solid ${pass ? 'var(--green)' : 'var(--red)'}`, borderRadius: 8, padding: '0.5rem 1rem', textAlign: 'center' }}>
                  <div style={{ fontWeight: 700, fontSize: '1.1rem', color: pass ? 'var(--green)' : 'var(--red)' }}>{pct}%</div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>{s.score}/{s.total}</div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="card" style={{ borderTop: `3px solid ${color}` }}>
      <div style={{ fontSize: '1.6rem', fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>{label}</div>
    </div>
  )
}

function ActionCard({ href, icon, title, desc, color }: { href: string; icon: string; title: string; desc: string; color: string }) {
  return (
    <Link href={href} style={{ textDecoration: 'none' }}>
      <div
        className="card"
        style={{ cursor: 'pointer', transition: 'border-color 0.15s', height: '100%' }}
        onMouseEnter={e => (e.currentTarget.style.borderColor = color)}
        onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border)')}
      >
        <div style={{ fontSize: '1.8rem', marginBottom: '0.5rem' }}>{icon}</div>
        <div style={{ fontWeight: 600, marginBottom: '0.3rem', color }}>{title}</div>
        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>{desc}</div>
      </div>
    </Link>
  )
}
