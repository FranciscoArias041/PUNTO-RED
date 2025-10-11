// PUNTORED:+ components/ExportButtons.tsx
import React from "react";
import { exportToCSV, exportToXLSX, Row } from "@/utils/exporters";
type Props = { rows: Row[]; filename?: string; className?: string };
export default function ExportButtons({ rows, filename = "puntored-export", className = "" }: Props) {
  const disabled = !rows || rows.length === 0;
  return (
    <div className={`flex gap-2 ${className}`}>
      <button type="button" className="btn btn-secondary" disabled={disabled}
        onClick={() => exportToCSV(rows, `${filename}.csv`)}>CSV</button>
      <button type="button" className="btn" disabled={disabled}
        onClick={() => exportToXLSX(rows, `${filename}.xlsx`)}>Excel</button>
    </div>
  );
}
