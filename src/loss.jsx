import { useState } from 'react'
<<<<<<< HEAD
import { analyse, bdt, daysTo, addDays, recs, sum } from './engine'
import { Simulator } from './extra'
=======
import { analyse, bdt, daysTo, addDays, sum } from './engine'
>>>>>>> 843f546b2770011164e67e20e3ebbac2d7d161ac

const Badge = ({ l }) => <span className={'b ' + l}>{l}</span>
const Mini = ({ k, v, n, cls }) => (
  <div className="card"><div className="k">{k}</div><div className="v" style={cls ? { color: `var(--${cls})` } : null}>{v}</div><div className="n">{n}</div></div>
)
const uid = () => crypto.randomUUID()
export const CFG0 = { coverDays: 60, slowPerDay: 2.5 }

const REC = {
  Expiry: 'Prioritise sales, apply an approved discount, or check supplier return.',
  Expired: 'Do not sell. Record the write-off and check for supplier credit.',
  'Slow-moving': 'Transfer to another warehouse or territory and review future purchasing.',
  'Dead stock': 'Transfer or run a promotion, and pause purchasing until it moves.',
  Overstock: 'Reduce replenishment and reallocate stock to faster-moving locations.',
  Damaged: 'Keep photo evidence, quarantine the stock and prepare a supplier claim.',
  Discrepancy: 'Assign a physical recount and document any authorised adjustment.',
}
const TONE = { Expiry: 'High', Expired: 'Expired', 'Slow-moving': 'Medium', 'Dead stock': 'High', Overstock: 'Low', Damaged: 'High', Discrepancy: 'Medium' }

/* ---------- detection across the five risk types ---------- */
function detect(products, issues, cfg) {
  const items = [], find = id => products.find(p => p.id === id)
  analyse(products).forEach(r => {
    const base = { pid: r.p.id, name: r.p.name, ref: r.b.no }
    if (r.level === 'Expired') items.push({ ...base, key: 'X' + r.p.id + r.b.no, type: 'Expired', units: r.b.qty, value: r.exposure, urg: 4, why: `Batch ${r.b.no} expired ${-r.d} days ago.` })
    else if (r.atRisk > 0) items.push({ ...base, key: 'E' + r.p.id + r.b.no, type: 'Expiry', units: r.atRisk, value: r.exposure, urg: r.d <= 7 ? 3 : r.d <= 14 ? 2 : 1, why: `${r.b.qty} units expire in ${r.d} days. At ${r.vel.toFixed(1)}/day only ~${r.sellable} will sell, leaving ${r.atRisk}.` })
  })
  products.forEach(p => {
    const stock = sum(p.batches.filter(b => daysTo(b.exp) >= 0), b => b.qty), vel = p.s30 / 30
    if (stock <= 0) return
    const cover = vel > 0 ? `${Math.round(stock / vel)} days of cover` : 'no sales in 30 days'
    if (vel < cfg.slowPerDay) items.push({ key: 'S' + p.id, pid: p.id, name: p.name, ref: 'All batches', type: p.s30 === 0 ? 'Dead stock' : 'Slow-moving', units: stock, value: stock * p.cost, urg: p.s30 === 0 ? 3 : 1, why: `${stock} units selling ${vel.toFixed(1)}/day (${cover}). Capital tied up: ${bdt(stock * p.cost)}.` })
    if (vel > 0 && stock / vel > cfg.coverDays) {
      const ex = stock - Math.round(vel * cfg.coverDays)
      items.push({ key: 'O' + p.id, pid: p.id, name: p.name, ref: 'All batches', type: 'Overstock', units: ex, value: ex * p.cost, urg: 1, why: `${cover} exceeds the ${cfg.coverDays}-day target, so ${ex} units are surplus.` })
    }
  })
  issues.forEach(i => {
    const p = find(i.pid)
    if (!p) return
    items.push({ key: 'I' + i.id, issue: i.id, pid: p.id, name: p.name, ref: i.batch, type: i.type, units: i.qty, value: i.qty * p.cost, urg: i.type === 'Damaged' ? 3 : 2, why: i.type === 'Damaged' ? `${i.qty} units damaged: ${i.reason}` : `Recorded ${i.rec}, counted ${i.cnt}: ${i.rec > i.cnt ? 'short' : 'over'} by ${i.qty}.` })
  })
  return items.sort((a, b) => b.value * (1 + b.urg / 4) - a.value * (1 + a.urg / 4))
}

