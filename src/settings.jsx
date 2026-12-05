import { useState } from 'react'
import { bdt, sum } from './engine'

export function Settings({ cfg, setCfg, theme, setTheme, reset, products }) {
  const [sure, setSure] = useState(false)
  const num = k => e => setCfg({ ...cfg, [k]: +e.target.value })
  const stock = sum(products, p => sum(p.batches, b => b.qty * p.cost))
  return (
    <>
      <h1>Settings</h1>
      <p className="sub">Business profile, risk thresholds and appearance. Changes apply immediately.</p>
      <div className="two">
        <div className="card">
          <h2>Business profile</h2>
          <div className="form">
            <div><label>Business name</label><input value={cfg.bizName} onChange={e => setCfg({ ...cfg, bizName: e.target.value })} /></div>
            <div><label>Currency</label><input value="Bangladeshi Taka (৳)" disabled /></div>
          </div>
          <p className="n" style={{ marginTop: 10 }}>Tracking {products.length} products worth {bdt(stock)} at cost.</p>
        </div>
        <div className="card">
          <h2>Risk thresholds</h2>
          <div className="form">
            <div><label>Slow-moving below (units/day)</label><input type="number" min="0" step="0.5" value={cfg.slowPerDay} onChange={num('slowPerDay')} /></div>
            <div><label>Overstock above (days of cover)</label><input type="number" min="1" value={cfg.coverDays} onChange={num('coverDays')} /></div>
            <div><label>Minimum margin (%)</label><input type="number" min="0" max="90" value={cfg.minMargin} onChange={num('minMargin')} /></div>
          </div>
          <p className="n" style={{ marginTop: 10 }}>Discount suggestions never push the price below cost plus the minimum margin.</p>
        </div>
      </div>
      <div className="two">
        <div className="card">
          <h2>Appearance</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className={'btn' + (theme === 'dark' ? '' : ' g')} onClick={() => setTheme('dark')}>Dark</button>
            <button className={'btn' + (theme === 'light' ? '' : ' g')} onClick={() => setTheme('light')}>Light</button>
          </div>
        </div>
        <div className="card">
          <h2>Demo data</h2>
          <p className="n" style={{ marginBottom: 10 }}>Restore the original sample products and clear sales, actions, claims and the ledger.</p>
          {sure ? (
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn" onClick={() => { reset(); setSure(false) }}>Yes, reset everything</button>
              <button className="btn g" onClick={() => setSure(false)}>Cancel</button>
            </div>
          ) : <button className="btn g" onClick={() => setSure(true)}>Reset demo data</button>}
        </div>
      </div>
    </>
  )
}
