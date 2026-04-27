'use client'

import { useEffect, useState } from 'react'
import { loadProgress, saveProgress, getAccuracy, getOverallAccuracy, addFlashcard } from '@/lib/progress'
import { questions } from '@/data/questions'
import type { ProgressData } from '@/lib/progress'
import type { Domain } from '@/data/questions'
import AdaptiveQuiz from '@/components/AdaptiveQuiz'

// ────────────────────────────────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────────────────────────────────

type SkillLevel = 'beginner' | 'intermediate' | 'advanced'

interface SummaryData {
  title: string
  overview: string
  keyPoints: { point: string; detail: string; services: string[] }[]
  traps: { trap: string; correction: string }[]
  highFrequencyTopics: string[]
  comparisonTable: { service: string; useWhen: string; notUseWhen: string }[]
  oneLiners: string[]
}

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

const DOMAIN_SERVICES: Record<Domain, string[]> = {
  'Secure Architectures': ['IAM', 'SCP', 'KMS', 'Secrets Manager', 'GuardDuty', 'WAF', 'Shield'],
  'Resilient Architectures': ['Multi-AZ', 'Auto Scaling', 'SQS', 'Route 53', 'RDS', 'ELB'],
  'High-Performing Architectures': ['ElastiCache', 'CloudFront', 'DynamoDB', 'Kinesis', 'Lambda', 'Aurora'],
  'Cost-Optimized Architectures': ['Spot Instances', 'Savings Plans', 'S3 Lifecycle', 'Trusted Advisor', 'Cost Explorer'],
}

// ────────────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────────────

function deriveSkillLevel(accuracy: number): SkillLevel {
  if (accuracy < 60) return 'beginner'
  if (accuracy > 80) return 'advanced'
  return 'intermediate'
}

function getWeakDomains(progress: ProgressData): Domain[] {
  return DOMAINS
    .filter(d => progress.domainStats[d].total > 0)
    .sort((a, b) => getAccuracy(progress.domainStats[a]) - getAccuracy(progress.domainStats[b]))
    .slice(0, 3)
}

function getUnattemptedDomains(progress: ProgressData): Domain[] {
  return DOMAINS.filter(d => progress.domainStats[d].total === 0)
}

// ────────────────────────────────────────────────────────────────────────────
// Main Component
// ────────────────────────────────────────────────────────────────────────────

