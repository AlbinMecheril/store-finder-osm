import React, { useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'

// --- Settings ---
// Bounding box covering Wellingborough ↔ Northampton corridor
const BBOX = { s: 52.20, w: -0.95, n: 52.36, e: -0.65 }
// Overpass endpoint
const OVERPASS_URL = 'https://overpass-api.de/api/interpreter'

// Shop filters (brands + generic shop types). Adjust as needed.
const BRAND_REGEX = 'Londis|Premier|Nisa|Costcutter|Best[- ]?one|SPAR|Spar|Iceland|Co-op|Tesco|Sainsbury|Asda|Morrisons|Bestway|Bargain Booze'
const SHOP_TYPES = 'convenience|supermarket|greengrocer|bakery|butcher|deli|kiosk|spices'

// Leaflet marker
const pin = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41]
})

function haversine(lat1, lon1, lat2, lon2) {
  function toRad(v){ return (v*Math.PI)/180 }
  const R = 6371000
  const dLat = toRad(lat2-lat1)
  const dLon = toRad(lon2-lon1)
  const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)**2
  const c = 2*Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
  return R*c
}

function storeKey(osm) {
  return `${osm.type}-${osm.id}`
}

function readVisited(username) {
  const raw = localStorage.getItem('visited:'+username) || '{}'
  try { return JSON.parse(raw) } catch { return {} }
}
function writeVisited(username, obj) {
  localStorage.setItem('visited:'+username, JSON.stringify(obj))
}

export default function App(){
  const [username, setUsername] = useState('rep1')
  const [userPos, setUserPos] = useState(null)
  const [stores, setStores] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const visited = useMemo(()=> readVisited(username), [username])

  useEffect(()=>{
    if(navigator.geolocation){
      navigator.geolocation.getCurrentPosition(
        p => setUserPos([p.coords.latitude, p.coords.longitude]),
        _ => setUserPos([52.303, -0.694]), // default near Wellingborough if denied
        { enableHighAccuracy: true, timeout: 10000 }
      )
    }else{
      setUserPos([52.303, -0.694])
    }
  }, [])

  async function fetchOverpass(){
    setLoading(true); setError('')
    const q = `[out:json][timeout:30];
      (
        node["shop"~"${SHOP_TYPES}"](${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e});
        way["shop"~"${SHOP_TYPES}"](${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e});
        node["brand"~"${BRAND_REGEX}"](${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e});
        way["brand"~"${BRAND_REGEX}"](${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e});
      );
      out center;`
    try{
      const res = await fetch(OVERPASS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ data: q })
      })
      if(!res.ok){ throw new Error('Overpass error '+res.status) }
      const data = await res.json()
      const elems = data.elements || []
      const mapped = elems.map(e => {
        const lat = e.lat ?? e.center?.lat
        const lon = e.lon ?? e.center?.lon
        if(lat==null || lon==null) return null
        const name = e.tags?.name || 'Unnamed store'
        const addr1 = [e.tags?.['addr:housenumber'], e.tags?.['addr:street']].filter(Boolean).join(' ')
        const addr2 = [e.tags?.['addr:city'], e.tags?.['addr:postcode']].filter(Boolean).join(' ')
        return {
          id: e.id,
          type: e.type,
          name,
          brand: e.tags?.brand || null,
          shop: e.tags?.shop || null,
          address: [addr1, addr2].filter(Boolean).join(', '),
          lat, lon,
        }
      }).filter(Boolean)
      // Deduplicate by (type-id)
      const dedup = new Map()
      for (const m of mapped) {
        dedup.set(storeKey(m), m)
      }
      setStores(Array.from(dedup.values()))
    }catch(err){
      console.error(err)
      setError('Failed to fetch from OpenStreetMap / Overpass. Try again in a minute.')
    }finally{
      setLoading(false)
    }
  }

  useEffect(()=>{ fetchOverpass() }, [])

  const storesSorted = useMemo(()=>{
    if(!userPos) return stores
    return stores
      .map(s => ({...s, distance: haversine(userPos[0], userPos[1], s.lat, s.lon)}))
      .sort((a,b)=> a.distance - b.distance)
  }, [stores, userPos])

  function doNavigate(s){
    const url = `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}`
    window.open(url, '_blank')
  }

  function doCheckIn(s){
    const key = storeKey(s)
    const recs = readVisited(username)
    recs[key] = { ts: Date.now(), lat: userPos?.[0], lon: userPos?.[1] }
    writeVisited(username, recs)
    // force rerender by touching username state (or we could use separate state)
    setUsername(u => u + '')
  }

  function isVisited(s){
    return !!visited[storeKey(s)]
  }

  return (
    <div>
      <header>
        <h1>Store Finder (Wellingborough ↔ Northampton)</h1>
        <div className="controls">
          <label>User:&nbsp;
            <input type="text" value={username} onChange={e=>setUsername(e.target.value)} title="Sales rep name"/>
          </label>
          <button onClick={fetchOverpass} className="primary">Refresh Stores</button>
          <span className="small">Data source: OpenStreetMap via Overpass API</span>
        </div>
      </header>

      <div className="container">
        <aside className="sidebar">
          <h3>Nearest stores {userPos ? '' : '(enable location for sorting)'}</h3>
          {loading && <div>Loading stores…</div>}
          {error && <div style={{color:'crimson'}}>{error}</div>}
          <ol>
            {storesSorted.map((s, i)=> (
              <li key={s.type+'-'+s.id}>
                <div className={'item '+(isVisited(s)?'visited':'')}>
                  <div className="rank">{i+1}</div>
                  <div className="meta">
                    <div><b>{s.name}</b>{s.brand ? <span className="badge">{s.brand}</span>:null}</div>
                    {s.address ? <div className="small">{s.address}</div> : null}
                    {userPos && s.distance!=null ? <div className="small">{Math.round(s.distance)} m</div> : null}
                    <div className="actions">
                      <button onClick={()=>doNavigate(s)}>Navigate</button>
                      <button onClick={()=>doCheckIn(s)}>Check In</button>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </aside>

        <div className="map-wrap">
          {userPos ? (
            <MapContainer center={userPos} zoom={12} style={{height:'100%'}}>
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <Marker position={userPos} icon={pin}><Popup>You are here</Popup></Marker>
              {storesSorted.map((s,i)=> (
                <Marker key={s.type+'-'+s.id} position={[s.lat, s.lon]} icon={pin}>
                  <Popup>
                    <div><b>{i+1}. {s.name}</b>{s.brand ? ' ('+s.brand+')':''}</div>
                    {s.address ? <div>{s.address}</div> : null}
                    <div><button onClick={()=>doNavigate(s)}>Navigate</button></div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          ) : (
            <div style={{padding:12}}>Waiting for location… (Allow location in your browser)</div>
          )}
        </div>
      </div>
    </div>
  )
}
