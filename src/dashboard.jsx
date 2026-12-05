import { useMemo, useState, useEffect } from 'react'
import { analyse, recs, bdt, sum } from './engine'
import { model, expiryRisk } from './predict'

const COL = { High: 'var(--hi)', Medium: 'var(--md)', Low: 'var(--lo)', Safe: 'var(--ok)' }
function Count({ v, percent = false }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(v); return }
    let r; const t0 = performance.now()
    const f = t => { const k = Math.min(1, (t - t0) / 1200); setN(v * (1 - Math.pow(1 - k, 3))); if (k < 1) r = requestAnimationFrame(f) }
    r = requestAnimationFrame(f)
    return () => cancelAnimationFrame(r)
  }, [v])
  return percent ? `${Math.round(n)}%` : bdt(n)
}
const KPI_PATHS = {
  risk: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  loss: 'M3 3v18h18M7 14l4-4 4 4 6-7',
  recovery: 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11zM9 12l2 2 4-4',
}
const Kpi = ({ k, v, n, share, c, on, percent, icon }) => (
  <div className="card kpi" style={{ '--c': c || 'var(--brand)' }}>
    <div className="kpi-top"><div className="k">{k}</div><span className="kpi-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={KPI_PATHS[icon]} /></svg></span></div>
    <div className="v" style={c ? { color: c } : null}><Count v={v} percent={percent} /></div><div className="n">{n}</div>
    {share != null && <div className="meter"><i style={{ width: (on ? Math.min(100, share) : 0) + '%', background: c || 'var(--brand)' }} /></div>}
  </div>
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

export function Dashboard({ products, sales, cfg }) {
  const [on, setOn] = useState(false)
  useEffect(() => { const r = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(r) }, [])
  const rows = useMemo(() => analyse(products), [products]), live = rows.filter(r => r.level !== 'Expired')
  const ms = useMemo(() => products.map(p => ({ p, m: model(p) })), [products])
  const risk = useMemo(() => expiryRisk(products), [products])
  const inv = sum(products, p => sum(p.batches, b => b.qty * p.cost)), exp = sum(live, r => r.exposure)
  const expired = rows.filter(r => r.level === 'Expired'), lostNow = sum(expired, r => r.exposure)
  const recovered = sum(sales.filter(s => s.rec), s => s.rev), predLoss = sum(risk, r => r.loss)
  const recoveryRate = recovered + predLoss ? recovered / (recovered + predLoss) * 100 : 0
  const d30 = ms.map(x => x.m.demand(30)), mu = sum(d30, d => d.mu), sd = 1.28 * Math.sqrt(sum(d30, d => d.sd ** 2))
  const dist = ['High', 'Medium', 'Low', 'Safe'].map(l => [l, sum(live.filter(r => r.level === l), r => r.b.qty * r.p.cost)])
  const todo = recs(rows, cfg).slice(0, 4)
  const out = ms.filter(x => x.m.demand(7).mu > sum(x.p.batches, b => b.qty))
  const alerts = [
    expired.length && ['High', `${expired.length} expired batch${expired.length > 1 ? 'es' : ''}: ${bdt(lostNow)} lost. Remove from sale and check supplier credit.`],
    live.filter(r => r.level === 'High').length && ['High', `${live.filter(r => r.level === 'High').length} high-risk batches need action now.`],
    out.length && ['Medium', `${out.map(x => x.p.name).slice(0, 2).join(', ')}${out.length > 2 ? ' and more' : ''} may run out within 7 days.`],
  ].filter(Boolean)
  return (
    <>
      <div className="dh">
        <div><h1>Welcome back, Rashik! <span aria-hidden="true">👋</span></h1><p className="sub" style={{ margin: 0 }}>Here's what's happening with your inventory today.</p></div>
        <span className="range-chip">Last 30 days</span>
      </div>
      <div className="kpis">
        <Kpi k="Inventory value at risk" v={exp} on={on} n={`${inv ? Math.round(exp / inv * 100) : 0}% of inventory exposed`} share={inv ? exp / inv * 100 : 0} c="var(--hi)" icon="risk" />
        <Kpi k="Potential loss (next 30 days)" v={predLoss} on={on} n="forecast unsold stock at cost" share={inv ? predLoss / inv * 100 : 0} c="var(--lo)" icon="loss" />
        <Kpi k="Recovery rate" v={recoveryRate} on={on} n={`${bdt(recovered)} recovered value`} c="var(--ok)" percent icon="recovery" />
      </div>
      <div className="r2 dashboard-primary">
        <div className="card"><div className="ch"><h2>AI prediction: inventory risk trend</h2><span className="n">Next 30 days: <b>{Math.round(mu).toLocaleString('en-IN')} units</b> ({Math.max(0, Math.round(mu - sd)).toLocaleString('en-IN')}–{Math.round(mu + sd).toLocaleString('en-IN')})</span></div>
          <Forecast ms={ms} />
          <div className="lg"><span><i style={{ background: 'var(--brand)' }} />Sales (sample history)</span><span><i style={{ background: 'var(--lo)' }} />Forecast</span><span><i style={{ background: 'var(--lo)', opacity: .25 }} />80% range</span></div></div>
        <div className="card priority-card">
          <div className="ch"><h2>Top priority actions</h2><a href="#actions" className="n">View all →</a></div>
          {todo.length ? todo.slice(0, 3).map((x, i) => (
            <div className="priority-row" key={i}>
              <span className="priority-index">{i + 1}</span>
              <div className="priority-copy"><b>{x.title}</b><span>{x.type} · {bdt(x.r.exposure)} at risk</span></div>
              <span className={'b ' + x.r.level}>{x.r.level}</span>
            </div>
          )) : <p className="n">No priority actions right now.</p>}
        </div>
      </div>
      <div className="r2 dashboard-secondary">
        <div className="card risk-distribution">
          <div className="ch"><h2>Risk distribution</h2><a href="#loss" className="n">View details →</a></div>
          <div className="risk-content"><Ring data={dist} on={on} /><div className="risk-legend">
            {dist.map(([l, v]) => <div className="lr" key={l}><span><i className="dot" style={{ background: COL[l] }} />{l}</span><b>{bdt(v)}</b></div>)}
          </div></div>
        </div>
        <div className="card ai-recommendation">
          <div className="ai-recommendation-copy">
            <span className="eyebrow">AI recommendation</span>
            <h2>{todo[0]?.title || 'Your inventory is looking healthy'}</h2>
            <p>{todo[0]?.why || 'No urgent actions are needed. Keep monitoring demand and expiry dates.'}</p>
            <a className="btn" href="#recommendations">View action plan <span aria-hidden="true">→</span></a>
          </div>
          <div className="ai-bars" aria-hidden="true"><i /><i /><i /><i /><i /></div>
        </div>
      </div>
      {alerts.length > 0 && <div className="dashboard-alerts" aria-label="Inventory alerts">
        {alerts.slice(0, 2).map((a, i) => <div className="li" key={i}><span className={'b ' + a[0]}>{a[0] === 'High' ? 'Critical' : 'Warning'}</span><p>{a[1]}</p></div>)}
      </div>}
    </>
  )
}
