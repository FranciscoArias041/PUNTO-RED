// src/utils/date.ts

// --- util interno ---
const pad = (n: number) => String(n).padStart(2, '0')

// Formatea un Date a 'yyyy-MM-dd HH:mm:ss' (lo que pide la API)
export function fmt(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

// Ahora + N horas (con formato API)
export function nowPlus(hours: number) {
  const d = new Date(Date.now() + hours * 3600 * 1000)
  return fmt(d)
}

// PARSEA 'dd/mm/aaaa' a Date (valida días/meses reales)
export function parseDdMmAaaa(s: string): Date | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s.trim())
  if (!m) return null
  const d = parseInt(m[1], 10)
  const mo = parseInt(m[2], 10)
  const y = parseInt(m[3], 10)
  const dt = new Date(y, mo - 1, d, 0, 0, 0, 0)
  // Revalida por si la fecha no existe (ej. 31/02/2025)
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null
  return dt
}

// Convierte 'dd/mm/aaaa' a 'yyyy-MM-dd HH:mm:ss' (por defecto 23:59:00)
export function toApiDateTimeFromDdMmAaaa(s: string, time = '23:59:00'): string {
  const dt = parseDdMmAaaa(s)
  if (!dt) throw new Error('Fecha inválida (usa dd/mm/aaaa)')
  const [hh = '23', mm = '59', ss = '00'] = time.split(':')
  dt.setHours(parseInt(hh, 10), parseInt(mm, 10), parseInt(ss, 10), 0)
  return fmt(dt)
}

// Últimos 30 días: { start:'yyyy-MM-dd 00:00:00', end:'yyyy-MM-dd 23:59:59' }
export function last30DaysRange() {
  const end = new Date()
  const start = new Date(Date.now() - 30 * 24 * 3600 * 1000)
  const f = (dt: Date, endOfDay = false) =>
    `${dt.getFullYear()}-${pad(dt.getMonth()+1)}-${pad(dt.getDate())}${endOfDay ? ' 23:59:59' : ' 00:00:00'}`
  return { start: f(start), end: f(end, true) }
}

// Rango del mes dado (1..12) o del mes actual
export function monthRange(year: number, month1to12: number) {
  const start = new Date(year, month1to12 - 1, 1, 0, 0, 0, 0)
  const end = new Date(year, month1to12, 0, 23, 59, 59, 0) // último día del mes
  const s = `${start.getFullYear()}-${pad(start.getMonth()+1)}-${pad(start.getDate())} 00:00:00`
  const e = `${end.getFullYear()}-${pad(end.getMonth()+1)}-${pad(end.getDate())} 23:59:59`
  return { start: s, end: e }
}
export function thisMonthRange() {
  const now = new Date()
  return monthRange(now.getFullYear(), now.getMonth() + 1)
}
