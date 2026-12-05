import { useState, useEffect, useRef, useMemo } from 'react'
import { analyse, recs, bdt, sum, addDays } from './engine'
import { Num } from './ui'

const COLORS = { High: 'var(--hi)', Medium: 'var(--md)', Low: 'var(--lo)', Safe: 'var(--ok)' }

const rnd = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const WKD = [1, .98, .94, .94, 1.02, 1.22, 1.16]
const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1)

// Sample daily history built from each product's 30-day sales, then a weekday-pattern + smoothed-level projection.
function fit(y, dw) {
  const all = mean(y) || 1
  const idx = Array.from({ length: 7 }, (_, k) => { const v = y.filter((_x, i) => dw[i] === k); return v.length ? mean(v) / all : 1 })
  let lvl = y[0] / idx[dw[0]]
  const err = []
  y.forEach((v, i) => { if (i) { err.push(v - lvl * idx[dw[i]]); lvl = .2 * v / idx[dw[i]] + .8 * lvl } })
  const e = err.slice(-28)
  return { lvl, idx, sigma: Math.sqrt(mean(e.map(x => x * x))) }
}
function build(products) {
  const N = 56, t0 = new Date(); t0.setHours(0, 0, 0, 0)
  const day = k => { const d = new Date(t0); d.setDate(d.getDate() + k); return d }
  const days = Array.from({ length: N }, (_, i) => day(i - (N - 1))), dw = days.map(d => d.getDay())
  const u = Array(N).fill(0), r = Array(N).fill(0)
  products.forEach(p => {
    const g = rnd(p.id * 977 + 5)
    days.forEach((d, i) => { const q = Math.max(0, p.s30 / 30 * WKD[d.getDay()] * (.8 + .4 * g())); u[i] += q; r[i] += q * p.price })
  })
  const out = {}
  ;[['u', u], ['r', r]].forEach(([k, y]) => {
    const m = fit(y, dw)
    out[k] = {
      hist: y.slice(-30).map((v, i) => ({ v, d: days[N - 30 + i] })),
      fc: Array.from({ length: 30 }, (_, h) => { const d = day(h + 1), v = m.lvl * m.idx[d.getDay()], s = 1.28 * m.sigma * Math.sqrt(1 + (h + 1) / 10); return { v, lo: Math.max(0, v - s), hi: v + s, d, s2: s * s } }),
    }
  })
  return out
}
const niceStep = raw => { const p = 10 ** Math.floor(Math.log10(raw)), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p }
const cr = ps => ps.map((p, i) => {
  if (!i) return `M${p[0].toFixed(1)},${p[1].toFixed(1)}`
  const a = ps[i - 2] || ps[i - 1], b = ps[i - 1], c = ps[i + 1] || p
  return `C${(b[0] + (p[0] - a[0]) / 6).toFixed(1)},${(b[1] + (p[1] - a[1]) / 6).toFixed(1)} ${(p[0] - (c[0] - b[0]) / 6).toFixed(1)},${(p[1] - (c[1] - b[1]) / 6).toFixed(1)} ${p[0].toFixed(1)},${p[1].toFixed(1)}`
}).join('')
const dt = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

