import { Fragment, useState } from 'react'
import { analyse, recs, bdt, daysTo, sum } from './engine'
import { Badge, Stat, Thumb, toThumb } from './ui'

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

export function Inventory({ products, onAdd, onDelete, onUpdate }) {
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

export function Recommendations({ products, cfg }) {
  const list = recs(analyse(products), cfg)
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

export function Sales({ products, sales, onSale }) {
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

