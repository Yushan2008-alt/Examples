'use client'

/**
 * app/prompts/[slug]/page.tsx — Prompt Detail Page
 * ─────────────────────────────────────────────────────────────────────────────
 * [BARU] Halaman detail per prompt, sesuai PRD §5.2 (10 elemen):
 *
 *  1.  Title & Description
 *  2.  Category Badge
 *  3.  Tool Compatibility Labels
 *  4.  Tutorial Video (YouTube embed, muncul kalau youtubeUrl ada)
 *  5.  Flowchart (Mermaid.js — render visual via components/MermaidChart.tsx)
 *  6.  Prompt Text + Copy Button
 *  7.  Contoh Input
 *  8.  Contoh Output
 *  9.  Version History (accordion)
 *  10. Tags
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { prompts } from '@/lib/data'
import { getSession, logout } from '@/lib/auth'
import type { SessionUser } from '@/lib/auth'
import type { ToolCompatibility } from '@/types'
import MermaidChart from '@/components/MermaidChart'

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Ubah berbagai format URL YouTube jadi embed URL */
function getYouTubeEmbedUrl(url: string): string | null {
  const match = url.match(
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/
  )
  return match ? `https://www.youtube.com/embed/${match[1]}` : null
}

// ─── Constants (sama dengan homepage) ────────────────────────────────────────

const TOOL_COLORS: Record<string, string> = {
  ChatGPT:    'bg-emerald-50 text-emerald-700 border-emerald-200',
  Claude:     'bg-orange-50  text-orange-700  border-orange-200',
  Gemini:     'bg-blue-50    text-blue-700    border-blue-200',
  Perplexity: 'bg-purple-50  text-purple-700  border-purple-200',
  Other:      'bg-gray-100   text-gray-600    border-gray-200',
}

const STATUS_CONFIG: Record<string, { bg: string; label: string }> = {
  best:    { bg: 'bg-green-100 text-green-700', label: 'Best' },
  works:   { bg: 'bg-sky-100   text-sky-700',   label: 'Works' },
  limited: { bg: 'bg-amber-100 text-amber-700', label: 'Limited' },
}

const CATEGORY_COLORS: Record<string, string> = {
  Marketing:          'bg-pink-50    text-pink-700',
  Sales:              'bg-blue-50    text-blue-700',
  Operations:         'bg-slate-100  text-slate-700',
  Product:            'bg-indigo-50  text-indigo-700',
  Finance:            'bg-green-50   text-green-700',
  'HR & People':      'bg-yellow-50  text-yellow-700',
  'Customer Support': 'bg-teal-50    text-teal-700',
  Strategy:           'bg-violet-50  text-violet-700',
}

// ─── Reusable sub-components ──────────────────────────────────────────────────

