import { Fragment, useState, useEffect, useRef } from 'react'
import { ImportPage, LossCenter, Actions, Claims, Ledger, CFG0 } from './loss'
import { Simulator, Redistribution, Assistant } from './extra'
import { Predictions } from './predict.jsx'
import { Dashboard } from './dashboard.jsx'
import { Settings } from './settings.jsx'
import { InventoryOverview } from './inventory-head.jsx'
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

const GROUPS = [
  ['Overview', [['dashboard', 'Dashboard']]],
  ['Intelligence', [['predictions', 'Prediction Center'], ['loss', 'Loss Center'], ['assistant', 'AI Assistant']]],
  ['Inventory', [['inventory', 'Inventory'], ['import', 'Import CSV'], ['sales', 'Sales']]],
  ['Optimization', [['recommendations', 'Recommendations'], ['actions', 'Action Center'], ['simulator', 'What-If Simulator'], ['redistribution', 'Stock Redistribution']]],
  ['Financials', [['ledger', 'Recovery Ledger'], ['claims', 'Supplier Claims']]],
  ['Administration', [['settings', 'Settings']]],
]
const NAV = GROUPS.flatMap(g => g[1])
const ICONS = {
  dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z', predictions: 'M3 17l6-6 4 4 8-8 M15 7h6v6', loss: 'M12 3l10 18H2z M12 10v5 M12 18h.01',
  assistant: 'M4 5h16v11H9l-5 4z', inventory: 'M3 8l9-5 9 5v8l-9 5-9-5z M3 8l9 5 9-5 M12 13v8', import: 'M12 16V4 M7 9l5-5 5 5 M4 20h16',
  sales: 'M5 20V10 M12 20V4 M19 20v-7', recommendations: 'M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z', actions: 'M4 4h16v16H4z M8 12l3 3 5-6',
  simulator: 'M4 7h10 M18 7h2 M4 17h2 M10 17h10 M14 5v4 M6 15v4', redistribution: 'M4 8h14 M14 4l4 4-4 4 M20 16H6 M10 12l-4 4 4 4',
  ledger: 'M5 4h12a2 2 0 012 2v14H7a2 2 0 01-2-2z M9 8h6 M9 12h6', claims: 'M3 6h18v12H3z M3 7l9 6 9-6',
  settings: 'M12 9a3 3 0 100 6 3 3 0 000-6z M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2',
}
const Ico = ({ id }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[id]} /></svg>
const BrandMark = () => <i className="mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 20v-6h4v6M10 20V9h4v11M17 20V4h4v16M3 10l6-6 4 4 7-6M16 2h4v4" /></svg></i>
const COL = { High: 'var(--hi)', Medium: 'var(--md)', Low: 'var(--lo)', Safe: 'var(--ok)' }

