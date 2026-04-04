'use client'

/**
 * app/page.tsx — EZBZ Prompt Library Homepage
 * ─────────────────────────────────────────────────────────────────────────────
 * CHANGELOG vs versi sebelumnya (berdasarkan audit PRD):
 *
 *  [FIX-1]  Auth guard: redirect ke /login kalau belum authenticated (PRD §5.1)
 *  [FIX-2]  Multi-select category: selectedCategories: string[] (PRD §5.4)
 *  [NEW-3]  Filter by Tool Compatibility: ChatGPT/Claude/Gemini/Perplexity (PRD §5.4)
 *  [FIX-4]  Sort fungsional: Terbaru / Paling Banyak Dicopy / A-Z (PRD §5.4)
 *  [FIX-5]  Search mencakup promptText & exampleInput (PRD §5.4 "full-text search")
 *  [NEW-6]  Tags ditampilkan di card (PRD §5.2 item 10)
 *  [NEW-7]  [Video][Flowchart][Detail] buttons di card (PRD §5.2 card wireframe)
 *  [FIX-8]  Copy count tracking: update state saat user klik Copy (PRD §5.6)
 *  [FIX-9]  Card layout: Tool labels di baris atas sejajar Category (PRD §5.2 wireframe)
 *  [NEW-10] Logout button di header (PRD §5.1)
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { useState, useMemo, useCallback, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { prompts, categories } from '@/lib/data'
import { getSession, logout } from '@/lib/auth'
import type { SessionUser } from '@/lib/auth'
import type { Prompt, ToolCompatibility } from '@/types'

// FIXED: PRD §5.4 — helper untuk format tanggal relatif pada prompt card
function formatRelativeDate(dateStr: string): string {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000)
  if (diff === 0) return 'Hari ini'
  if (diff === 1) return 'Kemarin'
  if (diff < 7)  return `${diff} hari lalu`
  if (diff < 30) return `${Math.floor(diff / 7)} minggu lalu`
  if (diff < 365) return `${Math.floor(diff / 30)} bln lalu`
  return `${Math.floor(diff / 365)} thn lalu`
}

// ─── Constants ────────────────────────────────────────────────────────────────

// PRD §5.2: label tool AI yang didukung — sesuai types/index.ts (termasuk 'Other')
const ALL_TOOLS = ['ChatGPT', 'Claude', 'Gemini', 'Perplexity', 'Other'] as const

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

// ─── Sub-components ───────────────────────────────────────────────────────────

function ToolBadge({ compat }: { compat: ToolCompatibility }) {
  const cfg = STATUS_CONFIG[compat.status] ?? STATUS_CONFIG.works
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${TOOL_COLORS[compat.tool] ?? 'bg-gray-50 text-gray-600 border-gray-200'}`}>
      {compat.tool}
      <span className={`px-1 py-0.5 rounded text-[10px] font-semibold leading-none ${cfg.bg}`}>
        {cfg.label}
      </span>
    </span>
  )
}

function CategoryBadge({ name }: { name: string }) {
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded-md ${CATEGORY_COLORS[name] ?? 'bg-gray-100 text-gray-600'}`}>
      {name}
    </span>
  )
}

function CopyButton({ onClick, copied }: { onClick: () => void; copied: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg transition-all duration-200 whitespace-nowrap ${
        copied
          ? 'bg-green-100 text-green-700 scale-95'
          : 'bg-violet-600 text-white hover:bg-violet-700 active:scale-95'
      }`}
    >
      {copied ? (
        <>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
          Copied!
        </>
      ) : (
        <>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          Copy
        </>
      )}
    </button>
  )
}

// ─── Prompt Card ──────────────────────────────────────────────────────────────
// [FIX-9] Layout diubah: Tool labels naik ke baris atas sejajar category (PRD §5.2 wireframe)
// [NEW-6]  Tags ditampilkan
// [NEW-7]  [Video][Flowchart][Detail] buttons ditambah di action bar

function PromptCard({
  prompt,
  onCopy,
  isCopied,
  copyCount,
}: {
  prompt: Prompt
  onCopy: (p: Prompt) => void
  isCopied: boolean
  copyCount: number  // [FIX-8] Gunakan copyCount dari state, bukan dari data statis
}) {
  const currentVersion = prompt.versions.find(v => v.versionNumber === prompt.currentVersion)
  const hasVideo      = !!prompt.youtubeUrl     // [NEW-7]
  const hasFlowchart  = !!prompt.mermaidChart   // [NEW-7]

  return (
    <article className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col gap-3 hover:shadow-md hover:border-violet-200 transition-all duration-200 group">

      {/* ── Baris 1: Category (kiri) + Tool labels (kanan) ── */}
      {/* [FIX-9] Sesuai PRD wireframe: "[Kategori Badge]  [Tool Labels]" di satu baris */}
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="flex flex-wrap gap-1">
          {prompt.categories.map(cat => (
            <CategoryBadge key={cat} name={cat} />
          ))}
        </div>
        <div className="flex items-center gap-1 flex-wrap justify-end">
          {prompt.toolCompatibility.map(compat => (
            <ToolBadge key={compat.tool} compat={compat} />
          ))}
          <span className="text-[11px] text-gray-400 font-medium ml-1 whitespace-nowrap">
            v{prompt.currentVersion}
          </span>
        </div>
      </div>

      {/* ── Judul ── */}
      <h3 className="font-semibold text-gray-900 text-base leading-snug group-hover:text-violet-700 transition-colors line-clamp-2">
        {prompt.title}
      </h3>

      {/* ── Deskripsi ── */}
      <p className="text-sm text-gray-500 leading-relaxed line-clamp-2 flex-1">
        {prompt.description}
      </p>

      {/* ── Tags ── */}
      {/* [NEW-6] Tags sekarang ditampilkan di card (PRD §5.2 item 10) */}
      {prompt.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {prompt.tags.slice(0, 4).map(tag => (
            <span
              key={tag}
              className="text-[11px] text-gray-400 bg-gray-50 border border-gray-100 px-2 py-0.5 rounded-full"
            >
              #{tag}
            </span>
          ))}
          {prompt.tags.length > 4 && (
            <span className="text-[11px] text-gray-400">+{prompt.tags.length - 4}</span>
          )}
        </div>
      )}

      {/* ── Action bar ── */}
      {/* [NEW-7] [Video][Flowchart][Detail →] sesuai PRD §5.2 card wireframe */}
      <div className="border-t border-gray-100 pt-3 flex items-center justify-between gap-2">

        {/* Kiri: Feature indicators + link detail */}
        <div className="flex items-center gap-1.5">

          {/* [▶ Video] — aktif jika youtubeUrl ada, disabled jika null */}
          <Link
            href={`/prompts/${prompt.slug}#video`}
            title={hasVideo ? 'Lihat tutorial video' : 'Video belum tersedia'}
            onClick={e => !hasVideo && e.preventDefault()}
            className={`flex items-center gap-1 text-xs px-2 py-1 rounded-md border transition-colors ${
              hasVideo
                ? 'border-violet-200 text-violet-600 bg-violet-50 hover:bg-violet-100'
                : 'border-gray-100 text-gray-300 bg-gray-50 cursor-not-allowed'
            }`}
          >
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
            Video
          </Link>

          {/* [📊 Flow] — aktif jika mermaidChart ada */}
          <Link
            href={`/prompts/${prompt.slug}#flowchart`}
            title={hasFlowchart ? 'Lihat flowchart alur kerja' : 'Flowchart belum tersedia'}
            onClick={e => !hasFlowchart && e.preventDefault()}
            className={`flex items-center gap-1 text-xs px-2 py-1 rounded-md border transition-colors ${
              hasFlowchart
                ? 'border-violet-200 text-violet-600 bg-violet-50 hover:bg-violet-100'
                : 'border-gray-100 text-gray-300 bg-gray-50 cursor-not-allowed'
            }`}
          >
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            Flow
          </Link>

          {/* [Detail →] — PRD §5.2 "Try It" / link ke halaman detail */}
          <Link
            href={`/prompts/${prompt.slug}`}
            className="flex items-center gap-1 text-xs px-2 py-1 rounded-md border border-gray-200 text-gray-600 bg-white hover:border-violet-300 hover:text-violet-600 transition-colors"
          >
            Detail
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </Link>
        </div>

        {/* Kanan: Copy button */}
        <CopyButton onClick={() => onCopy(prompt)} copied={isCopied} />
      </div>

      {/* ── Meta footer ── */}
      {/* FIXED: PRD §5.4 — tambah tanggal update di card footer */}
      <div className="flex items-center gap-3 text-[11px] text-gray-400 -mt-1 flex-wrap">
        <span className="flex items-center gap-1">
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          {copyCount} copies
        </span>
        {currentVersion && (
          <span className="flex items-center gap-1">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {currentVersion.lastTestedModel}
          </span>
        )}
        {/* FIXED: PRD §5.4 — tanggal update relatif */}
        <span className="flex items-center gap-1 ml-auto">
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {formatRelativeDate(prompt.updatedAt)}
        </span>
      </div>
    </article>
  )
}

