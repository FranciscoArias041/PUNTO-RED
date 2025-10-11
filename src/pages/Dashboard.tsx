// src/pages/Dashboard.tsx
import { useEffect, useMemo, useState } from 'react'
import bgDash from '@/assets/custom-bg/bg_floor_arcs.png'
import { useSearchPaymentsQuery } from '@/api/paymentsApi'
import { CreditCard, CircleDollarSign, Ban, Timer, RefreshCcw, Flame } from 'lucide-react'
import StatusBarChart from '@/components/charts/StatusBarChart'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts'

// ------------------ Helpers fecha y respuesta ------------------
function toStartOfDay(d: string) { return `${d} 00:00:00` }
function toEndOfDay(d: string)   { return `${d} 23:59:59` }
function todayISO() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth()+1).padStart(2,'0')
  const day = String(d.getDate()).padStart(2,'0')
  return `${y}-${m}-${day}`
}
function addDays(base: string, delta: number) {
  const [y,m,d] = base.split('-').map(Number)
  const dt = new Date(y, m-1, d); dt.setDate(dt.getDate()+delta)
  const yy = dt.getFullYear(), mm = String(dt.getMonth()+1).padStart(2,'0'), dd = String(dt.getDate()).padStart(2,'0')
  return `${yy}-${mm}-${dd}`
}
// Lee total sin importar forma del proxy
function getTotal(res: any): number {
  return res?.data?.page?.totalElements ?? res?.total ?? 0
}
// Extrae items sin forzar forma
function getItems(res: any): any[] {
  return res?.data?.content ?? res?.items ?? []
}
// Formatea 'YYYY-MM-DD HH:mm:ss' → 'YYYY-MM-DD'
function dayFromDateTime(s?: string) {
  if (!s) return null
  const day = s.split(' ')[0]
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null
}