function useHash() {
  const get = () => (location.hash || '#settings').slice(1)
  const [h, setH] = useState(get)
  useEffect(() => {
    if (!location.hash) location.hash = 'settings'
    const f = () => setH(get())
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return NAV.some(n => n[0] === h) ? h : 'settings'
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
  const [showAdd, setShowAdd] = useState(false)
  const set = k => e => setF({ ...f, [k]: e.target.value })
  const rows = analyse(products).sort((a, b) => a.d - b.d)
    .filter(r => (r.p.name + r.p.sku + r.p.cat).toLowerCase().includes(q.toLowerCase()))
  const stockValue = sum(products, p => sum(p.batches, b => b.qty * p.cost))
  const inventoryUnits = sum(products, p => sum(p.batches, b => b.qty))
  useEffect(() => {
    if (showAdd) document.getElementById('add-product')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [showAdd])
  const submit = () => {
    const qty = +f.qty, cost = +f.cost, price = +f.price
    if (!f.name.trim() || qty < 1 || cost <= 0 || price < cost || !f.exp) {
      setMsg('Fill every field. Selling price must be at least the unit cost.')
      return
    }
    onAdd({ img: f.img, name: f.name.trim(), cat: f.cat || 'General', qty, cost, price, s30: +f.s30 || 0, exp: f.exp })
    setF(EMPTY); setMsg(''); setShowAdd(false)
  }
  const field = (label, k, type = 'text', ph) => (
    <div><label>{label}</label><input type={type} min="0" placeholder={ph} value={f[k]} onChange={set(k)} /></div>
  )
  const jumpToAdd = () => setShowAdd(true)
  return (
    <>
      <div className="dh inventory-heading">
        <div><h1>Inventory Overview</h1><p className="sub" style={{ margin: 0 }}>Batch-wise tracking with risk based on expiry, stock and sales velocity.</p></div>
        <div className="inventory-actions"><a className="btn g" href="#import">Import CSV</a><button className="btn" onClick={jumpToAdd}>+ Add product</button></div>
      </div>
      <p className="inventory-total">Total Products: <b>{products.length}</b><span aria-hidden="true">|</span>Total Stock Value: <b>{bdt(stockValue)}</b><span aria-hidden="true">|</span>{inventoryUnits.toLocaleString('en-IN')} units</p>
      {showAdd && <div className="card" id="add-product" style={{ marginBottom: 14 }}>
        <div className="ch"><h2>Add product with first batch</h2><button className="btn g" onClick={() => setShowAdd(false)}>Cancel</button></div>
        <div className="form">
          {field('Name', 'name', 'text', 'Orange Juice 1L')}{field('Category', 'cat', 'text', 'Beverages')}
          {field('Quantity', 'qty', 'number')}{field('Unit cost (৳)', 'cost', 'number')}
          {field('Selling price (৳)', 'price', 'number')}{field('Sold last 30 days', 's30', 'number')}
          {field('Expiry date', 'exp', 'date')}
          <div><label>Photo (optional)</label><div className="photo"><input type="file" accept="image/*" onChange={async e => { const fl = e.target.files[0]; if (fl) setF({ ...f, img: await toThumb(fl) }) }} />{f.img && <Thumb src={f.img} name="" />}</div></div>
          <div><button className="btn" onClick={submit}>Add product</button></div>
        </div>
        <div className="n">{msg}</div>
      </div>}
      <div className="card">
        <input placeholder="Search by name, SKU or category" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 340, marginBottom: 10 }} />
        <div className="wrap">
          <table>
            <thead><tr><th>Product</th><th>Batch no.</th><th>Qty</th><th>Expiry date</th><th>Risk level</th><th>Value at cost</th><th>Actions</th></tr></thead>
            <tbody>
              {rows.map(r => {
                const k = r.p.id + r.b.no, isOpen = open === k
                return (
                <Fragment key={k}>
                <tr className={'clickable' + (isOpen ? ' open' : '')} onClick={() => setOpen(isOpen ? null : k)}>
                  <td><div className="pc"><Thumb src={r.p.img} name={r.p.name} /><div><b>{isOpen ? '▾' : '▸'} {r.p.name}</b><div className="n">{r.p.sku} · {r.p.cat}</div></div></div></td>
                  <td>{r.b.no}</td><td>{r.b.qty.toLocaleString('en-IN')}</td>
                  <td>{r.b.exp}<div className="n">{r.d < 0 ? `expired ${-r.d}d ago` : `${r.d} days left`}</div></td>
                  <td><Badge l={r.level} /></td><td>{bdt(r.b.qty * r.p.cost)}<div className="n">At risk: {r.atRisk} units · {bdt(r.exposure)}</div></td>
                  <td><button className="btn g" onClick={e => { e.stopPropagation(); onDelete(r.p.id) }}>Delete</button></td>
                </tr>
                {isOpen && <tr className="detail"><td colSpan="7"><EditPanel p={r.p} onSave={d => { onUpdate(r.p.id, d); setOpen(null) }} onClose={() => setOpen(null)} /></td></tr>}
                </Fragment>
                )})}
            </tbody>
          </table>
        </div>
      </div>
      <details className="inventory-insights">
        <summary>Warehouse and inventory insights</summary>
        <InventoryOverview products={products} />
      </details>
    </>
  )
}

function Recommendations({ products, cfg }) {
  const list = recs(analyse(products), cfg)
  return (
    <>
      <h1>Recommendations</h1>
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

function PageSearch() {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const wrap = useRef(null)
  const input = useRef(null)
  const results = NAV.filter(([, label]) => label.toLowerCase().includes(query.trim().toLowerCase()))

  useEffect(() => {
    const closeOnOutsideClick = e => {
      if (!wrap.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    const focusSearch = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        input.current?.focus()
      }
    }
    document.addEventListener('keydown', focusSearch)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', focusSearch)
    }
  }, [])

  const select = id => {
    location.hash = id
    setQuery('')
    setOpen(false)
  }
  const onKeyDown = e => {
    if (e.key === 'Escape') {
      setOpen(false)
      return
    }
    if (e.key === 'ArrowDown' && query.trim() && results.length) {
      e.preventDefault()
      setOpen(true)
      setActive(i => (i + 1) % results.length)
    } else if (e.key === 'ArrowUp' && query.trim() && results.length) {
      e.preventDefault()
      setOpen(true)
      setActive(i => (i - 1 + results.length) % results.length)
    } else if (e.key === 'Enter' && query.trim() && results.length) {
      e.preventDefault()
      select(results[active]?.[0] || results[0][0])
    }
  }

  return (
    <div className="page-search" ref={wrap}>
      <label className="search">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <input
          role="combobox"
          ref={input}
          aria-label="Search pages"
          aria-expanded={open && query.length > 0}
          aria-controls="page-search-results"
          aria-activedescendant={open && results.length ? `page-result-${active}` : undefined}
          placeholder="Search pages"
          value={query}
          onFocus={() => query && setOpen(true)}
          onChange={e => { setQuery(e.target.value); setActive(0); setOpen(true) }}
          onKeyDown={onKeyDown}
        />
        <kbd>Ctrl K</kbd>
      </label>
      {open && query && (
        <div className="search-results" id="page-search-results" role="listbox" aria-label="Matching pages">
          {results.length ? results.map(([id, label], index) => (
            <a
              id={`page-result-${index}`}
              key={id}
              href={'#' + id}
              role="option"
              aria-selected={index === active}
              onMouseEnter={() => setActive(index)}
              onClick={e => { e.preventDefault(); select(id) }}
            >
              <Ico id={id} /><span>{label}</span>
              <small>{GROUPS.find(g => g[1].some(item => item[0] === id))[0]}</small>
            </a>
          )) : <div className="search-empty">No pages found</div>}
        </div>
      )}
    </div>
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
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const root = document.documentElement
    let frame = 0
    let x = '50%'
    let y = '50%'
    const reset = () => {
      if (frame) cancelAnimationFrame(frame)
      frame = 0
      root.style.removeProperty('--pointer-x')
      root.style.removeProperty('--pointer-y')
    }
    const move = event => {
      if (motion.matches || event.pointerType === 'touch') return
      x = `${Math.max(0, Math.min(100, event.clientX / window.innerWidth * 100))}%`
      y = `${Math.max(0, Math.min(100, event.clientY / window.innerHeight * 100))}%`
      if (!frame) frame = requestAnimationFrame(() => {
        root.style.setProperty('--pointer-x', x)
        root.style.setProperty('--pointer-y', y)
        frame = 0
      })
    }
    const motionChange = () => { if (motion.matches) reset() }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerleave', reset)
    window.addEventListener('blur', reset)
    motion.addEventListener('change', motionChange)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerleave', reset)
      window.removeEventListener('blur', reset)
      motion.removeEventListener('change', motionChange)
      reset()
    }
  }, [])
  const [expandedGroup, setExpandedGroup] = useState(() => GROUPS.find(([, items]) => items.some(([id]) => id === page))?.[0] || 'Overview')
  const [products, setProducts] = useState(seed)
  const [sales, setSales] = useState([])
  const [issues, setIssues] = useState([])
  const [actions, setActions] = useState([])
  const [ledger, setLedger] = useState([])
  const [cfg, setCfg] = useState(CFG0)
  const [business, setBusiness] = useState({
    companyName: 'ABC Distributor Ltd.',
    warehouseLocation: 'Dhaka, Bangladesh',
    notifications: { expiry: true, lowStock: true, claims: false },
    users: [{ name: 'StockSave Admin', email: 'admin@stocksave.local', role: 'Owner' }],
    integrations: { pos: false },
  })
  useEffect(() => {
    setExpandedGroup(GROUPS.find(([, items]) => items.some(([id]) => id === page))?.[0] || 'Overview')
  }, [page])
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const k = e => e.key === 'Escape' && setOpen(false)
    document.body.style.overflow = open ? 'hidden' : ''
    window.addEventListener('keydown', k)
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [open])
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('ss-theme-v2') === 'dark' ? 'dark' : 'light' } catch { return 'light' } })
  useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem('ss-theme-v2', theme) } catch { /* ignore */ } }, [theme])
  const store = { products, setProducts, issues, setIssues, actions, setActions, ledger, setLedger, cfg, setCfg, business, setBusiness }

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
    const now = new Date()
    const soldAt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    for (const b of live) {
      if (left <= 0) break
      const t = Math.min(left, b.qty)
      left -= t; take[b.no] = t
      made.push({ id: crypto.randomUUID(), t: soldAt, n: p.name, b: b.no, q: t, d, rev: t * p.price * (1 - d / 100), rec: d > 0 && ['High', 'Medium', 'Low'].includes(lv[b.no]) })
    }
    setProducts(ps => ps.map(x => x.id !== pid ? x : { ...x, s30: x.s30 + qty, batches: x.batches.map(b => take[b.no] ? { ...b, qty: b.qty - take[b.no] } : b) }))
    setSales(s => [...made.reverse(), ...s])
    return ''
  }

  return (
    <div className="app">
      <header className="top">
        <div className="logo"><BrandMark />StockSave <span>AI</span></div>
        <button className={'burger' + (open ? ' x' : '')} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(o => !o)}><span /><span /><span /></button>
      </header>
      <div className={'scrim' + (open ? ' on' : '')} onClick={() => setOpen(false)} />
      <nav className={open ? 'open' : ''} aria-label="Main navigation">
        <div className="logo"><BrandMark />StockSave <span>AI</span></div>
        {GROUPS.map(([g, items]) => (
          <div className={'grp' + (g === 'Intelligence' ? ' core' : '')} key={g}>
            {g === 'Overview' ? <div className="gh">{g}</div> : (
              <button className="gh group-toggle" aria-expanded={expandedGroup === g} onClick={() => setExpandedGroup(current => current === g ? '' : g)}>
                <span>{g}</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
              </button>
            )}
            {(g === 'Overview' || expandedGroup === g) && items.map(([id, label]) => <a key={id} href={'#' + id} onClick={() => setOpen(false)} className={id === page ? 'on' : ''}><Ico id={id} /><span>{label}</span></a>)}
          </div>
        ))}
      <div className="theme" role="group" aria-label="Theme">
          {['light', 'dark'].map(t => <button key={t} className={t === theme ? 'on' : ''} aria-label={t + ' theme'} aria-pressed={t === theme} onClick={() => setTheme(t)}>{t === 'light' ? '☀' : '☾'}</button>)}
        </div>
      </nav>
      <main key={page}>
        <div className="topbar">
          <div className="crumb">{GROUPS.find(g => g[1].some(i => i[0] === page))[0]} <span>/</span> <b>{NAV.find(n => n[0] === page)[1]}</b></div>
          <div className="topbar-tools">
            <PageSearch />
            <span className="icon-button" role="img" aria-label="Notifications" title="Notifications">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
              <i aria-hidden="true" />
            </span>
            <span className="profile-button" role="img" aria-label="StockSave account">SS</span>
          </div>
        </div>
        {page === 'dashboard' && <Dashboard products={products} sales={sales} cfg={cfg} />}
        {page === 'inventory' && <Inventory products={products} onAdd={addProduct} onDelete={delProduct} onUpdate={updateProduct} />}
        {page === 'predictions' && <Predictions products={products} cfg={cfg} />}
        {page === 'recommendations' && <Recommendations products={products} cfg={cfg} />}
        {page === 'simulator' && <Simulator products={products} />}
        {page === 'redistribution' && <Redistribution products={products} />}
        {page === 'assistant' && <Assistant products={products} cfg={cfg} />}
        {page === 'import' && <ImportPage s={store} />}
        {page === 'loss' && <LossCenter s={store} />}
        {page === 'actions' && <Actions s={store} />}
        {page === 'claims' && <Claims s={store} />}
        {page === 'ledger' && <Ledger s={store} />}
        {page === 'settings' && <Settings s={store} />}
        {page === 'sales' && <Sales products={products} sales={sales} onSale={recordSale} />}
      </main>
    </div>
  )
}
