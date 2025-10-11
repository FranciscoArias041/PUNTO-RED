// src/pages/Login.tsx
import { useForm } from 'react-hook-form'
import bgLogin from '@/assets/custom-bg/bg_dual_orbs.png'
import { useNavigate, useLocation } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { setCredentials } from '@/features/auth/auth.slice'
import { Eye, EyeOff, Flame, Lock, User2 } from 'lucide-react'
import { useState } from 'react'

type FormData = { username: string; password: string }

export default function Login() {
  const { register, handleSubmit, formState: { errors, isSubmitting }, setError, clearErrors } = useForm<FormData>()
  const navigate = useNavigate()
  const location = useLocation()
  const dispatch = useDispatch()
  const [showPwd, setShowPwd] = useState(false)
  const [shakeUser, setShakeUser] = useState(false)
  const [shakePwd, setShakePwd] = useState(false)

  // Credenciales demo (no se muestran en UI)
  const VALID_USER = 'emmanuel'
  const VALID_PWD  = '12345'

  const onSubmit = async (data: FormData) => {
    clearErrors()
    // Validaciones discretas (sin revelar credenciales correctas)
    const badUser = data.username.trim() !== VALID_USER
    const badPwd  = data.password !== VALID_PWD

    if (badUser) {
      setError('username', { type: 'manual', message: 'Usuario incorrecto' })
      setShakeUser(true); setTimeout(() => setShakeUser(false), 450)
    }
    if (badPwd) {
      setError('password', { type: 'manual', message: 'Contraseña incorrecta' })
      setShakePwd(true); setTimeout(() => setShakePwd(false), 450)
    }
    if (badUser || badPwd) return

    // Sesión local de la app (8h)
    dispatch(setCredentials({ token: 'app-session', expiresAt: Date.now() + 8 * 60 * 60 * 1000 }))
    const from = (location.state as any)?.from?.pathname || '/'
    navigate(from, { replace: true })
  }

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Fondo base */}
      <div
        className="absolute inset-0 -z-30 bg-center bg-cover"
        style={{ backgroundImage: `url(${bgLogin})` }}
      />
      {/* Velo rojo dinámico */}
      <div className="absolute inset-0 -z-20 bg-[radial-gradient(1200px_600px_at_20%_-10%,rgba(220,38,38,.25),transparent),radial-gradient(900px_600px_at_80%_110%,rgba(244,63,94,.25),transparent)]" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/70 via-black/65 to-black/85" />

      {/* Orbes/luces animadas */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-[36rem] w-[36rem] rounded-full bg-red-600/20 blur-3xl animate-[float_8s_ease-in-out_infinite]" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-[28rem] w-[28rem] rounded-full bg-rose-500/20 blur-3xl animate-[float2_10s_ease-in-out_infinite]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,.05),transparent_60%)]" />

      {/* Marca / título */}
      <header className="absolute top-6 left-0 right-0 flex items-center justify-center">
        <div className="inline-flex items-center gap-3 px-4 py-2 rounded-2xl border border-red-500/30 bg-red-500/10 backdrop-blur-sm shadow-[0_0_60px_rgba(239,68,68,.25)]">
          <Flame className="text-red-400 drop-shadow-[0_0_12px_rgba(239,68,68,.6)] animate-pulse" size={18} />
          <span className="tracking-widest font-semibold text-sm text-white/90">
            PUNTO<span className="text-red-400">RED</span>
          </span>
        </div>
      </header>

      {/* Card central */}
      <div className="grid min-h-screen place-items-center px-4">
        <div className="relative w-full max-w-md">
          {/* Glow */}
          <div className="absolute -inset-1 rounded-3xl bg-gradient-to-br from-red-500/30 via-rose-500/20 to-red-700/20 blur-2xl" />
          <div className="relative card rounded-3xl overflow-hidden border border-white/10">
            {/* Cinta superior */}
            <div className="h-1 w-full bg-gradient-to-r from-red-600 via-rose-500 to-red-600 animate-[shimmer_3.5s_linear_infinite]" />
            <div className="p-6 md:p-8">
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-2">
                Bienvenido a <span className="text-red-400 drop-shadow-[0_0_12px_rgba(239,68,68,.35)]">PuntoRED</span>
              </h1>
              <p className="text-white/60 text-sm mb-6">
                El poder de tus transacciones, en un solo lugar.
              </p>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {/* Usuario */}
                <div className={`group ${shakeUser ? 'animate-[shake_.45s_ease]' : ''}`}>
                  <label className="label">Usuario</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40">
                      <User2 size={18} />
                    </span>
                    <input
                      className="input w-full pl-10"
                      placeholder="tu usuario"
                      autoComplete="username"
                      {...register('username', { required: 'Campo requerido' })}
                    />
                  </div>
                  {errors.username && (
                    <p className="text-xs text-rose-400 mt-1">{errors.username.message}</p>
                  )}
                </div>

                {/* Contraseña */}
                <div className={`group ${shakePwd ? 'animate-[shake_.45s_ease]' : ''}`}>
                  <label className="label">Contraseña</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40">
                      <Lock size={18} />
                    </span>
                    <input
                      className="input w-full pl-10 pr-12"
                      type={showPwd ? 'text' : 'password'}
                      placeholder="•••••••"
                      autoComplete="current-password"
                      {...register('password', { required: 'Campo requerido' })}
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white/90 transition"
                      onClick={() => setShowPwd(s => !s)}
                      aria-label={showPwd ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                      {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-xs text-rose-400 mt-1">{errors.password.message}</p>
                  )}
                </div>

                {/* Botón Entrar */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="relative w-full overflow-hidden rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-red-600 text-white font-semibold py-3
                             shadow-[0_0_30px_rgba(239,68,68,.35)] transition-transform active:scale-[.98] disabled:opacity-60"
                >
                  <span className="relative z-10">
                    {isSubmitting ? 'Entrando…' : 'Entrar'}
                  </span>
                  {/* brillo animado */}
                  <span className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-20%,rgba(255,255,255,.25),transparent_60%)] animate-[pulseGlow_3s_ease-in-out_infinite]" />
                </button>

                {/* Tips de seguridad (ligeros) */}
                <p className="text-[11px] text-white/40 text-center pt-1">
                  Usa claves del usuario registrado
                </p>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Keyframes locales (Tailwind + arbitrary) */}
      <style>
        {`
        @keyframes shimmer {
          0% { transform: translateX(-50%); }
          100% { transform: translateX(50%); }
        }
        @keyframes float {
          0%,100% { transform: translateY(0px) translateX(0px); }
          50%     { transform: translateY(18px) translateX(8px); }
        }
        @keyframes float2 {
          0%,100% { transform: translateY(0px) translateX(0px); }
          50%     { transform: translateY(-14px) translateX(-10px); }
        }
        @keyframes pulseGlow {
          0%,100% { opacity:.45 }
          50% { opacity:.8 }
        }
        @keyframes shake {
          0%,100% { transform: translateX(0); }
          25% { transform: translateX(-6px); }
          50% { transform: translateX(6px); }
          75% { transform: translateX(-3px); }
        }
        `}
      </style>
    </div>
  )
}
