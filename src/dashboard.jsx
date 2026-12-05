import { useMemo, useState, useEffect } from 'react'
import { analyse, recs, bdt, sum } from './engine'
import { model, expiryRisk } from './predict'

const COL = { High: 'var(--hi)', Medium: 'var(--md)', Low: 'var(--lo)', Safe: 'var(--ok)' }
function Count({ v }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(v); return }
    let r; const t0 = performance.now()
    const f = t => { const k = Math.min(1, (t - t0) / 1200); setN(v * (1 - Math.pow(1 - k, 3))); if (k < 1) r = requestAnimationFrame(f) }
    r = requestAnimationFrame(f)
    return () => cancelAnimationFrame(r)
  }, [v])
  return bdt(n)
}
const Kpi = ({ k, v, n, share, c, on, dark }) => (
  <div className={'card kpi' + (dark ? ' dark' : '')} style={{ '--c': c || 'var(--brand)' }}><div className="k">{k}</div><div className="v" style={c && !dark ? { color: c } : null}><Count v={v} /></div><div className="n">{n}</div>
    {share != null && <div className="meter"><i style={{ width: (on ? Math.min(100, share) : 0) + '%', background: dark ? '#34d399' : c || 'var(--brand)' }} /></div>}</div>
)

function Forecast({ ms }) {
  const H = 30, W = 640, T = 214
  const hist = Array.from({ length: H }, (_, i) => sum(ms, x => x.m.q[x.m.q.length - H + i]))
  const fcs = ms.map(x => x.m.fc(H)), fc = Array.from({ length: H }, (_, i) => sum(fcs, f => f[i]))
  const sd = 1.28 * Math.sqrt(sum(ms, x => x.m.sigma ** 2)), mx = Math.max(...hist, ...fc.map(v => v + sd)) * 1.08 || 1
  const [hv, setHv] = useState(null), vals = [...hist, ...fc]
  const x = i => 30 + i * (W - 60) / (2 * H - 1), y = v => T - 26 - v / mx * (T - 50)
  const sm = ps => ps.map((p, i) => { if (!i) return `M${p[0]},${p[1]}`; const q = ps[i - 1], c = (q[0] + p[0]) / 2; return `C${c},${q[1]} ${c},${p[1]} ${p[0]},${p[1]}` }).join(' ')
  const hp = hist.map((v, i) => [x(i), y(v)]), fp = [hp[H - 1], ...fc.map((v, i) => [x(H + i), y(v)])], base = T - 26
  const band = [...fc.map((v, i) => `${x(H + i)},${y(v + sd)}`), ...fc.map((v, i) => `${x(H + i)},${y(Math.max(0, v - sd))}`).reverse()].join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${T}`} width="100%" role="img" aria-label="Units sold per day: last 30 days and 30-day forecast" onMouseLeave={() => setHv(null)} onMouseMove={e => { const r = e.currentTarget.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; setHv(Math.max(0, Math.min(2 * H - 1, Math.round((px - 30) * (2 * H - 1) / (W - 60))))) }}>
      {[0, .25, .5, .75, 1].map(f => <g key={f}><line x1="30" x2={W - 30} y1={y(mx * f / 1.08)} y2={y(mx * f / 1.08)} stroke="var(--line)" /><text x="0" y={y(mx * f / 1.08) + 4} fontSize="10" fill="var(--mute)">{Math.round(mx * f / 1.08)}</text></g>)}
      <polygon className="fadein" style={{ animationDelay: "1.1s" }} points={band} fill="var(--lo)" opacity=".14" />
      <defs><linearGradient id="ga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style={{ stopColor: 'var(--brand)', stopOpacity: .28 }} /><stop offset="1" style={{ stopColor: 'var(--brand)', stopOpacity: 0 }} /></linearGradient></defs>
      <path className="fadein" style={{ animationDelay: '.9s' }} d={`${sm(hp)} L${x(H - 1)},${base} L${x(0)},${base} Z`} fill="url(#ga)" />
      <path className="draw" pathLength="1" d={sm(hp)} fill="none" stroke="var(--brand)" strokeWidth="2.6" strokeLinecap="round" />
      <path className="fadein" style={{ animationDelay: '1.2s' }} d={sm(fp)} fill="none" stroke="var(--lo)" strokeWidth="2.6" strokeLinecap="round" strokeDasharray="6 5" />
      <line x1={x(H - .5)} x2={x(H - .5)} y1="8" y2={T - 26} stroke="var(--mute)" strokeDasharray="2 3" />
      {hv != null && <g pointerEvents="none"><line x1={x(hv)} x2={x(hv)} y1="8" y2={T - 26} stroke="var(--brand)" /><circle cx={x(hv)} cy={y(vals[hv])} r="5" fill="var(--card)" stroke="var(--brand)" strokeWidth="2.5" />
        <rect x={Math.min(x(hv) + 10, W - 168)} y="10" width="158" height="22" rx="5" fill="var(--navy)" /><text x={Math.min(x(hv) + 18, W - 160)} y="25" fontSize="11" fill="#fff">{hv < H ? `${H - hv}d ago` : `In ${hv - H + 1}d`}: {Math.round(vals[hv])} units{hv >= H ? ' (forecast)' : ''}</text></g>}
      <text x={x(0)} y={T - 6} fontSize="10" fill="var(--mute)">30 days ago</text><text x={x(H - .5)} y={T - 6} fontSize="10" textAnchor="middle" fill="var(--mute)">Today</text><text x={W - 30} y={T - 6} fontSize="10" textAnchor="end" fill="var(--mute)">+30 days</text>
    </svg>
  )
}

function Ring({ data, on }) {
  const C = 2 * Math.PI * 52, t = sum(data, d => d[1]) || 1
  let o = 0
  return (
    <svg viewBox="0 0 140 140" width="168" height="168" role="img" aria-label="Inventory value by risk level">
      <circle cx="70" cy="70" r="52" fill="none" stroke="var(--line)" strokeWidth="16" />
      {data.map(([l, v], i) => { const len = v / t * C, off = o, s = on ? len : 0; o += len; return <circle key={l} className="arc" style={{ transitionDelay: i * .15 + 's' }} cx="70" cy="70" r="52" fill="none" stroke={COL[l]} strokeWidth="16" strokeDasharray={`${s} ${C - s}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" /> })}
      <text x="70" y="68" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--ink)">{bdt(t)}</text>
      <text x="70" y="84" textAnchor="middle" fontSize="9" fill="var(--mute)">in stock, at cost</text>
    </svg>
  )
}