// ------------------ Animación de número ------------------
function AnimatedNumber({ value, duration = 800 }: { value: number; duration?: number }) {
  const [display, setDisplay] = useState(0)
  useEffect(() => {
    let raf = 0
    const start = performance.now()
    const from = display
    const delta = value - from
    const ease = (t: number) => 1 - Math.pow(1 - t, 3)
    const tick = (now: number) => {
      const p = Math.min(1, (now - start)/duration)
      setDisplay(from + delta * ease(p))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return <>{Math.round(display).toLocaleString()}</>
}

// ------------------ KPI con look “neón” ------------------
function KPI({ title, value, Icon, accent }: {
  title: string; value: number; Icon: any; accent: 'blue'|'green'|'red'|'amber'
}) {
  const accentGlow = {
    blue:  'from-cyan-400/25 to-blue-500/10 shadow-[0_0_40px_rgba(6,182,212,.35)]',
    green: 'from-emerald-400/25 to-green-500/10 shadow-[0_0_40px_rgba(16,185,129,.35)]',
    red:   'from-rose-400/25 to-red-500/10 shadow-[0_0_40px_rgba(244,63,94,.35)]',
    amber: 'from-amber-400/25 to-yellow-500/10 shadow-[0_0_40px_rgba(245,158,11,.35)]',
  }[accent]
  return (
    <div className="card relative overflow-hidden group">
      <div className={`absolute inset-0 -z-10 bg-gradient-to-br ${accentGlow} blur-2xl transition-all group-hover:blur-[42px]`} />
      <div className="flex items-center gap-4">
        <div className="p-3 rounded-2xl bg-white/10 border border-white/10 backdrop-blur-sm group-hover:scale-105 transition-transform">
          <Icon size={22} />
        </div>
        <div>
          <h3 className="text-xs tracking-wide text-white/70">{title}</h3>
          <p className="text-3xl font-extrabold drop-shadow-[0_0_8px_rgba(255,255,255,.12)]">
            <AnimatedNumber value={value} />
          </p>
        </div>
      </div>
    </div>
  )
}

// ------------------ Componente principal ------------------
export default function Dashboard() {
  // Rango controlado por “segmented buttons”
  const [rangeKey, setRangeKey] = useState<'7d'|'30d'|'month'|'year'|'custom'>('30d')

  // Rango concreto de fechas
  const today = todayISO()
  const [startDate, setStartDate] = useState(addDays(today, -29))
  const [endDate,   setEndDate]   = useState(today)

  // Para forzar refetch en RTKQ y en la serie de tendencia
  const [bump, setBump] = useState(0)

  // Presets de rango
  function setPreset(days: number) {
    const end = todayISO()
    const start = addDays(end, -(days - 1))
    setStartDate(start); setEndDate(end)
  }
  function setThisMonth() {
    const now = new Date()
    const start = new Date(now.getFullYear(), now.getMonth(), 1)
    const end   = new Date(now.getFullYear(), now.getMonth()+1, 0)
    const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
    setStartDate(iso(start)); setEndDate(iso(end))
  }
  function setThisYear() {
    const y = new Date().getFullYear()
    setStartDate(`${y}-01-01`); setEndDate(`${y}-12-31`)
  }

  // Al cambiar el “segmented”, aplicamos preset
  useEffect(() => {
    if (rangeKey === '7d') setPreset(7)
    else if (rangeKey === '30d') setPreset(30)
    else if (rangeKey === 'month') setThisMonth()
    else if (rangeKey === 'year') setThisYear()
  }, [rangeKey])

  // Si el usuario edita fechas manualmente → modo “custom”
  function onChangeStart(v: string) { setStartDate(v); setRangeKey('custom') }
  function onChangeEnd(v: string)   { setEndDate(v);   setRangeKey('custom') }

  // Totales por estado (reglas del proveedor):
  // 02 (Pagado) → rango de pago; 01/03/04 → rango de creación.
  const createdQ  = useSearchPaymentsQuery(
    { status: '01', startCreationDate: toStartOfDay(startDate), endCreationDate: toEndOfDay(endDate), page: 0, paginate: 10, bump },
    { skip: !startDate || !endDate }
  )
  const paidQ     = useSearchPaymentsQuery(
    { status: '02', startPaymentDate:  toStartOfDay(startDate), endPaymentDate:  toEndOfDay(endDate), page: 0, paginate: 10, bump },
    { skip: !startDate || !endDate }
  )
  const canceledQ = useSearchPaymentsQuery(
    { status: '03', startCreationDate: toStartOfDay(startDate), endCreationDate: toEndOfDay(endDate), page: 0, paginate: 10, bump },
    { skip: !startDate || !endDate }
  )
  const expiredQ  = useSearchPaymentsQuery(
    { status: '04', startCreationDate: toStartOfDay(startDate), endCreationDate: toEndOfDay(endDate), page: 0, paginate: 10, bump },
    { skip: !startDate || !endDate }
  )

  const KPIs = useMemo(() => ({
    created:  getTotal(createdQ.data),
    paid:     getTotal(paidQ.data),
    canceled: getTotal(canceledQ.data),
    expired:  getTotal(expiredQ.data),
  }), [createdQ.data, paidQ.data, canceledQ.data, expiredQ.data])

  const isLoadingAny = createdQ.isFetching || paidQ.isFetching || canceledQ.isFetching || expiredQ.isFetching
  const anyError = createdQ.error || paidQ.error || canceledQ.error || expiredQ.error

  // ------------------ TENDENCIA DE PAGOS (02) POR DÍA ------------------
  type TrendPoint = { day: string; paid: number }
  const [trend, setTrend] = useState<TrendPoint[]>([])
  const [trendLoading, setTrendLoading] = useState(false)
  const [trendErr, setTrendErr] = useState<string | null>(null)

  async function loadPaidTrend() {
    setTrendLoading(true); setTrendErr(null)
    try {
      const body = {
        status: '02',
        startPaymentDate: toStartOfDay(startDate),
        endPaymentDate: toEndOfDay(endDate),
        page: 0,
        paginate: 100, // 10/50/100 válidos, pedimos el máximo
      }
      const API_BASE = (import.meta.env.VITE_PHP_API_BASE || '/api/endpoints')

      const first = await fetch(`${API_BASE}/proxy_search_payments.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const j1 = await first.json()
      const pageInfo = j1?.data?.page
      const items1 = getItems(j1)
      let all: any[] = items1.slice()
      const totalPages = Math.max(1, pageInfo?.totalPages ?? 1)

      for (let p = 1; p < totalPages; p++) {
        const r = await fetch(`${API_BASE}/proxy_search_payments.php`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...body, page: p }),
        })
        const jr = await r.json()
        all = all.concat(getItems(jr))
      }

      const map = new Map<string, number>()
      for (const it of all) {
        const day = dayFromDateTime(it?.paymentDate)
        if (!day) continue
        map.set(day, (map.get(day) ?? 0) + 1)
      }

      const out: TrendPoint[] = []
      let d = startDate
      while (true) {
        out.push({ day: d, paid: map.get(d) ?? 0 })
        if (d === endDate) break
        d = addDays(d, +1)
      }
      setTrend(out)
    } catch {
      setTrendErr('No se pudo cargar la tendencia de pagos.')
    } finally {
      setTrendLoading(false)
    }
  }

  useEffect(() => { if (startDate && endDate) loadPaidTrend() }, [startDate, endDate, bump])

  return (
    <div className="relative">
      {/* Fondo */}
      <div className="absolute inset-0 -z-30 bg-center bg-cover" style={{ backgroundImage: `url(${bgDash})` }} />
      <div className="absolute inset-0 -z-20 bg-gradient-to-b from-black/30 via-black/25 to-black/55" />

      <div className="space-y-4">
        {/* Controles de rango */}
        <div className="card relative overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-fuchsia-500/20 to-indigo-500/10 blur-2xl" />
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label">Desde</label>
              <input
                type="date"
                className="input"
                value={startDate}
                max={endDate}
                onChange={e => onChangeStart(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Hasta</label>
              <input
                type="date"
                className="input"
                value={endDate}
                min={startDate}
                onChange={e => onChangeEnd(e.target.value)}
              />
            </div>

            {/* Botonera épica (segmented) */}
            <div className="segmented">
              <button
                type="button"
                className="btn-seg"
                data-color="emerald"
                data-active={rangeKey === '7d'}
                onClick={() => setRangeKey('7d')}
                aria-pressed={rangeKey === '7d'}
              >
                <span className="dot" /> Últimos 7
              </button>

              <button
                type="button"
                className="btn-seg"
                data-color="sky"
                data-active={rangeKey === '30d'}
                onClick={() => setRangeKey('30d')}
                aria-pressed={rangeKey === '30d'}
              >
                <span className="dot" /> Últimos 30
              </button>

              <button
                type="button"
                className="btn-seg"
                data-color="violet"
                data-active={rangeKey === 'month'}
                onClick={() => setRangeKey('month')}
                aria-pressed={rangeKey === 'month'}
              >
                <span className="dot" /> Este mes
              </button>

              <button
                type="button"
                className="btn-seg"
                data-color="amber"
                data-active={rangeKey === 'year'}
                onClick={() => setRangeKey('year')}
                aria-pressed={rangeKey === 'year'}
              >
                <span className="dot" /> Este año
              </button>
            </div>

            <button
              type="button"
              className="btn btn-primary ml-auto"
              onClick={() => setBump(b => b + 1)}
              title="Refrescar datos"
            >
              <RefreshCcw size={16} className="mr-2" /> Refrescar
            </button>
          </div>

          {isLoadingAny && (
            <div className="mt-2 text-white/60 text-sm">Cargando KPIs…</div>
          )}
          {anyError && (
            <div className="mt-2 text-amber-300 text-sm">
              No se pudieron obtener algunos datos. Recuerda: <b>Pagadas (02)</b> usan <b>rango de pago</b>; las demás, <b>rango de creación</b>.
            </div>
          )}
        </div>

        {/* KPIs épicos */}
        <div className="grid md:grid-cols-4 gap-4">
          <KPI title="Pendientes por saldar"    value={KPIs.created}  Icon={CreditCard}       accent="blue" />
          <KPI title="Pagadas"    value={KPIs.paid}     Icon={CircleDollarSign} accent="green" />
          <KPI title="Canceladas" value={KPIs.canceled} Icon={Ban}              accent="red" />
          <KPI title="Vencidas"   value={KPIs.expired}  Icon={Timer}            accent="amber" />
        </div>

        {/* Distribución por estado */}
        <div className="card relative overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-cyan-500/20 to-emerald-500/10 blur-2xl" />
          <h3 className="font-semibold mb-3">Distribución por estado</h3>
          <StatusBarChart
            created={KPIs.created}
            paid={KPIs.paid}
            canceled={KPIs.canceled}
            expired={KPIs.expired}
          />
          <p className="text-xs text-white/50 mt-3">
            Rango: {startDate} → {endDate}. “Pagadas” considera fecha de pago; el resto, fecha de creación (regla del proveedor).
          </p>
        </div>

        {/* Tendencia de pagos (por fecha de pago) */}
        <div className="card relative overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-rose-500/20 to-purple-500/10 blur-2xl" />
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold flex items-center gap-2">
              <Flame size={18} className="opacity-80" /> Tendencia de pagos (02) por día
            </h3>
            <span className="text-xs text-white/60">
              {trendLoading ? 'Cargando serie…' : `Días: ${trend.length}`}
            </span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend}>
                <defs>
                  <linearGradient id="gradPaid" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#34d399" stopOpacity={0.9}/>
                    <stop offset="95%" stopColor="#34d399" stopOpacity={0.05}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.08)" />
                <XAxis dataKey="day" tick={{ fill: 'rgba(255,255,255,.65)', fontSize: 12 }} />
                <YAxis tick={{ fill: 'rgba(255,255,255,.65)', fontSize: 12 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ background: 'rgba(24,24,27,.95)', border:'1px solid rgba(255,255,255,.1)', borderRadius: '10px', color:'#fff' }}
                  labelStyle={{ color: 'rgba(255,255,255,.8)' }}
                  formatter={(v: any) => [v, 'Pagos']}
                />
                <Area
                  type="monotone"
                  dataKey="paid"
                  stroke="#34d399"
                  fill="url(#gradPaid)"
                  strokeWidth={2}
                  isAnimationActive={true}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {trendErr && <div className="text-amber-300 text-sm mt-2">{trendErr}</div>}
          <p className="text-xs text-white/50 mt-3">
            Serie construida con <code>paymentDate</code> de cada item devuelto por <code>/payment/search</code> (estado 02).
          </p>
        </div>
      </div>
    </div>
  )
}
