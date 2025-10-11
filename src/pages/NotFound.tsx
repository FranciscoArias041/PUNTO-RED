// src/pages/NotFound.tsx
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Home, ArrowLeft, Compass } from 'lucide-react'
import bg from '@/assets/custom-bg/bg_floor_arcs.png'

export default function NotFound() {
  const navigate = useNavigate()
  const location = useLocation()

  const goBack = () => {
    // Si no hay historial útil, cae al dashboard
    if (window.history.length > 2) navigate(-1)
    else navigate('/', { replace: true, state: { from404: location.pathname } })
  }

  return (
    <div className="relative min-h-[70vh] grid place-items-center">
      {/* Fondo épico */}
      <div className="absolute inset-0 -z-30 bg-center bg-cover" style={{ backgroundImage:`url(${bg})` }} />
      <div className="absolute inset-0 -z-20 bg-gradient-to-b from-black/40 via-black/35 to-black/60" />

      {/* Glow decorativo */}
      <div className="pointer-events-none absolute -z-10 inset-0">
        <div className="absolute -top-16 -left-16 h-64 w-64 rounded-full bg-rose-600/25 blur-3xl" />
        <div className="absolute -bottom-16 -right-10 h-72 w-72 rounded-full bg-fuchsia-500/20 blur-3xl" />
      </div>

      <div className="card w-full max-w-xl text-center relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-gradient-to-tr from-rose-600/25 via-fuchsia-500/15 to-red-500/15 blur-2xl" />

        <div className="mb-4">
          <div className="inline-flex items-center justify-center rounded-2xl border border-white/15 bg-white/5 px-4 py-2">
            <Compass size={16} className="mr-2 opacity-80" />
            <span className="text-xs tracking-wide text-white/80">Navegación · PUNTORED </span>
          </div>
        </div>

        <h1 className="text-7xl font-black tracking-tight mb-2 select-none
                       bg-clip-text text-transparent bg-gradient-to-br from-white to-white/60
                       drop-shadow-[0_0_22px_rgba(255,255,255,.12)]">
          404
        </h1>
        <p className="text-white/75 mb-6">La ruta solicitada no existe o fue movida.</p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" className="btn flex items-center gap-2" onClick={goBack}>
            <ArrowLeft size={16}/> Volver atrás
          </button>

          <Link to="/" className="btn btn-primary flex items-center gap-2">
            <Home size={16}/> Volver al Dashboard
          </Link>
        </div>

       
      </div>
    </div>
  )
}