// ─── Loading screen ───────────────────────────────────────────────────────────
// [FIX-1] Ditampilkan saat auth check sedang berjalan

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

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyState({ query, hasFilters }: { query: string; hasFilters: boolean }) {
  return (
    <div className="col-span-full flex flex-col items-center justify-center py-20 text-center">
      <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mb-4">
        <svg className="w-8 h-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </div>
      <p className="text-gray-600 font-medium">Prompt tidak ditemukan</p>
      <p className="text-sm text-gray-400 mt-1">
        {query
          ? `Tidak ada hasil untuk "${query}"`
          : hasFilters
          ? 'Coba ubah filter kategori atau tool'
          : 'Belum ada prompt di kategori ini'}
      </p>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function HomePage() {
  const router = useRouter()

  // [FIX-1] Auth state
  const [session, setSession]       = useState<SessionUser | null>(null)
  const [authLoading, setAuthLoading] = useState(true)

  // Filter & search state
  const [searchQuery, setSearchQuery]             = useState('')
  // [FIX-2] Multi-select: string[] bukan string | null
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  // [NEW-3] Tool filter
  const [selectedTool, setSelectedTool]           = useState<string | null>(null)
  // [FIX-4] Sort fungsional
  const [sortBy, setSortBy]                       = useState<'newest' | 'popular' | 'az'>('newest')

  // [FIX-8] Copy count ditrack di state agar real-time
  const [copyCounts, setCopyCounts] = useState<Record<string, number>>(
    () => Object.fromEntries(prompts.map(p => [p.id, p.copyCount]))
  )
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // FIXED: PRD §5.1 — User dropdown state (Ganti Password, Admin, Logout)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userMenuRef = useRef<HTMLDivElement>(null)

  // [FIX-1] Auth guard: cek session, redirect ke /login kalau tidak ada
  useEffect(() => {
    const s = getSession()
    if (!s) {
      router.push('/login')
    } else {
      setSession(s)
      setAuthLoading(false)
    }
  }, [router])

  // FIXED: PRD §5.4 — Baca URL query param ?q= untuk navigasi dari tag di detail page
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const q = params.get('q')
      if (q) setSearchQuery(decodeURIComponent(q))
    }
  }, [])

  // FIXED: PRD §5.1 — Tutup user dropdown saat klik di luar
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // [FIX-2 + NEW-3 + FIX-4 + FIX-5] Filter, search, dan sort — semua fungsional
  const filteredPrompts = useMemo(() => {
    let result = prompts.filter(prompt => {
      // [FIX-2] Multi-select category
      if (
        selectedCategories.length > 0 &&
        !prompt.categories.some(c => selectedCategories.includes(c))
      ) return false

      // [NEW-3] Filter by tool
      if (
        selectedTool &&
        !prompt.toolCompatibility.some(t => t.tool === selectedTool)
      ) return false

      // [FIX-5] Full-text search: title + description + tags + promptText (PRD §5.4)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const ver = prompt.versions.find(v => v.versionNumber === prompt.currentVersion)
        return (
          prompt.title.toLowerCase().includes(q) ||
          prompt.description.toLowerCase().includes(q) ||
          prompt.tags.some(t => t.toLowerCase().includes(q)) ||
          prompt.categories.some(c => c.toLowerCase().includes(q)) ||
          (ver?.promptText.toLowerCase().includes(q) ?? false) ||      // NEW
          (ver?.exampleInput.toLowerCase().includes(q) ?? false)        // NEW
        )
      }
      return true
    })

    // [FIX-4] Sort fungsional
    switch (sortBy) {
      case 'popular':
        return [...result].sort(
          (a, b) => (copyCounts[b.id] ?? b.copyCount) - (copyCounts[a.id] ?? a.copyCount)
        )
      case 'az':
        return [...result].sort((a, b) => a.title.localeCompare(b.title, 'id'))
      case 'newest':
      default:
        return [...result].sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        )
    }
  }, [searchQuery, selectedCategories, selectedTool, sortBy, copyCounts])

  // [FIX-8] Copy handler: update copyCount di state setelah copy
  const handleCopy = useCallback(async (prompt: Prompt) => {
    const ver = prompt.versions.find(v => v.versionNumber === prompt.currentVersion)
    const text = ver?.promptText ?? prompt.description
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
    setCopiedId(prompt.id)
    // [FIX-8] Increment copy count di state
    setCopyCounts(prev => ({ ...prev, [prompt.id]: (prev[prompt.id] ?? 0) + 1 }))
    setTimeout(() => setCopiedId(null), 2000)
  }, [])

  function handleLogout() {
    logout()
    router.push('/login')
  }

  // [FIX-2] Toggle category di multi-select array
  function toggleCategory(cat: string) {
    setSelectedCategories(prev =>
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    )
  }

  if (authLoading) return <LoadingScreen />

  const hasActiveFilters = selectedCategories.length > 0 || !!selectedTool || !!searchQuery.trim()

  return (
    <div className="min-h-screen bg-gray-50">

      {/* ── Header ── */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">

          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-violet-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">E</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold text-gray-900 text-lg">EZBZ</span>
              <span className="text-gray-300 text-sm">|</span>
              <span className="text-gray-500 text-sm font-medium">Prompt Library</span>
            </div>
          </div>

          {/* FIXED: PRD §5.1 — User dropdown menu (Ganti Password, Admin Panel, Logout) */}
          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => setUserMenuOpen(v => !v)}
              className="flex items-center gap-2 hover:opacity-80 transition-opacity"
              title="Menu pengguna"
            >
              <div className="w-8 h-8 rounded-full bg-violet-100 border-2 border-violet-200 flex items-center justify-center text-violet-700 font-bold text-sm">
                {session?.name?.charAt(0).toUpperCase() ?? 'U'}
              </div>
              <div className="hidden sm:flex items-center gap-1.5">
                <span className="text-sm text-gray-700 font-medium">{session?.name}</span>
                {session?.role === 'admin' && (
                  <span className="text-xs bg-violet-100 text-violet-700 font-semibold px-2 py-0.5 rounded-full">Admin</span>
                )}
                <svg className={`w-3.5 h-3.5 text-gray-400 transition-transform ${userMenuOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </button>

            {/* Dropdown panel */}
            {userMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-xl shadow-xl border border-gray-100 z-50 py-1 animate-fade-in">
                {/* User info */}
                <div className="px-4 py-3 border-b border-gray-100">
                  <p className="text-sm font-semibold text-gray-900">{session?.name}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{session?.email ?? ''}</p>
                  {session?.role === 'admin' && (
                    <span className="inline-block mt-1.5 text-xs bg-violet-100 text-violet-700 font-semibold px-2 py-0.5 rounded-full">Admin</span>
                  )}
                </div>

                {/* FIXED: PRD §5.1 — Ganti Password link */}
                <Link
                  href="/change-password"
                  onClick={() => setUserMenuOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
                >
                  <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                  </svg>
                  Ganti Password
                </Link>

                {/* Admin Panel — hanya admin (PRD §5.7) */}
                {session?.role === 'admin' && (
                  <Link
                    href="/admin"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-violet-600 hover:bg-violet-50 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    Admin Panel
                  </Link>
                )}

                <div className="border-t border-gray-100 mt-1" />
                <button
                  onClick={() => { setUserMenuOpen(false); handleLogout() }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 transition-colors"
                >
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

      {/* ── Hero + Search ── */}
      <div className="bg-gradient-to-br from-violet-700 via-violet-600 to-purple-700 pt-10 pb-14 relative overflow-hidden">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-20 -right-20 w-80 h-80 bg-white/5 rounded-full" />
          <div className="absolute -bottom-10 -left-10 w-60 h-60 bg-white/5 rounded-full" />
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 text-violet-100 text-xs font-medium px-3 py-1.5 rounded-full mb-4 backdrop-blur-sm">
            <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
            {prompts.length} prompt siap pakai
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-3 tracking-tight">
            Prompt Library EZBZ
          </h1>
          <p className="text-violet-200 text-base mb-8 max-w-lg mx-auto">
            Prompt proven & ter-curate untuk berbagai kebutuhan bisnis.
            Tinggal copy, tinggal pakai.
          </p>

          {/* Search bar */}
          <div className="relative max-w-2xl mx-auto">
            <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
              <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              placeholder="Cari prompt... (marketing, SOP, proposal, outreach...)"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-10 py-3.5 rounded-xl bg-white text-gray-800 shadow-lg focus:outline-none focus:ring-2 focus:ring-violet-400 text-sm placeholder:text-gray-400 border border-white/20"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Main Content ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* ── Filter: Kategori (multi-select) ── */}
        {/* [FIX-2] Multi-select: bisa pilih lebih dari satu kategori sekaligus */}
        <div className="mb-5">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
            Kategori
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedCategories([])}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${
                selectedCategories.length === 0
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'
              }`}
            >
              Semua
              <span className={`text-xs px-1.5 py-0.5 rounded-full font-semibold ${selectedCategories.length === 0 ? 'bg-violet-500' : 'bg-gray-100 text-gray-500'}`}>
                {prompts.length}
              </span>
            </button>
            {categories.map(cat => {
              const count    = prompts.filter(p => p.categories.includes(cat.name)).length
              const isActive = selectedCategories.includes(cat.name)
              return (
                <button
                  key={cat.name}
                  onClick={() => toggleCategory(cat.name)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'
                  }`}
                >
                  <span>{cat.icon}</span>
                  <span>{cat.name}</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded-full font-semibold ${isActive ? 'bg-violet-500' : 'bg-gray-100 text-gray-500'}`}>
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* ── Filter: Tool Compatibility ── */}
        {/* [NEW-3] Filter by tool compatibility — PRD §5.4 "Show prompts that work best on Claude" */}
        <div className="mb-6">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
            Filter by AI Tool
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedTool(null)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all border ${
                !selectedTool
                  ? 'bg-gray-800 text-white border-gray-800'
                  : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              Semua Tool
            </button>
            {ALL_TOOLS.map(tool => {
              const isActive = selectedTool === tool
              const count    = prompts.filter(p => p.toolCompatibility.some(t => t.tool === tool)).length
              return (
                <button
                  key={tool}
                  onClick={() => setSelectedTool(isActive ? null : tool)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all border flex items-center gap-1.5 ${
                    isActive
                      ? `${TOOL_COLORS[tool]} border-current shadow-sm`
                      : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {tool}
                  <span className={`text-xs px-1 py-0.5 rounded font-semibold ${isActive ? 'bg-white/40' : 'bg-gray-100 text-gray-500'}`}>
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* ── FIXED: PRD §5.4 — Active filter chips + Reset Semua ── */}
        {hasActiveFilters && (
          <div className="mb-4 flex items-center gap-2 flex-wrap">
            <span className="text-xs text-gray-500 font-medium flex-shrink-0">Filter aktif:</span>

            {/* Category chips */}
            {selectedCategories.map(cat => (
              <span
                key={cat}
                className="flex items-center gap-1 pl-2.5 pr-1.5 py-1 bg-violet-100 text-violet-700 text-xs font-medium rounded-full"
              >
                {cat}
                <button
                  onClick={() => toggleCategory(cat)}
                  className="w-3.5 h-3.5 flex items-center justify-center rounded-full hover:bg-violet-200 transition-colors"
                  title={`Hapus filter ${cat}`}
                >
                  <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </span>
            ))}

            {/* Tool chip */}
            {selectedTool && (
              <span className="flex items-center gap-1 pl-2.5 pr-1.5 py-1 bg-gray-800 text-white text-xs font-medium rounded-full">
                {selectedTool}
                <button
                  onClick={() => setSelectedTool(null)}
                  className="w-3.5 h-3.5 flex items-center justify-center rounded-full hover:bg-white/20 transition-colors"
                >
                  <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </span>
            )}

            {/* Search query chip */}
            {searchQuery.trim() && (
              <span className="flex items-center gap-1 pl-2.5 pr-1.5 py-1 bg-violet-100 text-violet-700 text-xs font-medium rounded-full">
                &ldquo;{searchQuery}&rdquo;
                <button
                  onClick={() => setSearchQuery('')}
                  className="w-3.5 h-3.5 flex items-center justify-center rounded-full hover:bg-violet-200 transition-colors"
                >
                  <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </span>
            )}

            {/* Reset Semua button */}
            <button
              onClick={() => {
                setSelectedCategories([])
                setSelectedTool(null)
                setSearchQuery('')
              }}
              className="text-xs text-red-500 hover:text-red-700 font-medium underline underline-offset-2 transition-colors ml-1"
            >
              Reset semua
            </button>
          </div>
        )}

        {/* ── Result count + Sort ── */}
        <div className="flex items-center justify-between mb-5 gap-4">
          <p className="text-sm text-gray-500">
            Menampilkan{' '}
            <span className="font-semibold text-gray-800">{filteredPrompts.length}</span>
            {' '}prompt
            {selectedCategories.length > 0 && (
              <> di{' '}
                <span className="text-violet-600 font-medium">
                  {selectedCategories.join(', ')}
                </span>
              </>
            )}
            {selectedTool && (
              <> · tool{' '}
                <span className="text-violet-600 font-medium">{selectedTool}</span>
              </>
            )}
            {searchQuery && (
              <> untuk &ldquo;<span className="text-violet-600 font-medium">{searchQuery}</span>&rdquo;</>
            )}
          </p>

          {/* [FIX-4] Sort fungsional: nilai onChange dikaitkan ke state sortBy */}
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as typeof sortBy)}
            className="text-sm text-gray-600 border border-gray-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-violet-300 cursor-pointer"
          >
            <option value="newest">Terbaru</option>
            <option value="popular">Paling Banyak Dicopy</option>
            <option value="az">A–Z</option>
          </select>
        </div>

        {/* ── Prompt Grid ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPrompts.length > 0
            ? filteredPrompts.map(prompt => (
                <PromptCard
                  key={prompt.id}
                  prompt={prompt}
                  onCopy={handleCopy}
                  isCopied={copiedId === prompt.id}
                  copyCount={copyCounts[prompt.id] ?? prompt.copyCount}
                />
              ))
            : (
                <EmptyState
                  query={searchQuery}
                  hasFilters={hasActiveFilters}
                />
              )
          }
        </div>
      </div>

      {/* ── Footer ── */}
      <footer className="mt-16 border-t border-gray-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-sm text-gray-400">© 2026 EZBZ Prompt Library — Member only</p>
          <p className="text-xs text-gray-400">
            {prompts.length} prompts · {categories.length} kategori
          </p>
        </div>
      </footer>
    </div>
  )
}
