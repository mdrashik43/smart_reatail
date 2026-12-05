import { useMemo } from 'react'
import { bdt, sum } from './engine'
import { model, expiryRisk } from './predict'

const pct = x => Math.round(x * 100) + '%'
const lvl = p => (p >= .7 ? 'High' : p >= .4 ? 'Medium' : 'Low')
const rng = (mu, sd, h) => `${Math.round(mu)} (${Math.max(0, Math.round(mu - 1.28 * sd * Math.sqrt(h)))}–${Math.round(mu + 1.28 * sd * Math.sqrt(h))})`

export function Predictions({ products }) {
  const ms = useMemo(() => products.map(p => ({ p, m: model(p) })), [products])
  const risk = useMemo(() => expiryRisk(products), [products])
  const loss = sum(risk, r => r.loss)
  const beat = ms.filter(x => x.m.wape < x.m.wapeNaive).length
  const top = risk.filter(r => r.loss > 0).slice(0, 3)
  return (
    <>
      <h1>Prediction Center</h1>
      <p className="sub">Forecasts and expiry-loss predictions with the reasoning and measured accuracy behind each one.</p>
      <div className="note">Sample data: daily sales history is generated from each product's 30-day total until real daily sales are imported. Accuracy below is measured on that sample.</div>
      <div className="phero">
        <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l10 18H2z M12 10v5 M12 18h.01" /></svg>
        <div className="pl"><div className="n">Projected inventory loss</div><div className="big">{bdt(loss)}</div><div className="n">expected unsold units at cost</div></div>
        <div className="ps"><div><b>{risk.filter(r => r.prob >= .5).length}</b><span>Batches likely unsold</span></div><div><b>{ms.filter(x => x.m.demand(7).mu > sum(x.p.batches, b => b.qty)).length}</b><span>Stock-out risks</span></div><div><b>{beat} of {ms.length}</b><span>Beat the baseline</span></div></div>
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
