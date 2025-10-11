import { useParams } from 'react-router-dom'
import { useGetPaymentQuery, useCancelPaymentMutation } from '@/api/paymentsApi'
import Button from '@/components/ui/Button'
import { downloadReceiptPDF } from '@/utils/pdf'
import { toast } from 'sonner'

export default function Detail() {
  const { reference = '', paymentId = '' } = useParams()
  const { data, isFetching, refetch } = useGetPaymentQuery({ reference, paymentId })
  const [cancelPayment] = useCancelPaymentMutation()

  if (isFetching) return <div className="card"><div className="skeleton h-6 w-48 mb-2" /><div className="skeleton h-4 w-80" /></div>
  if (!data) return <div className="card">Sin datos.</div>

  const cancel = async () => {
    if (!confirm('Confirmar cancelación?')) return
    try {
      await cancelPayment({ reference, status: '03', updateDescription: 'Cancelado desde Frontend' }).unwrap()
      toast.success('Referencia cancelada')
      refetch()
    } catch (e: any) {
      toast.error(e?.data?.message || 'No se pudo cancelar')
    }
  }

  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className="card">
        <h2 className="font-semibold mb-3">Detalle</h2>
        <div className="space-y-2">
          <div><b>reference:</b> <code>{data.reference}</code></div>
          <div><b>paymentId:</b> {data.paymentId}</div>
          <div><b>amount:</b> {data.amount}</div>
          <div><b>description:</b> {data.description}</div>
          <div><b>dueDate:</b> {data.dueDate}</div>
          <div><b>status:</b> <span className={`badge badge-${data.status}`}>{data.status}</span></div>
          <div><b>authorizationNumber:</b> {data.authorizationNumber ?? '-'}</div>
          <div><b>paymentDate:</b> {data.paymentDate ?? '-'}</div>
        </div>
        <div className="flex gap-2 mt-3">
          <Button type="button" onClick={() => downloadReceiptPDF(data)}>Descargar PDF</Button>
          <Button type="button" onClick={() => refetch()}>Refrescar</Button>
          <Button type="button" onClick={cancel} disabled={data.status!=='01'}>Cancelar</Button>
        </div>
      </div>
      <div className="card">
        <h2 className="font-semibold mb-3">Ayuda</h2>
        <p>Usa “Refrescar” para obtener el estado más reciente si un pago entró por webhook.</p>
      </div>
    </div>
  )
}