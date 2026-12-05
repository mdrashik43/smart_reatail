import { useState, useEffect } from 'react'
import { bdt } from './engine'

export function toThumb(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader()
    fr.onerror = rej
    fr.onload = () => {
      const im = new Image()
      im.onerror = rej
      im.onload = () => {
        const s = Math.min(1, 160 / Math.max(im.width, im.height)), c = document.createElement('canvas')
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s)
        const x = c.getContext('2d')
        x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height)
        x.drawImage(im, 0, 0, c.width, c.height)
        res(c.toDataURL('image/jpeg', 0.8))
      }
      im.src = fr.result
    }
    fr.readAsDataURL(file)
  })
}
export const Thumb = ({ src, name }) => (src ? <img className="thumb" src={src} alt={name} /> : <div className="thumb ph">{name.slice(0, 1)}</div>)

export function Num({ v, money }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    let r
    const t0 = performance.now()
    const f = t => {
      const k = Math.min(1, (t - t0) / 900)
      setN(Math.round(v * (1 - Math.pow(1 - k, 3))))
      if (k < 1) r = requestAnimationFrame(f)
    }
    r = requestAnimationFrame(f)
    return () => cancelAnimationFrame(r)
  }, [v])
  return <>{money ? bdt(n) : n.toLocaleString('en-IN')}</>
}

export const Badge = ({ l }) => <span className={'b ' + l}>{l}</span>
export const Stat = ({ k, v, n, money }) => (
  <div className="card"><div className="k">{k}</div><div className="v"><Num v={v} money={money} /></div><div className="n">{n}</div></div>
)

