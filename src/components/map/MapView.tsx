import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { calculateDistanceKm, estimateDurationMinutes } from '../../lib/distance';
import { Navigation, MapPin } from 'lucide-react';

// Custom clean SVG markers to prevent leaflet missing asset icon bugs
const createCustomIcon = (color: string, label?: string) => {
  return L.divIcon({
    className: 'custom-map-pin',
    html: `
      <div style="display: flex; flex-direction: column; align-items: center;">
        <div style="
          background-color: ${color};
          width: 32px;
          height: 32px;
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 6px -1px rgba(0,0,0,0.3);
          border: 2px solid #FFFFFF;
        ">
          <div style="
            width: 10px;
            height: 10px;
            background-color: #FFFFFF;
            border-radius: 50%;
            transform: rotate(45deg);
          "></div>
        </div>
        ${
          label
            ? `<span style="
                background-color: #0F172A;
                color: #FFFFFF;
                font-size: 11px;
                font-weight: 600;
                padding: 2px 6px;
                border-radius: 4px;
                margin-top: 4px;
                white-space: nowrap;
                box-shadow: 0 2px 4px rgba(0,0,0,0.2);
              ">${label}</span>`
            : ''
        }
      </div>
    `,
    iconSize: [32, 48],
    iconAnchor: [16, 32],
  });
};

const createDriverIcon = () => {
  return L.divIcon({
    className: 'driver-marker',
    html: `
      <div style="
        background-color: #2563EB;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 3px solid #FFFFFF;
        box-shadow: 0 4px 10px rgba(37,99,235,0.4);
      ">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="18.5" cy="17.5" r="3.5"/>
          <circle cx="5.5" cy="17.5" r="3.5"/>
          <circle cx="15" cy="5" r="1"/>
          <path d="M12 17.5V14l-3-3 4-3 2 3h2"/>
        </svg>
      </div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
};

export interface MapPoint {
  lat: number;
  lng: number;
  label?: string;
}

interface MapViewProps {
  center?: [number, number];
  zoom?: number;
  pickup?: MapPoint | null;
  destination?: MapPoint | null;
  driver?: MapPoint | null;
  selectable?: boolean;
  onLocationSelect?: (coords: { lat: number; lng: number }) => void;
  className?: string;
  height?: string;
}

export const MapView: React.FC<MapViewProps> = ({
  center = [6.3703, 2.3912], // Default Cotonou
  zoom = 13,
  pickup,
  destination,
  driver,
  selectable = false,
  onLocationSelect,
  className = '',
  height = '350px',
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);

  // Initialize map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      zoomControl: true,
      attributionControl: false,
    }).setView(center as [number, number], zoom);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    // Handle clicks for selecting points
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (selectable && onLocationSelect) {
        onLocationSelect({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    });

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update center & zoom if changed
  useEffect(() => {
    if (mapInstanceRef.current && center) {
      mapInstanceRef.current.setView(center, zoom);
    }
  }, [center[0], center[1], zoom]);

  // Update markers & route polyline
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (routeLineRef.current) {
      routeLineRef.current.remove();
      routeLineRef.current = null;
    }

    const boundsPoints: L.LatLngExpression[] = [];

    // Pickup Marker
    if (pickup?.lat && pickup?.lng) {
      const pickupLatLng: [number, number] = [pickup.lat, pickup.lng];
      const marker = L.marker(pickupLatLng, {
        icon: createCustomIcon('#059669', pickup.label || 'Point de départ'),
      });
      layer.addLayer(marker);
      boundsPoints.push(pickupLatLng);
    }

    // Destination Marker
    if (destination?.lat && destination?.lng) {
      const destLatLng: [number, number] = [destination.lat, destination.lng];
      const marker = L.marker(destLatLng, {
        icon: createCustomIcon('#E11D48', destination.label || 'Destination'),
      });
      layer.addLayer(marker);
      boundsPoints.push(destLatLng);
    }

    // Driver Marker
    if (driver?.lat && driver?.lng) {
      const driverLatLng: [number, number] = [driver.lat, driver.lng];
      const marker = L.marker(driverLatLng, {
        icon: createDriverIcon(),
      });
      layer.addLayer(marker);
      boundsPoints.push(driverLatLng);
    }

    // Polyline Route if both pickup & destination exist
    if (pickup?.lat && pickup?.lng && destination?.lat && destination?.lng) {
      const linePoints: [number, number][] = [
        [pickup.lat, pickup.lng],
        [destination.lat, destination.lng],
      ];
      routeLineRef.current = L.polyline(linePoints, {
        color: '#0F172A',
        weight: 4,
        opacity: 0.8,
        dashArray: '8, 8',
      }).addTo(map);
    }

    // Fit bounds smoothly if 2 or more points exist
    if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [40, 40] });
    }
  }, [pickup, destination, driver]);

  // Calculate distance & estimated time for badge display
  const distanceKm =
    pickup?.lat && pickup?.lng && destination?.lat && destination?.lng
      ? calculateDistanceKm(
          { lat: pickup.lat, lng: pickup.lng },
          { lat: destination.lat, lng: destination.lng }
        )
      : null;

  const durationMin = distanceKm ? estimateDurationMinutes(distanceKm) : null;

  return (
    <div className={`relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 ${className}`}>
      <div
        ref={mapContainerRef}
        style={{ height, width: '100%' }}
        className="z-0"
      />

      {/* Floating Info Overlay */}
      {distanceKm !== null && (
        <div className="absolute top-3 left-3 z-[1000] bg-slate-900/90 text-white backdrop-blur-md px-3.5 py-2 rounded-lg shadow-lg flex items-center gap-3 text-xs border border-slate-700">
          <div className="flex items-center gap-1.5 font-medium">
            <Navigation className="w-3.5 h-3.5 text-emerald-400" />
            <span>{distanceKm} km</span>
          </div>
          <div className="h-3 w-px bg-slate-700" />
          <div className="text-slate-300">
            ETA: <strong className="text-white">~{durationMin} min</strong>
          </div>
        </div>
      )}

      {selectable && (
        <div className="absolute bottom-3 left-3 right-3 z-[1000] bg-white/95 backdrop-blur-md px-3 py-2 rounded-lg shadow-md border border-slate-200 text-xs text-slate-600 flex items-center justify-between pointer-events-none">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Cliquez sur la carte pour définir l'emplacement</span>
          </div>
          <span className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded border">Interactif</span>
        </div>
      )}
    </div>
  );
};
