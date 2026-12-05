// Demand forecasting + expiry-loss prediction. Plain statistics, computed in the browser:
// day-of-week seasonality x exponentially smoothed level, validated on a 14-day holdout.
import { daysTo } from './engine'

const mk = s => () => { s = Math.imul(s ^ s >>> 15, s | 1); s ^= s + Math.imul(s ^ s >>> 7, s | 61); return ((s ^ s >>> 14) >>> 0) / 4294967296 }
const DOW = new Date().getDay()
const dowAt = back => ((DOW - back) % 7 + 7) % 7
const W = [1, 1, .95, .95, 1, 1.2, 1.15]
const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1)
const erf = x => { const t = 1 / (1 + .3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y }
const Phi = z => .5 * (1 + erf(z / Math.SQRT2))
const phi = z => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI)

// SAMPLE history: the prototype only stores 30-day totals, so daily sales are generated from them.
// Replace with real daily sales records when available.
export function sample(p, n = 60) {
  const r = mk(p.id * 7919 + 13)
  const raw = Array.from({ length: n }, (_, i) => p.s30 / 30 * W[dowAt(n - i)] * (.8 + .4 * r()))
  const k = p.s30 / (raw.slice(-30).reduce((a, b) => a + b, 0) || 1)
  return raw.map(v => v * k)
}

function fit(q, n) {
  const dw = q.map((_, i) => dowAt(n - i)), all = mean(q) || 1
  const idx = Array.from({ length: 7 }, (_, d) => { const v = q.filter((_x, i) => dw[i] === d); return v.length ? mean(v) / all : 1 })
  const ds = q.map((v, i) => v / idx[dw[i]])
  let best = null
  for (const a of [.05, .1, .2, .3, .5, .7]) {
    let l = ds[0], sse = 0
    ds.forEach((v, i) => { if (i) { sse += (v - l) ** 2; l = a * v + (1 - a) * l } })
    if (!best || sse < best.sse) best = { sse, l }
  }
  return { lvl: best.l, idx }
}
const pred = (m, n, s, h) => Array.from({ length: h }, (_, j) => m.lvl * m.idx[dowAt(n - (s + j))])

export function model(p) {
  const q = sample(p), n = q.length, tr = q.slice(0, n - 14), te = q.slice(n - 14)
  const pr = pred(fit(tr, n), n, n - 14, 14), err = te.map((v, i) => v - pr[i])
  const tot = te.reduce((a, b) => a + b, 0) || 1, nv = mean(tr.slice(-7))
  const wape = err.reduce((s, e) => s + Math.abs(e), 0) / tot
  const wapeNaive = te.reduce((s, v) => s + Math.abs(v - nv), 0) / tot
  const sigma = Math.sqrt(mean(err.map(e => e * e)))
  const m = fit(q, n)
  const demand = h => ({ mu: pred(m, n, n, h).reduce((x, y) => x + y, 0), sd: sigma * Math.sqrt(h) })
  const trend = mean(q.slice(-14)) / (mean(q.slice(-28, -14)) || 1) - 1
  return { q, fc: h => pred(m, n, n, h), sigma, demand, wape, wapeNaive, trend, conf: wape <= .25 ? 'Higher' : wape <= .4 ? 'Medium' : 'Lower' }
}

// For each live batch (earliest expiry first): expected unsold units = E[max(qty - demand, 0)], demand ~ Normal.
export function expiryRisk(products) {
  const out = []
  products.forEach(p => {
    const m = model(p), bs = [...p.batches].sort((a, b) => a.exp.localeCompare(b.exp))
    let used = 0
    bs.forEach(b => {
      const d = daysTo(b.exp)
      if (b.qty <= 0 || d < 0) return
      const { mu, sd } = m.demand(Math.max(d, 1)), av = Math.max(0, mu - used), s = Math.max(sd, 1e-6), z = (b.qty - av) / s
      const unsold = Math.min(b.qty, s * (phi(z) + z * Phi(z)))
      used += Math.min(b.qty, av)
      out.push({ p, b, d, qty: b.qty, unsold, sold: b.qty - unsold, prob: Phi(z), loss: unsold * p.cost, conf: m.conf, av, lo: Math.max(0, av - 1.28 * s), hi: av + 1.28 * s })
    })
  })
  return out.sort((a, c) => c.loss - a.loss)
}
