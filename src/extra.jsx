import { RouteMap } from './routemap.jsx'
import { useState, useRef, useEffect } from 'react'
import { analyse, recs, bdt, sum } from './engine'

const Badge = ({ l }) => <span className={'b ' + l}>{l}</span>
const Mini = ({ k, v, n, cls }) => (
  <div className="card"><div className="k">{k}</div><div className="v" style={cls ? { color: `var(--${cls})` } : null}>{v}</div><div className="n">{n}</div></div>
)
const atRiskLive = products => analyse(products).filter(r => r.level !== 'Expired' && r.atRisk > 0).sort((a, b) => b.exposure - a.exposure)

/* ---------- What-If Simulator ---------- */
<<<<<<< HEAD
export function Simulator({ products, compact = false }) {
  const rows = atRiskLive(products)
  const [key, setKey] = useState(''), [disc, setDisc] = useState(10), [el, setEl] = useState(3)
  const [hasRun, setHasRun] = useState(compact)
  const r = rows.find(x => x.p.id + x.b.no === key) || rows[0]
  if (!r) return compact ? <div className="card simulator-compact"><h2>What-if Simulator</h2><p className="n">No at-risk batches to simulate.</p></div> : <><h1>What-If Simulator</h1><div className="card">No at-risk batches to simulate.</div></>
=======
export function Simulator({ products }) {
  const rows = atRiskLive(products)
  const [key, setKey] = useState(''), [disc, setDisc] = useState(10), [el, setEl] = useState(3)
  const r = rows.find(x => x.p.id + x.b.no === key) || rows[0]
  if (!r) return <><h1>What-If Simulator</h1><div className="card">No at-risk batches to simulate.</div></>
>>>>>>> 843f546b2770011164e67e20e3ebbac2d7d161ac
  const maxD = Math.floor((1 - r.p.cost / r.p.price) * 100)
  const sim = d => {
    const extra = r.vel * r.d * (el / 100) * d
    const sold = Math.min(r.b.qty, Math.round(r.sellable + extra))
    const rev = sold * r.p.price * (1 - d / 100)
    return { d, sold, rev, unsold: r.b.qty - sold, loss: (r.b.qty - sold) * r.p.cost, net: rev - r.b.qty * r.p.cost }
  }
  const d = Math.min(disc, maxD), cur = sim(d), base = sim(0)
  const steps = []
  for (let i = 0; i <= maxD; i += 5) steps.push(sim(i))
  const best = steps.reduce((a, b) => (b.net > a.net ? b : a), steps[0])
<<<<<<< HEAD
  if (compact) return (
    <div className="card simulator-compact">
      <div className="ch"><h2>What-if Simulator</h2><a href="#simulator" className="n">Full simulator →</a></div>
      <div className="compact-simulator-form">
        <div><label>At-risk batch</label><select value={r.p.id + r.b.no} onChange={e => { setKey(e.target.value); setHasRun(false) }}>
          {rows.map(x => <option key={x.p.id + x.b.no} value={x.p.id + x.b.no}>{x.p.name} · {x.b.no}</option>)}
        </select></div>
        <div><label>Discount: {d}%</label><input type="range" min="0" max={maxD} value={d} onChange={e => { setDisc(+e.target.value); setHasRun(false) }} /></div>
        <button className="btn" onClick={() => setHasRun(true)}>Run simulation</button>
      </div>
      {hasRun && <div className="compact-simulation-results">
        <div><small>Projected sales</small><b>{cur.sold} units</b></div>
        <div><small>Unsold stock</small><b>{cur.unsold} units</b></div>
        <div><small>Net benefit</small><b>{bdt(cur.net - base.net)}</b></div>
      </div>}
      <p className="n" style={{ margin: '12px 0 0' }}>{r.d} days left · {r.vel.toFixed(1)} units/day · price floor {bdt(r.p.cost)}.</p>
    </div>
  )
=======
>>>>>>> 843f546b2770011164e67e20e3ebbac2d7d161ac
  return (
    <>
      <h1>What-If Simulator</h1>
      <p className="sub">Try discount levels on an at-risk batch and compare the financial outcome before you act.</p>
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="form">
          <div><label>At-risk batch</label>
            <select value={r.p.id + r.b.no} onChange={e => setKey(e.target.value)}>
              {rows.map(x => <option key={x.p.id + x.b.no} value={x.p.id + x.b.no}>{x.p.name} · {x.b.no} · {x.d}d left</option>)}
            </select></div>
          <div><label>Discount: {d}% (max {maxD}% to stay above cost)</label>
            <input type="range" min="0" max={maxD} value={d} onChange={e => setDisc(+e.target.value)} /></div>
          <div><label>Extra demand per 1% discount (%)</label>
            <input type="number" min="0" max="10" step="0.5" value={el} onChange={e => setEl(+e.target.value)} /></div>
        </div>
        <p className="n" style={{ marginTop: 10 }}>{r.b.qty} units · {r.d} days left · base velocity {r.vel.toFixed(1)}/day · unit cost {bdt(r.p.cost)} · price {bdt(r.p.price)}. Extra demand is an assumption you can change, not a forecast.</p>
      </div>
      <div className="grid">
        <Mini k="Units sold before expiry" v={cur.sold} n={`of ${r.b.qty}`} />
        <Mini k="Projected revenue" v={bdt(cur.rev)} n={`at ${d}% off`} />
        <Mini k="Unsold units" v={cur.unsold} n={`${bdt(cur.loss)} written off at cost`} cls={cur.unsold ? 'hi' : 'ok'} />
        <Mini k="Net result on batch" v={bdt(cur.net)} n="revenue minus batch cost" cls={cur.net < 0 ? 'hi' : 'ok'} />
        <Mini k="Versus doing nothing" v={(cur.net - base.net >= 0 ? '+' : '') + bdt(cur.net - base.net)} n="projected recovery" cls={cur.net - base.net >= 0 ? 'ok' : 'hi'} />
      </div>
      <div className="card">
        <h2>Scenario comparison</h2>
        <div className="wrap"><table>
          <thead><tr><th>Discount</th><th>Units sold</th><th>Revenue</th><th>Unsold</th><th>Net result</th><th></th></tr></thead>
          <tbody>{steps.map(s => (
            <tr key={s.d} className={s.d === best.d ? 'best' : ''}>
              <td>{s.d}%</td><td>{s.sold}</td><td>{bdt(s.rev)}</td><td>{s.unsold}</td><td>{bdt(s.net)}</td>
              <td>{s.d === best.d && <span className="b Safe">Best</span>}</td>
            </tr>))}</tbody>
        </table></div>
      </div>
    </>
  )
}

/* ---------- Smart Stock Redistribution ---------- */
export const OUTLETS = [
  ['Mirpur Store', { 1: [150, 40], 2: [120, 60], 3: [300, 90], 4: [120, 30], 5: [150, 30], 6: [20, 15], 7: [200, 60] }],
  ['Gulshan Store', { 1: [90, 60], 2: [300, 20], 3: [240, 80], 4: [450, 50], 5: [60, 50], 6: [45, 10], 7: [180, 70] }],
  ['Uttara Store', { 1: [200, 30], 2: [210, 40], 3: [180, 60], 4: [60, 40], 5: [90, 25], 6: [90, 10], 7: [150, 50] }],
]
const TRANSFER = 1.5

export function Redistribution({ products }) {
  const moves = [], left = []
  atRiskLive(products).forEach(r => {
    let rem = r.atRisk
    const caps = OUTLETS.map(([name, o]) => {
      const [s30, stock] = o[r.p.id] || [0, 0]
      return { name, cap: Math.max(0, Math.round(s30 / 30 * (r.d - 1) - stock)) }
    }).sort((a, b) => b.cap - a.cap)
    caps.forEach(c => {
      const u = Math.min(rem, c.cap)
      if (u >= 1 && r.d >= 2) { moves.push({ r, to: c.name, u }); rem -= u }
    })
    if (rem > 0) left.push({ r, rem })
  })
  const units = sum(moves, m => m.u), saved = sum(moves, m => m.u * m.r.p.cost), cost = units * TRANSFER
  return (
    <>
      <h1>Stock Redistribution</h1>
      <p className="sub">Move at-risk stock from the central warehouse to outlets that can sell it before expiry (one day allowed for transit).</p>
      <div className="note">Outlet sales and stock levels are sample data. Transfer cost assumed at {bdt(TRANSFER)} per unit.</div>
      <div className="grid">
        <Mini k="Units to transfer" v={units} n={`${moves.length} transfers`} />
        <Mini k="Cost value protected" v={bdt(saved)} n="stock that would likely expire" cls="ok" />
        <Mini k="Transfer cost" v={bdt(cost)} n="estimated" />
        <Mini k="Net benefit" v={bdt(saved - cost)} n="protected minus transfer" cls="ok" />
      </div>
      <RouteMap moves={moves} />
      <div className="card" style={{ marginBottom: 14 }}>
        <h2>Recommended transfers</h2>
        <div className="wrap"><table>
          <thead><tr><th>Product</th><th>Batch</th><th>Risk</th><th>Send to</th><th>Units</th><th>Value protected</th><th>Transfer cost</th></tr></thead>
          <tbody>{moves.length ? moves.map((m, i) => (
            <tr key={i}><td><b>{m.r.p.name}</b><div className="n">{m.r.d} days left</div></td><td>{m.r.b.no}</td><td><Badge l={m.r.level} /></td><td>{m.to}</td><td>{m.u}</td><td>{bdt(m.u * m.r.p.cost)}</td><td>{bdt(m.u * TRANSFER)}</td></tr>
          )) : <tr><td colSpan="7" className="n">No transfers needed.</td></tr>}</tbody>
        </table></div>
      </div>
      {left.length > 0 && (
        <div className="card">
          <h2>Still at risk after transfers</h2>
          {left.map((l, i) => <p key={i} className="n" style={{ margin: '4px 0' }}>{l.r.p.name} ({l.r.b.no}): {l.rem} units have no outlet with spare demand. Use a discount from the What-If Simulator.</p>)}
        </div>
      )}
    </>
  )
}

/* ---------- AI Assistant (rule-based, English + Bangla) ---------- */
const DIG = '০১২৩৪৫৬৭৮৯'
const toBn = s => String(s).replace(/\d/g, d => DIG[d])
const toEn = s => s.replace(/[০-৯]/g, d => DIG.indexOf(d))

<<<<<<< HEAD
function reply(q, products, cfg) {
=======
function reply(q, products) {
>>>>>>> 843f546b2770011164e67e20e3ebbac2d7d161ac
  const bn = /[\u0980-\u09FF]/.test(q), t = toEn(q).toLowerCase()
  const rows = analyse(products), live = rows.filter(r => r.level !== 'Expired')
  const n = x => (bn ? toBn(x) : x), m = x => n(bdt(x))
  const has = (...k) => k.some(w => t.includes(w))
  const days = Number((t.match(/\d+/) || [15])[0])
  if (has('expir', 'মেয়াদ')) {
    const list = live.filter(r => r.d <= days).sort((a, b) => a.d - b.d)
    if (!list.length) return bn ? `আগামী ${n(days)} দিনে কোনো ব্যাচের মেয়াদ শেষ হচ্ছে না।` : `No batch expires within ${days} days.`
    const head = bn ? `আগামী ${n(days)} দিনের মধ্যে ${n(list.length)}টি ব্যাচের মেয়াদ শেষ হবে:` : `${list.length} batch${list.length > 1 ? 'es' : ''} expire within ${days} days:`
    return head + '\n' + list.map(r => `• ${r.p.name} (${r.b.no}) – ${n(r.b.qty)} ${bn ? 'ইউনিট' : 'units'}, ${n(r.d)} ${bn ? 'দিন বাকি' : 'days left'}, ${bn ? 'ঝুঁকি' : 'at risk'} ${m(r.exposure)}`).join('\n')
  }
  if (has('discount', 'ডিসকাউন্ট')) {
<<<<<<< HEAD
    const list = recs(rows, cfg).filter(x => x.type === 'Discount')
=======
    const list = recs(rows).filter(x => x.type === 'Discount')
>>>>>>> 843f546b2770011164e67e20e3ebbac2d7d161ac
    if (!list.length) return bn ? 'এখন কোনো ব্যাচে ডিসকাউন্টের প্রয়োজন নেই।' : 'No batch needs a discount right now.'
    return (bn ? 'এই পণ্যগুলোতে ডিসকাউন্ট দেওয়া উচিত:' : 'I recommend these discounts:') + '\n' + list.map(x => '• ' + x.title).join('\n') + '\n' + (bn ? 'কারণ দেখতে AI Recommendations পেজ দেখুন।' : 'See AI Recommendations for the reasoning.')
  }
  if (has('slow', 'ধীর')) {
<<<<<<< HEAD
    const list = products.filter(p => p.s30 / 30 < cfg.slowPerDay)
    if (!list.length) return bn ? 'কোনো ধীরগতির পণ্য নেই।' : 'No slow-moving products.'
    return (bn ? `ধীরগতির পণ্য (দিনে ${n(cfg.slowPerDay)}টির কম বিক্রি):` : `Slow-moving products (under ${cfg.slowPerDay} units/day):`) + '\n' + list.map(p => `• ${p.name} – ${n((p.s30 / 30).toFixed(1))}/${bn ? 'দিন' : 'day'}`).join('\n') + '\n' + (bn ? 'নতুন অর্ডার বন্ধ রাখুন এবং বান্ডেল অফার বিবেচনা করুন।' : 'Pause reordering and consider bundle offers.')
=======
    const list = products.filter(p => p.s30 / 30 < 2.5)
    if (!list.length) return bn ? 'কোনো ধীরগতির পণ্য নেই।' : 'No slow-moving products.'
    return (bn ? 'ধীরগতির পণ্য (দিনে ২.৫টির কম বিক্রি):' : 'Slow-moving products (under 2.5 units/day):') + '\n' + list.map(p => `• ${p.name} – ${n((p.s30 / 30).toFixed(1))}/${bn ? 'দিন' : 'day'}`).join('\n') + '\n' + (bn ? 'নতুন অর্ডার বন্ধ রাখুন এবং বান্ডেল অফার বিবেচনা করুন।' : 'Pause reordering and consider bundle offers.')
>>>>>>> 843f546b2770011164e67e20e3ebbac2d7d161ac
  }
  if (has('risk', 'exposure', 'ঝুঁকি')) {
    const risky = live.filter(r => r.exposure > 0).sort((a, b) => b.exposure - a.exposure)
    if (!risky.length) return bn ? 'এখন কোনো ঝুঁকিপূর্ণ ইনভেন্টরি নেই।' : 'No inventory is at risk right now.'
    const total = sum(risky, r => r.exposure), top = risky[0]
    return bn ? `আনুমানিক ঝুঁকিপূর্ণ মূল্য ${m(total)}, ${n(risky.length)}টি ব্যাচে। সবচেয়ে বেশি ঝুঁকি: ${top.p.name} (${m(top.exposure)})।` : `Estimated exposure is ${m(total)} across ${risky.length} at-risk batches. Highest: ${top.p.name} (${m(top.exposure)}).`
  }
  return bn ? 'আমি মেয়াদ, ডিসকাউন্ট, ঝুঁকি এবং ধীরগতির পণ্য নিয়ে প্রশ্নের উত্তর দিতে পারি।' : 'I can answer questions about expiring stock, discounts, risk exposure and slow-moving products.'
}

const CHIPS = ['Which products are expiring within the next 15 days?', 'Which products should I discount?', 'How much inventory value is currently at risk?', 'What should I do with my slow-moving inventory?', 'আগামী ১৫ দিনের মধ্যে কোন পণ্যগুলোর মেয়াদ শেষ হবে?', 'কোন পণ্যগুলোতে ডিসকাউন্ট দেওয়া উচিত?']

<<<<<<< HEAD
export function Assistant({ products, cfg }) {
=======
export function Assistant({ products }) {
>>>>>>> 843f546b2770011164e67e20e3ebbac2d7d161ac
  const [msgs, setMsgs] = useState([{ from: 'a', text: 'Hi! Ask me about your inventory in English or Bangla.\nআপনি ইংরেজি বা বাংলায় প্রশ্ন করতে পারেন।' }])
  const [q, setQ] = useState('')
  const end = useRef(null)
  useEffect(() => { end.current && end.current.scrollIntoView({ block: 'nearest' }) }, [msgs])
  const ask = text => {
    const s = text.trim()
    if (!s) return
<<<<<<< HEAD
    setMsgs(ms => [...ms, { from: 'u', text: s }, { from: 'a', text: reply(s, products, cfg) }])
=======
    setMsgs(ms => [...ms, { from: 'u', text: s }, { from: 'a', text: reply(s, products) }])
>>>>>>> 843f546b2770011164e67e20e3ebbac2d7d161ac
    setQ('')
  }
  return (
    <>
      <h1>AI Assistant</h1>
      <p className="sub">Ask about your stock in English or বাংলা. Answers are computed from your live inventory data.</p>
      <div className="note">Rule-based assistant: no external LLM is connected yet. An LLM layer is planned.</div>
      <div className="card">
        <div className="chat">
          {msgs.map((x, i) => <div key={i} className={'msg ' + x.from}>{x.text}</div>)}
          <div ref={end} />
        </div>
        <div className="chips">{CHIPS.map(c => <button key={c} className="chip" onClick={() => ask(c)}>{c}</button>)}</div>
        <div className="send">
          <input className="chatin" placeholder="Ask a question…" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && ask(q)} />
          <button className="btn" onClick={() => ask(q)}>Send</button>
        </div>
      </div>
    </>
  )
}
