'use client'

/**
 * app/change-password/page.tsx
 * ─────────────────────────────────────────────────────────────────────────────
 * FIXED: PRD §5.1 — "Password change flow untuk member (setelah first login)"
 *
 * Fitur:
 *  - Verifikasi password lama sebelum ganti
 *  - Validasi: min 8 karakter, tidak sama dengan password lama
 *  - Konfirmasi password baru
 *  - Auth guard: harus sudah login
 *  - Kembali ke homepage setelah berhasil
 *
 * Di produksi: PUT ke /api/auth/change-password dengan JWT header.
 * Saat ini: mock via lib/auth.ts changePassword() (in-memory).
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { getSession, changePassword } from '@/lib/auth'

export default function ChangePasswordPage() {
  const router = useRouter()

  const [authLoading, setAuthLoading] = useState(true)
  const [userEmail, setUserEmail]     = useState('')
  const [userName,  setUserName]      = useState('')

  const [currentPwd, setCurrentPwd] = useState('')
  const [newPwd,     setNewPwd]     = useState('')
  const [confirmPwd, setConfirmPwd] = useState('')

  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew,     setShowNew]     = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const [error,   setError]   = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  // FIXED: PRD §5.1 — Auth guard: harus login untuk akses halaman ini
  useEffect(() => {
    const s = getSession()
    if (!s) {
      router.push('/login')
    } else {
      setUserEmail(s.email)
      setUserName(s.name)
      setAuthLoading(false)
    }
  }, [router])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    // Validasi client-side
    if (!currentPwd) { setError('Masukkan password saat ini.'); return }
    if (newPwd.length < 8) {
      setError('Password baru minimal 8 karakter.')
      return
    }
    if (newPwd !== confirmPwd) {
      setError('Konfirmasi password tidak cocok.')
      return
    }
    if (currentPwd === newPwd) {
      setError('Password baru tidak boleh sama dengan password lama.')
      return
    }

    setLoading(true)
    // Simulasi network latency
    await new Promise(resolve => setTimeout(resolve, 500))

    // FIXED: PRD §5.1 — Panggil changePassword() dari lib/auth.ts
    // Di produksi: PUT /api/auth/change-password
    const ok = changePassword(userEmail, currentPwd, newPwd)
    if (!ok) {
      setError('Password saat ini salah. Coba lagi.')
      setLoading(false)
      return
    }

    setSuccess(true)
    setLoading(false)
    // Reset form
    setCurrentPwd('')
    setNewPwd('')
    setConfirmPwd('')
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-10 h-10 border-4 border-violet-200 border-t-violet-600 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-50 via-white to-purple-50 flex flex-col items-center justify-center p-4">

      {/* Logo */}
      <Link href="/" className="flex items-center gap-3 mb-8 hover:opacity-80 transition-opacity">
        <div className="w-10 h-10 bg-violet-600 rounded-xl flex items-center justify-center shadow-lg shadow-violet-200">
          <span className="text-white font-bold text-lg">E</span>
        </div>
        <div>
          <p className="font-bold text-gray-900 text-xl leading-none">EZBZ</p>
          <p className="text-violet-500 text-xs font-medium">Prompt Library</p>
        </div>
      </Link>

      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl shadow-gray-100 border border-gray-100 p-8">

        {/* Header */}
        <div className="mb-7">
          <div className="w-11 h-11 bg-violet-100 rounded-xl flex items-center justify-center mb-4">
            <svg className="w-5 h-5 text-violet-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Ganti Password</h1>
          <p className="text-gray-500 text-sm mt-1.5">
            Masuk sebagai <span className="font-medium text-gray-700">{userName}</span>
            <span className="text-gray-400"> ({userEmail})</span>
          </p>
        </div>

        {/* Success state */}
        {success ? (
          <div className="text-center space-y-5">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
              <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <p className="font-semibold text-gray-900 text-lg">Password berhasil diubah!</p>
              <p className="text-sm text-gray-500 mt-1">
                Gunakan password baru kamu untuk login berikutnya.
              </p>
            </div>
            <Link
              href="/"
              className="block w-full py-2.5 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-lg transition-colors text-sm text-center"
            >
              Kembali ke Prompt Library
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">

            {/* Password Saat Ini */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Password Saat Ini
              </label>
              <div className="relative">
                <input
                  type={showCurrent ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={currentPwd}
                  onChange={e => setCurrentPwd(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 pr-10 border border-gray-200 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(v => !v)}
                  tabIndex={-1}
                  className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600"
                >
                  <EyeIcon show={showCurrent} />
                </button>
              </div>
            </div>

            {/* Password Baru */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Password Baru
                <span className="ml-1 text-xs font-normal text-gray-400">(min. 8 karakter)</span>
              </label>
              <div className="relative">
                <input
                  type={showNew ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={newPwd}
                  onChange={e => setNewPwd(e.target.value)}
                  placeholder="••••••••"
                  className={`w-full px-3.5 py-2.5 pr-10 border rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all ${
                    newPwd && newPwd.length < 8 ? 'border-red-200' : 'border-gray-200'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowNew(v => !v)}
                  tabIndex={-1}
                  className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600"
                >
                  <EyeIcon show={showNew} />
                </button>
              </div>
              {/* Password strength indicator */}
              {newPwd && (
                <div className="mt-2 flex gap-1">
                  {[1, 2, 3, 4].map(i => (
                    <div
                      key={i}
                      className={`h-1 flex-1 rounded-full transition-colors ${
                        newPwd.length >= i * 3
                          ? newPwd.length < 8
                            ? 'bg-red-400'
                            : newPwd.length < 12
                            ? 'bg-amber-400'
                            : 'bg-green-400'
                          : 'bg-gray-100'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Konfirmasi Password Baru */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Konfirmasi Password Baru
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPwd}
                  onChange={e => setConfirmPwd(e.target.value)}
                  placeholder="••••••••"
                  className={`w-full px-3.5 py-2.5 pr-10 border rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all ${
                    confirmPwd && confirmPwd !== newPwd ? 'border-red-200' : 'border-gray-200'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(v => !v)}
                  tabIndex={-1}
                  className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600"
                >
                  <EyeIcon show={showConfirm} />
                </button>
              </div>
              {confirmPwd && confirmPwd !== newPwd && (
                <p className="mt-1 text-xs text-red-500">Password tidak cocok</p>
              )}
              {confirmPwd && confirmPwd === newPwd && newPwd.length >= 8 && (
                <p className="mt-1 text-xs text-green-600 flex items-center gap-1">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                  Password cocok
                </p>
              )}
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-100 rounded-lg">
                <svg className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-3 pt-1">
              <Link
                href="/"
                className="flex-1 py-2.5 text-center text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 bg-violet-600 hover:bg-violet-700 disabled:bg-violet-400 text-white font-semibold rounded-lg transition-colors text-sm flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Menyimpan...
                  </>
                ) : 'Simpan Password'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

// ─── Eye Icon helper ──────────────────────────────────────────────────────────
function EyeIcon({ show }: { show: boolean }) {
  return show ? (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
    </svg>
  ) : (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    </svg>
  )
}
