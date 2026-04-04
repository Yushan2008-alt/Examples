'use client'

/**
 * app/admin/page.tsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Admin Panel — PRD §5.7 + §9 MVP: "Basic admin panel (CRUD prompt)"
 * FIXED: PRD §5.1 — Tambah tab "Kelola Member" (Admin bikin akun member secara manual)
 *
 * Akses: hanya role 'admin' (redirect ke '/' jika role 'member')
 * Route: /admin
 *
 * Features (MVP):
 *  Tab Prompts:
 *   - Stats overview: total prompts, total copies, total views
 *   - Prompt table: list semua prompt + edit / delete actions
 *   - Create new prompt (modal form)
 *   - Edit existing prompt (modal form, auto-bump version jika promptText berubah)
 *   - Delete dengan inline confirmation
 *  Tab Members (FIXED PRD §5.1):
 *   - List semua member
 *   - Buat akun member baru (dengan temporary password)
 *   - Hapus member
 *
 * Di produksi: operasi CRUD hit API endpoints (/api/prompts, /api/users) + database.
 * Saat ini: semua state in-memory (reset on reload) — sesuai MVP dummy data.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { getSession, logout, getUsers, addUser, removeUser, emailExists } from '@/lib/auth'
import type { StoredUser } from '@/lib/auth'
import { prompts as SEED_PROMPTS, categories as ALL_CATEGORIES } from '@/lib/data'
import type { Prompt, ToolCompatibility } from '@/types'
import MermaidChart from '@/components/MermaidChart'

// ─── Types ────────────────────────────────────────────────────────────────────

type ToolStatusOption = 'none' | 'best' | 'works' | 'limited'
type ModalMode = 'create' | 'edit' | null
type AdminTab = 'prompts' | 'members'  // FIXED: PRD §5.1

// FIX: Gunakan StoredUser dari lib/auth (single source of truth)
// MockUser diganti dengan StoredUser agar admin panel dan login() pakai store yang sama
// tempPassword hanya untuk display modal — TIDAK disimpan di StoredUser setelah modal ditutup

interface UserFormState {
  email: string
  name: string
  role: 'member' | 'admin'
  tempPassword: string
}

const DEFAULT_USER_FORM: UserFormState = {
  email: '',
  name: '',
  role: 'member',
  tempPassword: '',
}

interface PromptFormState {
  title: string
  description: string
  categories: string[]
  tags: string
  toolChatGPT: ToolStatusOption
  toolClaude: ToolStatusOption
  toolGemini: ToolStatusOption
  toolPerplexity: ToolStatusOption
  toolOther: ToolStatusOption
  youtubeUrl: string
  mermaidChart: string
  promptText: string
  exampleInput: string
  exampleOutput: string
  // PRD §5.5 — changelog wajib diisi saat buat/edit prompt
  changelog: string
}

const DEFAULT_FORM: PromptFormState = {
  title: '',
  description: '',
  categories: [],
  tags: '',
  toolChatGPT: 'none',
  toolClaude: 'none',
  toolGemini: 'none',
  toolPerplexity: 'none',
  toolOther: 'none',
  youtubeUrl: '',
  mermaidChart: '',
  promptText: '',
  exampleInput: '',
  exampleOutput: '',
  changelog: '',
}

const TOOL_KEYS = ['ChatGPT', 'Claude', 'Gemini', 'Perplexity', 'Other'] as const

const STATUS_LABELS: Record<ToolStatusOption, string> = {
  none: '— Tidak Digunakan',
  best: '⭐ Best',
  works: '✅ Works',
  limited: '⚠️ Limited',
}

const STATUS_COLORS: Record<string, string> = {
  best: 'bg-violet-100 text-violet-700',
  works: 'bg-green-100 text-green-700',
  limited: 'bg-yellow-100 text-yellow-700',
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function promptToForm(prompt: Prompt): PromptFormState {
  const toolMap: Partial<Record<string, ToolStatusOption>> = {}
  prompt.toolCompatibility.forEach(tc => { toolMap[tc.tool] = tc.status })

  const cur = prompt.versions.find(v => v.versionNumber === prompt.currentVersion)
  return {
    title: prompt.title,
    description: prompt.description,
    categories: [...prompt.categories],
    tags: prompt.tags.join(', '),
    toolChatGPT: (toolMap['ChatGPT'] ?? 'none') as ToolStatusOption,
    toolClaude:  (toolMap['Claude']  ?? 'none') as ToolStatusOption,
    toolGemini:  (toolMap['Gemini']  ?? 'none') as ToolStatusOption,
    toolPerplexity: (toolMap['Perplexity'] ?? 'none') as ToolStatusOption,
    toolOther:   (toolMap['Other']   ?? 'none') as ToolStatusOption,
    youtubeUrl:  prompt.youtubeUrl   ?? '',
    mermaidChart: prompt.mermaidChart ?? '',
    promptText:  cur?.promptText    ?? '',
    exampleInput: cur?.exampleInput ?? '',
    exampleOutput: cur?.exampleOutput ?? '',
    changelog: '',
  }
}

function formToPrompt(form: PromptFormState, existing?: Prompt): Prompt {
  const now = new Date().toISOString()
  const id  = existing?.id ?? `p-${Date.now()}`
  const slug = existing?.slug
    ?? form.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

  const toolCompatibility: ToolCompatibility[] = []
  const toolFields: [ToolCompatibility['tool'], ToolStatusOption][] = [
    ['ChatGPT',    form.toolChatGPT],
    ['Claude',     form.toolClaude],
    ['Gemini',     form.toolGemini],
    ['Perplexity', form.toolPerplexity],
    ['Other',      form.toolOther],
  ]
  toolFields.forEach(([tool, status]) => {
    if (status !== 'none') toolCompatibility.push({ tool, status })
  })

  const tags = form.tags.split(',').map(t => t.trim()).filter(Boolean)

  if (existing) {
    const cur = existing.versions.find(v => v.versionNumber === existing.currentVersion)
    const textChanged = cur?.promptText !== form.promptText
    const newVersionNum = textChanged ? existing.currentVersion + 1 : existing.currentVersion

    const versions = textChanged
      ? [
          ...existing.versions,
          {
            id: `v${newVersionNum}-${id}`,
            promptId: id,
            versionNumber: newVersionNum,
            promptText: form.promptText,
            exampleInput: form.exampleInput,
            exampleOutput: form.exampleOutput,
            changelog: form.changelog.trim() || 'Updated via admin panel',
            lastTestedDate: now.split('T')[0],
            lastTestedModel: 'Claude Sonnet 4.6',
            createdAt: now,
          },
        ]
      : existing.versions.map(v =>
          v.versionNumber === existing.currentVersion
            ? { ...v, exampleInput: form.exampleInput, exampleOutput: form.exampleOutput }
            : v
        )

    return {
      ...existing,
      title: form.title,
      description: form.description,
      categories: form.categories,
      tags,
      toolCompatibility,
      youtubeUrl:   form.youtubeUrl   || null,
      mermaidChart: form.mermaidChart || null,
      currentVersion: newVersionNum,
      versions,
      updatedAt: now,
    }
  } else {
    return {
      id,
      title: form.title,
      description: form.description,
      slug,
      categories: form.categories,
      tags,
      toolCompatibility,
      youtubeUrl:   form.youtubeUrl   || null,
      mermaidChart: form.mermaidChart || null,
      currentVersion: 1,
      versions: [
        {
          id: `v1-${id}`,
          promptId: id,
          versionNumber: 1,
          promptText: form.promptText,
          exampleInput: form.exampleInput,
          exampleOutput: form.exampleOutput,
          changelog: form.changelog.trim() || 'Initial version',
          lastTestedDate: now.split('T')[0],
          lastTestedModel: 'Claude Sonnet 4.6',
          createdAt: now,
        },
      ],
      copyCount: 0,
      viewCount: 0,
      createdAt: now,
      updatedAt: now,
    }
  }
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function AdminPage() {
  const router = useRouter()

  // Auth state
  const [authLoading, setAuthLoading] = useState(true)
  const [adminName,   setAdminName]   = useState('')
  const [adminEmail,  setAdminEmail]  = useState('') // FIX: untuk guard self-deletion

  // FIXED: PRD §5.1 + §5.7 — Tab navigation
  const [activeTab, setActiveTab] = useState<AdminTab>('prompts')

  // Prompt list (in-memory; prod: fetch from DB)
  const [promptList, setPromptList] = useState<Prompt[]>([...SEED_PROMPTS])

  // FIX: inisialisasi dari getUsers() — store yang sama dipakai login()
  // Sebelumnya: useState([...SEED_MOCK_USERS]) → array TERPISAH dari SEED_USERS di auth.ts
  // Sekarang: getUsers() mengembalikan referensi ke USER_STORE yang sama
  const [userList,      setUserList]      = useState<StoredUser[]>(() => [...getUsers()])
  const [userModal,     setUserModal]     = useState(false)
  const [userForm,      setUserForm]      = useState<UserFormState>(DEFAULT_USER_FORM)
  const [userFormErr,   setUserFormErr]   = useState<Partial<UserFormState>>({})
  const [deleteUserId,  setDeleteUserId]  = useState<string | null>(null)
  const [newCreatedUser, setNewCreatedUser] = useState<(StoredUser & { tempPasswordDisplay: string }) | null>(null)
  const [copiedCred,    setCopiedCred]    = useState(false) // copy button untuk temp password

  // Modal state
  const [modalMode,     setModalMode]     = useState<ModalMode>(null)
  const [editingPrompt, setEditingPrompt] = useState<Prompt | null>(null)
  const [form,          setForm]          = useState<PromptFormState>(DEFAULT_FORM)
  const [formErrors,    setFormErrors]    = useState<Partial<PromptFormState>>({})

  // Delete confirmation
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [mermaidPreviewOpen, setMermaidPreviewOpen] = useState(false)

  // Toast notification
  const [toast, setToast] = useState<string | null>(null)

  // ── Auth guard ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const s = getSession()
    if (!s) { router.push('/login'); return }
    if (s.role !== 'admin') { router.push('/'); return }
    setAdminName(s.name)
    setAdminEmail(s.email)  // FIX: simpan email untuk guard self-deletion
    setAuthLoading(false)
  }, [router])

  // ── Toast auto-dismiss ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(t)
  }, [toast])

  // ── Handlers ─────────────────────────────────────────────────────────────────

  const handleLogout = useCallback(() => {
    logout()
    router.push('/login')
  }, [router])

  function openCreate() {
    setForm(DEFAULT_FORM)
    setFormErrors({})
    setEditingPrompt(null)
    setMermaidPreviewOpen(false)   // FIX: reset preview state agar tidak bleeding ke modal baru
    setModalMode('create')
  }

  function openEdit(prompt: Prompt) {
    setForm(promptToForm(prompt))
    setFormErrors({})
    setEditingPrompt(prompt)
    setMermaidPreviewOpen(false)   // FIX: reset preview state agar tidak bleeding ke modal baru
    setModalMode('edit')
  }

  function closeModal() {
    setModalMode(null)
    setEditingPrompt(null)
  }

  function validateForm(): boolean {
    const errs: Partial<PromptFormState> = {}
    if (!form.title.trim())       errs.title       = 'Judul wajib diisi'
    if (!form.description.trim()) errs.description = 'Deskripsi wajib diisi'
    if (form.categories.length === 0) errs.categories = []
    if (!form.promptText.trim())  errs.promptText  = 'Teks prompt wajib diisi'
    setFormErrors(errs)
    return Object.keys(errs).length === 0
  }

  function handleSave() {
    if (!validateForm()) return
    const updated = formToPrompt(form, editingPrompt ?? undefined)
    if (modalMode === 'edit' && editingPrompt) {
      setPromptList(prev => prev.map(p => p.id === editingPrompt.id ? updated : p))
      setToast(`Prompt "${updated.title}" berhasil diupdate`)
    } else {
      setPromptList(prev => [updated, ...prev])
      setToast(`Prompt "${updated.title}" berhasil dibuat`)
    }
    closeModal()
  }

  function handleDelete(id: string) {
    const p = promptList.find(x => x.id === id)
    setPromptList(prev => prev.filter(x => x.id !== id))
    setDeleteId(null)
    setToast(`Prompt "${p?.title}" dihapus`)
  }

  function toggleCategory(cat: string) {
    setForm(f => ({
      ...f,
      categories: f.categories.includes(cat)
        ? f.categories.filter(c => c !== cat)
        : [...f.categories, cat],
    }))
  }

  // ── FIXED: PRD §5.1 — User management handlers ───────────────────────────────

  function openUserModal() {
    setUserForm(DEFAULT_USER_FORM)
    setUserFormErr({})
    setNewCreatedUser(null)
    setUserModal(true)
  }

  function closeUserModal() {
    setUserModal(false)
    setNewCreatedUser(null)
  }

  function validateUserForm(): boolean {
    const errs: Partial<UserFormState> = {}
    if (!userForm.email.trim() || !userForm.email.includes('@'))
      errs.email = 'Email valid wajib diisi'
    if (!userForm.name.trim())
      errs.name = 'Nama wajib diisi'
    // FIX: pakai emailExists() dari USER_STORE (bukan cek userList lokal)
    // agar deteksi duplikat email selalu akurat terhadap store yang sama dengan login()
    if (emailExists(userForm.email.trim()))
      errs.email = 'Email sudah terdaftar'
    if (userForm.tempPassword && userForm.tempPassword.length < 6)
      errs.tempPassword = 'Minimal 6 karakter'
    setUserFormErr(errs)
    return Object.keys(errs).length === 0
  }

  function handleCreateUser() {
    if (!validateUserForm()) return
    const now    = new Date().toISOString()
    const tempPwd = userForm.tempPassword.trim() || `ezbz${Math.random().toString(36).slice(2, 8)}`

    // FIX: StoredUser (bukan MockUser) agar bisa dimasukkan ke USER_STORE
    const newUser: StoredUser = {
      id:        `u-${Date.now()}`,
      email:     userForm.email.trim().toLowerCase(),
      password:  tempPwd,   // password tersimpan di USER_STORE → login() bisa validasi
      name:      userForm.name.trim(),
      role:      userForm.role,
      createdAt: now,
    }

    // FIX: addUser() menulis ke USER_STORE yang sama dibaca login()
    // Sebelumnya hanya setUserList() → hanya update React state, tidak ke auth store
    addUser(newUser)
    setUserList(prev => [newUser, ...prev])

    // Simpan tempPasswordDisplay untuk ditampilkan sekali di modal
    setNewCreatedUser({ ...newUser, tempPasswordDisplay: tempPwd })
    setToast(`Akun untuk ${newUser.name} berhasil dibuat`)
  }

  function handleDeleteUser(id: string) {
    const u = userList.find(x => x.id === id)
    // FIX: removeUser() menghapus dari USER_STORE sehingga user tidak bisa login lagi
    removeUser(id)
    setUserList(prev => prev.filter(x => x.id !== id))
    setDeleteUserId(null)
    setToast(`Akun "${u?.name}" dihapus`)
  }

  // ── Stats ────────────────────────────────────────────────────────────────────
  const totalCopies = promptList.reduce((s, p) => s + p.copyCount, 0)
  const totalViews  = promptList.reduce((s, p) => s + p.viewCount, 0)

  // ── Loading splash ────────────────────────────────────────────────────────────
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <svg className="animate-spin w-8 h-8 text-violet-600" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      </div>
    )
  }

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gray-50">

      {/* ── Header ── */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-violet-600 rounded-lg flex items-center justify-center shadow-sm">
              <span className="text-white font-bold text-sm">E</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-gray-900">EZBZ</span>
              <span className="text-gray-300">/</span>
              <span className="font-semibold text-violet-600 text-sm">Admin Panel</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="hidden sm:flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span className="hidden sm:inline">Ke Library</span>
            </Link>
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-violet-100 rounded-full">
              <span className="w-1.5 h-1.5 bg-violet-500 rounded-full" />
              <span className="text-xs font-semibold text-violet-700">Admin</span>
            </div>
            <span className="hidden sm:block text-sm text-gray-600">{adminName}</span>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-red-600 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">

        {/* ── Page title ── */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admin Panel</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Kelola prompts dan member EZBZ Prompt Library.
          </p>
        </div>

        {/* ── FIXED: PRD §5.1 + §5.7 — Tab Navigation ── */}
        <div className="flex items-center gap-1 border-b border-gray-200 -mb-2">
          {(['prompts', 'members'] as AdminTab[]).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-5 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
                activeTab === tab
                  ? 'border-violet-600 text-violet-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab === 'prompts' ? (
                <span className="flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Prompts
                  <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full font-semibold">
                    {promptList.length}
                  </span>
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  Members
                  <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full font-semibold">
                    {userList.length}
                  </span>
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ═══════════ TAB: PROMPTS ═══════════ */}
        {activeTab === 'prompts' && (
        <div className="space-y-6">

        {/* ── Prompts CTA ── */}
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">Buat, edit, dan kelola semua prompt di library EZBZ.</p>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2.5 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-lg transition-colors shadow-sm"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            <span className="hidden sm:inline">Tambah Prompt</span>
            <span className="sm:hidden">Tambah</span>
          </button>
        </div>

        {/* ── Stats cards ── */}
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Total Prompt', value: promptList.length, icon: '📝', color: 'text-violet-600 bg-violet-50' },
            { label: 'Total Copies', value: totalCopies.toLocaleString(), icon: '📋', color: 'text-blue-600 bg-blue-50' },
            { label: 'Total Views', value: totalViews.toLocaleString(), icon: '👁️', color: 'text-green-600 bg-green-50' },
          ].map(stat => (
            <div key={stat.label} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
              <div className={`inline-flex w-9 h-9 rounded-lg items-center justify-center text-base mb-2 ${stat.color}`}>
                {stat.icon}
              </div>
              <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
              <p className="text-xs text-gray-500 mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* ── Prompt table ── */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-semibold text-gray-900 text-sm">
              Daftar Prompt
              <span className="ml-2 text-gray-400 font-normal">({promptList.length})</span>
            </h2>
          </div>

          {promptList.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <p className="text-3xl mb-2">📭</p>
              <p className="text-sm">Belum ada prompt. Klik "Tambah Prompt" untuk mulai.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 text-left text-xs text-gray-500 uppercase tracking-wide">
                    <th className="px-5 py-3 font-semibold">Prompt</th>
                    <th className="px-4 py-3 font-semibold hidden md:table-cell">Kategori</th>
                    <th className="px-4 py-3 font-semibold hidden sm:table-cell text-right">Ver.</th>
                    <th className="px-4 py-3 font-semibold hidden sm:table-cell text-right">Copies</th>
                    <th className="px-4 py-3 font-semibold hidden lg:table-cell text-right">Views</th>
                    <th className="px-5 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {promptList.map(prompt => (
                    <tr key={prompt.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-gray-900 leading-snug">{prompt.title}</div>
                          <div className="text-xs text-gray-400 mt-0.5 line-clamp-1">{prompt.description}</div>
                        </td>
                        <td className="px-4 py-3.5 hidden md:table-cell">
                          <div className="flex flex-wrap gap-1">
                            {prompt.categories.map(cat => (
                              <span key={cat} className="px-2 py-0.5 bg-violet-50 text-violet-600 text-xs rounded-full font-medium">
                                {cat}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 hidden sm:table-cell text-right">
                          <span className="text-gray-600 font-medium">v{prompt.currentVersion}</span>
                        </td>
                        <td className="px-4 py-3.5 hidden sm:table-cell text-right">
                          <span className="text-gray-600">{prompt.copyCount}</span>
                        </td>
                        <td className="px-4 py-3.5 hidden lg:table-cell text-right">
                          <span className="text-gray-600">{prompt.viewCount}</span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => openEdit(prompt)}
                              className="px-3 py-1.5 text-xs font-medium text-violet-600 hover:bg-violet-50 rounded-lg transition-colors border border-violet-200 hover:border-violet-300"
                            >
                              Edit
                            </button>
                            {deleteId === prompt.id ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => handleDelete(prompt.id)}
                                  className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-500 hover:bg-red-600 rounded-lg transition-colors"
                                >
                                  Hapus
                                </button>
                                <button
                                  onClick={() => setDeleteId(null)}
                                  className="px-2.5 py-1.5 text-xs text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setDeleteId(prompt.id)}
                                className="px-3 py-1.5 text-xs font-medium text-red-500 hover:bg-red-50 rounded-lg transition-colors border border-red-200 hover:border-red-300"
                              >
                                Hapus
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ── Note MVP ── */}
        <p className="text-xs text-gray-400 text-center">
          MVP: perubahan tersimpan in-memory dan akan reset saat halaman di-refresh.
          Di produksi: semua operasi hit <code className="bg-gray-100 px-1 rounded">/api/prompts</code>.
        </p>

        </div>
        )}

        {/* ═══════════ TAB: MEMBERS ═══════════ */}
        {/* FIXED: PRD §5.1 — "Admin bikin akun member secara manual" */}
        {activeTab === 'members' && (
        <div className="space-y-6">

          {/* Members CTA */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">
              Kelola akun member. Member dapat login dengan email + password yang diberikan admin.
            </p>
            <button
              onClick={openUserModal}
              className="flex items-center gap-2 px-4 py-2.5 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-lg transition-colors shadow-sm"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
              </svg>
              <span className="hidden sm:inline">Tambah Member</span>
              <span className="sm:hidden">Tambah</span>
            </button>
          </div>

          {/* Members table */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900 text-sm">
                Daftar Member
                <span className="ml-2 text-gray-400 font-normal">({userList.length})</span>
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 text-left text-xs text-gray-500 uppercase tracking-wide">
                    <th className="px-5 py-3 font-semibold">Nama</th>
                    <th className="px-4 py-3 font-semibold hidden sm:table-cell">Email</th>
                    <th className="px-4 py-3 font-semibold text-center">Role</th>
                    <th className="px-4 py-3 font-semibold hidden md:table-cell">Dibuat</th>
                    <th className="px-5 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {userList.map(user => (
                    <tr key={user.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-violet-100 flex items-center justify-center text-violet-700 font-bold text-xs flex-shrink-0">
                            {user.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-medium text-gray-900">{user.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 hidden sm:table-cell text-gray-600 text-sm">
                        {user.email}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          user.role === 'admin'
                            ? 'bg-violet-100 text-violet-700'
                            : 'bg-green-100 text-green-700'
                        }`}>
                          {user.role === 'admin' ? 'Admin' : 'Member'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 hidden md:table-cell text-gray-400 text-xs">
                        {new Date(user.createdAt).toLocaleDateString('id-ID', {
                          day: 'numeric', month: 'short', year: 'numeric'
                        })}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {deleteUserId === user.id ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleDeleteUser(user.id)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-500 hover:bg-red-600 rounded-lg transition-colors"
                            >
                              Hapus
                            </button>
                            <button
                              onClick={() => setDeleteUserId(null)}
                              className="px-2.5 py-1.5 text-xs text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setDeleteUserId(user.id)}
                            disabled={
                              // FIX: guard self-deletion + last admin protection
                              user.email === adminEmail ||
                              (user.role === 'admin' && userList.filter(u => u.role === 'admin').length <= 1)
                            }
                            title={
                              user.email === adminEmail
                                ? 'Tidak bisa hapus akun sendiri'
                                : user.role === 'admin' && userList.filter(u => u.role === 'admin').length <= 1
                                ? 'Tidak bisa hapus satu-satunya admin'
                                : ''
                            }
                            className="px-3 py-1.5 text-xs font-medium text-red-500 hover:bg-red-50 rounded-lg transition-colors border border-red-200 hover:border-red-300 disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            Hapus
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Info note */}
          <p className="text-xs text-gray-400 text-center">
            MVP: perubahan in-memory, reset saat reload.
            Di produksi: operasi hit <code className="bg-gray-100 px-1 rounded">/api/users</code>.
            Member dapat ganti password sendiri via{' '}
            <Link href="/change-password" className="text-violet-500 hover:underline">/change-password</Link>.
          </p>

        </div>
        )} {/* end members tab */}

      </main>

      {/* ── FIXED: PRD §5.1 — User Create Modal ── */}
      {userModal && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={e => { if (e.target === e.currentTarget) closeUserModal() }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col">

            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">
                {newCreatedUser ? 'Akun Berhasil Dibuat' : 'Tambah Member Baru'}
              </h2>
              <button onClick={closeUserModal} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-400 transition-colors">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="px-6 py-5">
              {newCreatedUser ? (
                /* Success — tampilkan credential sekali */
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-100 rounded-xl">
                    <svg className="w-8 h-8 text-green-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <div>
                      <p className="font-semibold text-green-800 text-sm">Akun berhasil dibuat!</p>
                      <p className="text-xs text-green-700 mt-0.5">Kirimkan kredensial berikut ke member secara langsung.</p>
                    </div>
                  </div>

                  <div className="bg-gray-900 rounded-xl p-4 space-y-2 text-sm font-mono">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400 text-xs">Email</span>
                      <span className="text-green-400">{newCreatedUser.email}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-gray-400 text-xs">Password (sementara)</span>
                      <div className="flex items-center gap-2">
                        <span className="text-yellow-400">{newCreatedUser.tempPasswordDisplay}</span>
                        {/* FIX: tombol copy credential agar admin tidak salah ketik */}
                        <button
                          onClick={async () => {
                            const cred = `Email: ${newCreatedUser!.email}\nPassword: ${newCreatedUser!.tempPasswordDisplay}`
                            try { await navigator.clipboard.writeText(cred) } catch { /* noop */ }
                            setCopiedCred(true)
                            setTimeout(() => setCopiedCred(false), 2000)
                          }}
                          className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded transition-colors ${
                            copiedCred
                              ? 'bg-green-600 text-white'
                              : 'bg-gray-700 hover:bg-gray-600 text-gray-300'
                          }`}
                          title="Salin kredensial"
                        >
                          {copiedCred ? (
                            <>
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                              Copied
                            </>
                          ) : (
                            <>
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400 text-xs">Role</span>
                      <span className="text-blue-400">{newCreatedUser.role}</span>
                    </div>
                  </div>

                  <p className="text-xs text-amber-600 bg-amber-50 border border-amber-100 rounded-lg p-3">
                    ⚠️ Password ini hanya tampil sekali. Minta member ganti password via{' '}
                    <strong>/change-password</strong> setelah login pertama.
                  </p>

                  <button
                    onClick={closeUserModal}
                    className="w-full py-2.5 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-lg transition-colors text-sm"
                  >
                    Selesai
                  </button>
                </div>
              ) : (
                /* Create user form */
                <div className="space-y-4">
                  {/* Name */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Nama Lengkap <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={userForm.name}
                      onChange={e => setUserForm(f => ({ ...f, name: e.target.value }))}
                      placeholder="cth: Budi Santoso"
                      className={`w-full px-3.5 py-2.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent ${userFormErr.name ? 'border-red-300' : 'border-gray-200'}`}
                    />
                    {userFormErr.name && <p className="mt-1 text-xs text-red-500">{userFormErr.name}</p>}
                  </div>

                  {/* Email */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Email <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={userForm.email}
                      onChange={e => setUserForm(f => ({ ...f, email: e.target.value }))}
                      placeholder="member@ezbz.id"
                      className={`w-full px-3.5 py-2.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent ${userFormErr.email ? 'border-red-300' : 'border-gray-200'}`}
                    />
                    {userFormErr.email && <p className="mt-1 text-xs text-red-500">{userFormErr.email}</p>}
                  </div>

                  {/* Role */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Role</label>
                    <div className="flex gap-3">
                      {(['member', 'admin'] as const).map(r => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setUserForm(f => ({ ...f, role: r }))}
                          className={`flex-1 py-2 text-sm font-medium rounded-lg border transition-all ${
                            userForm.role === r
                              ? 'bg-violet-600 text-white border-violet-600'
                              : 'bg-white text-gray-600 border-gray-200 hover:border-violet-300'
                          }`}
                        >
                          {r === 'member' ? '👤 Member' : '⚙️ Admin'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Temporary Password */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Password Sementara
                      <span className="ml-1 text-xs font-normal text-gray-400">(kosongkan = auto-generate)</span>
                    </label>
                    <input
                      type="text"
                      value={userForm.tempPassword}
                      onChange={e => setUserForm(f => ({ ...f, tempPassword: e.target.value }))}
                      placeholder="Auto-generate jika dikosongkan"
                      className={`w-full px-3.5 py-2.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent font-mono ${userFormErr.tempPassword ? 'border-red-300' : 'border-gray-200'}`}
                    />
                    {userFormErr.tempPassword && <p className="mt-1 text-xs text-red-500">{userFormErr.tempPassword}</p>}
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <button
                      onClick={closeUserModal}
                      className="flex-1 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                    >
                      Batal
                    </button>
                    <button
                      onClick={handleCreateUser}
                      className="flex-1 py-2.5 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-lg transition-colors text-sm"
                    >
                      Buat Akun
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Toast ── */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 bg-gray-900 text-white text-sm rounded-xl shadow-xl flex items-center gap-2.5 animate-fade-in">
          <svg className="w-4 h-4 text-green-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          {toast}
        </div>
      )}

      {/* ── Create / Edit Modal ── */}
      {modalMode && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={e => { if (e.target === e.currentTarget) closeModal() }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">

            {/* Modal header */}
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
              <h2 className="text-lg font-bold text-gray-900">
                {modalMode === 'create' ? 'Tambah Prompt Baru' : `Edit: ${editingPrompt?.title}`}
              </h2>
              <button
                onClick={closeModal}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal body — scrollable */}
            <div className="overflow-y-auto px-6 py-5 space-y-5 flex-1">

              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Judul Prompt <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  placeholder="cth: Email Marketing Campaign Generator"
                  className={`w-full px-3.5 py-2.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all ${formErrors.title ? 'border-red-300' : 'border-gray-200'}`}
                />
                {formErrors.title && <p className="mt-1 text-xs text-red-500">{formErrors.title}</p>}
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Deskripsi <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="Deskripsi singkat apa yang dilakukan prompt ini..."
                  className={`w-full px-3.5 py-2.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all resize-none ${formErrors.description ? 'border-red-300' : 'border-gray-200'}`}
                />
                {formErrors.description && <p className="mt-1 text-xs text-red-500">{formErrors.description}</p>}
              </div>

              {/* Categories */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Kategori <span className="text-red-500">*</span>
                  {form.categories.length > 0 && (
                    <span className="ml-2 text-xs font-normal text-violet-600">
                      ({form.categories.join(', ')})
                    </span>
                  )}
                </label>
                <div className="flex flex-wrap gap-2">
                  {ALL_CATEGORIES.map(cat => (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => toggleCategory(cat.name)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-all ${
                        form.categories.includes(cat.name)
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'bg-white text-gray-600 border-gray-200 hover:border-violet-300'
                      }`}
                    >
                      {cat.icon} {cat.name}
                    </button>
                  ))}
                </div>
                {formErrors.categories !== undefined && form.categories.length === 0 && (
                  <p className="mt-1 text-xs text-red-500">Pilih minimal 1 kategori</p>
                )}
              </div>

              {/* Tags */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Tags
                  <span className="ml-1 text-xs font-normal text-gray-400">(pisahkan dengan koma)</span>
                </label>
                <input
                  type="text"
                  value={form.tags}
                  onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
                  placeholder="email, marketing, campaign, copywriting"
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all"
                />
              </div>

              {/* Tool Compatibility */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tool Compatibility
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      ['ChatGPT',    form.toolChatGPT,    'toolChatGPT']    ,
                      ['Claude',     form.toolClaude,     'toolClaude']     ,
                      ['Gemini',     form.toolGemini,     'toolGemini']     ,
                      ['Perplexity', form.toolPerplexity, 'toolPerplexity'] ,
                      ['Other',      form.toolOther,      'toolOther']      ,
                    ] as [string, ToolStatusOption, keyof PromptFormState][]
                  ).map(([label, value, key]) => (
                    <div key={label} className="flex items-center gap-2.5 p-2.5 border border-gray-100 rounded-lg">
                      <span className="text-sm font-medium text-gray-700 w-20 flex-shrink-0">{label}</span>
                      <select
                        value={value}
                        onChange={e => setForm(f => ({ ...f, [key]: e.target.value as ToolStatusOption }))}
                        className="flex-1 text-xs border border-gray-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-violet-400 bg-white"
                      >
                        {(Object.entries(STATUS_LABELS) as [ToolStatusOption, string][]).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* YouTube URL */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  YouTube URL
                  <span className="ml-1 text-xs font-normal text-gray-400">(opsional)</span>
                </label>
                <input
                  type="url"
                  value={form.youtubeUrl}
                  onChange={e => setForm(f => ({ ...f, youtubeUrl: e.target.value }))}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all"
                />
              </div>

              {/* Mermaid Chart — PRD §5.7: editor dengan live preview */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-sm font-medium text-gray-700">
                    Mermaid Flowchart
                    <span className="ml-1 text-xs font-normal text-gray-400">(opsional — sintaks Mermaid)</span>
                  </label>
                  {form.mermaidChart.trim() && (
                    <button
                      type="button"
                      onClick={() => setMermaidPreviewOpen(o => !o)}
                      className="text-xs text-violet-600 hover:text-violet-800 font-medium flex items-center gap-1 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                      {mermaidPreviewOpen ? 'Sembunyikan Preview' : 'Tampilkan Preview'}
                    </button>
                  )}
                </div>
                <textarea
                  rows={4}
                  value={form.mermaidChart}
                  onChange={e => {
                    setForm(f => ({ ...f, mermaidChart: e.target.value }))
                    if (!e.target.value.trim()) setMermaidPreviewOpen(false)
                  }}
                  placeholder={`graph TD\n    A[Start] --> B[Process]\n    B --> C[End]`}
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all font-mono resize-none"
                />
                {mermaidPreviewOpen && form.mermaidChart.trim() && (
                  <div className="mt-2 p-3 bg-violet-50 border border-violet-100 rounded-xl">
                    <p className="text-xs font-semibold text-violet-500 uppercase tracking-wide mb-2">Live Preview</p>
                    <MermaidChart chart={form.mermaidChart} />
                  </div>
                )}
              </div>

              {/* Divider */}
              <div className="border-t border-gray-100 pt-1">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-4">
                  {modalMode === 'edit' ? 'Konten Prompt (ubah teks = auto bump versi)' : 'Konten Prompt'}
                </p>
              </div>

              {/* Changelog — PRD §5.5: "Changelog (apa yang berubah dan kenapa)" */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Changelog
                  <span className="ml-1 text-xs font-normal text-gray-400">
                    {modalMode === 'edit'
                      ? '(apa yang berubah dan kenapa — dikosongkan = "Updated via admin panel")'
                      : '(dikosongkan = "Initial version")'}
                  </span>
                </label>
                <input
                  type="text"
                  value={form.changelog}
                  onChange={e => setForm(f => ({ ...f, changelog: e.target.value }))}
                  placeholder={modalMode === 'edit' ? 'cth: Tambah parameter tone dan format output lebih detail' : 'cth: Initial version'}
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all"
                />
              </div>

              {/* Prompt Text */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Teks Prompt <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={6}
                  value={form.promptText}
                  onChange={e => setForm(f => ({ ...f, promptText: e.target.value }))}
                  placeholder="Kamu adalah [ROLE]... Buat [OUTPUT] berdasarkan [INPUT]..."
                  className={`w-full px-3.5 py-2.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all font-mono resize-none ${formErrors.promptText ? 'border-red-300' : 'border-gray-200'}`}
                />
                {formErrors.promptText && <p className="mt-1 text-xs text-red-500">{formErrors.promptText}</p>}
              </div>

              {/* Example Input */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Contoh Input
                  <span className="ml-1 text-xs font-normal text-gray-400">(opsional)</span>
                </label>
                <textarea
                  rows={3}
                  value={form.exampleInput}
                  onChange={e => setForm(f => ({ ...f, exampleInput: e.target.value }))}
                  placeholder="Contoh parameter yang diisi user..."
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all resize-none"
                />
              </div>

              {/* Example Output */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Contoh Output
                  <span className="ml-1 text-xs font-normal text-gray-400">(opsional)</span>
                </label>
                <textarea
                  rows={3}
                  value={form.exampleOutput}
                  onChange={e => setForm(f => ({ ...f, exampleOutput: e.target.value }))}
                  placeholder="Contoh output yang dihasilkan AI..."
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all resize-none"
                />
              </div>

            </div>

            {/* Modal footer */}
            <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between gap-3 flex-shrink-0 bg-gray-50/50 rounded-b-2xl">
              {modalMode === 'edit' && (
                <p className="text-xs text-gray-400 hidden sm:block">
                  Mengubah teks prompt akan otomatis membuat versi baru.
                </p>
              )}
              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  onClick={closeModal}
                  className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Batal
                </button>
                <button
                  onClick={handleSave}
                  className="px-5 py-2 text-sm font-semibold bg-violet-600 hover:bg-violet-700 text-white rounded-lg transition-colors shadow-sm"
                >
                  {modalMode === 'create' ? 'Simpan Prompt' : 'Update Prompt'}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  )
}
