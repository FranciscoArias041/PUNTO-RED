import React from 'react'
export default function Brand() {
  return (
    <div className="flex items-center gap-2">
      <span className="relative inline-flex h-3 w-3">
        <span className="absolute inline-flex h-full w-full rounded-full bg-brand opacity-75 animate-ping" />
        <span className="relative inline-flex rounded-full h-3 w-3 bg-brand" />
      </span>
      <span className="font-display tracking-wide text-white drop-shadow-[0_0_8px_rgba(255,43,74,.85)]">PUNTORED</span>
    </div>
  )
}
