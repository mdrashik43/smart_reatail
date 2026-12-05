import { useState, useRef, useEffect } from 'react'
import { analyse, recs, bdt, sum, forecast, addDays } from './engine'
import { Num } from './ui'

const COLORS = { High: 'var(--hi)', Medium: 'var(--md)', Low: 'var(--lo)', Safe: 'var(--ok)' }

const dayDate = i => new Date(addDays(i) + 'T12:00:00')
const fmtD = i => dayDate(i).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const fmtW = i => dayDate(i).toLocaleDateString('en-GB', { weekday: 'long' })
const curve = (pts, m = 'M') => pts.length ? m + pts[0][0].toFixed(1) + ',' + pts[0][1].toFixed(1) + pts.slice(1).map((p, k) => {
  const a = pts[k - 1] || pts[k], b = pts[k], c = p, e = pts[k + 2] || p, t = 0.16
  return `C${(b[0] + (c[0] - a[0]) * t).toFixed(1)},${(b[1] + (c[1] - a[1]) * t).toFixed(1)} ${(c[0] - (e[0] - b[0]) * t).toFixed(1)},${(c[1] - (e[1] - b[1]) * t).toFixed(1)} ${c[0].toFixed(1)},${c[1].toFixed(1)}`
}).join('') : ''

function Forecast({ products }) {
  const f = forecast(products)
  const [win, setWin] = useState(30), [show, setShow] = useState({ s: true, f: true, r: true }), [hv, setHv] = useState(null)
  const box = useRef(null), [W, setW] = useState(640)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const fit = () => setW(Math.max(280, Math.round(el.clientWidth)))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const H = Math.round(Math.min(230, Math.max(170, W * 0.32))), L = 36, R = 12, T = 12, B = 26
  const hs = f.hist.slice(f.hist.length - win), fs = f.fc.slice(0, win), nh = hs.length, N = nh + fs.length
  const all = [...hs, ...fs.map(c => c.lo), ...fs.map(c => c.hi)]
  const yMin = Math.max(0, Math.floor(Math.min(...all) * 0.85 / 5) * 5), yMax = Math.max(yMin + 10, Math.ceil(Math.max(...all) * 1.08 / 5) * 5)
  const x = i => L + i / (N - 1) * (W - L - R), y = v => T + (1 - (v - yMin) / (yMax - yMin)) * (H - T - B)
  const hp = hs.map((v, i) => [x(i), y(v)]), fp = [hp[nh - 1], ...fs.map((c, i) => [x(nh + i), y(c.v)])]
  const up = fs.map((c, i) => [x(nh + i), y(c.hi)]), lowRev = fs.map((c, i) => [x(nh + i), y(c.lo)]).reverse()
  const area = curve(hp) + `L${hp[nh - 1][0].toFixed(1)},${H - B}L${hp[0][0].toFixed(1)},${H - B}Z`
  const band = curve(up) + curve(lowRev, 'L') + 'Z'
  const ticks = [0, 1, 2, 3, 4].map(k => Math.round(yMin + k * (yMax - yMin) / 4))
  const xt = [0, 1, 2, 3, 4].map(k => Math.round(k * (N - 1) / 4)).filter(i => Math.abs(i - (nh - 1)) > 2)
  const sumF = sum(fs, c => c.v), sumH = sum(hs, v => v), ch = sumH ? (sumF / sumH - 1) * 100 : 0
  const peak = fs.reduce((b, c, i) => (c.v > fs[b].v ? i : b), 0)
  const at = hv == null ? null : hv < nh ? { hist: true, v: hs[hv], off: hv - (nh - 1) } : { hist: false, c: fs[hv - nh], off: hv - nh + 1 }
  const pick = e => { const r = e.currentTarget.getBoundingClientRect(); setHv(Math.max(0, Math.min(N - 1, Math.round(((e.clientX - r.left) / r.width * W - L) / (W - L - R) * (N - 1))))) }
  const key = e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setHv(h => Math.max(0, Math.min(N - 1, (h == null ? nh - 1 : h) + (e.key === 'ArrowRight' ? 1 : -1)))) }
    else if (e.key === 'Escape') setHv(null)
  }
  const tog = k => setShow(s => ({ ...s, [k]: !s[k] }))
  const tipX = hv == null ? 0 : x(hv), flip = tipX > W * 0.6
  return (
    <>
      <div className="fct">
        <div className="wsel" role="group" aria-label="Chart window">{[7, 15, 30].map(n => <button key={n} aria-pressed={win === n} onClick={() => { setWin(n); setHv(null) }}>{n} days</button>)}</div>
        <div className="fcs">
          <span>Next {win} days <b>{Math.round(sumF).toLocaleString('en-IN')}</b> units ({Math.round(sum(fs, c => c.lo)).toLocaleString('en-IN')} to {Math.round(sum(fs, c => c.hi)).toLocaleString('en-IN')})</span>
          <span className={ch >= 0 ? 'up' : 'dn'}>{ch >= 0 ? '▲' : '▼'} {Math.abs(ch).toFixed(1)}% vs last {win} days</span>
          <span>Busiest <b>{fmtW(peak + 1)}</b></span>
        </div>
      </div>
      <div className="fcw" ref={box}>
        <svg viewBox={`0 0 ${W} ${H}`} height={H} tabIndex={0} role="img" aria-label={`Demand forecast, ${win} days of sales history and ${win} days ahead. Use left and right arrow keys to read values.`}
          onPointerMove={pick} onPointerDown={pick} onPointerLeave={e => { if (e.pointerType === 'mouse') setHv(null) }} onKeyDown={key} onBlur={() => setHv(null)}>
          <defs><linearGradient id="hg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: 'var(--brand)', stopOpacity: 0.32 }} /><stop offset="1" style={{ stopColor: 'var(--brand)', stopOpacity: 0 }} /></linearGradient></defs>
          {ticks.map(v => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} strokeDasharray="2 5" style={{ stroke: 'var(--line)' }} /><text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="11" style={{ fill: 'var(--mute)' }}>{v}</text></g>)}
          {xt.map(i => <text key={i} x={x(i)} y={H - 7} fontSize="11" textAnchor={i === 0 ? 'start' : i === N - 1 ? 'end' : 'middle'} style={{ fill: 'var(--mute)' }}>{fmtD(i < nh ? i - (nh - 1) : i - nh + 1)}</text>)}
          <line x1={x(nh - 1)} x2={x(nh - 1)} y1={T} y2={H - B} strokeDasharray="3 4" style={{ stroke: 'var(--mute)', opacity: 0.7 }} />
          <text x={x(nh - 1)} y={H - 7} fontSize="11" fontWeight="700" textAnchor="middle" style={{ fill: 'var(--ink)' }}>Today</text>
          {show.s && <g key={'h' + win}><path d={area} fill="url(#hg2)" className="fin" /><path d={curve(hp)} className="dr" pathLength="1" style={{ fill: 'none', stroke: 'var(--brand)', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' }} /></g>}
          {show.r && <path key={'b' + win} d={band} className="fin" style={{ fill: 'var(--lo)', opacity: 0.2, animationDelay: '.5s' }} />}
          {show.f && <path key={'f' + win} d={curve(fp)} className="fin" strokeDasharray="5 4" style={{ fill: 'none', stroke: 'var(--lo)', strokeWidth: 2.4, strokeLinecap: 'round', animationDelay: '.6s' }} />}
          {at && <g pointerEvents="none">
            <line x1={x(hv)} x2={x(hv)} y1={T} y2={H - B} style={{ stroke: at.hist ? 'var(--brand)' : 'var(--lo)', opacity: 0.55 }} />
            <circle cx={x(hv)} cy={y(at.hist ? at.v : at.c.v)} r="9" style={{ fill: at.hist ? 'var(--brand)' : 'var(--lo)', opacity: 0.2 }} />
            <circle cx={x(hv)} cy={y(at.hist ? at.v : at.c.v)} r="4.5" strokeWidth="2.5" style={{ fill: at.hist ? 'var(--brand)' : 'var(--lo)', stroke: 'var(--card)' }} />
          </g>}
        </svg>
        {at && <div className="ftip" style={{ left: (tipX / W * 100) + '%', transform: flip ? 'translateX(calc(-100% - 12px))' : 'translateX(12px)' }}>
          <b>{fmtW(at.off).slice(0, 3)}, {fmtD(at.off)}</b> <span className="n">{at.off === 0 ? 'Today' : at.off < 0 ? `${-at.off} days ago` : `In ${at.off} days`}</span>
          <div><i className="sw" style={{ background: at.hist ? 'var(--brand)' : 'var(--lo)' }} />{at.hist ? 'Sales' : 'Forecast'} <b>{Math.round(at.hist ? at.v : at.c.v)}</b> units</div>
          {!at.hist && <div className="n">Likely range {Math.round(at.c.lo)} to {Math.round(at.c.hi)}</div>}
        </div>}
      </div>
      <div className="legend">
        <button aria-pressed={show.s} onClick={() => tog('s')}><i className="sw" style={{ background: 'var(--brand)' }} />Sales (sample history)</button>
        <button aria-pressed={show.f} onClick={() => tog('f')}><i className="sw" style={{ background: 'var(--lo)' }} />Forecast</button>
        <button aria-pressed={show.r} onClick={() => tog('r')}><i className="sw" style={{ background: 'var(--lo)', opacity: 0.35 }} />Range (±6%)</button>
      </div>
      <p className="n">Hover, touch or use the arrow keys to read a day. Weekly-pattern projection of sample sales, not a trained model.</p>
    </>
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
  const f = forecast(products), list = recs(rows, cfg), top = list[0]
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
        <div className="card">
          <div className="hd"><h2>Demand forecast</h2></div>
          <Forecast products={products} />
        </div>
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