export default function PlanPage() {
  const [progress, setProgress] = useState<ProgressData | null>(null)
  const [activeTab, setActiveTab] = useState<'plan' | 'quiz' | 'summary'>('plan')
  const [quizDomain, setQuizDomain] = useState<Domain | null>(null)
  const [quizCount, setQuizCount] = useState<5 | 10>(5)
  const [summaryDomain, setSummaryDomain] = useState<Domain | null>(null)
  const [summaryData, setSummaryData] = useState<SummaryData | null>(null)
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [flashSaved, setFlashSaved] = useState(false)

  useEffect(() => { setProgress(loadProgress()) }, [])

  if (!progress) return null

  const overall = getOverallAccuracy(progress.domainStats)
  const skill = deriveSkillLevel(overall)
  const weakDomains = getWeakDomains(progress)
  const unattempted = getUnattemptedDomains(progress)
  const totalAnswered = Object.values(progress.domainStats).reduce((s, d) => s + d.total, 0)

  // Priority list: weak first, then unattempted
  const priorityList: { domain: Domain; reason: string; urgent: boolean }[] = [
    ...weakDomains.map(d => ({
      domain: d,
      reason: `正答率 ${getAccuracy(progress.domainStats[d])}% — 試験ウェイト${DOMAIN_WEIGHTS[d]}%`,
      urgent: getAccuracy(progress.domainStats[d]) < 60,
    })),
    ...unattempted.map(d => ({
      domain: d,
      reason: `未着手 — 試験ウェイト${DOMAIN_WEIGHTS[d]}%`,
      urgent: DOMAIN_WEIGHTS[d] >= 26,
    })),
  ].slice(0, 3)

  // ── Smart Summary handler ─────────────────────────────────────────────────
  async function fetchSummary(domain: Domain) {
    setSummaryDomain(domain)
    setSummaryLoading(true)
    setSummaryData(null)
    setFlashSaved(false)
    try {
      const res = await fetch('/api/generate-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain,
          services: DOMAIN_SERVICES[domain],
          accuracyRate: getAccuracy(progress!.domainStats[domain]),
          skillLevel: skill,
        }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setSummaryData(data)
    } catch (e) {
      console.error(e)
      setSummaryData(null)
    }
    setSummaryLoading(false)
  }

  function saveOneLinersAsFlashcards() {
    if (!summaryData || !summaryDomain || !progress) return
    let updated = progress
    for (const line of summaryData.oneLiners) {
      updated = addFlashcard(updated, {
        front: summaryDomain.split(' ')[0],
        back: line,
        service: DOMAIN_SERVICES[summaryDomain][0],
      })
    }
    saveProgress(updated)
    setProgress(updated)
    setFlashSaved(true)
  }

  // ── TAB: Quiz ─────────────────────────────────────────────────────────────
  if (activeTab === 'quiz' && quizDomain) {
    return (
      <div style={{ maxWidth: 780, margin: '0 auto', padding: '2rem 1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
          <button
            onClick={() => { setActiveTab('plan'); setQuizDomain(null) }}
            className="btn-ghost"
            style={{ fontSize: '0.85rem', padding: '0.3rem 0.8rem' }}
          >
            ← 学習プランに戻る
          </button>
          <div style={{ flex: 1 }}>
            <h2 style={{ fontWeight: 700, fontSize: '1.1rem' }}>アダプティブクイズ</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>弱点特化 · {quizDomain} · {quizCount}問</p>
          </div>
        </div>
        <AdaptiveQuiz
          domain={quizDomain}
          services={DOMAIN_SERVICES[quizDomain]}
          skillLevel={skill}
          accuracyRate={getAccuracy(progress.domainStats[quizDomain])}
          count={quizCount}
          onFinish={() => { setActiveTab('plan'); setQuizDomain(null) }}
        />
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto', padding: '2rem 1.5rem' }}>
      {/* Header */}
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.4rem' }}>パーソナライズ学習プラン</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>あなたの回答履歴を分析して最適な学習順序を提案します</p>
      </div>

      {/* Profile Summary */}
      <div className="card" style={{ marginBottom: '1.5rem', display: 'flex', gap: '2rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.3rem' }}>スキルレベル</div>
          <SkillBadge level={skill} />
        </div>
        <div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.3rem' }}>総合正答率</div>
          <div style={{ fontSize: '1.4rem', fontWeight: 700, color: overall >= 72 ? 'var(--green)' : overall >= 60 ? 'var(--yellow)' : 'var(--red)' }}>{totalAnswered > 0 ? `${overall}%` : '未計測'}</div>
        </div>
        <div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.3rem' }}>回答済み問題数</div>
          <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--accent2)' }}>{totalAnswered}</div>
        </div>
        {totalAnswered === 0 && (
          <div style={{ flex: 1, background: 'rgba(248,152,32,0.08)', border: '1px solid rgba(248,152,32,0.3)', borderRadius: 8, padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            💡 まず Study Mode で問題に回答すると、パーソナライズされた学習プランが生成されます
          </div>
        )}
      </div>

      {/* Tab switcher */}
      <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '1.5rem', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0.4rem' }}>
        {[
          { id: 'plan', label: '📋 学習プラン' },
          { id: 'quiz', label: '🎯 アダプティブクイズ' },
          { id: 'summary', label: '📖 スマートサマリー' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            style={{ flex: 1, padding: '0.5rem', borderRadius: 7, border: 'none', background: activeTab === tab.id ? 'var(--bg3)' : 'transparent', color: activeTab === tab.id ? 'var(--text)' : 'var(--text-muted)', fontWeight: activeTab === tab.id ? 600 : 400, cursor: 'pointer', fontSize: '0.88rem', transition: 'all 0.15s' }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── TAB: Learning Plan ───────────────────────────────────────────── */}
      {activeTab === 'plan' && (
        <div>
          {/* Priority study order */}
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1.2rem' }}>
              🎯 優先学習順序（Top 3）
            </h2>

            {totalAnswered === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>問題を解くと弱点分析が表示されます</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {priorityList.map((item, i) => {
                  const acc = getAccuracy(progress.domainStats[item.domain])
                  const color = DOMAIN_COLORS[item.domain]
                  return (
                    <div
                      key={item.domain}
                      style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.85rem 1rem', background: 'var(--bg3)', borderRadius: 10, border: `1px solid ${item.urgent ? 'rgba(248,81,73,0.3)' : 'var(--border)'}` }}
                    >
                      <div style={{ width: 32, height: 32, borderRadius: '50%', background: `${color}22`, border: `2px solid ${color}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color, fontSize: '0.9rem', flexShrink: 0 }}>
                        {i + 1}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: '0.2rem' }}>{item.domain}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{item.reason}</div>
                      </div>
                      {progress.domainStats[item.domain].total > 0 && (
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div style={{ fontSize: '1rem', fontWeight: 700, color: acc < 60 ? 'var(--red)' : acc < 80 ? 'var(--yellow)' : 'var(--green)' }}>{acc}%</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{progress.domainStats[item.domain].correct}/{progress.domainStats[item.domain].total}</div>
                        </div>
                      )}
                      {item.urgent && (
                        <span style={{ background: 'rgba(248,81,73,0.12)', color: 'var(--red)', border: '1px solid rgba(248,81,73,0.3)', borderRadius: 20, padding: '0.15rem 0.55rem', fontSize: '0.7rem', fontWeight: 700, flexShrink: 0 }}>
                          要強化
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* All domain status */}
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1.2rem' }}>全ドメイン状況</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
              {DOMAINS.map(domain => {
                const stats = progress.domainStats[domain]
                const acc = getAccuracy(stats)
                const color = DOMAIN_COLORS[domain]
                const status = stats.total === 0 ? 'unattempted' : acc >= 80 ? 'strong' : acc >= 60 ? 'ok' : 'weak'
                const statusConfig = {
                  unattempted: { label: '未着手', bg: 'var(--bg3)', border: 'var(--border)', tc: 'var(--text-muted)' },
                  weak: { label: '要強化', bg: 'rgba(248,81,73,0.08)', border: 'rgba(248,81,73,0.3)', tc: 'var(--red)' },
                  ok: { label: '標準', bg: 'rgba(210,153,34,0.08)', border: 'rgba(210,153,34,0.3)', tc: 'var(--yellow)' },
                  strong: { label: '得意', bg: 'rgba(63,185,80,0.08)', border: 'rgba(63,185,80,0.3)', tc: 'var(--green)' },
                }[status]
                return (
                  <div key={domain} style={{ background: statusConfig.bg, border: `1px solid ${statusConfig.border}`, borderRadius: 10, padding: '0.85rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>{domain.split(' ')[0]}</span>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: statusConfig.tc }}>{statusConfig.label}</span>
                    </div>
                    <div style={{ background: 'var(--bg2)', borderRadius: 4, height: 5, overflow: 'hidden', marginBottom: '0.4rem' }}>
                      <div style={{ height: '100%', width: `${acc}%`, background: color, borderRadius: 4 }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      <span>{stats.total > 0 ? `${acc}%` : '—'}</span>
                      <span>試験比重 {DOMAIN_WEIGHTS[domain]}%</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Difficulty recommendation */}
          <div className="card" style={{ marginBottom: '1.5rem', display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
            <span style={{ fontSize: '1.5rem' }}>
              {skill === 'beginner' ? '🌱' : skill === 'intermediate' ? '📈' : '🚀'}
            </span>
            <div>
              <div style={{ fontWeight: 600, marginBottom: '0.3rem' }}>
                難易度推奨: {skill === 'beginner' ? '基礎固め（Easy〜Medium）' : skill === 'intermediate' ? '標準レベル維持' : 'シナリオ問題・難問にシフト'}
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                {skill === 'beginner'
                  ? '正答率60%未満 → まず概念を正確に理解することが最優先。Study Modeでフィルタ「Easy」を選択して基礎を固めましょう。'
                  : skill === 'intermediate'
                  ? '正答率60〜80% → 弱点ドメインのMedium問題を重点的に。アダプティブクイズで弱点を集中攻略してください。'
                  : '正答率80%超 → Hard問題・複合シナリオに挑戦。Mock Examで本番形式の練習を増やしましょう。'}
              </div>
            </div>
          </div>

          {/* Wrong concepts list */}
          {progress.wrongConcepts.length > 0 && (
            <div className="card">
              <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>
                🔄 記憶強化が必要なコンセプト（{progress.wrongConcepts.length}件）
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {progress.wrongConcepts.slice(0, 5).map(w => (
                  <div key={w.questionId} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.6rem 0.85rem', background: 'var(--bg3)', borderRadius: 8 }}>
                    <span style={{ fontSize: '0.9rem' }}>⚠️</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>{w.services.join(', ')}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{w.domain} · {new Date(w.wrongAt).toLocaleDateString('ja')}</div>
                    </div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--accent)', fontWeight: 600 }}>Study Modeで変形問題を解く →</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── TAB: Adaptive Quiz ───────────────────────────────────────────── */}
      {activeTab === 'quiz' && !quizDomain && (
        <div>
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.5rem' }}>アダプティブクイズとは？</h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.7, marginBottom: '1rem' }}>
              あなたの正答率・弱点ドメインを分析し、AIが最適な難易度と内容でパーソナライズした問題を生成します。
              静的な問題バンクとは異なり、毎回新しい問題が生成されます。
            </p>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>問題数</div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {([5, 10] as const).map(n => (
                    <button
                      key={n}
                      onClick={() => setQuizCount(n)}
                      style={{ flex: 1, padding: '0.5rem', borderRadius: 8, border: `1px solid ${quizCount === n ? 'var(--accent)' : 'var(--border)'}`, background: quizCount === n ? 'rgba(248,152,32,0.1)' : 'transparent', color: quizCount === n ? 'var(--accent)' : 'var(--text-muted)', cursor: 'pointer', fontWeight: quizCount === n ? 700 : 400 }}
                    >
                      {n}問
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>現在のスキルレベル</div>
                <SkillBadge level={skill} />
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
            {DOMAINS.map(domain => {
              const acc = getAccuracy(progress.domainStats[domain])
              const stats = progress.domainStats[domain]
              const color = DOMAIN_COLORS[domain]
              const isWeak = stats.total > 0 && acc < 70
              const isUnattempted = stats.total === 0
              return (
                <div
                  key={domain}
                  className="card"
                  style={{ cursor: 'pointer', transition: 'border-color 0.15s', position: 'relative', borderColor: isWeak ? 'rgba(248,81,73,0.4)' : 'var(--border)' }}
                  onClick={() => { setQuizDomain(domain); setActiveTab('quiz') }}
                  onMouseEnter={e => (e.currentTarget.style.borderColor = color)}
                  onMouseLeave={e => (e.currentTarget.style.borderColor = isWeak ? 'rgba(248,81,73,0.4)' : 'var(--border)')}
                >
                  {isWeak && (
                    <div style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(248,81,73,0.12)', color: 'var(--red)', border: '1px solid rgba(248,81,73,0.3)', borderRadius: 20, padding: '0.1rem 0.5rem', fontSize: '0.7rem', fontWeight: 700 }}>
                      弱点
                    </div>
                  )}
                  <div style={{ fontWeight: 600, marginBottom: '0.4rem', color }}>{domain}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
                    {DOMAIN_SERVICES[domain].slice(0, 3).join(' · ')} など
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>現在の正答率</span>
                    <span style={{ fontWeight: 700, color: isUnattempted ? 'var(--text-muted)' : acc >= 72 ? 'var(--green)' : 'var(--red)' }}>
                      {isUnattempted ? '未回答' : `${acc}%`}
                    </span>
                  </div>
                  <div style={{ marginTop: '0.85rem', background: 'var(--accent)', color: '#000', borderRadius: 6, padding: '0.4rem', fontSize: '0.82rem', fontWeight: 700, textAlign: 'center' }}>
                    {quizCount}問クイズを開始 →
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ── TAB: Smart Summary ───────────────────────────────────────────── */}
      {activeTab === 'summary' && (
        <div>
          {/* Domain selector */}
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
            {DOMAINS.map(d => (
              <button
                key={d}
                onClick={() => fetchSummary(d)}
                style={{ padding: '0.4rem 0.9rem', borderRadius: 8, fontSize: '0.85rem', border: `1px solid ${summaryDomain === d ? DOMAIN_COLORS[d] : 'var(--border)'}`, background: summaryDomain === d ? `${DOMAIN_COLORS[d]}18` : 'transparent', color: summaryDomain === d ? DOMAIN_COLORS[d] : 'var(--text-muted)', cursor: 'pointer', fontWeight: summaryDomain === d ? 600 : 400 }}
              >
                {d.split(' ')[0]}
              </button>
            ))}
          </div>

          {!summaryDomain && (
            <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
              <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>📖</div>
              <p style={{ color: 'var(--text-muted)' }}>上のボタンからドメインを選択してください</p>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>AIがあなたの正答率に合わせた深さでサマリーを生成します</p>
            </div>
          )}

          {summaryLoading && (
            <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
              <div style={{ fontSize: '1.5rem', marginBottom: '0.75rem' }}>⟳</div>
              <p style={{ color: 'var(--text-muted)' }}>スマートサマリーを生成中…</p>
            </div>
          )}

          {summaryData && summaryDomain && !summaryLoading && (
            <SmartSummaryPanel
              data={summaryData}
              domain={summaryDomain}
              flashSaved={flashSaved}
              onSaveFlashcards={saveOneLinersAsFlashcards}
            />
          )}
        </div>
      )}
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────────
// Sub-components
// ────────────────────────────────────────────────────────────────────────────

function SkillBadge({ level }: { level: SkillLevel }) {
  const cfg = {
    beginner: { label: '初級者', color: 'var(--accent2)', bg: 'rgba(88,166,255,0.1)' },
    intermediate: { label: '中級者', color: 'var(--yellow)', bg: 'rgba(210,153,34,0.1)' },
    advanced: { label: '上級者', color: 'var(--green)', bg: 'rgba(63,185,80,0.1)' },
  }[level]
  return (
    <span style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.color}`, borderRadius: 20, padding: '0.25rem 0.8rem', fontSize: '0.82rem', fontWeight: 700 }}>
      {level === 'beginner' ? '🌱' : level === 'intermediate' ? '📈' : '🚀'} {cfg.label}
    </span>
  )
}

function SmartSummaryPanel({
  data, domain, flashSaved, onSaveFlashcards,
}: {
  data: SummaryData
  domain: Domain
  flashSaved: boolean
  onSaveFlashcards: () => void
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Header */}
      <div className="card" style={{ borderTop: `3px solid ${DOMAIN_COLORS[domain]}` }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.4rem' }}>{data.title}</h2>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.7 }}>{data.overview}</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        {/* Key Points */}
        <div className="card">
          <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--accent2)', marginBottom: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            📌 重要ポイント
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {data.keyPoints?.map((kp, i) => (
              <div key={i} style={{ padding: '0.6rem 0.75rem', background: 'var(--bg3)', borderRadius: 8, borderLeft: `3px solid var(--accent2)` }}>
                <div style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.25rem' }}>{kp.point}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>{kp.detail}</div>
                {kp.services?.length > 0 && (
                  <div style={{ marginTop: '0.3rem', display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                    {kp.services.map(s => (
                      <span key={s} style={{ background: 'var(--bg2)', borderRadius: 10, padding: '0.1rem 0.45rem', fontSize: '0.68rem', color: 'var(--text-muted)' }}>{s}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Traps */}
        <div className="card">
          <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--red)', marginBottom: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            ⚠️ 試験の罠
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {data.traps?.map((t, i) => (
              <div key={i} style={{ padding: '0.6rem 0.75rem', background: 'rgba(248,81,73,0.06)', borderRadius: 8, border: '1px solid rgba(248,81,73,0.2)' }}>
                <div style={{ fontWeight: 600, fontSize: '0.82rem', color: 'var(--red)', marginBottom: '0.25rem' }}>❌ {t.trap}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>✓ {t.correction}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        {/* High Frequency Topics */}
        <div className="card">
          <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--yellow)', marginBottom: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            🔥 頻出トピック
          </h3>
          <ul style={{ paddingLeft: '1.2rem', margin: 0 }}>
            {data.highFrequencyTopics?.map((t, i) => (
              <li key={i} style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 2 }}>{t}</li>
            ))}
          </ul>
        </div>

        {/* Comparison Table */}
        {data.comparisonTable?.length > 0 && (
          <div className="card">
            <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--green)', marginBottom: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              🔄 サービス比較
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', fontSize: '0.78rem', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['サービス', '使う状況', '使わない状況'].map(h => (
                      <th key={h} style={{ textAlign: 'left', padding: '0.3rem 0.5rem', color: 'var(--text-muted)', fontWeight: 600, borderBottom: '1px solid var(--border)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.comparisonTable.map((row, i) => (
                    <tr key={i}>
                      <td style={{ padding: '0.4rem 0.5rem', fontWeight: 600, color: 'var(--accent2)', verticalAlign: 'top' }}>{row.service}</td>
                      <td style={{ padding: '0.4rem 0.5rem', color: 'var(--text-muted)', verticalAlign: 'top', lineHeight: 1.5 }}>{row.useWhen}</td>
                      <td style={{ padding: '0.4rem 0.5rem', color: 'var(--text-muted)', verticalAlign: 'top', lineHeight: 1.5 }}>{row.notUseWhen}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* One-liners + Flashcard save */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
          <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            🎯 1行記憶フック
          </h3>
          {!flashSaved ? (
            <button
              onClick={onSaveFlashcards}
              style={{ background: 'rgba(210,153,34,0.1)', border: '1px solid var(--yellow)', color: 'var(--yellow)', borderRadius: 8, padding: '0.3rem 0.75rem', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer' }}
            >
              📇 全フックをフラッシュカードに保存
            </button>
          ) : (
            <span style={{ fontSize: '0.78rem', color: 'var(--green)' }}>✓ 保存済み</span>
          )}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          {data.oneLiners?.map((line, i) => (
            <div key={i} style={{ padding: '0.6rem 0.85rem', background: 'rgba(248,152,32,0.06)', border: '1px solid rgba(248,152,32,0.25)', borderRadius: 8, fontSize: '0.88rem', fontWeight: 500 }}>
              💡 {line}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