export function Dashboard({ products, sales }) {
  const [on, setOn] = useState(false)
  useEffect(() => { const r = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(r) }, [])
  const rows = useMemo(() => analyse(products), [products]), live = rows.filter(r => r.level !== 'Expired')
  const ms = useMemo(() => products.map(p => ({ p, m: model(p) })), [products])
  const risk = useMemo(() => expiryRisk(products), [products])
  const inv = sum(products, p => sum(p.batches, b => b.qty * p.cost)), exp = sum(live, r => r.exposure)
  const expired = rows.filter(r => r.level === 'Expired'), lostNow = sum(expired, r => r.exposure)
  const recovered = sum(sales.filter(s => s.rec), s => s.rev), predLoss = sum(risk, r => r.loss)
  const d30 = ms.map(x => x.m.demand(30)), mu = sum(d30, d => d.mu), sd = 1.28 * Math.sqrt(sum(d30, d => d.sd ** 2))
  const byP = {}
  live.forEach(r => { byP[r.p.name] = (byP[r.p.name] || 0) + r.exposure })
  const top = Object.entries(byP).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5), mx = top[0] ? top[0][1] : 1
  const dist = ['High', 'Medium', 'Low', 'Safe'].map(l => [l, sum(live.filter(r => r.level === l), r => r.b.qty * r.p.cost)])
  const todo = recs(rows).slice(0, 4)
  const out = ms.filter(x => x.m.demand(7).mu > sum(x.p.batches, b => b.qty))
  const alerts = [
    expired.length && ['High', `${expired.length} expired batch${expired.length > 1 ? 'es' : ''}: ${bdt(lostNow)} lost. Remove from sale and check supplier credit.`],
    live.filter(r => r.level === 'High').length && ['High', `${live.filter(r => r.level === 'High').length} high-risk batches need action now.`],
    out.length && ['Medium', `${out.map(x => x.p.name).slice(0, 2).join(', ')}${out.length > 2 ? ' and more' : ''} may run out within 7 days.`],
  ].filter(Boolean)
  const lead = todo[0]
  return (
    <>
      <div className="dh"><div><h1>Welcome back, Rashik! 👋</h1><p className="sub" style={{ margin: 0 }}><span className="live"><i />Recalculated live</span> Here's what's happening with your inventory today. Sample data, generated daily history.</p></div><a className="btn" href="#recommendations">View recommendations</a></div>
      <div className="kpis">
        <Kpi dark k="Value at risk" v={exp} on={on} n={`${inv ? Math.round(exp / inv * 100) : 0}% of inventory, not yet lost`} share={inv ? exp / inv * 100 : 0} c="var(--hi)" />
        <Kpi k="Predicted expiry loss" v={predLoss} on={on} n="expected unsold units at cost" share={inv ? predLoss / inv * 100 : 0} c="var(--md)" />
        <Kpi k="Recovered value" v={recovered} on={on} n="discounted sales of at-risk stock" c="var(--ok)" />
        <Kpi k="Inventory value" v={inv} on={on} n={`${products.length} products, ${rows.length} batches`} />
      </div>
      <div className="r2">
        <div className="card"><div className="ch"><h2>Demand forecast</h2><span className="n">Next 30 days: <b>{Math.round(mu).toLocaleString('en-IN')} units</b> ({Math.max(0, Math.round(mu - sd)).toLocaleString('en-IN')}–{Math.round(mu + sd).toLocaleString('en-IN')})</span></div>
          <Forecast ms={ms} />
          <div className="lg"><span><i style={{ background: 'var(--brand)' }} />Sales (sample history)</span><span><i style={{ background: 'var(--lo)' }} />Forecast</span><span><i style={{ background: 'var(--lo)', opacity: .25 }} />80% range</span></div></div>
        <div className="card"><div className="ch"><h2>Top priority actions</h2><a href="#recommendations" className="n">View all</a></div>{todo.length ? todo.map((x, i) => <div className="li pa" key={i}><span className="dot" style={{ background: COL[x.r.level], marginTop: 6 }} /><div><p><b>{x.title}</b></p><span className="n">{x.type} · {x.r.d < 0 ? 'expired' : `${x.r.d} days left`}</span></div><b className="amt">{bdt(x.r.exposure)}</b></div>) : <p className="n">Nothing to do right now.</p>}</div>
      </div>
      <div className="r2 eq">
        <div className="card"><h2>Risk distribution</h2><div className="rd"><Ring data={dist} on={on} /><div>{dist.map(([l, v]) => <div className="lr" key={l}><span><i className="dot" style={{ background: COL[l] }} />{l}</span><b>{bdt(v)}</b></div>)}</div></div></div>
        <div className="card aireco"><h2>AI recommendation</h2>{lead ? <><p><b>{lead.title}</b></p><p className="n">{lead.why}</p><a className="btn" href="#recommendations">View plan</a></> : <p>Nothing at risk right now. Stock is selling ahead of expiry.</p>}</div>
      </div>
      <div className="r2 eq">
        <div className="card"><h2>Exposure by product</h2>{top.length ? top.map(([n, v]) => <div className="bar" key={n}><span>{n}</span><i style={{ width: (on ? Math.max(4, v / mx * 50) : 0) + '%', background: 'var(--navy)' }} /><span>{bdt(v)}</span></div>) : <p className="n">No exposure.</p>}</div>
        <div className="card"><div className="ch"><h2>Alerts</h2></div>{alerts.length ? alerts.map((a, i) => <div className="li" key={i}><span className={'b ' + a[0] + (a[0] === 'High' ? ' pulse' : '')}>{a[0] === 'High' ? 'Critical' : 'Warning'}</span><p>{a[1]}</p></div>) : <p className="n">No alerts.</p>}</div>
      </div>
    </>
  )
}
