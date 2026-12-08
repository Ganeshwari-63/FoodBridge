import { MapContainer, TileLayer, Marker, Popup, useMapEvents, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import icon from 'leaflet/dist/images/marker-icon.png'
import icon2x from 'leaflet/dist/images/marker-icon-2x.png'
import shadow from 'leaflet/dist/images/marker-shadow.png'
import { useEffect } from 'react'

L.Icon.Default.mergeOptions({ iconUrl: icon, iconRetinaUrl: icon2x, shadowUrl: shadow })
const DEFAULT = [12.9716, 77.5946] // Bengaluru
const selectedPointIcon = L.divIcon({
  className: 'selected-map-point-wrap',
  html: '<span class="selected-map-point" aria-label="Selected location"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
})

function Recenter({ center }) {
  const map = useMap()
  useEffect(() => { if (center) map.setView(center, map.getZoom()) }, [center?.[0], center?.[1]])
  return null
}
function ClickCatcher({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) }) })
  return null
}

// Click the map (or press "Use my location") to choose a point.
export function MapPicker({ value, onChange }) {
  const center = value?.lat != null ? [value.lat, value.lng] : DEFAULT
  const locate = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => onChange({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }),
      () => alert('Could not get your location. Click on the map instead.')
    )
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="min-w-0 text-ink-500">
          {value?.lat != null ? `Selected: ${value.lat}, ${value.lng}` : 'Click the map to set the location'}
        </span>
        <button type="button" onClick={locate} className="btn-ghost !py-1">Use my location</button>
      </div>
      <MapContainer center={center} zoom={13} className="h-64 w-full rounded-md border border-ink-300">
        <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <ClickCatcher onPick={onChange} />
        <Recenter center={center} />
        {value?.lat != null && <Marker position={center} icon={selectedPointIcon} />}
      </MapContainer>
    </div>
  )
}

// Shows many donations as markers.
export function DonationMap({ items, center, children }) {
  const c = center?.[0] != null ? center : items[0] ? [items[0].lat, items[0].lng] : DEFAULT
  return (
    <MapContainer center={c} zoom={12} className="h-72 w-full rounded-md border border-ink-300 md:h-full md:min-h-[24rem]">
      <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Recenter center={c} />
      {items.map((d) => (
        <Marker key={d.id} position={[d.lat, d.lng]}>
          <Popup><strong>{d.title}</strong><br />{d.quantity} {d.unit}{d.distance_km != null && ` · ${d.distance_km} km away`}</Popup>
        </Marker>
      ))}
      {children}
    </MapContainer>
  )
}
