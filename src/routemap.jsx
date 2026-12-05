import { useState } from 'react'
import { sum } from './engine'

const HUB = [110, 252]
const POS = { 'Mirpur Store': [205, 82], 'Gulshan Store': [490, 104], 'Uttara Store': [545, 262] }
const curve = ([x1, y1], [x2, y2]) => `M${x1},${y1} Q${(x1 + x2) / 2},${(y1 + y2) / 2 - 46} ${x2},${y2}`
const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

// Schematic transfer map: central warehouse to outlets. Positions are illustrative, not real geography.
export function RouteMap({ moves }) {
  const [hv, setHv] = useState(null)
  const out = Object.keys(POS).map(n => { const m = moves.filter(x => x.to === n); return { n, u: sum(m, x => x.u), c: m.length, p: POS[n] } })
  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <div className="ch"><h2>Transfer map</h2><span className="n">Central warehouse to outlets</span></div>
      <svg viewBox="0 0 640 330" width="100%" role="img" aria-label="Schematic map of recommended stock transfers from the central warehouse to outlets" style={{ borderRadius: 14, display: 'block', background: 'var(--bg)' }}>
        {Array.from({ length: 40 }, (_, k) => <rect key={k} x={14 + (k % 8) * 78} y={12 + Math.floor(k / 8) * 64} width="64" height="50" rx="9" fill="var(--card)" opacity=".92" />)}
        <path d="M0,330 L640,40" stroke="var(--bg)" strokeWidth="11" />
        <path d="M-10,168 C140,118 240,222 400,170 S600,130 660,176" fill="none" stroke="var(--lob)" strokeWidth="26" strokeLinecap="round" />
        {out.map((o, i) => (
          <path key={o.n} id={'rt' + i} d={curve(HUB, o.p)} fill="none" stroke={o.u ? 'var(--brand)' : 'var(--mute)'} opacity={o.u ? 1 : .35} strokeWidth={hv === o.n ? 5 : 3.2} strokeLinecap="round" strokeDasharray="8 8" className={o.u ? 'flow' : ''} />
        ))}
        {!calm && out.map((o, i) => o.u > 0 && (
          <circle key={'t' + o.n} r="7" fill="var(--brand)" stroke="#fff" strokeWidth="2.5">
            <animateMotion dur={5 + i + 's'} begin={i * 1.1 + 's'} repeatCount="indefinite"><mpath href={'#rt' + i} /></animateMotion>
          </circle>
        ))}
        <g transform={`translate(${HUB[0]},${HUB[1]})`}>
          <rect x="-19" y="-19" width="38" height="38" rx="11" fill="#0b1f3a" /><path d="M-8,8V-3l8-6 8 6V8z M-3,8V2h6v6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
          <text y="36" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--ink)">Central warehouse</text>
        </g>
        {out.map(o => (
          <g key={o.n} transform={`translate(${o.p[0]},${o.p[1]})`} onMouseEnter={() => setHv(o.n)} onMouseLeave={() => setHv(null)} style={{ cursor: 'pointer' }}>
            <path d="M0,0 C-10,-12 -14,-20 -14,-26 A14,14 0 1 1 14,-26 C14,-20 10,-12 0,0Z" fill={o.u ? 'var(--brand)' : 'var(--mute)'} stroke="var(--card)" strokeWidth="2" /><circle cy="-26" r="5" fill="#fff" />
            <text y="18" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--ink)">{o.n}</text>
            <rect x="-22" y="-62" width="44" height="20" rx="10" fill="#0b1f3a" /><text y="-48" textAnchor="middle" fontSize="11" fontWeight="600" fill="#fff">{o.u} u</text>
            {hv === o.n && <g><rect x="-74" y="-92" width="148" height="24" rx="7" fill="#0b1f3a" /><text y="-76" textAnchor="middle" fontSize="11.5" fill="#fff">{o.u ? `${o.u} units, ${o.c} transfer${o.c > 1 ? 's' : ''}` : 'No transfer needed'}</text></g>}
          </g>
        ))}
      </svg>
      <div className="rt">{out.map(o => <div key={o.n}><b>{o.n}</b><div className="n">{o.u ? `${o.u} units in ${o.c} transfer${o.c > 1 ? 's' : ''}` : 'No transfer needed'}</div></div>)}</div>
      <p className="n" style={{ marginTop: 10 }}>Schematic map: positions are illustrative. Transit is assumed to take one day.</p>
    </div>
  )
}
