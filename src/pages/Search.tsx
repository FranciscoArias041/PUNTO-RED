// src/features/payments/Search.tsx
import { useMemo, useState, useEffect } from 'react'
import bgSearch from '@/assets/custom-bg/bg_laser_line.png'
import {
  useSearchPaymentsQuery,
  useGetPaymentQuery,
  useCancelPaymentMutation,
  type GetPaymentResponse,
} from '@/api/paymentsApi'
import { downloadReceiptPDF } from '@/utils/pdf'
import { exportToCSV } from '@/utils/exporters'

type ServerStatus = '' | '01' | '02' | '03' | '04'
type FormFilters = {
  status: ServerStatus
  // backend
  startCreationDate?: string
  endCreationDate?: string
  startPaymentDate?: string
  endPaymentDate?: string
  // client-side
  q?: string
  minAmount?: string
  maxAmount?: string
}

const PAGE_SIZE = 10
const canCancel = (s?: string) => s === '01'

function toStartOfDay(d: string) { return `${d} 00:00:00` }
function toEndOfDay(d: string)   { return `${d} 23:59:59` }
function isFilled(v?: string)    { return !!(v && v.trim().length > 0) }

function StatusBadge({ s }: { s?: string }) {
  const { label, cls } = useMemo(() => {
    switch (s) {
      case '02': return { label: '02 · Pagado',    cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' }
      case '03': return { label: '03 · Cancelado', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40' }
      case '01': return { label: '01 · Pendiente', cls: 'bg-slate-500/20 text-slate-300 border-slate-500/40' }
      case '04': return { label: '04 · Vencido',   cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' }
      default:   return { label: s ?? '—',         cls: 'bg-white/10 text-white/80 border-white/20' }
    }
  }, [s])
  return <span className={`inline-flex items-center gap-1 border rounded px-2 py-0.5 text-xs ${cls}`}>{label}</span>
}

function adaptItem(r: any): GetPaymentResponse {
  return {
    reference: r.reference ?? r.ref ?? '',
    paymentId: String(r.paymentId ?? r.pid ?? ''),
    amount: Number(r.amount ?? 0),
    description: r.description ?? '',
    dueDate: r.dueDate ?? '',
    status: r.status,
    authorizationNumber: r.authorizationNumber,
    paymentDate: r.paymentDate,
  }
}

async function runBatched<T>(
  items: T[],
  batchSize: number,
  worker: (item: T) => Promise<void>,
  onProgress?: (done: number, total: number) => void
) {
  let idx = 0, done = 0
  const total = items.length
  async function next(): Promise<void> {
    const i = idx++
    if (i >= total) return
    try { await worker(items[i]) } finally {
      done++; onProgress?.(done, total); await next()
    }
  }
  await Promise.all(Array(Math.min(batchSize, total)).fill(0).map(next))
}

export default function Search() {
  // ---------- Form ----------
  const [form, setForm] = useState<FormFilters>({
    status: '',
    q: '',
    minAmount: '',
    maxAmount: '',
    startCreationDate: '',
    endCreationDate: '',
    startPaymentDate: '',
    endPaymentDate: '',
  })

  // mantiene fechas al cambiar status + “espejo” entre pares
  function onChangeStatus(next: ServerStatus) {
    setForm(f => {
      const patch: FormFilters = { ...f, status: next }
      if (next === '02') {
        if (!isFilled(f.startPaymentDate) && isFilled(f.startCreationDate)) patch.startPaymentDate = f.startCreationDate
        if (!isFilled(f.endPaymentDate)   && isFilled(f.endCreationDate))   patch.endPaymentDate   = f.endCreationDate
      } else {
        if (!isFilled(f.startCreationDate) && isFilled(f.startPaymentDate)) patch.startCreationDate = f.startPaymentDate
        if (!isFilled(f.endCreationDate)   && isFilled(f.endPaymentDate))   patch.endCreationDate   = f.endPaymentDate
      }
      return patch
    })
  }

  // ---------- Criteria sent to server ----------
  const [criteria, setCriteria] = useState<{
    status: ServerStatus
    page: number
    paginate: number
    startCreationDate?: string
    endCreationDate?: string
    startPaymentDate?: string
    endPaymentDate?: string
    bump?: number
  }>({
    status: '',
    page: 0,
    paginate: PAGE_SIZE,
    bump: 0,
  })
  const [bump, setBump] = useState(0)

  const { data: raw, isFetching, error, refetch } = useSearchPaymentsQuery(
    { ...(criteria as any), bump },
    { skip: !criteria.status, refetchOnFocus: true, refetchOnReconnect: true, refetchOnMountOrArgChange: true }
  )

  // ---------- Normalize server payload ----------
  const contentRaw: any[] = raw?.data?.content ?? raw?.items ?? []
  const serverPage = raw?.data?.page ?? null
  const pageSize = serverPage?.size ?? raw?.size ?? criteria.paginate
  const pageNum  = serverPage?.number ?? raw?.page ?? criteria.page
  const totalElements = serverPage?.totalElements ?? raw?.total ?? 0
  const pageCount = Math.max(1, Math.ceil(totalElements / (pageSize || PAGE_SIZE)))
  const canPrev = pageNum > 0
  const canNext = (pageNum + 1) * (pageSize || PAGE_SIZE) < totalElements

  // ---------- Client-side filters ----------
  const rows: GetPaymentResponse[] = useMemo(() => {
    const items = contentRaw.map(adaptItem)
    const q = (form.q ?? '').trim().toLowerCase()
    let out = !q ? items : items.filter(r =>
      r.reference.toLowerCase().includes(q) || (r.description ?? '').toLowerCase().includes(q)
    )
    const min = isFilled(form.minAmount) ? Number(form.minAmount) : null
    const max = isFilled(form.maxAmount) ? Number(form.maxAmount) : null
    if (min != null) out = out.filter(r => r.amount >= min)
    if (max != null) out = out.filter(r => r.amount <= max)
    return out
  }, [contentRaw, form.q, form.minAmount, form.maxAmount])

  // map ref -> status (para selección cancelable)
  const refStatus: Record<string, string> = useMemo(
    () => Object.fromEntries(rows.map(r => [r.reference, r.status] as const)),
    [rows]
  )

  // ---------- Detail ----------
  const [detailKey, setDetailKey] = useState<{ reference: string; paymentId: string } | null>(null)
  const { data: detail, refetch: refetchDetail } = useGetPaymentQuery(
    detailKey ? { reference: detailKey.reference, paymentId: detailKey.paymentId } : ({} as any),
    { skip: !detailKey }
  )

  // ---------- Cancel ----------
  const [cancelPayment, { isLoading: isCanceling }] = useCancelPaymentMutation()
  const [confirm, setConfirm] = useState<{ open: boolean; refs: string[] }>({ open: false, refs: [] })
  const [cancelReason, setCancelReason] = useState<string>('')

  function askCancelSingle(reference: string, status?: string) {
    if (!canCancel(status)) return // seguridad UI
    setConfirm({ open: true, refs: [reference] })
    setCancelReason('')
  }

  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const selectedRefs   = useMemo(() => Object.entries(selected).filter(([, v]) => v).map(([k]) => k), [selected])
  const selectedCancel = useMemo(() => selectedRefs.filter(ref => canCancel(refStatus[ref])), [selectedRefs, refStatus])

  const [bulkProgress, setBulkProgress] = useState<{ running: boolean; done: number; total: number }>({ running: false, done: 0, total: 0 })
  const [bulkSummary, setBulkSummary]   = useState<{ ok: string[]; failed: { ref: string; error: any }[] } | null>(null)

  function toggleRow(ref: string, checked: boolean) {
    setSelected(prev => ({ ...prev, [ref]: checked }))
  }
  function toggleAllDisplayed(checked: boolean) {
    const patch: Record<string, boolean> = {}
    rows.forEach(r => { patch[r.reference] = checked })
    setSelected(prev => ({ ...prev, ...patch }))
  }

  // ---------- Errors ----------
  const [formError, setFormError] = useState<string | null>(null)
  const lastProxyError = (() => {
    const d = (error as any)?.data
    if (!d) return null
    const stage = d.stage ?? d.error ?? ''
    const status = d.status ?? ''
    const msg = d.raw?.responseMessage ?? d.message ?? ''
    const hint = d.raw?.data?.errors?.dateRange ? ' Debes enviar un rango de fechas completo (creación o pago).' : ''
    return `Error del servidor: stage=${stage} status=${status}${msg ? ` · ${msg}` : ''}${hint}`
  })()

  // ---------- Submit search ----------
  function submitSearch(e?: React.FormEvent) {
    if (e) e.preventDefault()
    setFormError(null)

    const { status, startCreationDate, endCreationDate, startPaymentDate, endPaymentDate } = form
    if (!status) { setFormError('Selecciona un estado.'); return }

    const needsPaymentRange = status === '02'
    const hasCreationRange = isFilled(startCreationDate) && isFilled(endCreationDate)
    const hasPaymentRange  = isFilled(startPaymentDate)  && isFilled(endPaymentDate)

    if (needsPaymentRange && !hasPaymentRange) {
      setFormError('Para estado 02 (Pagado), indica rango de PAGO (desde y hasta).')
      return
    }
    if (!needsPaymentRange && !hasCreationRange) {
      setFormError('Para estados distintos de 02, indica rango de CREACIÓN (desde y hasta).')
      return
    }

    const next = { status, page: 0, paginate: PAGE_SIZE } as typeof criteria
    if (hasCreationRange) { next.startCreationDate = toStartOfDay(startCreationDate!); next.endCreationDate = toEndOfDay(endCreationDate!) }
    if (hasPaymentRange)  { next.startPaymentDate  = toStartOfDay(startPaymentDate!);  next.endPaymentDate = toEndOfDay(endPaymentDate!) }

    setCriteria(next)
    setBump(b => b + 1)
  }

  function resetSearch() {
    setForm({
      status: form.status,   // no limpies el status al resetear campos
      q: '',
      minAmount: '',
      maxAmount: '',
      startCreationDate: '',
      endCreationDate: '',
      startPaymentDate: '',
      endPaymentDate: '',
    })
    setCriteria(c => ({ status: c.status, page: 0, paginate: PAGE_SIZE, bump: (c.bump ?? 0) + 1 }))
    setDetailKey(null)
    setSelected({})
    setFormError(null)
    setBulkSummary(null)
  }

  useEffect(() => { if (criteria.status) refetch() }, [criteria.page]) // eslint-disable-line

  // ---------- Confirm cancel ----------
  async function confirmCancel() {
    const refs = confirm.refs
    if (!refs.length) return

    // single
    if (refs.length === 1) {
      const ref = refs[0]
      if (!canCancel(refStatus[ref])) return
      try {
        await cancelPayment({ reference: ref, updateDescription: cancelReason } as any).unwrap()
        setConfirm({ open: false, refs: [] })
        refetch()
        if (detailKey?.reference === ref) refetchDetail()
      } catch (e) { console.error(e) }
      return
    }

    // bulk
    const valid = refs.filter(r => canCancel(refStatus[r]))
    setConfirm({ open: false, refs: [] })
    setBulkSummary(null)
    setBulkProgress({ running: true, done: 0, total: valid.length })

    const ok: string[] = []
    const failed: { ref: string; error: any }[] = []

    await runBatched(valid, 3, async (ref) => {
      try {
        await cancelPayment({ reference: ref, updateDescription: cancelReason } as any).unwrap()
        ok.push(ref)
      } catch (err: any) {
        failed.push({ ref, error: err?.data ?? err?.error ?? err })
      }
    }, (done, total) => setBulkProgress({ running: true, done, total }))

    setBulkProgress({ running: false, done: valid.length, total: valid.length })
    setBulkSummary({ ok, failed })
    refetch()
    if (detailKey && ok.includes(detailKey.reference)) refetchDetail()
    if (ok.length) {
      setSelected(prev => { const copy = { ...prev }; ok.forEach(r => { delete copy[r] }); return copy })
    }
  }

  // ---------- Export ----------
  function exportCSV() {
    const flat = rows.map(r => ({
      reference: r.reference,
      paymentId: r.paymentId,
      amount: r.amount,
      description: r.description,
      dueDate: r.dueDate,
      status: r.status,
      authorizationNumber: r.authorizationNumber ?? '',
      paymentDate: r.paymentDate ?? '',
    }))
    exportToCSV(flat, `referencias_pagina_${pageNum + 1}.csv`)
  }

  return (
    <div className="relative">
      <div className="absolute inset-0 -z-30 bg-center bg-cover" style={{ backgroundImage: `url(${bgSearch})` }} />
      <div className="absolute inset-0 -z-20 bg-gradient-to-b from-black/30 via-black/25 to-black/55" />

      <div className="space-y-4">
        {/* Filtros */}
        <form onSubmit={submitSearch} className="card">
          <h3 className="font-semibold mb-3">Buscar referencias</h3>

          <div className="grid md:grid-cols-4 gap-3">
            <div>
              <label className="label">Estado *</label>
              <select
                className="input w-full"
                value={form.status}
                onChange={e => onChangeStatus(e.target.value as ServerStatus)}
              >
                <option value="">Selecciona...</option>
                <option value="01">01 · Pendiente</option>
                <option value="02">02 · Pagado</option>
                <option value="03">03 · Cancelado</option>
                <option value="04">04 · Vencido</option>
              </select>
            </div>

            <div>
              <label className="label">Buscar (ref/descr)</label>
              <input
                className="input w-full"
                placeholder="REF o descripción (local)"
                value={form.q}
                onChange={e => setForm(f => ({ ...f, q: e.target.value }))}
              />
            </div>

            <div>
              <label className="label">Monto mín. (local)</label>
              <input
                type="number"
                className="input w-full"
                min="0" step="0.01" inputMode="decimal"
                value={form.minAmount}
                onChange={e => setForm(f => ({ ...f, minAmount: e.target.value }))}
              />
            </div>

            <div>
              <label className="label">Monto máx. (local)</label>
              <input
                type="number"
                className="input w-full"
                min="0" step="0.01" inputMode="decimal"
                value={form.maxAmount}
                onChange={e => setForm(f => ({ ...f, maxAmount: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid md:grid-cols-4 gap-3 mt-3">
            {form.status !== '02' && (
              <>
                <div>
                  <label className="label">Creación desde *</label>
                  <input
                    type="date"
                    className="input w-full"
                    value={form.startCreationDate}
                    onChange={e => setForm(f => ({ ...f, startCreationDate: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="label">Creación hasta *</label>
                  <input
                    type="date"
                    className="input w-full"
                    value={form.endCreationDate}
                    onChange={e => setForm(f => ({ ...f, endCreationDate: e.target.value }))}
                  />
                </div>
              </>
            )}

            {form.status === '02' && (
              <>
                <div>
                  <label className="label">Pago desde *</label>
                  <input
                    type="date"
                    className="input w-full"
                    value={form.startPaymentDate}
                    onChange={e => setForm(f => ({ ...f, startPaymentDate: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="label">Pago hasta *</label>
                  <input
                    type="date"
                    className="input w-full"
                    value={form.endPaymentDate}
                    onChange={e => setForm(f => ({ ...f, endPaymentDate: e.target.value }))}
                  />
                </div>
              </>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="submit" className="btn btn-primary" disabled={isFetching}>
              {isFetching ? 'Buscando…' : 'Buscar'}
            </button>
            <button type="button" className="btn" onClick={resetSearch} disabled={isFetching}>
              Limpiar
            </button>

            <div className="ml-auto flex gap-2">
              <button type="button" className="btn" onClick={exportCSV} disabled={!rows.length}>
                Exportar CSV
              </button>
            </div>
          </div>

          {formError && <div className="mt-2 text-sm text-red-400">{formError}</div>}
          {lastProxyError && <div className="mt-2 text-sm text-amber-300">{lastProxyError}</div>}
        </form>

        {/* Resultados */}
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">Resultados</h3>
            <div className="text-sm text-white/60">
              {criteria.status ? `Total: ${totalElements} · Página ${pageNum + 1} de ${pageCount}` : 'Selecciona filtros y pulsa Buscar'}
            </div>
          </div>

          {!criteria.status && <div className="text-white/60 text-sm">Selecciona un estado y rango válido para buscar.</div>}
          {isFetching && criteria.status && <div className="text-white/60 text-sm">Cargando…</div>}
          {!isFetching && criteria.status && rows.length === 0 && <div className="text-white/60 text-sm">Sin resultados para esta página.</div>}

          {criteria.status && rows.length > 0 && (
            <div className="mb-2 flex items-center gap-2">
              <button
                className="btn btn-red glow"
                onClick={() => setConfirm({ open: true, refs: selectedCancel })}
                disabled={selectedCancel.length === 0 || isCanceling}
                title={selectedCancel.length === 0 ? 'Selecciona referencias en estado 01' : ''}
              >
                Cancelar seleccionados ({selectedCancel.length})
              </button>

              <button className="btn" onClick={() => refetch()} disabled={isFetching}>
                Refrescar
              </button>

              {bulkProgress.running && (
                <span className="text-sm text-white/70">Cancelando… {bulkProgress.done}/{bulkProgress.total}</span>
              )}
              {bulkSummary && !bulkProgress.running && (
                <span className="text-sm">
                  <span className="text-emerald-300">{bulkSummary.ok.length} OK</span>{' · '}
                  <span className="text-rose-300">{bulkSummary.failed.length} fallidas</span>
                </span>
              )}
            </div>
          )}

          {rows.length > 0 && (
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead className="text-white/60">
                  <tr className="border-b border-white/10">
                    <th className="text-left py-2 pr-2">
                      <input
                        type="checkbox"
                        checked={rows.length > 0 && rows.every(r => selected[r.reference])}
                        onChange={e => toggleAllDisplayed(e.target.checked)}
                      />
                    </th>
                    <th className="text-left py-2 pr-2">Referencia</th>
                    <th className="text-left py-2 pr-2">Payment ID</th>
                    <th className="text-left py-2 pr-2">Monto</th>
                    <th className="text-left py-2 pr-2">Estado</th>
                    <th className="text-left py-2 pr-2">Descripción</th>
                    <th className="text-left py-2 pr-2">Vence</th>
                    <th className="text-left py-2 pr-2">Pago</th>
                    <th className="text-left py-2 pr-2 w-48">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={`${r.reference}-${r.paymentId}`} className="border-b border-white/5 hover:bg-white/5">
                      <td className="py-2 pr-2">
                        <input
                          type="checkbox"
                          checked={!!selected[r.reference]}
                          onChange={e => toggleRow(r.reference, e.target.checked)}
                        />
                      </td>
                      <td className="py-2 pr-2 font-mono">{r.reference}</td>
                      <td className="py-2 pr-2 font-mono">{r.paymentId}</td>
                      <td className="py-2 pr-2">${r.amount.toFixed(2)}</td>
                      <td className="py-2 pr-2"><StatusBadge s={r.status} /></td>
                      <td className="py-2 pr-2 truncate max-w-[18rem]" title={r.description}>{r.description || '—'}</td>
                      <td className="py-2 pr-2">{r.dueDate || '—'}</td>
                      <td className="py-2 pr-2">{r.paymentDate || '—'}</td>
                      <td className="py-2 pr-2">
                        <div className="flex flex-wrap gap-2">
                          <button
                            className="btn btn-xs btn-blue glow"
                            onClick={() => setDetailKey({ reference: r.reference, paymentId: r.paymentId })}
                          >
                            Detalle
                          </button>
                          <button
                            className="btn btn-xs btn-green glow"
                            onClick={() => downloadReceiptPDF({
                              reference: r.reference,
                              paymentId: r.paymentId as any,
                              amount: r.amount,
                              description: r.description,
                              dueDate: r.dueDate,
                              status: r.status as any,
                              authorizationNumber: r.authorizationNumber,
                              paymentDate: r.paymentDate
                            } as GetPaymentResponse)}
                          >
                            PDF
                          </button>
                          <button
                            className="btn btn-xs btn-red glow"
                            onClick={() => askCancelSingle(r.reference, r.status)}
                            disabled={!canCancel(r.status) || isCanceling}
                            title={canCancel(r.status) ? '' : 'Solo se puede cancelar en estado 01'}
                          >
                            Cancelar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {criteria.status && totalElements > 0 && (
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                className="btn"
                onClick={() => setCriteria(c => ({ ...c, page: c.page - 1 }))}
                disabled={!canPrev || isFetching}
              >
                Anterior
              </button>
              <span className="text-sm text-white/70">Página {pageNum + 1} de {pageCount}</span>
              <button
                className="btn"
                onClick={() => setCriteria(c => ({ ...c, page: c.page + 1 }))}
                disabled={!canNext || isFetching}
              >
                Siguiente
              </button>
            </div>
          )}
        </div>

        {/* Drawer Detalle */}
        {detailKey && (
          <div className="fixed inset-0 bg-black/60 z-40 flex" onClick={() => setDetailKey(null)}>
            <div className="ml-auto w-full max-w-xl bg-zinc-900 border-l border-white/10 h-full overflow-auto" onClick={e => e.stopPropagation()}>
              <div className="p-4 border-b border-white/10 flex items-center justify-between">
                <h4 className="font-semibold">Detalle de referencia</h4>
                <button className="btn btn-xs" onClick={() => setDetailKey(null)}>Cerrar</button>
              </div>

              <div className="p-4 space-y-3 text-sm">
                {!detail && <div className="text-white/60">Cargando…</div>}
                {detail && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div><span className="text-white/60">Referencia:</span> <span className="font-mono">{detail.reference}</span></div>
                      <div><span className="text-white/60">Payment ID:</span> <span className="font-mono">{detail.paymentId}</span></div>
                      <div><span className="text-white/60">Monto:</span> ${Number(detail.amount ?? 0).toFixed(2)}</div>
                      <div><span className="text-white/60">Estado:</span> <StatusBadge s={detail.status} /></div>
                      <div className="col-span-2"><span className="text-white/60">Descripción:</span> {detail.description || '—'}</div>
                      <div><span className="text-white/60">Vence:</span> {detail.dueDate || '—'}</div>
                      <div><span className="text-white/60">Pago:</span> {detail.paymentDate || '—'}</div>
                      <div><span className="text-white/60">Autorización:</span> {detail.authorizationNumber || '—'}</div>
                    </div>

                    <div className="pt-2 flex gap-2">
                      <button className="btn btn-sm btn-green glow" onClick={() => downloadReceiptPDF(detail)}>
                        Descargar PDF
                      </button>
                      <button
                        className="btn btn-sm btn-red glow"
                        onClick={() => askCancelSingle(detail.reference, detail.status)}
                        disabled={!canCancel(detail.status) || isCanceling}
                        title={canCancel(detail.status) ? '' : 'Solo se puede cancelar en estado 01'}
                      >
                        Cancelar
                      </button>
                      <button className="btn btn-sm" onClick={() => refetchDetail()}>
                        Refrescar
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modal Confirmación */}
        {confirm.open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setConfirm({ open: false, refs: [] })}>
            <div className="bg-zinc-900 border border-white/10 rounded-xl p-4 w-full max-w-md" onClick={e => e.stopPropagation()}>
              <h4 className="font-semibold mb-2">
                {confirm.refs.length > 1 ? `Cancelar ${confirm.refs.length} referencias` : `Cancelar referencia ${confirm.refs[0]}`}
                
              </h4>

              {confirm.refs.length === 1 && (
                <p className="text-sm text-white/70 mb-2">
                  Referencia: <code className="font-mono">{confirm.refs[0]}</code>
                </p>
              )}
              {confirm.refs.length > 1 && (
                <p className="text-sm text-white/70 mb-2 rounded bg-white/5 p-2 text-xs font-mono">
                  Se ejecutarán {confirm.refs.length} solicitudes individuales al servidor.
                  {confirm.refs.map(r => <div key={r}>{r}</div>)}
                </p>
              )}

              <label className="label">Motivo (se envía como <code>updateDescription</code>)</label>
              <textarea className="input w-full h-24" value={cancelReason} onChange={e => setCancelReason(e.target.value)} />
              <div className="mt-4 flex gap-2 justify-end">
                <button className="btn" onClick={() => setConfirm({ open: false, refs: [] })}>Cerrar</button>
                <button className="btn btn-primary" onClick={confirmCancel} disabled={!cancelReason.trim() || isCanceling}>
                  {isCanceling ? 'Cancelando…' : 'Confirmar'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
