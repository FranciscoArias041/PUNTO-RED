// src/app/router.tsx
import React, { Suspense, lazy } from 'react'
import { Routes, Route, Outlet, NavLink, useNavigate, Navigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { logout } from '@/features/auth/auth.slice'
import ProtectedRoute from './ProtectedRoute'
import ErrorBoundary from './ErrorBoundary'
import Brand from '@/components/Brand'
import Particles from '@/components/Particles'

// Pages (lazy)
const Login     = lazy(() => import('@/pages/Login'))
const Dashboard = lazy(() => import('@/pages/Dashboard'))
const CreateRef = lazy(() => import('@/pages/CreateRef'))
const Search    = lazy(() => import('@/pages/Search'))
const AboutMe   = lazy(() => import('@/pages/AboutMe'))
const NotFound  = lazy(() => import('@/pages/NotFound'))

function Layout() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const doLogout = () => {
    dispatch(logout())
    navigate('/login', { replace: true })
  }

  const linkBase =
    'px-3 py-2 rounded-xl text-sm transition-colors duration-150'
  const linkActive =
    'text-white relative after:absolute after:left-0 after:right-0 after:-bottom-1 after:h-[3px] after:rounded-full after:bg-red-500 after:shadow-[0_0_16px_rgba(255,0,0,.6)]'
  const linkIdle = 'text-white/75 hover:text-white'

  return (
    <div className="min-h-screen relative">
      {/* Navbar */}
      <nav className="sticky top-0 z-40 bg-black/30 backdrop-blur-md border-b border-white/10">
        <div className="h-1 bg-gradient-to-r from-transparent via-red-500 to-transparent blur-[2px]" />
        <div className="max-w-7xl mx-auto h-14 px-4 flex items-center gap-4">
          <Brand />

          <NavLink to="/" end className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkIdle}`}>
            Dashboard
          </NavLink>
          <NavLink to="/create" className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkIdle}`}>
            Crear
          </NavLink>
          <NavLink to="/search" className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkIdle}`}>
            Buscar
          </NavLink>

          <div className="ml-auto flex items-center gap-2">
            <NavLink to="/about" className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkIdle}`}>
              About Me
            </NavLink>

            <button
              onClick={doLogout}
              className="inline-flex h-9 items-center rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white hover:bg-white/15"
            >
              Salir
            </button>
          </div>
        </div>
      </nav>

      {/* Partículas */}
      <Particles />

      <main className="max-w-7xl mx-auto px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}

export default function AppRouter() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<div className="p-6 text-white/80">Cargando…</div>}>
        <Routes>
          {/* Pública */}
          <Route path="/login" element={<Login />} />

          {/* Layout público */}
          <Route element={<Layout />}>
            {/* Rutas protegidas (solo estas pasan por ProtectedRoute) */}
            <Route element={<ProtectedRoute />}>
              <Route index element={<Dashboard />} />
              <Route path="dashboard" element={<Navigate to="/" replace />} />
              <Route path="create" element={<CreateRef />} />
              <Route path="search" element={<Search />} />
              <Route path="about" element={<AboutMe />} />
            </Route>

            {/* 404 público: nunca redirige al login */}
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}