/* ---------- Loss Center ---------- */
export function LossCenter({ s }) {
  const { products, setProducts, issues, setIssues, actions, setActions, cfg, setCfg } = s
  const [dm, setDm] = useState({ pid: products[0]?.id, batch: '', qty: '', reason: '' })
  const [ds, setDs] = useState({ pid: products[0]?.id, batch: '', cnt: '' })
  const [msg, setMsg] = useState('')
  const items = detect(products, issues, cfg)
  const bOf = pid => (products.find(p => p.id === +pid)?.batches || []).filter(b => b.qty > 0)
  const pick = (f, set) => (
    <>
      <div><label>Product</label><select value={f.pid} onChange={e => set({ ...f, pid: +e.target.value, batch: '' })}>{products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
      <div><label>Batch</label><select value={f.batch} onChange={e => set({ ...f, batch: e.target.value })}><option value="">Select</option>{bOf(f.pid).map(b => <option key={b.no} value={b.no}>{b.no} ({b.qty})</option>)}</select></div>
    </>
  )
  const reportDamage = () => {
    const b = bOf(dm.pid).find(x => x.no === dm.batch), q = +dm.qty
    if (!b || !(q >= 1) || q > b.qty || !dm.reason.trim()) return setMsg('Choose a batch, a quantity within stock, and enter a reason.')
    setIssues(i => [...i, { id: uid(), type: 'Damaged', pid: dm.pid, batch: b.no, qty: q, reason: dm.reason.trim(), date: addDays(0), claim: { status: 'None', credit: 0 } }])
    setProducts(ps => ps.map(p => p.id !== dm.pid ? p : { ...p, batches: p.batches.map(x => x.no === b.no ? { ...x, qty: x.qty - q } : x) }))
    setDm({ ...dm, qty: '', reason: '' }); setMsg('Damage recorded and the units were removed from sellable stock.')
  }
  const reportDisc = () => {
    const b = bOf(ds.pid).find(x => x.no === ds.batch), c = +ds.cnt
    if (!b || ds.cnt === '' || c < 0 || c === b.qty) return setMsg('Choose a batch and enter a physical count that differs from the recorded quantity.')
    setIssues(i => [...i, { id: uid(), type: 'Discrepancy', pid: ds.pid, batch: b.no, qty: Math.abs(b.qty - c), rec: b.qty, cnt: c, date: addDays(0) }])
    setDs({ ...ds, cnt: '' }); setMsg('Discrepancy recorded. Stock is not adjusted until an authorised action is completed.')
  }
  const create = it => setActions(a => [...a, { id: uid(), key: it.key, issue: it.issue, type: it.type, name: it.name, ref: it.ref, value: it.value, why: it.why, rec: REC[it.type], assignee: '', due: '', status: 'Open', note: '', outcome: null }])
  const types = ['Expiry', 'Expired', 'Slow-moving', 'Dead stock', 'Overstock', 'Damaged', 'Discrepancy']
  return (
    <>
      <h1>Loss Center</h1>
      <p className="sub">Five kinds of inventory risk, ranked by financial exposure weighted for urgency.</p>
      <div className="grid">{types.map(t => <Mini key={t} k={t} v={bdt(sum(items.filter(i => i.type === t), i => i.value))} n={`${items.filter(i => i.type === t).length} items`} />)}</div>
      <p className="n" style={{ marginBottom: 14 }}>Values are shown per risk type and not added together, because one batch can appear under more than one type.</p>
      <div className="card" style={{ marginBottom: 14 }}>
        <h2>Risk thresholds</h2>
        <div className="form">
          <div><label>Slow-moving below (units/day)</label><input type="number" min="0" step="0.5" value={cfg.slowPerDay} onChange={e => setCfg({ ...cfg, slowPerDay: +e.target.value })} /></div>
          <div><label>Overstock above (days of cover)</label><input type="number" min="1" value={cfg.coverDays} onChange={e => setCfg({ ...cfg, coverDays: +e.target.value })} /></div>
        </div>
      </div>
      <div className="two">
        <div className="card"><h2>Report damaged stock</h2><div className="form">{pick(dm, setDm)}
          <div><label>Units</label><input type="number" min="1" value={dm.qty} onChange={e => setDm({ ...dm, qty: e.target.value })} /></div>
          <div><label>Reason</label><input value={dm.reason} placeholder="Leaking cartons" onChange={e => setDm({ ...dm, reason: e.target.value })} /></div>
          <div><button className="btn" onClick={reportDamage}>Record damage</button></div></div></div>
        <div className="card"><h2>Record physical count</h2><div className="form">{pick(ds, setDs)}
          <div><label>Counted units</label><input type="number" min="0" value={ds.cnt} onChange={e => setDs({ ...ds, cnt: e.target.value })} /></div>
          <div><button className="btn" onClick={reportDisc}>Record count</button></div></div></div>
      </div>
      <div className="n" style={{ marginBottom: 12 }}>{msg}</div>
      <div className="card"><h2>Risk items</h2><div className="wrap"><table>
        <thead><tr><th>Type</th><th>Product</th><th>Units</th><th>Value</th><th>Why</th><th>Recommended action</th><th></th></tr></thead>
        <tbody>{items.map(it => {
          const made = actions.some(a => a.key === it.key)
          return (
            <tr key={it.key}><td><Badge l={TONE[it.type]} /><div className="n">{it.type}</div></td><td><b>{it.name}</b><div className="n">{it.ref}</div></td><td>{it.units}</td><td>{bdt(it.value)}</td><td style={{ maxWidth: 260 }}>{it.why}</td><td style={{ maxWidth: 220 }}>{REC[it.type]}</td>
              <td><button className="btn g" disabled={made} onClick={() => create(it)}>{made ? 'Action created' : 'Create action'}</button></td></tr>
          )
        })}</tbody></table></div></div>
    </>
  )
}

/* ---------- Action Center ---------- */
export function Actions({ s }) {
<<<<<<< HEAD
  const { products, cfg, actions, setActions, setLedger } = s
  const [cl, setCl] = useState(null), [err, setErr] = useState('')
  const upd = (id, p) => setActions(a => a.map(x => x.id === id ? { ...x, ...p } : x))
  const over = a => a.status !== 'Done' && a.due && a.due < addDays(0)
  const suggestions = recs(analyse(products), cfg)
    .filter(x => !actions.some(a => a.name === x.r.p.name && a.ref === x.r.b.no))
    .slice(0, 3)
  const startSuggestion = (x, index) => setActions(a => [...a, {
    id: uid(), key: `E${x.r.p.id}${x.r.b.no}`, type: x.type, name: x.r.p.name, ref: x.r.b.no,
    value: x.r.exposure, why: x.why, rec: x.title, assignee: '', due: addDays(index === 2 ? 3 : index),
    status: 'In progress', note: '', outcome: null,
  }])
=======
  const { actions, setActions, setLedger } = s
  const [cl, setCl] = useState(null), [err, setErr] = useState('')
  const upd = (id, p) => setActions(a => a.map(x => x.id === id ? { ...x, ...p } : x))
  const over = a => a.status !== 'Done' && a.due && a.due < addDays(0)
  const done = actions.filter(a => a.status === 'Done')
>>>>>>> 843f546b2770011164e67e20e3ebbac2d7d161ac
  const confirm = a => {
    const amt = +cl.amount
    if (!(amt > 0) || amt > a.value) return setErr(`Amount must be above 0 and not more than the value at risk (${bdt(a.value)}).`)
    upd(a.id, { status: 'Done', outcome: { kind: cl.kind, amount: amt } })
    setLedger(l => [{ id: uid(), date: addDays(0), kind: cl.kind === 'Prevented loss' ? 'Prevented' : 'Write-off', amount: amt, ref: `${a.type}: ${a.name}` }, ...l])
    setCl(null); setErr('')
  }
  return (
    <>
<<<<<<< HEAD
      <div className="dh">
        <div><h1>Action Center</h1><p className="sub" style={{ margin: 0 }}>Assign each corrective action, set a deadline, and record the real outcome when it is finished.</p></div>
        <a className="btn g" href="#simulator">Open what-if simulator</a>
      </div>
      <div className="actions-layout">
        <div className="action-list">
          {!actions.length && !suggestions.length && <div className="card">No actions or recommendations right now.</div>}
          {actions.map(a => (
            <div className="card action-list-item" key={a.id}>
              <div className="action-row-main">
                <span className="priority-index" aria-hidden="true">✓</span>
                <div className="action-row-copy"><b>{a.rec || a.name}</b><small>{a.name} · {a.ref} · {bdt(a.value)} at risk</small></div>
                <span className="action-due">{a.due ? `Due ${a.due}` : 'Set due date'}</span>
                {a.status === 'Done' ? <span className="b Safe">Done</span> : over(a) ? <span className="b High">Overdue</span> : <span className="b Low">{a.status}</span>}
                {a.status === 'Open' && <button className="btn" onClick={() => upd(a.id, { status: 'In progress' })}>Start</button>}
              </div>
              <details className="action-details">
                <summary>{a.status === 'Done' ? 'View outcome' : 'View and manage'}</summary>
                <p><b>Why:</b> {a.why}</p><p><b>Recommended:</b> {a.rec}</p>
                {a.status === 'Done' ? <p><b>Outcome:</b> {a.outcome.kind}, {bdt(a.outcome.amount)} recorded in the ledger.</p> : (
                  <div className="form" style={{ marginTop: 10 }}>
                    <div><label>Assigned to</label><input value={a.assignee} onChange={e => upd(a.id, { assignee: e.target.value })} /></div>
                    <div><label>Deadline</label><input type="date" value={a.due} onChange={e => upd(a.id, { due: e.target.value })} /></div>
                    <div><label>Status</label><select value={a.status} onChange={e => upd(a.id, { status: e.target.value })}><option>Open</option><option>In progress</option></select></div>
                    <div><label>Notes</label><input value={a.note} onChange={e => upd(a.id, { note: e.target.value })} /></div>
                    <div><button className="btn" onClick={() => { setErr(''); setCl({ id: a.id, kind: a.type === 'Expired' ? 'Written off' : 'Prevented loss', amount: a.value }) }}>Complete…</button></div>
                  </div>
                )}
                {cl && cl.id === a.id && (
                  <div className="note" style={{ marginTop: 12, background: 'var(--card)', color: 'var(--ink)', border: '1px solid var(--line)' }}>
                    <b>Confirm the actual outcome. This writes to the financial ledger.</b>
                    <div className="form" style={{ marginTop: 8 }}>
                      <div><label>Outcome</label><select value={cl.kind} onChange={e => setCl({ ...cl, kind: e.target.value })}><option>Prevented loss</option><option>Written off</option></select></div>
                      <div><label>Actual value (৳)</label><input type="number" min="0" value={cl.amount} onChange={e => setCl({ ...cl, amount: e.target.value })} /></div>
                      <div><button className="btn" onClick={() => confirm(a)}>Confirm</button> <button className="btn g" onClick={() => setCl(null)}>Cancel</button></div>
                    </div>
                    <div style={{ color: 'var(--hi)' }}>{err}</div>
                  </div>
                )}
              </details>
            </div>
          ))}
          {suggestions.map((x, i) => <div className="card action-list-item action-suggestion" key={`${x.r.p.id}-${x.r.b.no}-${x.type}`}>
            <div className="action-row-main">
              <span className="priority-index" aria-hidden="true">{i + 1}</span>
              <div className="action-row-copy"><b>{x.title}</b><small>{x.type} · {bdt(x.r.exposure)} at risk</small></div>
              <span className="action-due">{i === 0 ? 'Due today' : i === 1 ? 'Due tomorrow' : 'Due in 3 days'}</span>
              <button className="btn" onClick={() => startSuggestion(x, i)}>Start</button>
            </div>
          </div>)}
        </div>
        <Simulator products={products} compact />
      </div>
=======
      <h1>Action Center</h1>
      <p className="sub">Assign each corrective action, set a deadline, and record the real outcome when it is finished.</p>
      <div className="grid">
        <Mini k="Open" v={actions.filter(a => a.status === 'Open').length} n="not started" />
        <Mini k="In progress" v={actions.filter(a => a.status === 'In progress').length} n="being handled" />
        <Mini k="Overdue" v={actions.filter(over).length} n="past deadline" cls="hi" />
        <Mini k="Completion rate" v={actions.length ? Math.round(done.length / actions.length * 100) + '%' : '0%'} n={`${done.length} of ${actions.length}`} />
      </div>
      {!actions.length && <div className="card">No actions yet. Open the Loss Center and press Create action on a risk item.</div>}
      {actions.map(a => (
        <div className="card rec" key={a.id}>
          <div><span className="tag">{a.type}</span>{a.status === 'Done' ? <span className="b Safe">Done</span> : over(a) ? <span className="b High">Overdue</span> : <span className="b Low">{a.status}</span>}</div>
          <div className="t" style={{ marginTop: 8 }}>{a.name} · {a.ref} · {bdt(a.value)} at risk</div>
          <p><b>Why:</b> {a.why}</p><p><b>Recommended:</b> {a.rec}</p>
          {a.status === 'Done' ? <p><b>Outcome:</b> {a.outcome.kind}, {bdt(a.outcome.amount)} recorded in the ledger.</p> : (
            <div className="form" style={{ marginTop: 10 }}>
              <div><label>Assigned to</label><input value={a.assignee} onChange={e => upd(a.id, { assignee: e.target.value })} /></div>
              <div><label>Deadline</label><input type="date" value={a.due} onChange={e => upd(a.id, { due: e.target.value })} /></div>
              <div><label>Status</label><select value={a.status} onChange={e => upd(a.id, { status: e.target.value })}><option>Open</option><option>In progress</option></select></div>
              <div><label>Notes</label><input value={a.note} onChange={e => upd(a.id, { note: e.target.value })} /></div>
              <div><button className="btn" onClick={() => { setErr(''); setCl({ id: a.id, kind: a.type === 'Expired' ? 'Written off' : 'Prevented loss', amount: a.value }) }}>Complete…</button></div>
            </div>
          )}
          {cl && cl.id === a.id && (
            <div className="note" style={{ marginTop: 12, background: 'var(--card)', color: 'var(--ink)', border: '1px solid var(--line)' }}>
              <b>Confirm the actual outcome. This writes to the financial ledger.</b>
              <div className="form" style={{ marginTop: 8 }}>
                <div><label>Outcome</label><select value={cl.kind} onChange={e => setCl({ ...cl, kind: e.target.value })}><option>Prevented loss</option><option>Written off</option></select></div>
                <div><label>Actual value (৳)</label><input type="number" min="0" value={cl.amount} onChange={e => setCl({ ...cl, amount: e.target.value })} /></div>
                <div><button className="btn" onClick={() => confirm(a)}>Confirm</button> <button className="btn g" onClick={() => setCl(null)}>Cancel</button></div>
              </div>
              <div style={{ color: 'var(--hi)' }}>{err}</div>
            </div>
          )}
        </div>
      ))}
>>>>>>> 843f546b2770011164e67e20e3ebbac2d7d161ac
    </>
  )
}

/* ---------- Supplier Claims ---------- */
export function Claims({ s }) {
  const { products, setProducts, issues, setIssues, setLedger } = s
  const [doc, setDoc] = useState(null), [cr, setCr] = useState({}), [err, setErr] = useState('')
  const dmg = issues.filter(i => i.type === 'Damaged')
  const P = id => products.find(p => p.id === id)
  const setClaim = (id, c) => setIssues(is => is.map(i => i.id === id ? { ...i, claim: { ...i.claim, ...c } } : i))
  const receive = i => {
    const amt = +cr[i.id], max = i.qty * P(i.pid).cost
    if (!(amt > 0) || amt > max) return setErr(`Credit must be above 0 and not more than the claim (${bdt(max)}).`)
    setClaim(i.id, { status: 'Received', credit: amt })
    setLedger(l => [{ id: uid(), date: addDays(0), kind: 'Supplier credit', amount: amt, ref: `Claim: ${P(i.pid).name} (${i.batch})` }, ...l])
    setErr('')
  }
  const d = doc && issues.find(i => i.id === doc), dp = d && P(d.pid)
  return (
    <>
      <h1>Supplier Claims</h1>
      <p className="sub">Claim documents for damaged stock. Supplier return policy is set by you; StockSave never assumes it.</p>
      <div className="card" style={{ marginBottom: 14 }}><div className="wrap"><table>
        <thead><tr><th>Product</th><th>Units</th><th>Claim value</th><th>Supplier accepts claims</th><th>Status</th><th></th></tr></thead>
        <tbody>{dmg.length ? dmg.map(i => {
          const p = P(i.pid)
          return (
            <tr key={i.id}><td><b>{p.name}</b><div className="n">{i.batch} · {p.sup}</div></td><td>{i.qty}</td><td>{bdt(i.qty * p.cost)}</td>
              <td><input type="checkbox" style={{ width: 'auto' }} checked={p.ret} onChange={e => setProducts(ps => ps.map(x => x.id === p.id ? { ...x, ret: e.target.checked } : x))} /></td>
              <td>{i.claim.status === 'None' ? 'Not claimed' : i.claim.status === 'Submitted' ? 'Submitted' : `Credit ${bdt(i.claim.credit)}`}</td>
              <td>{!p.ret ? <span className="n">Not eligible</span> : i.claim.status === 'Received' ? null : (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button className="btn g" onClick={() => setDoc(i.id)}>Generate claim</button>
                  {i.claim.status === 'None' && <button className="btn g" onClick={() => setClaim(i.id, { status: 'Submitted' })}>Mark submitted</button>}
                  {i.claim.status === 'Submitted' && <><input type="number" min="0" placeholder="Credit ৳" style={{ width: 100 }} value={cr[i.id] || ''} onChange={e => setCr({ ...cr, [i.id]: e.target.value })} /><button className="btn" onClick={() => receive(i)}>Credit received</button></>}
                </div>)}</td></tr>
          )
        }) : <tr><td colSpan="6" className="n">No damaged stock recorded. Report damage in the Loss Center.</td></tr>}</tbody></table></div>
        <div style={{ color: 'var(--hi)' }}>{err}</div></div>
      {d && (
        <>
          <div className="claimdoc">
            <h2 style={{ fontSize: 20 }}>Supplier Damage Claim</h2>
            <p>Date: {d.date}<br />To: {dp.sup}<br />Claim ref: {d.id.slice(0, 8).toUpperCase()}</p>
            <table style={{ minWidth: 0 }}><tbody>
              <tr><td>Product</td><td>{dp.name} ({dp.sku})</td></tr><tr><td>Batch</td><td>{d.batch}</td></tr>
              <tr><td>Damaged units</td><td>{d.qty}</td></tr><tr><td>Unit cost</td><td>{bdt(dp.cost)}</td></tr>
              <tr><td><b>Claim value</b></td><td><b>{bdt(d.qty * dp.cost)}</b></td></tr><tr><td>Reason</td><td>{d.reason}</td></tr></tbody></table>
            <p style={{ marginTop: 14 }}>We request a credit note or replacement for the damaged units above. Photo evidence is available on request.</p>
            <p style={{ whiteSpace: 'pre-line', marginTop: 14 }}>{`প্রিয় ${dp.sup} কর্তৃপক্ষ,\nআমাদের গুদামে ${dp.name} (ব্যাচ ${d.batch}) এর ${d.qty} ইউনিট ক্ষতিগ্রস্ত অবস্থায় পাওয়া গেছে। কারণ: ${d.reason}।\nঅনুগ্রহ করে ${d.qty * dp.cost} টাকার ক্রেডিট বা পণ্য প্রতিস্থাপনের ব্যবস্থা করুন।\nধন্যবাদ।`}</p>
            <p style={{ marginTop: 24 }}>Authorised by: ____________________ Signature: ____________</p>
          </div>
          <p className="n noprint" style={{ marginTop: 8 }}>Template draft, not AI-written. Review before sending. <button className="btn" onClick={() => window.print()}>Print / save as PDF</button> <button className="btn g" onClick={() => setDoc(null)}>Close</button></p>
        </>
      )}
    </>
  )
}

/* ---------- Recovery & Savings Ledger ---------- */
export function Ledger({ s }) {
  const { ledger, actions } = s
<<<<<<< HEAD
  const [filter, setFilter] = useState('All')
=======
>>>>>>> 843f546b2770011164e67e20e3ebbac2d7d161ac
  const by = k => sum(ledger.filter(l => l.kind === k), l => l.amount)
  const prev = by('Prevented'), cred = by('Supplier credit'), wo = by('Write-off')
  const open = actions.filter(a => a.status !== 'Done'), done = actions.filter(a => a.status === 'Done')
  const rate = prev + wo > 0 ? Math.round((prev + cred) / (prev + wo) * 100) : 0
<<<<<<< HEAD
  const entries = ledger.filter(l => filter === 'All' ||
    (filter === 'Prevented loss' && l.kind === 'Prevented') ||
    (filter === 'Supplier credit' && l.kind === 'Supplier credit') ||
    (filter === 'Write-offs' && l.kind === 'Write-off'))
  const exportLedger = () => {
    const cell = value => {
      const text = String(value)
      const safe = /^[=+\-@]/.test(text) ? `'${text}` : text
      return `"${safe.replace(/"/g, '""')}"`
    }
    const content = [
      ['Date', 'Type', 'Reference', 'Amount'],
      ...ledger.map(item => [item.date, item.kind, item.ref, item.amount]),
    ].map(row => row.map(cell).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'stocksave-recovery-ledger.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }
  return (
    <>
      <div className="dh">
        <div><h1>Recovery Ledger</h1><p className="sub" style={{ margin: 0 }}>Real outcomes only. Each figure is recorded when an action is confirmed, so estimates and results never mix.</p></div>
        <button className="btn g" onClick={exportLedger}>Export CSV</button>
      </div>
      <div className="grid ledger-kpis">
        <Mini k="Prevented losses" v={bdt(prev)} n="sold, moved or reused" cls="ok" />
        <Mini k="Supplier credit received" v={bdt(cred)} n="approved and received" cls="ok" />
        <Mini k="Actual write-offs" v={bdt(wo)} n="value lost" cls="hi" />
      </div>
      <div className="ledger-secondary-stats"><span>Recovery rate <b>{rate}%</b></span><span>Unresolved risk <b>{bdt(sum(open, a => a.value))}</b></span><span>Action completion <b>{actions.length ? Math.round(done.length / actions.length * 100) : 0}%</b></span></div>
      <div className="card"><h2>Ledger entries</h2><div className="wrap"><table>
        <thead>
          <tr><th colSpan="5"><div className="ledger-tabs" role="tablist" aria-label="Filter ledger entries">
            {['All', 'Prevented loss', 'Supplier credit', 'Write-offs'].map(item => <button key={item} role="tab" aria-selected={filter === item} className={filter === item ? 'on' : ''} onClick={() => setFilter(item)}>{item}</button>)}
          </div></th></tr>
          <tr><th>Date</th><th>Type / Reference</th><th>Amount</th><th>Status</th><th>Action</th></tr>
        </thead>
        <tbody>{entries.length ? entries.map(l => <tr key={l.id}>
          <td>{l.date}</td><td><span className={'b ' + (l.kind === 'Write-off' ? 'High' : 'Safe')}>{l.kind}</span><div className="n">{l.ref}</div></td>
          <td>{bdt(l.amount)}</td><td><span className="b Safe">{l.kind === 'Supplier credit' ? 'Received' : 'Recorded'}</span></td><td><a className="btn g" href="#actions">View</a></td>
        </tr>) : <tr><td colSpan="5" className="n">{ledger.length ? 'No entries match this filter.' : 'No outcomes recorded yet. Complete an action to add the first entry.'}</td></tr>}</tbody></table></div></div>
=======
  return (
    <>
      <h1>Recovery Ledger</h1>
      <p className="sub">Real outcomes only. Each figure is recorded when an action is confirmed, so estimates and results never mix.</p>
      <div className="grid">
        <Mini k="Unresolved risk" v={bdt(sum(open, a => a.value))} n={`${open.length} open actions`} cls="md" />
        <Mini k="Prevented losses" v={bdt(prev)} n="sold, moved or reused" cls="ok" />
        <Mini k="Supplier credit received" v={bdt(cred)} n="approved and received" cls="ok" />
        <Mini k="Actual write-offs" v={bdt(wo)} n="value lost" cls="hi" />
        <Mini k="Recovery rate" v={rate + '%'} n="(prevented + credit) ÷ (prevented + write-offs)" />
        <Mini k="Action completion" v={actions.length ? Math.round(done.length / actions.length * 100) + '%' : '0%'} n={`${done.length} of ${actions.length}`} />
      </div>
      <div className="card"><h2>Ledger entries</h2><div className="wrap"><table>
        <thead><tr><th>Date</th><th>Type</th><th>Reference</th><th>Amount</th></tr></thead>
        <tbody>{ledger.length ? ledger.map(l => <tr key={l.id}><td>{l.date}</td><td><span className={'b ' + (l.kind === 'Write-off' ? 'High' : 'Safe')}>{l.kind}</span></td><td>{l.ref}</td><td>{bdt(l.amount)}</td></tr>) : <tr><td colSpan="4" className="n">No outcomes recorded yet. Complete an action to add the first entry.</td></tr>}</tbody></table></div></div>
>>>>>>> 843f546b2770011164e67e20e3ebbac2d7d161ac
    </>
  )
}

/* ---------- CSV import ---------- */
function parseCSV(t) {
  const rows = []
  let r = [], c = '', q = false
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++ } else q = false } else c += ch }
    else if (ch === '"') q = true
    else if (ch === ',') { r.push(c); c = '' }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; r.push(c); c = ''; if (r.some(x => x.trim())) rows.push(r); r = [] }
    else c += ch
  }
  r.push(c)
  if (r.some(x => x.trim())) rows.push(r)
  return rows
}
const FIELDS = [['name', 'Product name', ['product name', 'product_name', 'name', 'product']], ['sku', 'SKU', ['sku', 'code']], ['cat', 'Category', ['category', 'cat']], ['batch', 'Batch no.', ['batch']], ['qty', 'Quantity', ['quantity', 'qty', 'stock']], ['cost', 'Unit cost', ['cost', 'purchase']], ['price', 'Selling price', ['selling', 'price']], ['exp', 'Expiry date', ['expiry', 'exp']], ['sup', 'Supplier', ['supplier']], ['s30', 'Sold last 30 days', ['sold', 'sales', '30']]]

