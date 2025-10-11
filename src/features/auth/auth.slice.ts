import { createSlice, PayloadAction } from '@reduxjs/toolkit'

type AuthState = { token: string | null; expiresAt: number | null; storage: 'local'|'session' }
const initial: AuthState = { token: null, expiresAt: null, storage: 'local' }

const authSlice = createSlice({
  name: 'auth',
  initialState: initial,
  reducers: {
    setCredentials: (s, a: PayloadAction<{ token: string; expiresAt?: number, storage?: 'local'|'session' }>) => {
      s.token = a.payload.token
      s.expiresAt = a.payload.expiresAt ?? (Date.now() + 8*60*60*1000)
      s.storage = a.payload.storage ?? 'local'
      const store = s.storage === 'local' ? localStorage : sessionStorage
      store.setItem('app_session', JSON.stringify({ token: s.token, expiresAt: s.expiresAt }))
    },
    logout: (s) => {
      s.token = null; s.expiresAt = null
      localStorage.removeItem('app_session'); sessionStorage.removeItem('app_session')
    },
    hydrateFromStorage: (s) => {
      const raw = localStorage.getItem('app_session') || sessionStorage.getItem('app_session')
      if (raw) {
        try { const j = JSON.parse(raw); s.token = j.token; s.expiresAt = j.expiresAt } catch {}
      }
    }
  }
})

export const { setCredentials, logout, hydrateFromStorage } = authSlice.actions
export default authSlice.reducer