import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

type MapMessage = {
  id: string
  message: string
  location?: {
    latitude: number
    longitude: number
    accuracy: number
  }
}

export default function RescueMap({
  messages,
}: {
  messages: MapMessage[]
}) {
  const mapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!mapRef.current) return

    const map = L.map(mapRef.current).setView(
      [36.5, 127.8],
      7
    )

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map)

    const points: L.LatLngExpression[] = []

    messages.forEach((item) => {
      if (!item.location) return

      const point: L.LatLngExpression = [
        item.location.latitude,
        item.location.longitude,
      ]

      points.push(point)

      const popup = document.createElement('div')
      popup.textContent = item.message

      L.circleMarker(point, {
        radius: 9,
        color: '#b91c1c',
        fillColor: '#ef4444',
        fillOpacity: 0.9,
        weight: 3,
      })
        .addTo(map)
        .bindPopup(popup)
    })

    if (points.length > 0) {
      map.fitBounds(L.latLngBounds(points), {
        padding: [40, 40],
        maxZoom: 15,
      })
    }

    return () => {
      map.remove()
    }
  }, [messages])

  return <div ref={mapRef} className="rescue-map" />
}