function Forecast({ products }) {
  const M = useMemo(() => build(products), [products])
  const [H, setH] = useState(30), [met, setMet] = useState('u'), [hv, setHv] = useState(null), [w, setW] = useState(640)
  const ref = useRef(null)
  useEffect(() => { const ro = new ResizeObserver(e => setW(Math.max(260, Math.round(e[0].contentRect.width)))); ro.observe(ref.current); return () => ro.disconnect() }, [])
  const S = M[met], hist = S.hist, fc = S.fc.slice(0, H), nh = hist.length, n = nh + fc.length
  const sm = w < 480, ht = sm ? 250 : 310, L = sm ? 38 : 48, R = 12, T = 18, B = 30
  const fm = v => (met === 'u' ? Math.round(v).toLocaleString('en-IN') : bdt(v)), tk = v => (met === 'u' ? v : v >= 1000 ? Math.round(v / 1000) + 'k' : v)
  const mx = Math.max(...hist.map(p => p.v), ...fc.map(p => p.hi)) * 1.08, st = niceStep(mx / 4), top = st * Math.ceil(mx / st)
  const x = i => L + i / (n - 1) * (w - L - R), y = v => T + (1 - v / top) * (ht - T - B), sw = (w - L - R) / (n - 1)
  const all = [...hist, ...fc], hp = hist.map((p, i) => [x(i), y(p.v)]), fp = [hp[nh - 1], ...fc.map((p, i) => [x(nh + i), y(p.v)])]
  const up = fc.map((p, i) => [x(nh + i), y(p.hi)]), lo = fc.map((p, i) => [x(nh + i), y(p.lo)]).reverse()
  const band = `M${fp[0][0]},${fp[0][1]}` + up.map(p => `L${p[0]},${p[1]}`).join('') + lo.map(p => `L${p[0]},${p[1]}`).join('') + 'Z'
  const area = cr(hp) + `L${x(nh - 1)},${y(0)}L${x(0)},${y(0)}Z`
  const tot = sum(fc, p => p.v), prev = sum(hist.slice(-H), p => p.v), sd = Math.sqrt(sum(fc, p => p.s2))
  const pk = fc.reduce((b, p, i) => (p.v > fc[b].v ? i : b), 0), step = sm ? 10 : 6
  const mv = e => { const r = e.currentTarget.getBoundingClientRect(); setHv(Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left - L) / (w - L - R) * (n - 1))))) }
  const hp1 = hv != null ? all[hv] : null, tx = hv != null && x(hv) > w - 170 ? x(hv) - 164 : hv != null ? x(hv) + 12 : 0
  return (
    <div ref={ref}>
      <div className="hd">
        <h2>Demand forecast</h2>
        <div className="tbs">
          <div className="tabs2" role="group" aria-label="Metric">{[['u', 'Units'], ['r', 'Revenue']].map(([k, l]) => <button key={k} className={k === met ? 'on' : ''} onClick={() => setMet(k)}>{l}</button>)}</div>
          <div className="tabs2" role="group" aria-label="Forecast period">{[7, 15, 30].map(k => <button key={k} className={k === H ? 'on' : ''} onClick={() => setH(k)}>{k}d</button>)}</div>
        </div>
      </div>
      <div className="fcs">
        <div><b>{fm(tot)}</b><span className="n">expected in next {H} days{met === 'u' ? ' (units)' : ''}</span></div>
        <div><b style={{ color: tot >= prev ? 'var(--ok)' : 'var(--hi)' }}>{tot >= prev ? '▲' : '▼'} {Math.abs(Math.round((tot / (prev || 1) - 1) * 100))}%</b><span className="n">vs previous {H} days</span></div>
        <div><b>{fm(Math.max(0, tot - sd))} to {fm(tot + sd)}</b><span className="n">likely range</span></div>
      </div>
      <svg className="fcx" width={w} height={ht} viewBox={`0 0 ${w} ${ht}`} role="img" aria-label="Demand: last 30 days and forecast" onPointerMove={mv} onPointerDown={mv} onPointerLeave={() => setHv(null)}>
        <defs><linearGradient id="fg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: 'var(--brand)', stopOpacity: .38 }} /><stop offset="1" style={{ stopColor: 'var(--brand)', stopOpacity: 0 }} /></linearGradient></defs>
        {all.map((p, i) => [5, 6].includes(p.d.getDay()) && <rect key={'w' + i} x={Math.max(L, x(i) - sw / 2)} y={T} width={sw} height={ht - T - B} style={{ fill: 'var(--mute)', opacity: .07 }} />)}
        {Array.from({ length: Math.round(top / st) + 1 }, (_, k) => k * st).map(v => <g key={v}><line x1={L} x2={w - R} y1={y(v)} y2={y(v)} strokeDasharray={v ? '2 4' : ''} style={{ stroke: 'var(--line)' }} /><text x={L - 7} y={y(v) + 4} textAnchor="end" fontSize="11" style={{ fill: 'var(--mute)' }}>{tk(v)}</text></g>)}
        {all.map((p, i) => i % step === 0 && Math.abs(i - (nh - 1)) > 3 && <text key={'x' + i} x={x(i)} y={ht - 9} textAnchor="middle" fontSize="11" style={{ fill: 'var(--mute)' }}>{dt(p.d)}</text>)}
        <path d={area} fill="url(#fg1)" className="fi" style={{ animationDelay: '.5s' }} />
        <path d={band} className="fi" style={{ fill: 'var(--lo)', opacity: .22 }} />
        <path d={cr(hp)} className="draw" pathLength="1" style={{ fill: 'none', stroke: 'var(--brand)', strokeWidth: 2.6, strokeLinecap: 'round' }} />
        <path d={cr(fp)} className="fi" strokeDasharray="7 6" style={{ fill: 'none', stroke: 'var(--lo)', strokeWidth: 2.6, strokeLinecap: 'round' }} />
        <line x1={x(nh - 1)} x2={x(nh - 1)} y1={T} y2={ht - B} strokeDasharray="3 4" style={{ stroke: 'var(--mute)' }} />
        <g transform={`translate(${x(nh - 1)},${ht - 9})`}><rect x="-19" y="-13" width="38" height="18" rx="9" style={{ fill: 'var(--brand)' }} /><text y="0" textAnchor="middle" fontSize="11" fontWeight="700" style={{ fill: 'var(--bg)' }}>Today</text></g>
        <circle cx={x(nh + pk)} cy={y(fc[pk].v)} r="4.5" className="fi" style={{ fill: 'var(--card)', stroke: 'var(--lo)', strokeWidth: 2.5 }} />
        {!sm && <text x={x(nh + pk)} y={y(fc[pk].hi) - 8} textAnchor="middle" fontSize="11" fontWeight="600" className="fi" style={{ fill: 'var(--ink)' }}>Peak {dt(fc[pk].d)}</text>}
        {hv != null && <g pointerEvents="none">
          <line x1={x(hv)} x2={x(hv)} y1={T} y2={ht - B} style={{ stroke: 'var(--brand)' }} />
          <circle cx={x(hv)} cy={y(hp1.v)} r="5.5" style={{ fill: 'var(--card)', stroke: hv < nh ? 'var(--brand)' : 'var(--lo)', strokeWidth: 3 }} />
          <rect x={tx} y={T + 4} width="152" height={hv < nh ? 48 : 64} rx="9" style={{ fill: 'var(--ink)' }} />
          <text x={tx + 11} y={T + 22} fontSize="11.5" style={{ fill: 'var(--bg)', opacity: .75 }}>{dt(hp1.d)}{[5, 6].includes(hp1.d.getDay()) ? ' (weekend)' : ''}</text>
          <text x={tx + 11} y={T + 41} fontSize="14" fontWeight="700" style={{ fill: 'var(--bg)' }}>{fm(hp1.v)}{hv < nh ? '' : ' forecast'}</text>
          {hv >= nh && <text x={tx + 11} y={T + 58} fontSize="11" style={{ fill: 'var(--bg)', opacity: .75 }}>{fm(hp1.lo)} to {fm(hp1.hi)}</text>}
        </g>}
      </svg>
      <div className="legend">
        <span><i className="sw" style={{ background: 'var(--brand)' }} />Sales (sample history)</span>
        <span><i className="sw" style={{ background: 'var(--lo)' }} />Forecast</span>
        <span><i className="sw" style={{ background: 'var(--lo)', opacity: .35 }} />Likely range (widens over time)</span>
        <span><i className="sw" style={{ background: 'var(--mute)', opacity: .3 }} />Fri and Sat</span>
      </div>
      <p className="n">Sample history is generated from each product's 30-day sales. The forecast uses the weekday pattern and recent level, not a trained model.</p>
    </div>
  )
}

