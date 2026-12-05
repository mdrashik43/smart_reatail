import { useState, useEffect } from 'react'
import { analyse, bdt, sum } from './engine'
import { OUTLETS } from './extra'

const Pin = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 21V9l9-5 9 5v12 M9 21v-7h6v7" /></svg>
const BUCKETS = [['Expired', d => d < 0, 'var(--hi)'], ['0–14 days', d => d >= 0 && d <= 14, 'var(--md)'], ['15–30 days', d => d > 14 && d <= 30, 'var(--lo)'], ['31–60 days', d => d > 30 && d <= 60, 'var(--brand)'], ['61+ days', d => d > 60, 'var(--ok)']]

export function InventoryOverview({ products }) {
  const [on, setOn] = useState(false), [hv, setHv] = useState(null)
  useEffect(() => { const r = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(r) }, [])
  const rows = analyse(products), live = rows.filter(r => r.level !== 'Expired')
  const units = sum(products, p => sum(p.batches, b => b.qty)), value = sum(products, p => sum(p.batches, b => b.qty * p.cost))
  const atRisk = Math.round(sum(live, r => r.atRisk))
  const wh = [['Central warehouse', units, 'Main distribution', `${atRisk.toLocaleString('en-IN')} units at risk`], ...OUTLETS.map(([n, o]) => [n, sum(Object.values(o), v => v[1]), 'Sample outlet', 'Sample stock level'])]
  const cats = {}
  products.forEach(p => { cats[p.cat] = (cats[p.cat] || 0) + sum(p.batches, b => b.qty) })
  const cl = Object.entries(cats).sort((a, b) => b[1] - a[1]), cm = cl[0] ? cl[0][1] : 1
  const att = [...rows].filter(r => r.d <= 14).sort((a, b) => a.d - b.d).slice(0, 4)
  const bk = BUCKETS.map(([l, f, c]) => [l, sum(rows.filter(r => f(r.d)), r => r.b.qty), sum(rows.filter(r => f(r.d)), r => r.b.qty * r.p.cost), c])
  const bm = Math.max(...bk.map(b => b[1]), 1)
  return (
    <>
      <div className="inv-a">
        <div className="card"><h2>Warehouses</h2>
          {wh.map(([n, u, t, s], i) => (
            <div className={'wh' + (i === 0 ? ' main' : '')} key={n}>
              <div className="whh"><span><Pin /> {n}</span><span className="tagc">{t}</span></div>
              <div className="u">{u.toLocaleString('en-IN')} <small>units</small></div><div className="n">{s}</div>
            </div>
          ))}</div>
        <div className="card"><h2>Stock by category</h2>
          {cl.map(([c, u]) => <div className="bar" key={c}><span>{c}</span><i style={{ width: (on ? Math.max(4, u / cm * 55) : 0) + '%', background: 'var(--brand)' }} /><span>{u.toLocaleString('en-IN')}</span></div>)}
          <p className="n" style={{ marginTop: 12 }}>Units in stock across {products.length} products, {value ? bdt(value) : '৳0'} at cost.</p></div>
        <div className="card"><h2>Needs attention</h2>
          {att.length ? att.map(r => (
            <div className="li" key={r.p.id + r.b.no}><span className="dot" style={{ background: r.d < 0 ? 'var(--hi)' : 'var(--md)', marginTop: 5, flex: 'none' }} />
              <p><b>{r.p.name}</b>, batch {r.b.no}: {r.d < 0 ? `expired ${-r.d} days ago` : `expires in ${r.d} days`} ({r.b.qty} units)</p></div>
          )) : <p className="n">No batches expire in the next 14 days.</p>}
          <a className="btn g" href="#loss" style={{ display: 'block', textAlign: 'center', marginTop: 12 }}>Open Loss Center</a></div>
      </div>
      <div className="card" style={{ marginBottom: 14 }}>
        <h2>Inventory snapshot</h2>
        <div className="snap">
          <div className="big"><div className="v">{units.toLocaleString('en-IN')}</div><div className="n">Units in stock</div><div className="n"><b>{bdt(value)}</b> at cost</div></div>
          <div className="vb" onMouseLeave={() => setHv(null)}>
            {bk.map(([l, u, v, c], i) => (
              <div key={l} onMouseEnter={() => setHv(i)}>
                {hv === i && <div className="tip">{l}: {u.toLocaleString('en-IN')} units, {bdt(v)}</div>}
                <div className="area"><i style={{ height: (on ? Math.max(u ? 4 : 0, u / bm * 100) : 0) + '%', background: c }} /></div>
                <span className="n">{l}</span>
              </div>
            ))}
          </div>
        </div>
        <p className="n" style={{ marginTop: 10 }}>Units by days left until expiry.</p>
      </div>
    </>
  )
}
