import { useEffect, useRef } from 'react'

// Interactive network background: drifting nodes that link up and react to the cursor.
export function Background() {
  const ref = useRef(null)
  useEffect(() => {
    const cv = ref.current, cx = cv.getContext('2d')
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let W = 0, H = 0, dpr = 1, nodes = [], raf = 0
    const m = { x: -999, y: -999 }
    const init = () => {
      dpr = Math.min(2, devicePixelRatio || 1)
      W = innerWidth; H = innerHeight
      cv.width = W * dpr; cv.height = H * dpr
      cx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.min(90, Math.round(W * H / 16000))
      nodes = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35, r: 1.5 + Math.random() * 1.8 }))
    }
    const draw = () => {
      const dark = document.documentElement.dataset.theme === 'dark'
      const rgb = dark ? '52,211,153' : '4,120,87'
      cx.clearRect(0, 0, W, H)
      for (const p of nodes) {
        if (!still) {
          const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy)
          if (d < 140 && d > 0) { const f = (140 - d) / 140 * .9; p.vx += dx / d * f * .06; p.vy += dy / d * f * .06 }
          p.vx *= .985; p.vy *= .985
          p.x += p.vx; p.y += p.vy
          if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10
          if (p.y < -10) p.y = H + 10; if (p.y > H + 10) p.y = -10
        }
      }
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y)
          if (d < 130) { cx.strokeStyle = `rgba(${rgb},${(1 - d / 130) * .22})`; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.stroke() }
        }
        const dm = Math.hypot(a.x - m.x, a.y - m.y)
        if (dm < 170) { cx.strokeStyle = `rgba(${rgb},${(1 - dm / 170) * .5})`; cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(m.x, m.y); cx.stroke() }
        cx.fillStyle = `rgba(${rgb},${dm < 170 ? .75 : .38})`
        cx.beginPath(); cx.arc(a.x, a.y, a.r, 0, 6.283); cx.fill()
      }
    }
    const loop = () => { draw(); raf = requestAnimationFrame(loop) }
    const move = e => { m.x = e.clientX; m.y = e.clientY }
    const leave = () => { m.x = m.y = -999 }
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && !still) loop() }
    init(); draw()
    if (!still) loop()
    addEventListener('resize', init); addEventListener('pointermove', move); document.addEventListener('mouseleave', leave); document.addEventListener('visibilitychange', vis)
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', init); removeEventListener('pointermove', move); document.removeEventListener('mouseleave', leave); document.removeEventListener('visibilitychange', vis) }
  }, [])
  return <canvas ref={ref} className="bgfx" aria-hidden="true" />
}
