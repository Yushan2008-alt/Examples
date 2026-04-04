/**
 * lib/auth.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Authentication + User Management module untuk MVP Phase 1.
 *
 * PRD §5.1: "Auth method: Email + Password (manual invite)"
 * PRD §5.1: "Admin (Gandhi) bikin akun member secara manual"
 *
 * ─── ARSITEKTUR PENTING ───────────────────────────────────────────────────────
 * Sebelumnya ada DUA array terpisah:
 *   - SEED_USERS di sini (untuk login)
 *   - SEED_MOCK_USERS di admin/page.tsx (untuk UI)
 * Ini menyebabkan BUG KRITIS: user baru yang dibuat admin tidak bisa login
 * karena hanya masuk ke React state admin, TIDAK ke array yang dicek login().
 *
 * FIX: Satu sumber kebenaran — USER_STORE tunggal di sini.
 * Admin panel memanggil addUser()/removeUser() dari modul ini.
 * Login() membaca USER_STORE yang sama.
 * Karena Next.js 'use client' pages share module instances dalam satu browser
 * session, mutasi array ini langsung terlihat oleh semua halaman.
 *
 * Di produksi: ganti dengan NextAuth.js + database (Supabase/Neon).
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface SessionUser {
  id: string
  email: string
  name: string
  role: 'member' | 'admin'
}

export interface StoredUser extends SessionUser {
  password: string
  createdAt: string
}

// ─── Single Source of Truth ───────────────────────────────────────────────────
// Satu array untuk SEMUA operasi: login, admin CRUD, change-password.
// Di produksi: ini diganti dengan query ke tabel `users` di database.

const USER_STORE: StoredUser[] = [
  {
    id:        'u1',
    email:     'member@ezbz.id',
    password:  'member123',
    name:      'Gandhi Surya',
    role:      'member',
    createdAt: '2026-03-01T10:00:00Z',
  },
  {
    id:        'u2',
    email:     'admin@ezbz.id',
    password:  'admin123',
    name:      'Admin EZBZ',
    role:      'admin',
    createdAt: '2026-01-01T10:00:00Z',
  },
]

const SESSION_KEY = 'ezbz_session'

// ─── Session ──────────────────────────────────────────────────────────────────

/**
 * Baca session dari localStorage.
 * Returns null kalau belum login atau sedang di server (SSR).
 */
export function getSession(): SessionUser | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as SessionUser) : null
  } catch {
    return null
  }
}

/**
 * Validasi email + password, simpan session jika berhasil.
 * Returns SessionUser kalau berhasil, null kalau credentials salah.
 *
 * Membaca dari USER_STORE — sehingga user yang baru dibuat admin
 * langsung bisa login tanpa perlu reload/restart apapun.
 *
 * Di produksi: fetch ke /api/auth/login (NextAuth.js).
 */
export function login(email: string, password: string): SessionUser | null {
  const found = USER_STORE.find(
    u =>
      u.email.toLowerCase() === email.toLowerCase() &&
      u.password === password
  )
  if (!found) return null

  const session: SessionUser = {
    id:    found.id,
    email: found.email,
    name:  found.name,
    role:  found.role,
  }
  localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  return session
}

/** Hapus session (logout). */
export function logout(): void {
  localStorage.removeItem(SESSION_KEY)
}

/**
 * PRD §5.1 — Password change flow untuk member.
 * Verifikasi password lama, ganti dengan password baru.
 * Returns true kalau berhasil, false kalau currentPassword salah.
 *
 * Di produksi: PUT ke /api/auth/change-password (dengan JWT).
 */
export function changePassword(
  email: string,
  currentPassword: string,
  newPassword: string
): boolean {
  const user = USER_STORE.find(
    u => u.email.toLowerCase() === email.toLowerCase()
  )
  if (!user || user.password !== currentPassword) return false
  user.password = newPassword
  return true
}

// ─── User Management (untuk Admin Panel) ─────────────────────────────────────
// FIX: Fungsi-fungsi ini menggantikan SEED_MOCK_USERS di admin/page.tsx
// agar admin panel dan login() selalu membaca store yang sama.

/**
 * Ambil semua user. Admin panel menggunakannya untuk menginisialisasi
 * userList state — sehingga data selalu sinkron dengan store login.
 */
export function getUsers(): StoredUser[] {
  return USER_STORE
}

/**
 * Cek apakah email sudah terdaftar (case-insensitive).
 * Dipakai di validasi form admin sebelum membuat user baru.
 */
export function emailExists(email: string): boolean {
  return USER_STORE.some(
    u => u.email.toLowerCase() === email.toLowerCase()
  )
}

/**
 * Tambah user baru ke store.
 * Dipanggil oleh admin panel saat membuat akun member baru.
 * Setelah addUser(), user langsung bisa login — tidak perlu reload.
 *
 * Di produksi: POST ke /api/users.
 */
export function addUser(user: StoredUser): void {
  USER_STORE.push(user)
}

/**
 * Hapus user dari store berdasarkan id.
 * Dipanggil oleh admin panel saat menghapus akun member.
 *
 * Di produksi: DELETE ke /api/users/:id.
 */
export function removeUser(id: string): void {
  const idx = USER_STORE.findIndex(u => u.id === id)
  if (idx !== -1) USER_STORE.splice(idx, 1)
}
