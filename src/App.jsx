import { useState, useEffect, useRef } from 'react'
import { seed, analyse, daysTo, sum } from './engine'
import { Dashboard } from './dashboard'
import { Inventory, Recommendations, Sales } from './inventory'
import { Simulator, Redistribution, Assistant } from './extra'
import { ImportPage, LossCenter, Actions, Claims, Ledger, CFG0 } from './loss'
import { Settings } from './settings'

const GROUPS = [
  ['Overview', [['dashboard', 'Dashboard', '▦']]],
  ['Intelligence', [['loss', 'Loss Center', '⚠'], ['assistant', 'AI Assistant', '✧']]],
  ['Inventory', [['inventory', 'Inventory', '▤'], ['import', 'Import CSV', '⤒'], ['sales', 'Sales', '◔']]],
  ['Optimization', [['recommendations', 'Recommendations', '✦'], ['actions', 'Action Center', '☑'], ['simulator', 'What-If Simulator', '⇄'], ['redistribution', 'Stock Redistribution', '⇆']]],
  ['Financials', [['ledger', 'Recovery Ledger', '◎'], ['claims', 'Supplier Claims', '✉']]],
  ['Administration', [['settings', 'Settings', '⚙']]],
]
const FLAT = GROUPS.flatMap(g => g[1])

function useHash() {
  const get = () => (typeof location !== 'undefined' && location.hash ? location.hash.slice(1) : 'dashboard')
  const [h, setH] = useState(get)
  useEffect(() => {
    const f = () => setH(get())
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return FLAT.some(i => i[0] === h) ? h : 'dashboard'
}

function useMobile() {
  const q = '(max-width: 820px)'
  const [m, setM] = useState(() => matchMedia(q).matches)
  useEffect(() => { const mq = matchMedia(q), f = () => setM(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f) }, [])
  return m
}

function Bg() {
  const ref = useRef(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const c = ref.current, x = c.getContext('2d'), m = { x: -999, y: -999 }
    let w = 0, h = 0, raf
    const pts = Array.from({ length: innerWidth < 820 ? 30 : 52 }, () => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - 0.5) * 0.0004, vy: (Math.random() - 0.5) * 0.0004, ix: 0, iy: 0 }))
    const fit = () => { w = c.width = innerWidth; h = c.height = innerHeight }
    const mv = e => { m.x = e.clientX; m.y = e.clientY }
    const out = () => { m.x = m.y = -999 }
    const down = e => {
      mv(e)
      pts.forEach(p => { const dx = p.x * w - e.clientX, dy = p.y * h - e.clientY, d = Math.hypot(dx, dy) || 1; if (d < 240) { const k = (1 - d / 240) * 0.012; p.ix += dx / d * k; p.iy += dy / d * k } })
    }
    const up = e => { if (e.pointerType === 'touch') out() }
    fit(); addEventListener('resize', fit)
    addEventListener('pointermove', mv, { passive: true }); addEventListener('pointerdown', down); addEventListener('pointerup', up); document.addEventListener('pointerleave', out)
    const tick = () => {
      const k = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() || '#2dd4bf'
      x.clearRect(0, 0, w, h)
      x.strokeStyle = k; x.fillStyle = k
      if (m.x > 0) { x.globalAlpha = 0.07; x.beginPath(); x.arc(m.x, m.y, 90, 0, 7); x.fill() }
      pts.forEach(p => {
        const dx = m.x - p.x * w, dy = m.y - p.y * h, d = Math.hypot(dx, dy)
        if (d < 190 && d > 1) { p.ix += (dx / d) * 0.0001 * (1 - d / 190); p.iy += (dy / d) * 0.0001 * (1 - d / 190) }
        p.ix *= 0.92; p.iy *= 0.92
        p.x = (p.x + p.vx + p.ix + 1) % 1; p.y = (p.y + p.vy + p.iy + 1) % 1
      })
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], ax = a.x * w, ay = a.y * h, dm = Math.hypot(m.x - ax, m.y - ay)
        for (let j = i + 1; j < pts.length; j++) {
          const d = Math.hypot(ax - pts[j].x * w, ay - pts[j].y * h)
          if (d < 150) { x.globalAlpha = 0.16 * (1 - d / 150); x.beginPath(); x.moveTo(ax, ay); x.lineTo(pts[j].x * w, pts[j].y * h); x.stroke() }
        }
        if (dm < 190) { x.globalAlpha = 0.5 * (1 - dm / 190); x.lineWidth = 1.4; x.beginPath(); x.moveTo(ax, ay); x.lineTo(m.x, m.y); x.stroke(); x.lineWidth = 1 }
        x.globalAlpha = dm < 190 ? 0.9 : 0.5; x.beginPath(); x.arc(ax, ay, dm < 190 ? 3 : 2, 0, 7); x.fill()
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', fit); removeEventListener('pointermove', mv); removeEventListener('pointerdown', down); removeEventListener('pointerup', up); document.removeEventListener('pointerleave', out) }
  }, [])
  return <canvas ref={ref} className="bgc" aria-hidden="true" />
}

