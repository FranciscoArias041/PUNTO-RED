// src/pages/About_Me.tsx
import { useEffect, useRef, useState } from 'react'
import bg from '@/assets/custom-bg/bg_floor_arcs.png'
import { Sparkles, Rocket, Code2, BadgeCheck, Download, Github, Flame } from 'lucide-react'

/** Canvas súper ligero de fuegos artificiales (sin dependencias) */
function FireworksCanvas({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  const animRef = useRef<number | null>(null)
  const runningRef = useRef(false)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let dpr = Math.max(1, window.devicePixelRatio || 1)
    runningRef.current = false

    // Partículas
    const particles: Array<{x:number;y:number;vx:number;vy:number;life:number;color:string}> = []

    function sizedClear() {
      ctx.setTransform(1,0,0,1,0,0)
      ctx.clearRect(0,0,canvas.width,canvas.height)
      ctx.setTransform(dpr,0,0,dpr,0,0)
    }

    // Ajuste de tamaño usando ResizeObserver (evita width/height en 0)
    const parent = canvas.parentElement || document.body
    const ro = new ResizeObserver(entries => {
      const cr = entries[0]?.contentRect
      if (!cr) return
      canvas.width  = Math.max(1, Math.floor(cr.width  * dpr))
      canvas.height = Math.max(1, Math.floor(cr.height * dpr))
      sizedClear()
    })
    ro.observe(parent)

    function burst(x:number, y:number) {
      const n = 40 + Math.floor(Math.random() * 30)
      for (let i=0; i<n; i++){
        const a = Math.random() * Math.PI * 2
        const v = 1.5 + Math.random() * 2.2
        particles.push({
          x, y,
          vx: Math.cos(a)*v,
          vy: Math.sin(a)*v,
          life: 60 + Math.random()*30,
          color: ['#fca5a5','#fb7185','#ef4444','#e11d48','#f59e0b'][Math.floor(Math.random()*5)]
        })
      }
    }

    function tick() {
      if (!runningRef.current) return
      // “haze” para estelas
      ctx.fillStyle = 'rgba(11,11,15,0.18)'
      ctx.fillRect(0,0,canvas.width,canvas.height)

      for (let i=particles.length-1; i>=0; i--){
        const p = particles[i]
        p.x += p.vx
        p.y += p.vy
        p.vy += 0.03 // gravedad
        p.life -= 1

        ctx.beginPath()
        ctx.arc(p.x, p.y, 1.8, 0, Math.PI*2)
        ctx.fillStyle = p.color
        ;(ctx as any).shadowColor = p.color
        ;(ctx as any).shadowBlur = 12
        ctx.fill()

        if (p.life <= 0) particles.splice(i,1)
      }
      animRef.current = requestAnimationFrame(tick)
    }

    // Detonaciones aleatorias
    let randomTimer: number | null = null
    function randomLoop() {
      if (!runningRef.current) return
      const rect = canvas.getBoundingClientRect()
      burst(
        Math.random() * rect.width,
        Math.random() * (rect.height * 0.7) + rect.height * 0.15
      )
      randomTimer = window.setTimeout(randomLoop, 900 + Math.random()*1200)
    }

    // Listeners globales (no bloquean la UI del card)
    const onClick = (e: MouseEvent) => {
      if (!runningRef.current) return
      const rect = canvas.getBoundingClientRect()
      burst(e.clientX - rect.left, e.clientY - rect.top)
    }
    const onKey = (e: KeyboardEvent) => {
      if (!runningRef.current) return
      if (e.key.toLowerCase() === 'f') {
        const rect = canvas.getBoundingClientRect()
        burst(Math.random()*rect.width, Math.random()*rect.height*0.8)
      }
    }

    if (active) {
      runningRef.current = true
      sizedClear()
      // Arranque suave
      requestAnimationFrame(() => {
        // “hello flare”
        const rect = canvas.getBoundingClientRect()
        burst(rect.width * 0.5, rect.height * 0.4)
        burst(rect.width * 0.7, rect.height * 0.6)
        animRef.current = requestAnimationFrame(tick)
        randomLoop()
      })
      window.addEventListener('click', onClick)
      window.addEventListener('keydown', onKey)
    }

    return () => {
      runningRef.current = false
      if (animRef.current) cancelAnimationFrame(animRef.current)
      if (randomTimer) window.clearTimeout(randomTimer)
      window.removeEventListener('click', onClick)
      window.removeEventListener('keydown', onKey)
      ro.disconnect()
      // Limpia cuando se apaga
      ctx.setTransform(1,0,0,1,0,0)
      ctx.clearRect(0,0,canvas.width,canvas.height)
    }
  }, [active])

  return (
    <div className="absolute inset-0 -z-10 pointer-events-none">
      <canvas ref={ref} className="w-full h-full" />
    </div>
  )
}

