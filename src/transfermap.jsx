import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { sum, bdt } from './engine'

// Sample locations in Dhaka. Replace with real warehouse and outlet coordinates.
const HUB = [23.764, 90.399]
const SITES = { 'Mirpur Store': [23.8069, 90.3687], 'Gulshan Store': [23.7925, 90.4078], 'Uttara Store': [23.8759, 90.3795] }
const BEND = [0.2, -0.2, 0.2]
const ALL = L.latLngBounds([HUB, ...Object.values(SITES)])
const tile = t => (t === 'light' ? 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png' : 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png')
const theme = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')
const km = (a, b) => { const r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r, h = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)) }
const arc = (a, b, k) => {
  const c = [(a[0] + b[0]) / 2 - (b[1] - a[1]) * k, (a[1] + b[1]) / 2 + (b[0] - a[0]) * k]
  return Array.from({ length: 49 }, (_, i) => { const t = i / 48, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]] })
}
const hubIcon = L.divIcon({ className: 'mk', iconSize: [0, 0], html: '<div class="hubpin"><img src="/logo.png" alt=""><span>Central warehouse</span></div>' })
const outIcon = (n, u, on) => L.divIcon({ className: 'mk', iconSize: [0, 0], html: `<div class="opill${u ? '' : ' none'}${on ? ' sel' : ''}"><span>${n}</span><b>${u || '–'}</b></div>` })

export function TransferMap({ moves, sel, onSelect, cost }) {
  const el = useRef(null), st = useRef({ trucks: [] }), cb = useRef(onSelect)
  cb.current = onSelect

  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const map = L.map(el.current, { zoomControl: false, scrollWheelZoom: false, dragging: !L.Browser.mobile, minZoom: 9, maxZoom: 17 })
    L.control.zoom({ position: 'bottomright' }).addTo(map)
    const mkTiles = () => L.tileLayer(tile(theme()), { attribution: '&copy; OpenStreetMap contributors &copy; CARTO', subdomains: 'abcd', maxZoom: 19 }).addTo(map).bringToBack()
    let tiles = mkTiles()
    const mo = new MutationObserver(() => { map.removeLayer(tiles); tiles = mkTiles(); st.current.redraw && st.current.redraw() })
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    map.on('click', () => map.scrollWheelZoom.enable()).on('mouseout', () => map.scrollWheelZoom.disable())
    const ro = new ResizeObserver(() => map.invalidateSize()); ro.observe(el.current)
    map.fitBounds(ALL, { padding: [50, 50] })
    st.current.map = map; st.current.layer = L.layerGroup().addTo(map)
    let raf
    const loop = t => {
      st.current.trucks.forEach(([m, pts, k]) => { const f = ((t / 5200 + k * .33) % 1) * (pts.length - 1), i = Math.floor(f), q = f - i, a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)]; m.setLatLng([a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]) })
      raf = requestAnimationFrame(loop)
    }
    if (!calm) raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); mo.disconnect(); ro.disconnect(); map.remove(); st.current = { trucks: [] } }
  }, [])

  useEffect(() => {
    const { map, layer } = st.current
    if (!map) return
    const draw = () => {
      layer.clearLayers(); st.current.trucks = []
      const casing = theme() === 'light' ? '#ffffff' : '#0b1018'
      Object.entries(SITES).forEach(([n, ll], i) => {
        const u = sum(moves.filter(m => m.to === n), m => m.u), on = sel === n, pts = arc(HUB, ll, BEND[i])
        if (u) L.circle(ll, { radius: 450 + Math.sqrt(u) * 80, color: '#10b981', weight: 1, fillColor: '#10b981', fillOpacity: .15, interactive: false }).addTo(layer)
        L.polyline(pts, { color: casing, weight: on ? 11 : 8, opacity: .6, interactive: false }).addTo(layer)
        L.polyline(pts, { color: u ? '#10b981' : '#94a3b8', weight: on ? 6 : 4, opacity: u ? 1 : .7, dashArray: u ? '10 12' : '4 8', className: u ? 'lflow' : '', interactive: false }).addTo(layer)
        L.marker(ll, { icon: outIcon(n, u, on), title: `${n}: ${u} units`, alt: n, zIndexOffset: on ? 500 : 0 }).on('click', () => cb.current(on ? null : n)).addTo(layer)
        if (u) st.current.trucks.push([L.marker(HUB, { icon: L.divIcon({ className: 'mk', html: '<div class="truck"></div>', iconSize: [14, 14], iconAnchor: [7, 7] }), interactive: false, keyboard: false }).addTo(layer), pts, i])
      })
      L.marker(HUB, { icon: hubIcon, interactive: false, keyboard: false }).addTo(layer)
    }
    st.current.redraw = draw
    draw()
    if (sel !== st.current.last) {
      st.current.last = sel
      const b = sel ? L.latLngBounds([HUB, SITES[sel]]) : ALL
      map.flyToBounds(b, { padding: sel ? [80, 80] : [50, 50], duration: .8 })
    }
  }, [moves, sel])

  const mm = sel ? moves.filter(m => m.to === sel) : [], u = sum(mm, m => m.u), tu = sum(moves, m => m.u)
  return (
    <div className="tmwrap">
      <div ref={el} className="tmap" role="application" aria-label="Interactive map of recommended stock transfers" />
      <div className="tmsum"><b>{moves.length}</b> transfers · <b>{tu}</b> units · <b>{bdt(sum(moves, m => m.u * m.r.p.cost))}</b> protected</div>
      <button className="btn tmreset" onClick={() => { onSelect(null); st.current.last = null; st.current.map && st.current.map.flyToBounds(ALL, { padding: [50, 50], duration: .8 }) }}>Reset view</button>
      <div className="tminfo">
        {sel ? (
          <>
            <div className="tih"><b>{sel}</b><button aria-label="Close details" onClick={() => onSelect(null)}>✕</button></div>
            <div className="tig">
              <div><span className="n">Units</span><b>{u}</b></div>
              <div><span className="n">Protected</span><b>{bdt(sum(mm, m => m.u * m.r.p.cost))}</b></div>
              <div><span className="n">Distance</span><b>~{km(HUB, SITES[sel]).toFixed(1)} km</b></div>
            </div>
            {mm.slice(0, 3).map((m, i) => <div className="tir" key={i}><span>{m.r.p.name}</span><b>{m.u}</b></div>)}
            {mm.length > 3 && <div className="n">and {mm.length - 3} more</div>}
            {!mm.length && <div className="n">No transfers recommended here.</div>}
            <div className="n" style={{ marginTop: 6 }}>Transfer cost about {bdt(u * cost)}. Transit assumed one day.</div>
          </>
        ) : <><b>Select an outlet</b><span className="n" style={{ display: 'block' }}>Tap a pin or a card below to see what is being sent there.</span></>}
      </div>
    </div>
  )
}
