import { useMemo, useState } from 'react'
import { bdt, daysTo, sum } from './engine'
import { model, expiryRisk } from './predict'

const pct = x => Math.round(x * 100) + '%'
const lvl = p => (p >= .7 ? 'High' : p >= .4 ? 'Medium' : 'Low')
const Mini = ({ k, v, n }) => <div className="card"><div className="k">{k}</div><div className="v">{v}</div><div className="n">{n}</div></div>
const rng = (mu, sd, h) => `${Math.round(mu)} (${Math.max(0, Math.round(mu - 1.28 * sd * Math.sqrt(h)))}–${Math.round(mu + 1.28 * sd * Math.sqrt(h))})`

export function Predictions({ products, cfg }) {
  const ms = useMemo(() => products.map(p => ({ p, m: model(p) })), [products])
  const risk = useMemo(() => expiryRisk(products), [products])
  const loss = sum(risk, r => r.loss)
  const lossNext30Days = sum(risk.filter(r => r.d >= 0 && r.d <= 30), r => r.loss)
  const beat = ms.filter(x => x.m.wape < x.m.wapeNaive).length
  const top = risk.filter(r => r.loss > 0).sort((a, b) => b.loss - a.loss).slice(0, 3)
  const [selectedKey, setSelectedKey] = useState('')
  const selected = top.find(r => `${r.p.id}-${r.b.no}` === selectedKey) || top[0]
  const expiryRisks = risk.filter(r => r.loss > 0 && r.d >= 0 && r.d <= 30).length
  const deadStock = products.filter(p => p.s30 === 0 && sum(p.batches.filter(b => daysTo(b.exp) >= 0), b => b.qty) > 0).length
  const overstock = products.filter(p => {
    const stock = sum(p.batches.filter(b => daysTo(b.exp) >= 0), b => b.qty)
    const velocity = p.s30 / 30
    return velocity > 0 && stock / velocity > cfg.coverDays
  }).length
  const selectedVelocity = selected ? selected.p.s30 / 30 : 0
  return (
    <>
      <h1>Prediction Center</h1>
      <p className="sub">Forecasts and expiry-loss predictions with the reasoning and measured accuracy behind each one.</p>
      <div className="note">Sample data: daily sales history is generated from each product's 30-day total until real daily sales are imported. Accuracy below is measured on that sample.</div>
      <div className="prediction-hero">
        <div className="prediction-total">
          <span className="prediction-alert" aria-hidden="true">!</span>
          <div><span className="eyebrow">Projected inventory loss</span><strong>{bdt(lossNext30Days)}</strong><small>Next 30 days</small></div>
        </div>
        <div className="prediction-counts">
          <div><b>{expiryRisks}</b><span>Expiry risks</span></div>
          <div><b>{deadStock}</b><span>Dead stock</span></div>
          <div><b>{overstock}</b><span>Overstock</span></div>
        </div>
        <svg className="prediction-wave" viewBox="0 0 640 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 74 C45 72 45 52 85 60 S132 78 170 58 215 36 250 57 294 83 332 58 374 40 410 58 455 85 492 58 537 32 570 54 610 75 640 36" />
          <path d="M0 82 C45 80 45 63 85 68 S132 82 170 68 215 49 250 66 294 87 332 67 374 53 410 67 455 86 492 66 537 45 570 62 610 80 640 51" />
        </svg>
      </div>
      <div className="grid">
        <Mini k="Predicted expiry loss" v={bdt(loss)} n="expected unsold units at cost" />
        <Mini k="Batches likely to leave stock unsold" v={risk.filter(r => r.prob >= .5).length} n="chance of unsold units 50% or more" />
        <Mini k="Forecast beat the simple baseline" v={`${beat} of ${ms.length}`} n="products, on a 14-day holdout" />
      </div>

      <div className="prediction-risk-grid">
        <div className="card">
          <div className="ch"><h2>Top risk items</h2><a href="#loss" className="n">View all →</a></div>
          {top.length ? top.map(r => {
            const key = `${r.p.id}-${r.b.no}`
            return <button className={'prediction-risk-item' + ((selected?.p.id === r.p.id && selected?.b.no === r.b.no) ? ' selected' : '')} key={key} onClick={() => setSelectedKey(key)}>
              <span className="product-initial">{r.p.name.slice(0, 1)}</span>
              <span className="prediction-risk-name"><b>{r.p.name}</b><small>{r.qty} units · {r.d} days left</small></span>
              <span className={'b ' + lvl(r.prob)}>{lvl(r.prob)} risk</span>
              <b className="prediction-risk-value">{bdt(r.loss)}</b>
            </button>
          }) : <p className="n">No predicted expiry loss.</p>}
        </div>
        <div className="card risk-explanation">
          <div className="ch"><h2>Risk explanation</h2></div>
          {selected ? <>
            <div className="explanation-product"><span className="product-initial">{selected.p.name.slice(0, 1)}</span><div><b>{selected.p.name}</b><span className={'b ' + lvl(selected.prob)}>{lvl(selected.prob)} risk</span></div></div>
            <p>Predicted unsold stock: <b>{Math.round(selected.unsold)} units ({bdt(selected.loss)})</b></p>
            <ul>
              <li>{selectedVelocity < cfg.slowPerDay ? 'Low sales velocity' : `${selectedVelocity.toFixed(1)} units sold per day`}</li>
              <li>Expiry in {selected.d} days</li>
              <li>Demand forecast includes weekly sales patterns</li>
            </ul>
            <a className="btn" href="#recommendations">View action plan →</a>
          </> : <p className="n">Select a risk item to see why it was flagged.</p>}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <h2>Expiry-loss predictions</h2>
        <div className="wrap"><table>
          <thead><tr><th>Product</th><th>Batch</th><th>Units</th><th>Days left</th><th>Expected demand (80% range)</th><th>Expected unsold</th><th>Chance some go unsold</th><th>Expected loss</th><th>Confidence</th></tr></thead>
          <tbody>{risk.map(r => (
            <tr key={r.p.id + r.b.no}>
              <td>{r.p.name}</td><td>{r.b.no}</td><td>{r.qty}</td><td>{r.d}</td>
              <td>{Math.round(r.av)} ({Math.round(r.lo)}–{Math.round(r.hi)})</td>
              <td>{Math.round(r.unsold)}</td>
              <td><span className={'b ' + lvl(r.prob)}>{pct(r.prob)}</span></td>
              <td>{bdt(r.loss)}</td><td>{r.conf}</td>
            </tr>
          ))}</tbody></table></div>
      </div>

      {top.length > 0 && <div className="card" style={{ marginBottom: 18 }}>
        <h2>Why these are flagged</h2>
        {top.map(r => <p key={r.p.id + r.b.no} style={{ margin: '0 0 10px' }}>
          <b>{r.p.name}, batch {r.b.no}:</b> {r.qty} units expire in {r.d} days. The forecast expects about {Math.round(r.av)} units to sell in that time (range {Math.round(r.lo)}–{Math.round(r.hi)}), so roughly {Math.round(r.unsold)} units, or {bdt(r.loss)} at cost, may be left. Next step: open Recommendations for a discount, return or transfer.
        </p>)}
      </div>}

      <div className="card">
        <h2>Demand forecast and accuracy</h2>
        <div className="wrap"><table>
          <thead><tr><th>Product</th><th>Next 7 days</th><th>Next 15 days</th><th>Next 30 days</th><th>Trend</th><th>Stock check</th><th>Forecast error</th><th>Baseline error</th><th>Confidence</th></tr></thead>
          <tbody>{ms.map(({ p, m }) => {
            const stock = sum(p.batches, b => b.qty), d7 = m.demand(7), short = d7.mu > stock
            return (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td>{rng(d7.mu, d7.sd / Math.sqrt(7), 7)}</td>
                <td>{(() => { const d = m.demand(15); return rng(d.mu, d.sd / Math.sqrt(15), 15) })()}</td>
                <td>{(() => { const d = m.demand(30); return rng(d.mu, d.sd / Math.sqrt(30), 30) })()}</td>
                <td>{m.trend >= 0 ? '+' : ''}{pct(m.trend)}</td>
                <td>{short ? <span className="b High">Stock-out risk</span> : <span className="b Safe">Covered</span>}</td>
                <td>{pct(m.wape)}</td><td>{pct(m.wapeNaive)}</td><td>{m.conf}</td>
              </tr>
            )
          })}</tbody></table></div>
        <p className="n" style={{ marginTop: 10 }}>Method: day-of-week pattern combined with exponentially smoothed demand. Forecast error is the share of units mis-predicted over the last 14 days (held out from fitting); baseline error is the same for a flat 7-day average. Confidence comes from that measured error, not from a probability. Ranges cover 80% of expected outcomes.</p>
      </div>
    </>
  )
}
