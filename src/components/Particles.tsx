import React, { useEffect, useRef } from 'react'

export default function Particles() {
  const ref = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    let w = (canvas.width = window.innerWidth)
    let h = (canvas.height = window.innerHeight)
    let raf = 0
    const onResize = () => {
      w = canvas.width = window.innerWidth
      h = canvas.height = window.innerHeight
    }
    window.addEventListener('resize', onResize)

    const dots = Array.from({ length: 70 }).map(() => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.6 + 0.6,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
    }))

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      // subtle vignette
      const grd = ctx.createRadialGradient(w*0.8, h*0.1, 0, w*0.8, h*0.1, Math.max(w,h))
      grd.addColorStop(0, 'rgba(255,43,74,0.08)')
      grd.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = grd
      ctx.fillRect(0,0,w,h)

      dots.forEach(p => {
        p.x += p.vx; p.y += p.vy
        if (p.x < 0 || p.x > w) p.vx *= -1
        if (p.y < 0 || p.y > h) p.vy *= -1

        // glow
        ctx.beginPath()
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r*6)
        g.addColorStop(0, 'rgba(255,43,74,0.65)')
        g.addColorStop(1, 'rgba(255,43,74,0)')
        ctx.fillStyle = g
        ctx.arc(p.x, p.y, p.r*6, 0, Math.PI*2)
        ctx.fill()

        // core
        ctx.beginPath()
        ctx.fillStyle = 'rgba(255,255,255,0.85)'
        ctx.arc(p.x, p.y, p.r, 0, Math.PI*2)
        ctx.fill()
      })

      // link lines
      ctx.lineWidth = 0.6
      for (let i=0;i<dots.length;i++) {
        for (let j=i+1;j<dots.length;j++) {
          const a = dots[i], b = dots[j]
          const dx = a.x-b.x, dy=a.y-b.y
          const d2 = dx*dx + dy*dy
          if (d2 < 140*140) {
            const alpha = 1 - d2/(140*140)
            ctx.strokeStyle = `rgba(255,43,74,${alpha*0.25})`
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.stroke()
          }
        }
      }

      raf = requestAnimationFrame(draw)
    }
    draw()
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize) }
  }, [])

  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-0" />
}
