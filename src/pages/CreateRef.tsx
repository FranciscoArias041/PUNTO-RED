// src/features/payments/CreateRef.tsx
import { useState } from 'react'
import bgCreate from '@/assets/custom-bg/bg_corners_circles.png'
import { useCreatePaymentMutation } from '@/api/paymentsApi'

type FormData = {
  amount: number | ''
  description: string
  dueDate: string      // <input type="date"> => 'YYYY-MM-DD'
}

export default function CreateRef() {
  const [form, setForm] = useState<FormData>({ amount: '', description: '', dueDate: '' })
  const [apiResp, setApiResp] = useState<any>(null)
  const [errMsg, setErrMsg] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [sentDue, setSentDue] = useState<string | null>(null) // ← fallback local

  const [createPayment, { isLoading }] = useCreatePaymentMutation()

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrMsg(null)
    setApiResp(null)
    setCopied(false)

    // Validaciones UI
    if (form.amount === '' || Number(form.amount) <= 0) return setErrMsg('El monto debe ser mayor a 0.')
    if (!form.description?.trim()) return setErrMsg('La descripción es obligatoria.')
    if (form.description.length > 255) return setErrMsg('La descripción no puede exceder 255 caracteres.')
    if (!form.dueDate) return setErrMsg('La fecha de vencimiento es obligatoria.')

    const due = `${form.dueDate} 23:59:00`
    setSentDue(due) // ← guardamos lo que enviamos para usarlo como fallback
    const isFuture = new Date(`${form.dueDate}T23:59:00`) >= new Date()
    if (!isFuture) return setErrMsg('La fecha de vencimiento debe ser hoy o futura.')

    try {
      const payload = {
        amount: Number(form.amount),
        description: form.description.trim(),
        dueDate: due, // 'yyyy-MM-dd HH:mm:ss'
      }
      const res: any = await createPayment(payload).unwrap()
      setApiResp(res)
    } catch (e: any) {
      setErrMsg(String(e?.data?.error || e?.error || 'No se pudo crear la referencia.'))
    }
  }

  const onReset = () => {
    setForm({ amount: '', description: '', dueDate: '' })
    setApiResp(null)
    setErrMsg(null)
    setCopied(false)
    setSentDue(null)
  }

  const copyReference = async (text?: string) => {
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* noop */ }
  }

  return (
    <div className="relative">
      <div className="absolute inset-0 -z-30 bg-center bg-cover" style={{ backgroundImage: `url(${bgCreate})` }} />
      <div className="absolute inset-0 -z-20 bg-gradient-to-b from-black/30 via-black/25 to-black/55" />

      <div className="space-y-4">
        <form onSubmit={onSubmit} className="card">
          <h3 className="font-semibold mb-3">Crear referencia de pago</h3>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="label">Monto *</label>
              <input
                className="input w-full"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={form.amount}
                onChange={e => setForm(f => ({ ...f, amount: e.target.value === '' ? '' : Number(e.target.value) }))}
              />
            </div>

            <div className="md:col-span-2">
              <label className="label">Descripción *</label>
              <input
                className="input w-full"
                placeholder="Concepto / detalle"
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              />
            </div>

            <div>
              <label className="label">Vence el *</label>
              <input
                className="input w-full"
                type="date" // produce 'YYYY-MM-DD'
                value={form.dueDate}
                onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))}
              />
              <p className="text-xs text-white/50 mt-1">
                Se enviará como <code>{form.dueDate ? `${form.dueDate} 23:59:00` : 'yyyy-MM-dd 23:59:00'}</code>
              </p>
            </div>
          </div>

          {errMsg && <div className="mt-3 text-sm text-red-400">{errMsg}</div>}

          <div className="mt-4 flex gap-2">
            <button type="submit" className="btn btn-primary" disabled={isLoading}>
              {isLoading ? 'Creando…' : 'Crear'}
            </button>
            <button type="button" className="btn" onClick={onReset} disabled={isLoading}>
              Limpiar
            </button>
          </div>
        </form>

        {apiResp && (
          <div className="card">
            <h3 className="font-semibold mb-3">Referencia generada</h3>

            {/* Referencia + copiar */}
            <div className="flex items-center gap-2 mb-3">
              <span className="text-white/60 text-sm">Referencia (30 chars):</span>
              <code className="font-mono text-base tracking-wide bg-white/10 rounded px-2 py-1 select-all">
                {apiResp.data?.reference ?? '—'}
              </code>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => copyReference(apiResp.data?.reference)}
                disabled={!apiResp.data?.reference}
              >
                {copied ? 'Copiado ✓' : 'Copiar'}
              </button>
            </div>

            <div className="grid md:grid-cols-2 gap-3 text-sm">
              <div><span className="text-white/60">HTTP/Code:</span> {apiResp.responseCode ?? '—'}</div>
              <div><span className="text-white/60">Mensaje:</span> {apiResp.responseMessage ?? '—'}</div>
              <div className="md:col-span-2 border-t border-white/10 my-2" />
              <div><span className="text-white/60">Payment ID:</span> {apiResp.data?.paymentId ?? '—'}</div>
              <div><span className="text-white/60">Monto:</span> {apiResp.data?.amount ?? '—'}</div>
              <div><span className="text-white/60">Estatus:</span> {apiResp.data?.status ?? '—'}</div>
              <div className="md:col-span-2"><span className="text-white/60">Descripción:</span> {apiResp.data?.description || '—'}</div>
              <div><span className="text-white/60">Vence:</span> {apiResp.data?.dueDate || sentDue || '—'}</div> {/* ← fallback */}
              {/* Quitamos Callback URL del UI */}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
