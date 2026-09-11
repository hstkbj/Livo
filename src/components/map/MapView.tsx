import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  APIProvider,
  Map,
  AdvancedMarker,
  Pin,
  useMap,
  useMapsLibrary,
  MapMouseEvent,
} from '@vis.gl/react-google-maps';
import { calculateDistanceKm, estimateDurationMinutes } from '../../lib/distance';
import { Navigation, MapPin, Key, ExternalLink, RefreshCw, Bike } from 'lucide-react';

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

/**
 * RouteRenderer computes and draws a route polyline between pickup and destination
 * using the modern promise-based google.maps.routes.Route API.
 */
interface RouteRendererProps {
  pickup?: MapPoint | null;
  destination?: MapPoint | null;
  onRouteCalculated?: (distanceKm: number, durationMin: number) => void;
}

const RouteRenderer: React.FC<RouteRendererProps> = ({
  pickup,
  destination,
  onRouteCalculated,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const geometryLib = useMapsLibrary('geometry');
  const polylineRef = useRef<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map || !routesLib) return;

    // Clean up previous polyline
    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }

    if (!pickup?.lat || !pickup?.lng || !destination?.lat || !destination?.lng) {
      return;
    }

    const origin: google.maps.LatLngLiteral = { lat: pickup.lat, lng: pickup.lng };
    const dest: google.maps.LatLngLiteral = { lat: destination.lat, lng: destination.lng };

    // Use modern Route API
    try {
      const travelMode = routesLib.TravelMode.TWO_WHEELER || routesLib.TravelMode.DRIVING;
      const request: google.maps.routes.ComputeRoutesRequest = {
        origin,
        destination: dest,
        travelMode,
        fields: ['durationMillis', 'distanceMeters', 'path', 'viewport'],
      };

      routesLib.Route
        .computeRoutes(request)
        .then((response) => {
          if (response.routes && response.routes.length > 0) {
            const route = response.routes[0];
            const routePath = route.path || [origin, dest];

            const newPolyline = new google.maps.Polyline({
              path: routePath,
              geodesic: true,
              strokeColor: '#2563EB',
              strokeOpacity: 0.9,
              strokeWeight: 5,
              map,
            });
            polylineRef.current = newPolyline;

            if (route.viewport) {
              map.fitBounds(route.viewport, 40);
            }

            if (route.distanceMeters && onRouteCalculated) {
              const distKm = Math.round((route.distanceMeters / 1000) * 10) / 10;
              const durMin = Math.round((route.durationMillis || 0) / 60000) || estimateDurationMinutes(distKm);
              onRouteCalculated(distKm, durMin);
            }
          }
        })
        .catch(() => {
          // Fallback to straight line if route calculation fails
          const fallbackLine = new google.maps.Polyline({
            path: [origin, dest],
            geodesic: true,
            strokeColor: '#0F172A',
            strokeOpacity: 0.7,
            strokeWeight: 4,
            map,
          });
          polylineRef.current = fallbackLine;

          const bounds = new google.maps.LatLngBounds();
          bounds.extend(origin);
          bounds.extend(dest);
          map.fitBounds(bounds, 40);
        });
    } catch {
      // Fallback in case of route service error
      const fallbackLine = new google.maps.Polyline({
        path: [origin, dest],
        geodesic: true,
        strokeColor: '#0F172A',
        strokeOpacity: 0.7,
        strokeWeight: 4,
        map,
      });
      polylineRef.current = fallbackLine;
    }

    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };
  }, [map, routesLib, geometryLib, pickup?.lat, pickup?.lng, destination?.lat, destination?.lng]);

  return null;
};

/**
 * Controller to adjust bounds when points change
 */