function Donut({ data, center }) {
  const C = 339.3, t = sum(data, d => d[1]) || 1
  let o = 0
  return (
    <svg className="donut" width="170" height="170" viewBox="0 0 140 140">
      <circle cx="70" cy="70" r="54" style={{ stroke: 'var(--line)' }} />
      {data.map(([l, v]) => {
        const len = v / t * C, off = o
        o += len
        return <circle key={l} className="seg" cx="70" cy="70" r="54" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" style={{ stroke: COLORS[l] }} />
      })}
      <text x="70" y="68" textAnchor="middle" fontSize="15" fontWeight="700" style={{ fill: 'var(--ink)' }}>{center}</text>
      <text x="70" y="84" textAnchor="middle" fontSize="8" style={{ fill: 'var(--mute)' }}>in stock, at cost</text>
    </svg>
  )
}

const K = ({ k, v, n, pct, color, money = true }) => (
  <div className="card">
    <div className="k">{k}</div>
    <div className="v" style={color ? { color } : null}><Num v={v} money={money} /></div>
    <div className="n">{n}</div>
    {pct != null && <div className="kbar"><i style={{ width: Math.min(100, pct) + '%', background: color || 'var(--brand)' }} /></div>}
  </div>
)

export function Dashboard({ products, sales, actions, cfg }) {
  const rows = analyse(products), live = rows.filter(r => r.level !== 'Expired'), expired = rows.filter(r => r.level === 'Expired')
  const invVal = sum(products, p => sum(p.batches, b => b.qty * p.cost))
  const expo = sum(live, r => r.exposure), lost = sum(expired, r => r.exposure), rec = sum(sales.filter(s => s.rec), s => s.rev)
  const list = recs(rows, cfg), top = list[0]
  const dist = ['High', 'Medium', 'Low', 'Safe'].map(l => [l, sum(live.filter(r => r.level === l), r => r.b.qty * r.p.cost)])
  const byP = {}
  live.forEach(r => { byP[r.p.name] = (byP[r.p.name] || 0) + r.exposure })
  const bars = Object.entries(byP).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5), mx = bars[0] ? bars[0][1] : 1
  const hi = live.filter(r => r.level === 'High').length
  const over = actions.filter(a => a.status !== 'Done' && a.due && a.due < addDays(0)).length
  const al = []
  if (expired.length) al.push(['Critical', `${expired.length} expired batch${expired.length > 1 ? 'es' : ''}: ${bdt(lost)} lost. Remove from sale and check supplier credit.`])
  if (hi) al.push(['Critical', `${hi} high-risk batch${hi > 1 ? 'es' : ''} need action now.`])
  if (over) al.push(['Warning', `${over} action${over > 1 ? 's are' : ' is'} overdue.`])
  if (!al.length) al.push(['OK', 'No urgent alerts.'])
  return (
    <>
      <h1>Dashboard</h1>
      <p className="sub">{cfg.bizName}: inventory risk, demand and recovery at a glance. Sample data runs in your browser; the backend is in progress.</p>
      <div className="grid">
        <K k="Estimated exposure" v={expo} n={`${invVal ? Math.round(expo / invVal * 100) : 0}% of inventory, not yet lost`} pct={invVal ? expo / invVal * 100 : 0} />
        <K k="Actual expired loss" v={lost} n="expired stock at cost" pct={invVal ? lost / invVal * 100 : 0} color="var(--hi)" />
        <K k="Recovered value" v={rec} n="discounted sales of at-risk stock" color="var(--ok)" />
        <K k="Inventory value" v={invVal} n={`${products.length} products, ${rows.length} batches`} />
      </div>
      <div className="dg a">
        <div className="card"><Forecast products={products} /></div>
        <div className="card">
          <div className="hd"><h2>Top priority actions</h2><a className="vl" href="#actions">View all</a></div>
          {list.slice(0, 4).map((x, i) => (
            <div className="pl" key={i}>
              <i className="pd" style={{ background: COLORS[x.r.level] }} />
              <div className="grow"><b>{x.title}</b><span className="n">{x.type} · {x.r.d} days left</span></div>
              <span className="pv">{bdt(x.r.exposure)}</span>
            </div>
          ))}
          {!list.length && <p className="n">Nothing needs action.</p>}
        </div>
      </div>
      <div className="dg b">
        <div className="card">
          <h2>Risk distribution</h2>
          <div className="dwrap">
            <Donut data={dist} center={bdt(sum(dist, d => d[1]))} />
            <div className="dleg">{dist.map(([l, v]) => <div className="dl" key={l}><span><i className="pd" style={{ background: COLORS[l], display: 'inline-block', marginRight: 8 }} />{l}</span><b>{bdt(v)}</b></div>)}</div>
          </div>
        </div>
        <div className="card aic">
          <h2>AI recommendation</h2>
          {top ? <><div style={{ fontWeight: 700 }}>{top.title}</div><p className="n" style={{ margin: '8px 0 14px' }}>{top.why}</p><a className="btn" href="#recommendations">View plan</a></> : <p className="n">No at-risk stock to recommend on.</p>}
        </div>
      </div>
      <div className="dg b">
        <div className="card">
          <h2>Exposure by product</h2>
          {bars.length ? bars.map(([name, v]) => <div className="bar" key={name}><span>{name}</span><i style={{ width: Math.max(4, v / mx * 55) + '%' }} /><span>{bdt(v)}</span></div>) : <p className="n">No exposure.</p>}
        </div>
        <div className="card">
          <h2>Alerts</h2>
          {al.map(([t, m], i) => <div className="al" key={i}><span className={'b ' + (t === 'Critical' ? 'High' : t === 'Warning' ? 'Medium' : 'Safe')}>{t}</span><span>{m}</span></div>)}
        </div>
      </div>
    </>
  )
}
