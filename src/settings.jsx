import { bdt, sum } from './engine'

export function Settings({ s }) {
  const { products, setProducts, cfg, setCfg } = s
  const sups = {}
  products.forEach(p => { (sups[p.sup] = sups[p.sup] || []).push(p) })
  const toggle = (name, v) => setProducts(ps => ps.map(p => (p.sup === name ? { ...p, ret: v } : p)))
  const stock = sum(products, p => sum(p.batches, b => b.qty))
  const num = (k, v) => setCfg(c => ({ ...c, [k]: Math.max(0, Number(v) || 0) }))
  return (
    <>
      <h1>Settings</h1>
      <p className="sub">Risk thresholds, suppliers and warehouses. Changes apply to every page straight away.</p>
      <div className="r2">
        <div className="card">
          <h2>Risk thresholds</h2>
          <div className="form">
            <div><label>Overstock: days of cover above</label><input type="number" min="0" value={cfg.coverDays} onChange={e => num('coverDays', e.target.value)} /></div>
            <div><label>Slow-moving: units per day below</label><input type="number" min="0" step="0.5" value={cfg.slowPerDay} onChange={e => num('slowPerDay', e.target.value)} /></div>
          </div>
        </div>
        <div className="card">
          <h2>Warehouses</h2>
          <div className="lr"><span>Central warehouse</span><b>{stock.toLocaleString('en-IN')} units</b></div>
          {['Mirpur Store', 'Gulshan Store', 'Uttara Store'].map(n => <div className="lr" key={n}><span>{n}</span><span className="n">sample outlet</span></div>)}
        </div>
      </div>
      <div className="card">
        <h2>Suppliers and return policy</h2>
        <div className="wrap"><table>
          <thead><tr><th>Supplier</th><th>Products</th><th>Stock value at cost</th><th>Accepts returns</th></tr></thead>
          <tbody>{Object.entries(sups).map(([n, ps]) => (
            <tr key={n}><td>{n}</td><td>{ps.length}</td><td>{bdt(sum(ps, p => sum(p.batches, b => b.qty * p.cost)))}</td>
              <td><label className="sw"><input type="checkbox" checked={ps.every(p => p.ret)} onChange={e => toggle(n, e.target.checked)} /> {ps.every(p => p.ret) ? 'Yes' : 'No'}</label></td></tr>
          ))}</tbody></table></div>
      </div>
    </>
  )
}