const MapBoundsController: React.FC<{
  pickup?: MapPoint | null;
  destination?: MapPoint | null;
  driver?: MapPoint | null;
}> = ({ pickup, destination, driver }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    const points: google.maps.LatLngLiteral[] = [];
    if (pickup?.lat && pickup?.lng) points.push({ lat: pickup.lat, lng: pickup.lng });
    if (destination?.lat && destination?.lng) points.push({ lat: destination.lat, lng: destination.lng });
    if (driver?.lat && driver?.lng) points.push({ lat: driver.lat, lng: driver.lng });

    if (points.length === 1) {
      map.setCenter(points[0]);
    } else if (points.length > 1) {
      const bounds = new google.maps.LatLngBounds();
      points.forEach((p) => bounds.extend(p));
      map.fitBounds(bounds, 50);
    }
  }, [map, pickup?.lat, pickup?.lng, destination?.lat, destination?.lng, driver?.lat, driver?.lng]);

  return null;
};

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
  // Retrieve API Key from env or user manual session storage
  const envKey = (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY || '';
  const [localKey, setLocalKey] = useState<string>(() => {
    return localStorage.getItem('LIVO_GOOGLE_MAPS_KEY') || '';
  });
  const [inputKey, setInputKey] = useState<string>('');
  const [showKeyModal, setShowKeyModal] = useState<boolean>(false);

  const activeApiKey = envKey || localKey;

  // Fallback distance calculation
  const fallbackDistanceKm =
    pickup?.lat && pickup?.lng && destination?.lat && destination?.lng
      ? calculateDistanceKm(
          { lat: pickup.lat, lng: pickup.lng },
          { lat: destination.lat, lng: destination.lng }
        )
      : null;

  const [routeMetrics, setRouteMetrics] = useState<{
    distanceKm: number;
    durationMin: number;
  } | null>(null);

  const distanceDisplay = routeMetrics?.distanceKm ?? fallbackDistanceKm;
  const durationDisplay =
    routeMetrics?.durationMin ??
    (distanceDisplay ? estimateDurationMinutes(distanceDisplay) : null);

  const handleMapClick = useCallback(
    (e: MapMouseEvent) => {
      if (selectable && onLocationSelect && e.detail.latLng) {
        onLocationSelect({
          lat: e.detail.latLng.lat,
          lng: e.detail.latLng.lng,
        });
      }
    },
    [selectable, onLocationSelect]
  );

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputKey.trim()) {
      localStorage.setItem('LIVO_GOOGLE_MAPS_KEY', inputKey.trim());
      setLocalKey(inputKey.trim());
      setShowKeyModal(false);
    }
  };

  // If no Google Maps API key is configured yet, provide a dedicated setup guide
  if (!activeApiKey) {
    return (
      <div
        style={{ height }}
        className={`relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900 text-white p-6 flex flex-col items-center justify-center text-center ${className}`}
      >
        <div className="w-12 h-12 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center mb-3">
          <Key className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-white mb-1">
          Configuration de Google Maps Platform
        </h3>
        <p className="text-xs text-slate-400 max-w-md mb-4 leading-relaxed">
          Pour activer la carte Google Maps interactive, les marqueurs et les itinéraires,
          ajoutez votre clé d'API ou utilisez une <strong>Maps Demo Key</strong> gratuite sans carte bancaire.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <a
            href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium transition-colors shadow-sm"
          >
            <span>Obtenir une Maps Demo Key</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={() => setShowKeyModal(true)}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium transition-colors border border-slate-700"
          >
            Saisir une clé API
          </button>
        </div>

        {showKeyModal && (
          <form
            onSubmit={handleSaveKey}
            className="mt-4 w-full max-w-sm p-3 bg-slate-800/90 rounded-lg border border-slate-700 flex gap-2"
          >
            <input
              type="text"
              placeholder="Collez votre clé Google Maps (AIza...)"
              value={inputKey}
              onChange={(e) => setInputKey(e.target.value)}
              className="flex-1 bg-slate-900 text-white text-xs px-3 py-1.5 rounded border border-slate-600 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded transition-colors"
            >
              Appliquer
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className={`relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 ${className}`}>
      <APIProvider apiKey={activeApiKey} libraries={['marker', 'routes', 'places', 'geometry']}>
        <div style={{ height, width: '100%' }}>
          <Map
            mapId="DEMO_MAP_ID"
            defaultCenter={{ lat: center[0], lng: center[1] }}
            defaultZoom={zoom}
            gestureHandling="greedy"
            disableDefaultUI={false}
            zoomControl={true}
            mapTypeControl={false}
            streetViewControl={false}
            fullscreenControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            onClick={handleMapClick}
            style={{ width: '100%', height: '100%' }}
          >
            {/* Pickup Marker */}
            {pickup?.lat && pickup?.lng && (
              <AdvancedMarker
                position={{ lat: pickup.lat, lng: pickup.lng }}
                title={pickup.label || 'Point de ramassage'}
              >
                <Pin
                  background="#10B981"
                  borderColor="#064E3B"
                  glyphColor="#FFFFFF"
                  scale={1.1}
                />
              </AdvancedMarker>
            )}

            {/* Destination Marker */}
            {destination?.lat && destination?.lng && (
              <AdvancedMarker
                position={{ lat: destination.lat, lng: destination.lng }}
                title={destination.label || 'Point de livraison'}
              >
                <Pin
                  background="#E11D48"
                  borderColor="#881337"
                  glyphColor="#FFFFFF"
                  scale={1.1}
                />
              </AdvancedMarker>
            )}

            {/* Driver Marker */}
            {driver?.lat && driver?.lng && (
              <AdvancedMarker
                position={{ lat: driver.lat, lng: driver.lng }}
                title={driver.label || 'Livreur en cours'}
              >
                <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center border-2 border-white shadow-lg ring-4 ring-blue-500/30 animate-pulse">
                  <Bike className="w-4 h-4" />
                </div>
              </AdvancedMarker>
            )}

            {/* Modern Routes API polyline rendering */}
            <RouteRenderer
              pickup={pickup}
              destination={destination}
              onRouteCalculated={(distKm, durMin) => {
                setRouteMetrics({ distanceKm: distKm, durationMin: durMin });
              }}
            />

            {/* Auto fit bounds when points are present */}
            <MapBoundsController pickup={pickup} destination={destination} driver={driver} />
          </Map>
        </div>
      </APIProvider>

      {/* Floating Info Overlay */}
      {distanceDisplay !== null && (
        <div className="absolute top-3 left-3 z-[10] bg-slate-900/90 text-white backdrop-blur-md px-3.5 py-2 rounded-lg shadow-lg flex items-center gap-3 text-xs border border-slate-700">
          <div className="flex items-center gap-1.5 font-medium">
            <Navigation className="w-3.5 h-3.5 text-emerald-400" />
            <span>{distanceDisplay} km</span>
          </div>
          <div className="h-3 w-px bg-slate-700" />
          <div className="text-slate-300">
            ETA: <strong className="text-white">~{durationDisplay} min</strong>
          </div>
        </div>
      )}

      {selectable && (
        <div className="absolute bottom-3 left-3 right-3 z-[10] bg-white/95 backdrop-blur-md px-3 py-2 rounded-lg shadow-md border border-slate-200 text-xs text-slate-600 flex items-center justify-between pointer-events-none">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>Cliquez sur Google Maps pour définir l'emplacement</span>
          </div>
          <span className="text-[10px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200 font-medium">
            Interactif
          </span>
        </div>
      )}
    </div>
  );
};

