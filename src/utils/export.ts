import * as XLSX from 'xlsx'

export function exportCSV(filename: string, rows: any[]) {
  const header = Object.keys(rows[0] ?? { reference: '', paymentId: '', amount: '', status: '' })
  const csv = [header.join(','), ...rows.map(r => header.map(h => JSON.stringify(r[h] ?? '')).join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
}

export function exportXLSX(filename: string, rows: any[]) {
  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'data')
  XLSX.writeFile(wb, filename)
}