export function ImportPage({ s }) {
  const { setProducts } = s
  const [rows, setRows] = useState(null), [map, setMap] = useState({}), [msg, setMsg] = useState('')
  const load = t => {
    const r = parseCSV(t)
    if (r.length < 2) return setMsg('The file needs a header row and at least one data row.')
    const h = r[0].map(x => x.trim().toLowerCase()), used = new Set(), m = {}
    FIELDS.forEach(([k, , al]) => {
      m[k] = ''
      for (const a of al) { const i = h.findIndex((x, j) => !used.has(j) && x.includes(a)); if (i >= 0) { m[k] = i; used.add(i); break } }
    })
    setRows(r); setMap(m); setMsg('')
  }
  const check = () => {
    const ok = [], bad = []
    rows.slice(1).forEach((row, i) => {
      const g = k => (map[k] === '' || map[k] == null ? '' : (row[map[k]] || '').trim())
      const o = { name: g('name'), sku: g('sku'), cat: g('cat') || 'General', batch: g('batch') || 'IMP' + (i + 1), qty: +g('qty'), cost: +g('cost'), price: +g('price'), exp: g('exp'), sup: g('sup') || 'Unknown', s30: +g('s30') || 0 }
      const e = []
      if (!o.name) e.push('missing name')
      if (!(o.qty > 0)) e.push('quantity must be above 0')
      if (!(o.cost > 0)) e.push('cost must be above 0')
      if (!(o.price >= o.cost)) e.push('price must be at least cost')
      if (!/^\d{4}-\d{2}-\d{2}$/.test(o.exp) || isNaN(new Date(o.exp))) e.push('expiry must be YYYY-MM-DD')
      e.length ? bad.push(`Row ${i + 2}: ${e.join(', ')}`) : ok.push(o)
    })
    return { ok, bad }
  }
  const v = rows ? check() : null
  const run = () => {
    setProducts(ps => {
      let next = [...ps], id = Math.max(0, ...ps.map(p => p.id))
      v.ok.forEach(o => {
        const f = next.find(p => (o.sku && p.sku === o.sku) || p.name.toLowerCase() === o.name.toLowerCase())
        if (f) next = next.map(p => p === f ? { ...p, batches: [...p.batches, { no: o.batch, qty: o.qty, exp: o.exp }], s30: Math.max(p.s30, o.s30) } : p)
        else { id++; next.push({ id, name: o.name, sku: o.sku || 'IMP-' + String(id).padStart(3, '0'), cat: o.cat, sup: o.sup, ret: false, img: '', cost: o.cost, price: o.price, s30: o.s30, batches: [{ no: o.batch, qty: o.qty, exp: o.exp }] }) }
      })
      return next
    })
    setMsg(`Imported ${v.ok.length} batches. ${v.bad.length ? v.bad.length + ' rows were skipped.' : ''} See Inventory and the Loss Center.`)
    setRows(null)
  }
  const sample = () => {
    const csv = ['product_name,sku,category,batch,quantity,unit_cost,selling_price,expiry,supplier,sold_last_30_days',
      `Orange Juice 1L,JUI-101,Beverages,OJ-01,300,55,70,${addDays(18)},Fresh Drinks Ltd,60`,
      `Anti-Dandruff Shampoo 180ml,PC-201,Personal care,SH-07,400,180,230,${addDays(400)},GlowCare,12`,
      `Chocolate Cream Biscuit 12pk,BIS-301,Packaged food,CB-22,200,95,120,${addDays(150)},Bengal Foods,150`].join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'stocksave-sample.csv'; a.click()
  }
  return (
    <>
      <h1>Import inventory</h1>
      <p className="sub">Upload a CSV, check the column mapping, review validation, then import. Nothing is saved until you confirm.</p>
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="photo"><input type="file" accept=".csv,text/csv" onChange={async e => { const f = e.target.files[0]; if (f) load(await f.text()) }} /><button className="btn g" onClick={sample}>Download sample CSV</button></div>
        <p className="n" style={{ marginTop: 8 }}>CSV only for now. Dates must be YYYY-MM-DD. Excel files can be saved as CSV first.</p>
        <div className="n">{msg}</div>
      </div>
      {rows && (
        <>
          <div className="card" style={{ marginBottom: 14 }}><h2>Column mapping</h2><div className="form">
            {FIELDS.map(([k, label]) => <div key={k}><label>{label}</label><select value={map[k]} onChange={e => setMap({ ...map, [k]: e.target.value === '' ? '' : +e.target.value })}><option value="">Not in file</option>{rows[0].map((h, i) => <option key={i} value={i}>{h}</option>)}</select></div>)}
          </div></div>
          <div className="card"><h2>Validation</h2>
            <p>{v.ok.length} valid rows, {v.bad.length} with problems.</p>
            {v.bad.slice(0, 8).map((b, i) => <p key={i} className="n" style={{ margin: '2px 0', color: 'var(--hi)' }}>{b}</p>)}
            <button className="btn" style={{ marginTop: 10 }} disabled={!v.ok.length} onClick={run}>Import {v.ok.length} valid rows</button>
          </div>
        </>
      )}
    </>
  )
}
