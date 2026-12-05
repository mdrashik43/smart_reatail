import { analyse, recs, bdt, sum, forecast, addDays } from './engine'
import { Num } from './ui'

const COLORS = { High: 'var(--hi)', Medium: 'var(--md)', Low: 'var(--lo)', Safe: 'var(--ok)' }

function Forecast({ products }) {
  const f = forecast(products)
  const W = 640, H = 250, L = 36, R = 8, T = 10, B = 26
  const mx = Math.ceil(Math.max(...f.hist, ...f.fc.map(c => c.hi)) * 1.1 / 10) * 10 || 10
  const nh = f.hist.length, n = nh + f.fc.length - 1
  const x = i => L + i / n * (W - L - R), y = v => T + (1 - v / mx) * (H - T - B)
  const pt = (i, v) => x(i).toFixed(1) + ' ' + y(v).toFixed(1)
  const hl = f.hist.map((v, i) => (i ? 'L' : 'M') + pt(i, v)).join('')
  const area = hl + `L${pt(nh - 1, 0)}L${pt(0, 0)}Z`
  const fl = [[nh - 1, f.hist[nh - 1]], ...f.fc.map((c, i) => [nh + i, c.v])].map(([i, v], k) => (k ? 'L' : 'M') + pt(i, v)).join('')
  const band = f.fc.map((c, i) => (i ? 'L' : 'M') + pt(nh + i, c.hi)).join('') + [...f.fc].reverse().map((c, i) => 'L' + pt(n - i, c.lo)).join('') + 'Z'
  return (
    <>
      <svg className="fc" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Demand forecast">
        <defs><linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: 'var(--brand)', stopOpacity: 0.35 }} /><stop offset="1" style={{ stopColor: 'var(--brand)', stopOpacity: 0 }} /></linearGradient></defs>
        {[0, .25, .5, .75, 1].map(t => { const v = Math.round(mx * t); return <g key={t}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} style={{ stroke: 'var(--line)' }} /><text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="10" style={{ fill: 'var(--mute)' }}>{v}</text></g> })}
        <path d={area} fill="url(#hg)" />
        <path d={band} style={{ fill: 'var(--lo)', opacity: 0.28 }} />
        <path d={hl} className="draw" pathLength="1" style={{ fill: 'none', stroke: 'var(--brand)', strokeWidth: 2.2 }} />
        <path d={fl} className="draw" pathLength="1" style={{ fill: 'none', stroke: 'var(--lo)', strokeWidth: 2.2, animationDelay: '.7s' }} />
        <line x1={x(nh - 1)} x2={x(nh - 1)} y1={T} y2={H - B} strokeDasharray="3 4" style={{ stroke: 'var(--mute)' }} />
        <text x={L} y={H - 6} fontSize="10" style={{ fill: 'var(--mute)' }}>30 days ago</text>
        <text x={x(nh - 1)} y={H - 6} fontSize="10" textAnchor="middle" style={{ fill: 'var(--mute)' }}>Today</text>
        <text x={W - R} y={H - 6} fontSize="10" textAnchor="end" style={{ fill: 'var(--mute)' }}>+30 days</text>
      </svg>
      <div className="legend">
        <span><i className="sw" style={{ background: 'var(--brand)' }} />Sales (sample history)</span>
        <span><i className="sw" style={{ background: 'var(--lo)' }} />Forecast</span>
        <span><i className="sw" style={{ background: 'var(--lo)', opacity: 0.35 }} />Range (±6%)</span>
      </div>
      <p className="n">Weekly-pattern projection of sample sales, not a trained model.</p>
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
          <div className="hd"><h2>Demand forecast</h2><span className="n">Next 30 days: <b>{f.total.toLocaleString('en-IN')}</b> units ({f.lo.toLocaleString('en-IN')} to {f.hi.toLocaleString('en-IN')})</span></div>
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