function Sidebar({ page, col, setCol, theme, setTheme, mob, open, onClose }) {
  const [shut, setShut] = useState({})
  useEffect(() => {
    const g = GROUPS.find(([, items]) => items.some(i => i[0] === page))
    if (g) setShut(s => (s[g[0]] ? { ...s, [g[0]]: false } : s))
  }, [page])
  return (
    <aside id="sidemenu" className={'side' + (col && !mob ? ' col' : '') + (open ? ' open' : '')} aria-label="Main menu">
      <div className="brand">
        <img className="lg" src="/logo.png" alt="StockSave AI logo" width="36" height="36" />
        <span className="nm">StockSave <span className="ai">AI</span></span>
        {mob
          ? <button className="iconbtn sm" onClick={onClose} aria-label="Close menu">✕</button>
          : <button className="iconbtn sm" onClick={() => setCol(!col)} aria-label={col ? 'Expand sidebar' : 'Collapse sidebar'} title={col ? 'Expand sidebar' : 'Collapse sidebar'}>{col ? '»' : '«'}</button>}
      </div>
      {GROUPS.map(([g, items]) => {
        const here = items.some(i => i[0] === page), closed = !!shut[g]
        return (
          <div key={g} className="grp">
            <button className={'gh' + (here ? ' on' : '') + (closed ? ' shutc' : '')} aria-expanded={!closed} onClick={() => setShut({ ...shut, [g]: !closed })}>
              <span>{g}</span>
              <svg className="chev" width="14" height="14" viewBox="0 0 24 24" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: 'currentColor' }}><path d="M6 9l6 6 6-6" /></svg>
            </button>
            <div className={'gi' + (closed ? ' shut' : '')}>
              <div className="gin">
                {items.map(([id, label, ic]) => <a key={id} href={'#' + id} onClick={onClose} className={id === page ? 'on' : ''} title={label}><span className="ic">{ic}</span><span className="lbl">{label}</span></a>)}
              </div>
            </div>
          </div>
        )
      })}
      <div className="tagc">Save More.<br />Waste Less.</div>
      <div className="themes">
        <button className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')} aria-label="Light theme">☀</button>
        <button className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')} aria-label="Dark theme">☾</button>
      </div>
    </aside>
  )
}

function Topbar({ cfg, alerts, onMenu, open }) {
  const [q, setQ] = useState('')
  const hits = q.trim() ? FLAT.filter(i => i[1].toLowerCase().includes(q.trim().toLowerCase())) : []
  const ini = (cfg.bizName || 'SS').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
  return (
    <div className="topbar">
      <button className="iconbtn burger" onClick={onMenu} aria-label="Open menu" aria-expanded={open} aria-controls="sidemenu"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" style={{ stroke: 'currentColor' }} aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></button>
      <div className="search">
        <input placeholder="Search pages…" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && hits[0]) { location.hash = '#' + hits[0][0]; setQ('') } }} />
        {hits.length > 0 && <div className="sres">{hits.map(h => <a key={h[0]} href={'#' + h[0]} onClick={() => setQ('')}>{h[1]}</a>)}</div>}
      </div>
      <div className="tb-sp" />
      <button className="iconbtn" aria-label="Alerts" title={alerts + ' batches need attention'} onClick={() => { location.hash = '#loss' }}>🔔{alerts > 0 && <span className="dot" />}</button>
      <div className="avatar" title={cfg.bizName}>{ini}</div>
    </div>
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
  const [col, setCol] = useState(false)
  const mob = useMobile()
  const [open, setOpen] = useState(false)
  useEffect(() => { setOpen(false) }, [page])
  useEffect(() => { if (!mob) setOpen(false) }, [mob])
  useEffect(() => {
    const k = e => e.key === 'Escape' && setOpen(false)
    document.body.style.overflow = open ? 'hidden' : ''
    addEventListener('keydown', k)
    return () => { removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [open])
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('ss-theme') || 'dark' } catch { return 'dark' } })
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('ss-theme', theme) } catch { /* storage unavailable */ }
  }, [theme])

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


  const reset = () => { setProducts(seed); setSales([]); setIssues([]); setActions([]); setLedger([]); setCfg(CFG0) }
  const store = { products, setProducts, issues, setIssues, actions, setActions, ledger, setLedger, cfg, setCfg }
  const alerts = analyse(products).filter(r => r.level === 'High' || r.level === 'Expired').length

  return (
    <>
      <Bg />
      <div className="shell">
        <div className={'scrim' + (open ? ' on' : '')} onClick={() => setOpen(false)} />
        <Sidebar page={page} col={col} setCol={setCol} theme={theme} setTheme={setTheme} mob={mob} open={open} onClose={() => setOpen(false)} />
        <div className="content">
          <Topbar cfg={cfg} alerts={alerts} onMenu={() => setOpen(true)} open={open} />
          <main key={page}>
            {page === 'dashboard' && <Dashboard products={products} sales={sales} actions={actions} cfg={cfg} />}
            {page === 'loss' && <LossCenter s={store} />}
            {page === 'assistant' && <Assistant products={products} />}
            {page === 'inventory' && <Inventory products={products} onAdd={addProduct} onDelete={delProduct} onUpdate={updateProduct} />}
            {page === 'import' && <ImportPage s={store} />}
            {page === 'sales' && <Sales products={products} sales={sales} onSale={recordSale} />}
            {page === 'recommendations' && <Recommendations products={products} cfg={cfg} />}
            {page === 'actions' && <Actions s={store} />}
            {page === 'simulator' && <Simulator products={products} cfg={cfg} />}
            {page === 'redistribution' && <Redistribution products={products} />}
            {page === 'ledger' && <Ledger s={store} />}
            {page === 'claims' && <Claims s={store} />}
            {page === 'settings' && <Settings cfg={cfg} setCfg={setCfg} theme={theme} setTheme={setTheme} reset={reset} products={products} />}
          </main>
        </div>
      </div>
    </>
  )
}