function ToolBadge({ compat }: { compat: ToolCompatibility }) {
  const cfg = STATUS_CONFIG[compat.status] ?? STATUS_CONFIG.works
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1 rounded-full border ${TOOL_COLORS[compat.tool] ?? 'bg-gray-50 text-gray-600 border-gray-200'}`}>
      {compat.tool}
      <span className={`px-1.5 py-0.5 rounded text-xs font-semibold leading-none ${cfg.bg}`}>
        {cfg.label}
      </span>
    </span>
  )
}

function CategoryBadge({ name }: { name: string }) {
  return (
    <span className={`text-sm font-semibold px-3 py-1 rounded-lg ${CATEGORY_COLORS[name] ?? 'bg-gray-100 text-gray-600'}`}>
      {name}
    </span>
  )
}

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-4 border-violet-200 border-t-violet-600 rounded-full animate-spin" />
        <p className="text-sm text-gray-500">Memuat...</p>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PromptDetailPage() {
  const params = useParams()
  const router = useRouter()
  const slug   = params.slug as string

  const [session, setSession]           = useState<SessionUser | null>(null)
  const [authLoading, setAuthLoading]   = useState(true)
  const [copiedPrompt, setCopiedPrompt] = useState(false)
  // FIXED: PRD §5.5 — Copy per versi di version history
  const [copiedVersionNum, setCopiedVersionNum] = useState<number | null>(null)
  // Tabs untuk contoh input/output (PRD §5.2 item 7 & 8)
  const [activeTab, setActiveTab]       = useState<'input' | 'output'>('input')
  // Versi yang sudah di-expand di accordion (PRD §5.2 item 9)
  const [expandedVersions, setExpandedVersions] = useState<number[]>([])
  // Copy count real-time (PRD §5.6)
  const [copyCount, setCopyCount]       = useState(0)
  // View count real-time (PRD §7 data model — di produksi: POST ke /api/prompts/:id/view)
  const [viewCount, setViewCount]       = useState(0)
  // FIXED: PRD §5.1 — User dropdown state
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userMenuRef = useRef<HTMLDivElement>(null)

  // Auth guard
  useEffect(() => {
    const s = getSession()
    if (!s) {
      router.push('/login')
    } else {
      setSession(s)
      setAuthLoading(false)
    }
  }, [router])

  const prompt = prompts.find(p => p.slug === slug)

  // Redirect ke homepage kalau slug tidak ditemukan + init counters
  useEffect(() => {
    if (!authLoading && !prompt) router.push('/')
    if (prompt) {
      setCopyCount(prompt.copyCount)
      setViewCount(prompt.viewCount)
    }
  }, [authLoading, prompt, router])

  // viewCount increment saat halaman pertama kali dimuat (PRD §7, §10)
  // Di produksi: POST ke /api/prompts/:id/view untuk persist ke database
  useEffect(() => {
    if (!authLoading && prompt) {
      setViewCount(prev => prev + 1)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading])

  // FIX: compute currentVersion inside callback dari `prompt` (bukan referensi eksternal)
  // agar closure tidak bergantung pada variabel yang dideklarasi setelah guard
  const handleCopyPrompt = useCallback(async () => {
    if (!prompt) return
    const ver = prompt.versions.find(v => v.versionNumber === prompt.currentVersion)
    if (!ver) return
    const text = ver.promptText
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const el = document.createElement('textarea')
      el.value = text
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
    }
    setCopiedPrompt(true)
    setCopyCount(prev => prev + 1)  // PRD §5.6: track copy count
    setTimeout(() => setCopiedPrompt(false), 2000)
  }, [prompt])

  function toggleVersion(versionNumber: number) {
    setExpandedVersions(prev =>
      prev.includes(versionNumber)
        ? prev.filter(v => v !== versionNumber)
        : [...prev, versionNumber]
    )
  }

  // FIXED: PRD §5.5 — Copy button per versi di version history
  // FIX: tambah setCopyCount agar copy dari versi lama juga terhitung (PRD §5.6)
  const handleCopyVersion = useCallback(async (versionNum: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const el = document.createElement('textarea')
      el.value = text
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
    }
    setCopiedVersionNum(versionNum)
    setCopyCount(prev => prev + 1)  // PRD §5.6: setiap copy (termasuk versi lama) dihitung
    setTimeout(() => setCopiedVersionNum(null), 2000)
  }, [])

  function handleLogout() {
    logout()
    router.push('/login')
  }

  // FIXED: PRD §5.1 — Close user dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  if (authLoading || !prompt) return <LoadingScreen />

  const currentVersion = prompt.versions.find(v => v.versionNumber === prompt.currentVersion)
  const embedUrl       = prompt.youtubeUrl ? getYouTubeEmbedUrl(prompt.youtubeUrl) : null

  return (
    <div className="min-h-screen bg-gray-50">

      {/* ── Header ── */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 hover:opacity-80 transition-opacity">
            <div className="w-7 h-7 bg-violet-600 rounded-md flex items-center justify-center">
              <span className="text-white font-bold text-xs">E</span>
            </div>
            <span className="font-bold text-gray-900">EZBZ</span>
            <span className="text-gray-300">|</span>
            <span className="text-gray-500 text-sm">Prompt Library</span>
          </Link>
          {/* FIXED: PRD §5.1 — User dropdown (sama seperti homepage) */}
          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => setUserMenuOpen(v => !v)}
              className="flex items-center gap-2 hover:opacity-80 transition-opacity"
            >
              <div className="w-7 h-7 rounded-full bg-violet-100 border-2 border-violet-200 flex items-center justify-center text-violet-700 font-bold text-xs">
                {session?.name?.charAt(0).toUpperCase() ?? 'U'}
              </div>
              <span className="hidden sm:block text-sm text-gray-700 font-medium">{session?.name}</span>
              {session?.role === 'admin' && (
                <span className="hidden sm:inline text-xs bg-violet-100 text-violet-700 font-semibold px-2 py-0.5 rounded-full">Admin</span>
              )}
              <svg className={`w-3 h-3 text-gray-400 transition-transform hidden sm:block ${userMenuOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {userMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl shadow-xl border border-gray-100 z-50 py-1 animate-fade-in">
                <div className="px-4 py-3 border-b border-gray-100">
                  <p className="text-sm font-semibold text-gray-900">{session?.name}</p>
                  <p className="text-xs text-gray-400 mt-0.5 truncate">{session?.email}</p>
                  {session?.role === 'admin' && (
                    <span className="inline-block mt-1 text-xs bg-violet-100 text-violet-700 font-semibold px-2 py-0.5 rounded-full">Admin</span>
                  )}
                </div>
                {/* FIXED: PRD §5.1 — Ganti Password */}
                <Link
                  href="/change-password"
                  onClick={() => setUserMenuOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-50 transition-colors"
                >
                  <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                  </svg>
                  Ganti Password
                </Link>
                {session?.role === 'admin' && (
                  <Link href="/admin" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-violet-600 hover:bg-violet-50 transition-colors">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    Admin Panel
                  </Link>
                )}
                <div className="border-t border-gray-100 mt-1" />
                <button onClick={() => { setUserMenuOpen(false); handleLogout() }} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 transition-colors">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Breadcrumb ── */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-1.5 text-sm text-gray-400">
          <Link href="/" className="hover:text-violet-600 transition-colors">Prompt Library</Link>
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
          {prompt.categories.map((cat, i) => (
            <span key={cat} className="flex items-center gap-1.5">
              {i > 0 && <span className="text-gray-300">/</span>}
              <span className="text-gray-500">{cat}</span>
            </span>
          ))}
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
          <span className="text-gray-700 font-medium truncate max-w-xs">{prompt.title}</span>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-5">

        {/* ── 1. Title & Description + 2. Category + 3. Tool Compatibility ── */}
        {/* PRD §5.2 item 1, 2, 3 */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">

          {/* Category badges + meta */}
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div className="flex flex-wrap gap-2">
              {prompt.categories.map(cat => <CategoryBadge key={cat} name={cat} />)}
            </div>
            {/* PRD §7: tampilkan copyCount + viewCount di detail page */}
            <div className="flex items-center gap-4 text-sm text-gray-400">
              <span className="font-medium">v{prompt.currentVersion}</span>
              <span>{copyCount} copies</span>
              <span>{viewCount} views</span>
              {currentVersion && <span>Tested: {currentVersion.lastTestedModel}</span>}
            </div>
          </div>

          {/* Title */}
          <h1 className="text-2xl font-bold text-gray-900 mb-3 leading-tight">
            {prompt.title}
          </h1>

          {/* Description */}
          <p className="text-gray-600 leading-relaxed mb-5">
            {prompt.description}
          </p>

          {/* Tool compatibility — PRD §5.2 item 3 */}
          <div className="flex flex-wrap gap-2">
            {prompt.toolCompatibility.map(compat => (
              <ToolBadge key={compat.tool} compat={compat} />
            ))}
          </div>
        </div>

        {/* ── 4. Tutorial Video ── */}
        {/* PRD §5.2 item 4: "YouTube embed, muncul kalau ada" */}
        {embedUrl && (
          <div id="video" className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2 text-lg">
              <svg className="w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 24 24">
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
              </svg>
              Tutorial Video
            </h2>
            <div className="aspect-video rounded-xl overflow-hidden bg-gray-900 shadow-inner">
              <iframe
                src={embedUrl}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                title={`Tutorial: ${prompt.title}`}
              />
            </div>
          </div>
        )}

        {/* ── 5. Flowchart (Mermaid) ── */}
        {/* PRD §5.2 item 5: "Mermaid.js rendered diagram" */}
        {prompt.mermaidChart && (
          <div id="flowchart" className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2 text-lg">
              <svg className="w-5 h-5 text-violet-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              Alur Kerja Prompt
            </h2>
            <MermaidChart chart={prompt.mermaidChart} />
          </div>
        )}

        {/* ── 6. Prompt Text + Copy Button ── */}
        {/* PRD §5.2 item 6: "prompt yang bisa di-copy dengan satu klik" */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900 flex items-center gap-2 text-lg">
              <svg className="w-5 h-5 text-violet-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              Prompt Text
            </h2>
            {/* Copy button utama (PRD §5.6) */}
            <button
              onClick={handleCopyPrompt}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition-all duration-200 ${
                copiedPrompt
                  ? 'bg-green-100 text-green-700 scale-95'
                  : 'bg-violet-600 text-white hover:bg-violet-700 active:scale-95'
              }`}
            >
              {copiedPrompt ? (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  Copied!
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  Copy Prompt
                </>
              )}
            </button>
          </div>

          {/* Prompt text box */}
          <pre className="bg-gray-950 text-gray-100 rounded-xl p-5 text-sm font-mono whitespace-pre-wrap leading-relaxed border border-gray-800 overflow-x-auto max-h-96 overflow-y-auto">
            {currentVersion?.promptText ?? 'Prompt tidak tersedia.'}
          </pre>

          {currentVersion && (
            <div className="flex items-center gap-3 mt-3 text-xs text-gray-400">
              <span>Last tested: {currentVersion.lastTestedDate}</span>
              <span>·</span>
              <span>{currentVersion.lastTestedModel}</span>
              <span>·</span>
              <span>{copyCount} copies</span>
            </div>
          )}
        </div>

        {/* ── 7 & 8. Contoh Input + Contoh Output (tabs) ── */}
        {/* PRD §5.2 item 7 & 8 */}
        {currentVersion && (
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="font-semibold text-gray-900 mb-4 text-lg">Contoh Penggunaan</h2>

            {/* Tabs */}
            <div className="flex border-b border-gray-200 mb-4 gap-0">
              {(['input', 'output'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-5 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
                    activeTab === tab
                      ? 'border-violet-600 text-violet-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {tab === 'input' ? 'Contoh Input' : 'Contoh Output'}
                </button>
              ))}
            </div>

            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 prose prose-sm prose-gray max-w-none">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {activeTab === 'input'
                  ? currentVersion.exampleInput
                  : currentVersion.exampleOutput}
              </ReactMarkdown>
            </div>
          </div>
        )}

        {/* ── 9. Version History (accordion) ── */}
        {/* PRD §5.2 item 9 & PRD §5.5 */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2 text-lg">
            <svg className="w-5 h-5 text-violet-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Version History
          </h2>

          <div className="space-y-2">
            {[...prompt.versions].reverse().map(version => {
              const isCurrent   = version.versionNumber === prompt.currentVersion
              const isExpanded  = isCurrent || expandedVersions.includes(version.versionNumber)

              return (
                <div
                  key={version.versionNumber}
                  className={`rounded-xl border transition-colors ${
                    isCurrent ? 'border-violet-200 bg-violet-50' : 'border-gray-200 bg-white'
                  }`}
                >
                  {/* Version header */}
                  <button
                    onClick={() => !isCurrent && toggleVersion(version.versionNumber)}
                    className={`w-full flex items-center justify-between px-4 py-3 text-left rounded-xl ${
                      !isCurrent ? 'hover:bg-gray-50 cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className={`text-sm font-bold ${isCurrent ? 'text-violet-700' : 'text-gray-700'}`}>
                        v{version.versionNumber}
                      </span>
                      {isCurrent && (
                        <span className="text-xs bg-violet-600 text-white px-2 py-0.5 rounded-full font-medium">
                          Current
                        </span>
                      )}
                      <span className="text-xs text-gray-500">{version.lastTestedDate}</span>
                      <span className="text-xs text-gray-400">· {version.lastTestedModel}</span>
                    </div>
                    {!isCurrent && (
                      <svg
                        className={`w-4 h-4 text-gray-400 transition-transform flex-shrink-0 ${
                          expandedVersions.includes(version.versionNumber) ? 'rotate-180' : ''
                        }`}
                        fill="none" viewBox="0 0 24 24" stroke="currentColor"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    )}
                  </button>

                  {/* Version content */}
                  {isExpanded && (
                    <div className={`px-4 pb-4 space-y-3 border-t ${isCurrent ? 'border-violet-100' : 'border-gray-100'}`}>
                      <p className="text-sm text-gray-600 pt-3">
                        <span className="font-semibold">Changelog: </span>
                        {version.changelog}
                      </p>
                      <div className="relative">
                        <pre className="bg-gray-900 text-gray-300 rounded-lg p-4 text-xs font-mono whitespace-pre-wrap overflow-x-auto leading-relaxed max-h-60 overflow-y-auto">
                          {version.promptText}
                        </pre>
                        {/* FIXED: PRD §5.5 — Copy button per versi */}
                        <button
                          onClick={() => handleCopyVersion(version.versionNumber, version.promptText)}
                          className={`absolute top-2 right-2 flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-all ${
                            copiedVersionNum === version.versionNumber
                              ? 'bg-green-500 text-white'
                              : 'bg-gray-700 hover:bg-gray-600 text-gray-300'
                          }`}
                        >
                          {copiedVersionNum === version.versionNumber ? (
                            <>
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                              </svg>
                              Copied!
                            </>
                          ) : (
                            <>
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                              </svg>
                              Copy v{version.versionNumber}
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* ── 10. Tags ── */}
        {/* PRD §5.2 item 10 */}
        {/* FIXED: PRD §5.4 — Tags sekarang clickable, klik → cari di homepage dengan ?q=tag */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="font-semibold text-gray-900 mb-3 flex items-center gap-2 text-lg">
            <svg className="w-5 h-5 text-violet-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
            </svg>
            Tags
          </h2>
          <div className="flex flex-wrap gap-2">
            {prompt.tags.map(tag => (
              <Link
                key={tag}
                href={`/?q=${encodeURIComponent(tag)}`}
                className="text-sm text-gray-600 bg-gray-100 hover:bg-violet-50 hover:text-violet-600 px-3 py-1.5 rounded-full border border-gray-200 hover:border-violet-200 transition-colors"
                title={`Cari prompt dengan tag "${tag}"`}
              >
                #{tag}
              </Link>
            ))}
          </div>
          <p className="text-xs text-gray-400 mt-3">Klik tag untuk mencari prompt serupa di library</p>
        </div>

        {/* ── Tombol kembali ── */}
        <div className="flex justify-start pt-2 pb-8">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm text-gray-500 hover:text-violet-600 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Kembali ke Prompt Library
          </Link>
        </div>
      </div>
    </div>
  )
}
