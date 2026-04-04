'use client'

/**
 * components/MermaidChart.tsx
 * ─────────────────────────────────────────────────────────────────────────────
 * PRD §5.2 item 5: Render Mermaid.js flowchart secara visual.
 *
 * FIX v2:
 * 1. Singleton _mermaidReady — initialize() dipanggil SEKALI per browser session,
 *    bukan setiap kali useEffect jalan. Multiple calls ke initialize() me-reset
 *    internal state mermaid dan menyebabkan render gagal silently.
 * 2. securityLevel: 'loose' — tanpa ini, beberapa tipe diagram (termasuk node
 *    dengan label mengandung karakter khusus / emoji) gagal parse.
 * 3. renderIdRef counter — lebih reliable dari boolean `cancelled` karena
 *    counter selalu unik per render cycle, tidak ada race condition.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { useEffect, useRef, useState } from 'react'

interface Props {
  chart: string
}

// Module-level singleton — initialize mermaid ONCE per browser session.
// Kalau initialize() dipanggil berkali-kali, mermaid me-reset internal state-nya
// dan render berikutnya bisa gagal silently tanpa throw error.
let _mermaidReady = false

async function getMermaid() {
  const m = (await import('mermaid')).default
  if (!_mermaidReady) {
    m.initialize({
      startOnLoad:   false,
      theme:         'base',
      securityLevel: 'loose',   // tanpa ini, node label dengan karakter khusus gagal parse
      themeVariables: {
        primaryColor:       '#ede9fe',
        primaryTextColor:   '#4c1d95',
        primaryBorderColor: '#7c3aed',
        lineColor:          '#7c3aed',
        secondaryColor:     '#f3f4f6',
        tertiaryColor:      '#fff',
      },
      fontFamily: 'inherit',
      fontSize:   14,
    })
    _mermaidReady = true
  }
  return m
}

export default function MermaidChart({ chart }: Props) {
  const [svg,   setSvg]   = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Counter-based cancellation — setiap render increment counter,
  // async callback hanya update state kalau counter-nya masih sama.
  const renderIdRef = useRef(0)

  useEffect(() => {
    if (!chart?.trim()) return

    const renderId = ++renderIdRef.current
    setSvg(null)
    setError(null)

    // Temporary off-screen container supaya mermaid punya DOM node untuk render.
    // Beberapa versi mermaid gagal kalau tidak ada explicit container.
    const tempEl = document.createElement('div')
    tempEl.style.cssText = 'position:absolute;top:-9999px;left:-9999px;visibility:hidden;'
    document.body.appendChild(tempEl)

    const id = `mermaid-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

    getMermaid()
      .then(m => m.render(id, chart.trim(), tempEl))
      .then(({ svg: rendered }) => {
        if (renderId === renderIdRef.current) {
          setSvg(rendered)
        }
      })
      .catch(err => {
        if (renderId === renderIdRef.current) {
          setError('Tidak dapat me-render diagram. Periksa sintaks Mermaid.')
          console.error('Mermaid render error:', err)
        }
      })
      .finally(() => {
        if (document.body.contains(tempEl)) document.body.removeChild(tempEl)
      })
  }, [chart])

  if (error) {
    return (
      <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-100 rounded-lg text-xs text-red-600">
        <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>{error}</span>
      </div>
    )
  }

  if (!svg) {
    return (
      <div className="w-full h-40 bg-gray-50 rounded-xl animate-pulse border border-gray-100" />
    )
  }

  return (
    <div
      className="w-full overflow-x-auto flex justify-center py-2 [&_svg]:max-w-full [&_svg]:h-auto"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}
