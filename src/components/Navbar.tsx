'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const links = [
  { href: '/', label: '🏠 Dashboard' },
  { href: '/study', label: '📚 Study' },
  { href: '/plan', label: '🎯 学習プラン' },
  { href: '/exam', label: '⏱ Mock Exam' },
  { href: '/flashcards', label: '📇 Cards' },
  { href: '/services', label: '🔧 Services' },
  { href: '/analytics', label: '📊 Analytics' },
]

export default function Navbar() {
  const pathname = usePathname()

  return (
    <nav
      style={{
        background: 'var(--bg2)',
        borderBottom: '1px solid var(--border)',
        padding: '0 1.5rem',
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        height: '56px',
        position: 'sticky',
        top: 0,
        zIndex: 50,
      }}
    >
      {/* Logo */}
      <Link
        href="/"
        style={{
          fontWeight: 700,
          fontSize: '1.1rem',
          color: 'var(--accent)',
          marginRight: '1.5rem',
          textDecoration: 'none',
          whiteSpace: 'nowrap',
        }}
      >
        ☁️ AWS Cert Prep
      </Link>

      {/* Nav links */}
      <div style={{ display: 'flex', gap: '0.25rem', flex: 1, flexWrap: 'wrap' }}>
        {links.map(({ href, label }) => {
          const active = pathname === href
          return (
            <Link
              key={href}
              href={href}
              style={{
                padding: '0.3rem 0.9rem',
                borderRadius: '6px',
                fontSize: '0.88rem',
                fontWeight: active ? 600 : 400,
                color: active ? 'var(--accent)' : 'var(--text-muted)',
                background: active ? 'rgba(248,152,32,0.1)' : 'transparent',
                textDecoration: 'none',
                transition: 'color 0.15s, background 0.15s',
              }}
            >
              {label}
            </Link>
          )
        })}
      </div>

      {/* Badge */}
      <div
        style={{
          background: 'rgba(248,152,32,0.15)',
          border: '1px solid var(--accent)',
          color: 'var(--accent)',
          borderRadius: '20px',
          padding: '0.2rem 0.8rem',
          fontSize: '0.75rem',
          fontWeight: 700,
          whiteSpace: 'nowrap',
        }}
      >
        SAA-C03
      </div>
    </nav>
  )
}
