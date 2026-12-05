<<<<<<< HEAD
import { useState } from 'react'
import { bdt, sum } from './engine'

const TABS = ['General', 'Notifications', 'Users', 'Integrations']

export function Settings({ s }) {
  const { products, setProducts, cfg, setCfg, business, setBusiness } = s
  const [tab, setTab] = useState('General')
  const [draft, setDraft] = useState(business)
  const [message, setMessage] = useState('')
  const [invite, setInvite] = useState('')
  const sups = {}
  products.forEach(p => { (sups[p.sup] = sups[p.sup] || []).push(p) })
  const toggle = (name, value) => setProducts(ps => ps.map(p => (p.sup === name ? { ...p, ret: value } : p)))
  const stock = sum(products, p => sum(p.batches, b => b.qty))
  const num = (k, v) => setCfg(c => ({ ...c, [k]: Math.max(0, Number(v) || 0) }))
  const save = () => {
    setBusiness(draft)
    setMessage('Changes saved.')
  }
  const update = (key, value) => {
    setDraft(current => ({ ...current, [key]: value }))
    setMessage('')
  }
  const sendInvite = () => {
    const email = invite.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setMessage('Enter a valid email address to invite a user.')
      return
    }
    if (draft.users.some(user => user.email.toLowerCase() === email.toLowerCase())) {
      setMessage('That user is already on the team.')
      return
    }
    const updated = { ...draft, users: [...draft.users, { name: email.split('@')[0], email, role: 'Viewer' }] }
    setDraft(updated)
    setBusiness(updated)
    setInvite('')
    setMessage('Invitation added to your team.')
  }
=======
import { bdt, sum } from './engine'

export function Settings({ s }) {
  const { products, setProducts, cfg, setCfg } = s
  const sups = {}
  products.forEach(p => { (sups[p.sup] = sups[p.sup] || []).push(p) })
  const toggle = (name, v) => setProducts(ps => ps.map(p => (p.sup === name ? { ...p, ret: v } : p)))
  const stock = sum(products, p => sum(p.batches, b => b.qty))
  const num = (k, v) => setCfg(c => ({ ...c, [k]: Math.max(0, Number(v) || 0) }))
>>>>>>> 843f546b2770011164e67e20e3ebbac2d7d161ac
  return (
    <>
      <h1>Settings</h1>
      <p className="sub">Risk thresholds, suppliers and warehouses. Changes apply to every page straight away.</p>
<<<<<<< HEAD
      <div className="settings-tabs" role="tablist" aria-label="Settings sections">
        {TABS.map(item => <button key={item} role="tab" aria-selected={tab === item} className={tab === item ? 'on' : ''} onClick={() => { setTab(item); setMessage('') }}>{item}</button>)}
      </div>

      {tab === 'General' && <>
        <div className="card business-card">
          <div className="settings-card-heading"><div><h2>Business information</h2><p className="n">Manage your organization profile and warehouse location.</p></div></div>
          <div className="form">
            <div><label htmlFor="business-name">Company name</label><input id="business-name" value={draft.companyName} onChange={e => update('companyName', e.target.value)} /></div>
            <div><label htmlFor="warehouse-location">Warehouse location</label><input id="warehouse-location" value={draft.warehouseLocation} onChange={e => update('warehouseLocation', e.target.value)} /></div>
            <div className="save-settings"><button className="btn" onClick={save}>Save changes</button>{message && <span className="settings-message" role="status">{message}</span>}</div>
          </div>
        </div>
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
            <tbody>{Object.entries(sups).map(([name, list]) => (
              <tr key={name}><td>{name}</td><td>{list.length}</td><td>{bdt(sum(list, p => sum(p.batches, b => b.qty * p.cost)))}</td>
                <td><label className="sw"><input type="checkbox" checked={list.every(p => p.ret)} onChange={e => toggle(name, e.target.checked)} /> {list.every(p => p.ret) ? 'Yes' : 'No'}</label></td></tr>
            ))}</tbody>
          </table></div>
        </div>
      </>}

      {tab === 'Notifications' && <div className="card settings-panel">
        <h2>Notification preferences</h2>
        <p className="n">Choose which inventory events should appear in your alerts.</p>
        {[
          ['expiry', 'Expiry risk alerts', 'Get notified about stock approaching its expiry date.'],
          ['lowStock', 'Low stock warnings', 'Get notified when demand may exceed available stock.'],
          ['claims', 'Supplier claim updates', 'Get notified when claim and credit statuses change.'],
        ].map(([key, title, description]) => <label className="preference-row" key={key}>
          <span><b>{title}</b><small>{description}</small></span>
          <input type="checkbox" checked={draft.notifications[key]} onChange={e => update('notifications', { ...draft.notifications, [key]: e.target.checked })} />
        </label>)}
        <button className="btn" onClick={save}>Save changes</button>{message && <span className="settings-message" role="status">{message}</span>}
      </div>}

      {tab === 'Users' && <div className="card settings-panel">
        <div className="settings-card-heading"><div><h2>Team members</h2><p className="n">Manage who can access your StockSave workspace.</p></div></div>
        <div className="invite-row"><input aria-label="Invite by email" type="email" placeholder="name@company.com" value={invite} onChange={e => { setInvite(e.target.value); setMessage('') }} /><button className="btn" onClick={sendInvite}>Invite user</button></div>
        {message && <p className="settings-message" role="status">{message}</p>}
        <div className="wrap"><table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th></tr></thead>
          <tbody>{draft.users.map(user => <tr key={user.email}><td>{user.name}</td><td>{user.email}</td><td>
            <select aria-label={`Role for ${user.email}`} value={user.role} onChange={e => update('users', draft.users.map(item => item.email === user.email ? { ...item, role: e.target.value } : item))}>
              <option>Owner</option><option>Manager</option><option>Viewer</option>
            </select>
          </td><td><span className="b Safe">Active</span></td></tr>)}</tbody>
        </table></div>
        <button className="btn g" style={{ marginTop: 14 }} onClick={save}>Save changes</button>
      </div>}

      {tab === 'Integrations' && <div className="card settings-panel">
        <h2>Integrations</h2>
        <p className="n">Connect your point-of-sale data or import a file to refresh inventory.</p>
        <div className="integration-row">
          <div><b>CSV inventory import</b><p className="n">Upload a CSV and review it before importing.</p></div>
          <a className="btn g" href="#import">Open import</a>
        </div>
        <div className="integration-row">
          <div><b>Point of sale</b><p className="n">Sync sales velocity from your POS system.</p></div>
          <button className={draft.integrations.pos ? 'btn g' : 'btn'} onClick={() => update('integrations', { ...draft.integrations, pos: !draft.integrations.pos })}>
            {draft.integrations.pos ? 'Disconnect' : 'Connect'}
          </button>
        </div>
        <button className="btn" style={{ marginTop: 14 }} onClick={save}>Save changes</button>{message && <span className="settings-message" role="status">{message}</span>}
      </div>}
=======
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
>>>>>>> 843f546b2770011164e67e20e3ebbac2d7d161ac
    </>
  )
}