export default function About_Me() {
  const [fx, setFx] = useState(true)

  const skills = [
    'React', 'TypeScript', 'Redux Toolkit / RTKQ', 'Vite',
    'Tailwind / CSS', 'PHP (cURL)', 'Node', 'MySQL',
    'Recharts', 'JWT / Auth'
  ]

  const milestones = [
    { title:'Proxy BFF en PHP', text:'Autenticación robusta, cacheo inteligente de tokens, cURL seguro y mapeo de errores legibles para depuración efectiva.' },
    { title:'Search avanzado', text:'Filtros dinámicos por estado y rango de fechas, paginación eficiente, y exportación directa a CSV.' },
    { title:'Cancelación masiva', text:'Pool de concurrencia con confirmación explícita, seguimiento de progreso y resumen de información.' },
    { title:'PDF de comprobante', text:'Generación instantánea con metadatos y layout consistente.' },
    { title:'Dashboard moderno', text:'KPIs, barras apiladas, tendencia por día y presets de rango.' }
  ]

  return (
    <div className="relative">
      {/* Fondo */}
      <div className="absolute inset-0 -z-30 bg-center bg-cover" style={{ backgroundImage:`url(${bg})` }} />
      <div className="absolute inset-0 -z-20 bg-gradient-to-b from-black/40 via-black/35 to-black/60" />

      {/* Fireworks (toggle) */}
      <FireworksCanvas active={fx} />

      <div className="space-y-6">
        {/* HERO */}
        <section className="card relative overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-gradient-to-tr from-rose-600/20 via-fuchsia-500/10 to-red-500/10 blur-2xl" />
          <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
            <div className="relative">
              <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 grid place-items-center shadow-[0_0_50px_rgba(244,63,94,.4)]">
                <Flame size={36} />
              </div>
            </div>
            <div className="flex-1">
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
                Emmanuel — Full-Stack de todo ❤️‍🔥
              </h1>
              <p className="text-white/70 mt-2">
                Soy un apasionado de la tecnología.
                Este proyecto demuestra dominio en React + RTK Query, un BFF en PHP (cURL), manejo de JWT, generación de exportaciones y PDFs, y un enfoque sólido en experiencia de usuario (UX) de alta calidad.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {/* Ajusta el nombre del archivo si tu CV se llama diferente */}
                <a href="/public/CV — Francisco Emmanuel Arias.pdf" className="btn btn-primary flex items-center gap-2" download>
                  <Download size={16}/> Descargar CV
                </a>
                <a
                  href="https://github.com/FranciscoArias041/PUNTO-RED"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn flex items-center gap-2"
                >
                  <Github size={16}/> Repositorio
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* KPIs */}
        <section className="grid md:grid-cols-3 gap-4">
          <div className="card relative overflow-hidden">
            <div className="absolute inset-0 -z-10 bg-gradient-to-br from-red-500/15 to-rose-500/10 blur-2xl" />
            <div className="flex items-center gap-3">
              <Rocket size={20} className="opacity-80"/>
              <div>
                <p className="text-white/60 text-xs">Experiencia demostrada</p>
                <p className="text-xl font-bold">Frontend + BFF + DevUX</p>
              </div>
            </div>
          </div>
          <div className="card relative overflow-hidden">
            <div className="absolute inset-0 -z-10 bg-gradient-to-br from-amber-500/15 to-yellow-500/10 blur-2xl" />
            <div className="flex items-center gap-3">
              <Code2 size={20} className="opacity-80"/>
              <div>
                <p className="text-white/60 text-xs">Stacks dominados</p>
                <p className="text-xl font-bold">React, TS, PHP, SQL</p>
              </div>
            </div>
          </div>
          <div className="card relative overflow-hidden">
            <div className="absolute inset-0 -z-10 bg-gradient-to-br from-emerald-500/15 to-green-500/10 blur-2xl" />
            <div className="flex items-center gap-3">
              <BadgeCheck size={20} className="opacity-80"/>
              <div>
                <p className="text-white/60 text-xs">Calidad entregable</p>
                <p className="text-xl font-bold">Validación + Accesibilidad</p>
              </div>
            </div>
          </div>
        </section>

        {/* SKILLS */}
        <section className="card">
          <h3 className="font-semibold mb-3">Stack y herramientas utilizadas</h3>
          <div className="flex flex-wrap gap-2">
            {skills.map(s => (
              <span key={s} className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-white/10 bg-white/5 text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" /> {s}
              </span>
            ))}
          </div>
        </section>

        {/* MILESTONES / LOGROS del proyecto */}
        <section className="card">
          <h3 className="font-semibold mb-3">Lo más relevante de este proyecto</h3>
          <ul className="space-y-2">
            {milestones.map((m,i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="mt-1 w-2 h-2 rounded-full bg-rose-400 shadow-[0_0_14px_rgba(244,63,94,.8)]" />
                <div>
                  <p className="font-medium">{m.title}</p>
                  <p className="text-white/70 text-sm">{m.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
