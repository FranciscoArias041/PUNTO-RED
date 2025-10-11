import jsPDF from 'jspdf'

export function downloadReceiptPDF(p: { reference: string; paymentId: string; amount: number; status: string; authorizationNumber?: string; paymentDate?: string }) {
  const doc = new jsPDF()
  doc.setFontSize(16)
  doc.text('Comprobante de Pago Referenciado', 14, 20)
  doc.setFontSize(11)
  const y = 35
  const lines = [
    `Referencia: ${p.reference}`,
    `ID de Pago: ${p.paymentId}`,
    `Monto: ${p.amount}`,
    `Estado: ${p.status}`,
    `Autorización: ${p.authorizationNumber ?? '-'}`,
    `Fecha de Pago: ${p.paymentDate ?? '-'}`,
  ]
  lines.forEach((t, i) => doc.text(t, 14, y + i*8))
  doc.save(`receipt_${p.reference}.pdf`)
}