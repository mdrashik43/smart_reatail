import { Fragment, useState, useEffect } from 'react'
import { ImportPage, LossCenter, Actions, Claims, Ledger, CFG0 } from './loss'
import { Simulator, Redistribution, Assistant } from './extra'
import { seed, analyse, recs, bdt, daysTo, sum } from './engine'

function toThumb(file) {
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
const Thumb = ({ src, name }) => (src ? <img className="thumb" src={src} alt={name} /> : <div className="thumb ph">{name.slice(0, 1)}</div>)

const NAV = [['dashboard', '◈  Dashboard'], ['inventory', '▤  Inventory'], ['import', '⤒  Import CSV'], ['loss', '⚠  Loss Center'], ['actions', '☑  Action Center'], ['claims', '✉  Supplier Claims'], ['ledger', '◎  Recovery Ledger'], ['recommendations', '✦  AI Recommendations'], ['simulator', '⇄  What-If Simulator'], ['redistribution', '⇆  Stock Redistribution'], ['assistant', '✧  AI Assistant'], ['sales', '◔  Sales']]
const COL = { High: 'var(--hi)', Medium: 'var(--md)', Low: 'var(--lo)', Safe: 'var(--ok)' }

function useHash() {
  const get = () => (location.hash || '#dashboard').slice(1)
  const [h, setH] = useState(get)
  useEffect(() => {
    const f = () => setH(get())
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return NAV.some(n => n[0] === h) ? h : 'dashboard'
}

function Num({ v, money }) {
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

const Badge = ({ l }) => <span className={'b ' + l}>{l}</span>
const Stat = ({ k, v, n, money }) => (
  <div className="card"><div className="k">{k}</div><div className="v"><Num v={v} money={money} /></div><div className="n">{n}</div></div>
)

function Donut({ data }) {
  const C = 339.3, t = sum(data, x => x[1]) || 1
  let o = 0
  return (
    <svg className="donut" width="170" height="170" viewBox="0 0 140 140">
      <circle cx="70" cy="70" r="54" style={{ stroke: 'var(--line)' }} />
      {data.map(([l, c]) => {
        const len = c / t * C, off = o
        o += len
        return <circle key={l} className="seg" cx="70" cy="70" r="54" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" style={{ stroke: COL[l] }} />
      })}
      <text x="70" y="68" textAnchor="middle" fontSize="26">{t}</text>
      <text x="70" y="86" textAnchor="middle" fontSize="9" style={{ fill: 'var(--mute)', fontWeight: 500 }}>BATCHES</text>
    </svg>
  )
}

function Dashboard({ products, sales }) {
  const rows = analyse(products), live = rows.filter(r => r.level !== 'Expired')
  const exp = sum(live, r => r.exposure), actual = sum(rows.filter(r => r.level === 'Expired'), r => r.exposure)
  const recovered = sum(sales.filter(s => s.rec), s => s.rev)
  const byP = {}
  live.forEach(r => { byP[r.p.name] = (byP[r.p.name] || 0) + r.exposure })
  const top = Object.entries(byP).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 6), mx = top[0] ? top[0][1] : 1
  const dist = ['High', 'Medium', 'Low', 'Safe'].map(l => [l, live.filter(r => r.level === l).length])
  return (
    <>
      <div className="hero">
        <div>
          <div className="eyebrow">Inventory intelligence</div>
          <h1>{bdt(exp)} at risk. Let’s save it.</h1>
          <p>StockSave AI checks whether each batch can realistically sell before it expires, then tells you what to do about it.</p>
        </div>
        <a className="btn" href="#recommendations">See how to recover it →</a>
      </div>
      <div className="note">Prototype: sample data runs in your browser. Django + PostgreSQL backend is in progress.</div>
      <div className="grid">
        <Stat k="Inventory value" v={sum(products, p => sum(p.batches, b => b.qty * p.cost))} money n="at purchase cost" />
        <Stat k="Units in stock" v={sum(products, p => sum(p.batches, b => b.qty))} n={`${products.length} products · ${rows.length} batches`} />
        <Stat k="Near expiry (≤30d)" v={live.filter(r => r.d <= 30).length} n="batches" />
        <Stat k="Slow-moving" v={products.filter(p => p.s30 / 30 < 2.5).length} n="products under 2.5 units/day" />
        <Stat k="High-risk batches" v={live.filter(r => r.level === 'High').length} n="need action now" />
        <Stat k="Estimated exposure" v={exp} money n="projected, not yet lost" />
        <Stat k="Actual expired loss" v={actual} money n="already expired" />
        <Stat k="Recovered value" v={recovered} money n="discounted sales of at-risk stock" />
      </div>
      <div className="two">
        <div className="card">
          <h2>Estimated exposure by product</h2>
          {top.length ? top.map(([n, v]) => (
            <div className="bar" key={n}><span>{n}</span><i style={{ width: Math.max(4, v / mx * 55) + '%' }} /><span>{bdt(v)}</span></div>
          )) : <p className="n">No exposure.</p>}
        </div>
        <div className="card">
          <h2>Batches by risk level</h2>
          <Donut data={dist} />
          {dist.map(([l, c]) => (
            <div className="bar" key={l}><span><Badge l={l} /></span><i style={{ width: Math.max(4, c * 28), background: COL[l] }} /><span>{c}</span></div>
          ))}
        </div>
      </div>
    </>
  )
}

function EditPanel({ p, onSave, onClose }) {
  const [d, setD] = useState({ img: p.img || '', name: p.name, cat: p.cat, sup: p.sup, cost: p.cost, price: p.price, s30: p.s30 })
  const [bs, setBs] = useState(p.batches.map(b => ({ ...b })))
  const [err, setErr] = useState('')
  const set = k => e => setD({ ...d, [k]: e.target.value })
  const setB = (i, k) => e => setBs(bs.map((b, j) => (j === i ? { ...b, [k]: e.target.value } : b)))
  const save = () => {
    const cost = +d.cost, price = +d.price
    if (!d.name.trim() || cost <= 0 || price < cost) return setErr('Name is required, cost must be above 0 and price at least the cost.')
    if (bs.some(b => !String(b.no).trim() || !b.exp || b.qty === '' || +b.qty < 0)) return setErr('Every batch needs a batch number, quantity and expiry date.')
    onSave({ img: d.img, name: d.name.trim(), cat: d.cat || 'General', sup: d.sup || 'Unknown', cost, price, s30: +d.s30 || 0, batches: bs.map(b => ({ no: String(b.no).trim(), qty: +b.qty, exp: b.exp })) })
  }
  const inp = (label, k, type = 'text') => <div><label>{label}</label><input type={type} min="0" value={d[k]} onChange={set(k)} /></div>
  return (
    <div className="edit" onClick={e => e.stopPropagation()}>
      <h2>Edit product</h2>
      <div className="photo" style={{ marginBottom: 12 }}>
        <Thumb src={d.img} name={d.name || '?'} />
        <input type="file" accept="image/*" onChange={async e => { const fl = e.target.files[0]; if (fl) setD({ ...d, img: await toThumb(fl) }) }} />
        {d.img && <button className="btn g" onClick={() => setD({ ...d, img: '' })}>Remove photo</button>}
      </div>
      <div className="form">
        {inp('Name', 'name')}{inp('Category', 'cat')}{inp('Supplier', 'sup')}
        {inp('Unit cost (৳)', 'cost', 'number')}{inp('Selling price (৳)', 'price', 'number')}{inp('Sold last 30 days', 's30', 'number')}
      </div>
      <h2 style={{ marginTop: 16 }}>Batches</h2>
      {bs.map((b, i) => (
        <div className="form brow" key={i}>
          <div><label>Batch no.</label><input value={b.no} onChange={setB(i, 'no')} /></div>
          <div><label>Quantity</label><input type="number" min="0" value={b.qty} onChange={setB(i, 'qty')} /></div>
          <div><label>Expiry date</label><input type="date" value={b.exp} onChange={setB(i, 'exp')} /></div>
          <div>{bs.length > 1 && <button className="btn g" onClick={() => setBs(bs.filter((_, j) => j !== i))}>Remove batch</button>}</div>
        </div>
      ))}
      <div className="actions">
        <button className="btn g" onClick={() => setBs([...bs, { no: 'B' + Math.floor(Math.random() * 900 + 100), qty: '', exp: '' }])}>+ Add batch</button>
        <button className="btn" onClick={save}>Save changes</button>
        <button className="btn g" onClick={onClose}>Cancel</button>
      </div>
      <div className="n" style={{ color: 'var(--hi)' }}>{err}</div>
    </div>
  )
}

const EMPTY = { img: '', name: '', cat: '', qty: '', cost: '', price: '', s30: '', exp: '' }

function Inventory({ products, onAdd, onDelete, onUpdate }) {
  const [open, setOpen] = useState(null)
  const [f, setF] = useState(EMPTY), [q, setQ] = useState(''), [msg, setMsg] = useState('')
  const set = k => e => setF({ ...f, [k]: e.target.value })
  const rows = analyse(products).sort((a, b) => a.d - b.d)
    .filter(r => (r.p.name + r.p.sku + r.p.cat).toLowerCase().includes(q.toLowerCase()))
  const submit = () => {
    const qty = +f.qty, cost = +f.cost, price = +f.price
    if (!f.name.trim() || qty < 1 || cost <= 0 || price < cost || !f.exp) {
      setMsg('Fill every field. Selling price must be at least the unit cost.')
      return
    }
    onAdd({ img: f.img, name: f.name.trim(), cat: f.cat || 'General', qty, cost, price, s30: +f.s30 || 0, exp: f.exp })
    setF(EMPTY); setMsg('')
  }
  const field = (label, k, type = 'text', ph) => (
    <div><label>{label}</label><input type={type} min="0" placeholder={ph} value={f[k]} onChange={set(k)} /></div>
  )
  return (
    <>
      <h1>Inventory</h1>
      <p className="sub">Batch-wise tracking with risk based on expiry, stock and sales velocity.</p>
      <div className="card" style={{ marginBottom: 14 }}>
        <h2>Add product with first batch</h2>
        <div className="form">
          {field('Name', 'name', 'text', 'Orange Juice 1L')}{field('Category', 'cat', 'text', 'Beverages')}
          {field('Quantity', 'qty', 'number')}{field('Unit cost (৳)', 'cost', 'number')}
          {field('Selling price (৳)', 'price', 'number')}{field('Sold last 30 days', 's30', 'number')}
          {field('Expiry date', 'exp', 'date')}
          <div><label>Photo (optional)</label><div className="photo"><input type="file" accept="image/*" onChange={async e => { const fl = e.target.files[0]; if (fl) setF({ ...f, img: await toThumb(fl) }) }} />{f.img && <Thumb src={f.img} name="" />}</div></div>
          <div><button className="btn" onClick={submit}>Add product</button></div>
        </div>
        <div className="n">{msg}</div>
      </div>
      <div className="card">
        <input placeholder="Search by name, SKU or category" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 340, marginBottom: 10 }} />
        <div className="wrap">
          <table>
            <thead><tr><th>Product</th><th>Batch</th><th>Qty</th><th>Expiry</th><th>Risk</th><th>At risk</th><th>Exposure</th><th></th></tr></thead>
            <tbody>
              {rows.map(r => {
                const k = r.p.id + r.b.no, isOpen = open === k
                return (
                <Fragment key={k}>
                <tr className={'clickable' + (isOpen ? ' open' : '')} onClick={() => setOpen(isOpen ? null : k)}>
                  <td><div className="pc"><Thumb src={r.p.img} name={r.p.name} /><div><b>{isOpen ? '▾' : '▸'} {r.p.name}</b><div className="n">{r.p.sku} · {r.p.cat}</div></div></div></td>
                  <td>{r.b.no}</td><td>{r.b.qty}</td>
                  <td>{r.b.exp}<div className="n">{r.d < 0 ? `expired ${-r.d}d ago` : `${r.d} days left`}</div></td>
                  <td><Badge l={r.level} /></td><td>{r.atRisk}</td><td>{bdt(r.exposure)}</td>
                  <td><button className="btn g" onClick={e => { e.stopPropagation(); onDelete(r.p.id) }}>Delete</button></td>
                </tr>
                {isOpen && <tr className="detail"><td colSpan="8"><EditPanel p={r.p} onSave={d => { onUpdate(r.p.id, d); setOpen(null) }} onClose={() => setOpen(null)} /></td></tr>}
                </Fragment>
                )})}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}

function Recommendations({ products }) {
  const list = recs(analyse(products))
  return (
    <>
      <h1>AI Recommendations</h1>
      <p className="sub">Rule-based engine today (no external AI API). Every suggestion shows the numbers behind it.</p>
      {list.length ? list.map((x, i) => (
        <div className="card rec" key={i}>
          <div><span className="tag">{x.type}</span><Badge l={x.r.level} /></div>
          <div className="t" style={{ marginTop: 8 }}>{x.title}</div>
          <p><b>Why:</b> {x.why}</p>
        </div>
      )) : <div className="card">Nothing at risk right now.</div>}
    </>
  )
}

function Sales({ products, sales, onSale }) {
  const [pid, setPid] = useState(products[0]?.id), [qty, setQty] = useState(10), [disc, setDisc] = useState(0), [msg, setMsg] = useState('')
  const rev = fn => sum(sales.filter(fn), s => s.rev)
  const stock = p => sum(p.batches.filter(b => daysTo(b.exp) >= 0), b => b.qty)
  return (
    <>
      <h1>Sales</h1>
      <p className="sub">Sales deduct from the earliest-expiring batch first (FEFO). Discounted sales of at-risk stock count as recovery; ordinary sales do not.</p>
      <div className="grid">
        <Stat k="Ordinary sales" v={rev(s => s.d === 0)} money n="full price" />
        <Stat k="Discounted sales" v={rev(s => s.d > 0)} money n="any discount" />
        <Stat k="Recovered value" v={rev(s => s.rec)} money n="discounted, at-risk batch" />
      </div>
      <div className="card" style={{ marginBottom: 14 }}>
        <h2>Record a sale</h2>
        <div className="form">
          <div><label>Product</label>
            <select value={pid} onChange={e => setPid(+e.target.value)}>
              {products.map(p => <option key={p.id} value={p.id}>{p.name} ({stock(p)} in stock)</option>)}
            </select></div>
          <div><label>Quantity</label><input type="number" min="1" value={qty} onChange={e => setQty(+e.target.value)} /></div>
          <div><label>Discount %</label><input type="number" min="0" max="90" value={disc} onChange={e => setDisc(+e.target.value)} /></div>
          <div><button className="btn" onClick={() => setMsg(onSale(pid, qty, disc))}>Record sale</button></div>
        </div>
        <div className="n">{msg}</div>
      </div>
      <div className="card">
        <h2>Sales history</h2>
        <div className="wrap">
          <table>
            <thead><tr><th>Time</th><th>Product</th><th>Batch</th><th>Qty</th><th>Discount</th><th>Revenue</th><th>Type</th></tr></thead>
            <tbody>
              {sales.length ? sales.map(s => (
                <tr key={s.id}>
                  <td>{s.t}</td><td>{s.n}</td><td>{s.b}</td><td>{s.q}</td><td>{s.d}%</td><td>{bdt(s.rev)}</td>
                  <td>{s.rec ? <span className="b Safe">Recovery</span> : s.d > 0 ? <span className="b Low">Discounted</span> : 'Regular'}</td>
                </tr>
              )) : <tr><td colSpan="7" className="n">No sales recorded yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}

export default function App() {
  const page = useHash()
  const [products, setProducts] = useState(seed)
  const [sales, setSales] = useState([])
  const [issues, setIssues] = useState([])
  const [actions, setActions] = useState([])
  const [ledger, setLedger] = useState([])
  const [cfg, setCfg] = useState(CFG0)
  const store = { products, setProducts, issues, setIssues, actions, setActions, ledger, setLedger, cfg, setCfg }

  const addProduct = p => setProducts(ps => {
    const id = Math.max(...ps.map(x => x.id), 0) + 1
    return [...ps, { id, name: p.name, sku: 'NEW-' + String(id).padStart(3, '0'), cat: p.cat, img: p.img || '', sup: 'New supplier', ret: false, cost: p.cost, price: p.price, s30: p.s30, batches: [{ no: 'B' + id, qty: p.qty, exp: p.exp }] }]
  })
  const delProduct = id => setProducts(ps => ps.filter(p => p.id !== id))
  const updateProduct = (id, d) => setProducts(ps => ps.map(p => (p.id === id ? { ...p, ...d } : p)))

  const recordSale = (pid, qty, d) => {
    const p = products.find(x => x.id === pid)
    const live = p.batches.filter(b => b.qty > 0 && daysTo(b.exp) >= 0).sort((a, b) => a.exp.localeCompare(b.exp))
    if (!(qty >= 1) || qty > sum(live, b => b.qty)) return 'Quantity must be between 1 and available stock.'
    const lv = Object.fromEntries(analyse(products).filter(r => r.p.id === pid).map(r => [r.b.no, r.level]))
    let left = qty
    const take = {}, made = []
    for (const b of live) {
      if (left <= 0) break
      const t = Math.min(left, b.qty)
      left -= t; take[b.no] = t
      made.push({ id: crypto.randomUUID(), t: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), n: p.name, b: b.no, q: t, d, rev: t * p.price * (1 - d / 100), rec: d > 0 && ['High', 'Medium', 'Low'].includes(lv[b.no]) })
    }
    setProducts(ps => ps.map(x => x.id !== pid ? x : { ...x, s30: x.s30 + qty, batches: x.batches.map(b => take[b.no] ? { ...b, qty: b.qty - take[b.no] } : b) }))
    setSales(s => [...made.reverse(), ...s])
    return ''
  }

  return (
    <div className="app">
      <nav>
        <div className="logo">StockSave <span>AI</span></div>
        {NAV.map(([id, label]) => <a key={id} href={'#' + id} className={id === page ? 'on' : ''}>{label}</a>)}
      </nav>
      <main key={page}>
        {page === 'dashboard' && <Dashboard products={products} sales={sales} />}
        {page === 'inventory' && <Inventory products={products} onAdd={addProduct} onDelete={delProduct} onUpdate={updateProduct} />}
        {page === 'recommendations' && <Recommendations products={products} />}
        {page === 'simulator' && <Simulator products={products} />}
        {page === 'redistribution' && <Redistribution products={products} />}
        {page === 'assistant' && <Assistant products={products} />}
        {page === 'import' && <ImportPage s={store} />}
        {page === 'loss' && <LossCenter s={store} />}
        {page === 'actions' && <Actions s={store} />}
        {page === 'claims' && <Claims s={store} />}
        {page === 'ledger' && <Ledger s={store} />}
        {page === 'sales' && <Sales products={products} sales={sales} onSale={recordSale} />}
      </main>
    </div>
  )
}
