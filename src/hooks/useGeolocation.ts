import { useState, useEffect, useCallback } from 'react';
import { Coordinates, COTONOU_COORDS } from '../lib/distance';

interface GeolocationState {
  coords: Coordinates;
  loading: boolean;
  error: string | null;
}

export function useGeolocation(initialCoords: Coordinates = COTONOU_COORDS) {
  const [state, setState] = useState<GeolocationState>({
    coords: initialCoords,
    loading: false,
    error: null,
  });

  const getCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setState((prev) => ({
        ...prev,
        error: "La géolocalisation n'est pas supportée par votre navigateur.",
      }));
      return;
    }

    setState((prev) => ({ ...prev, loading: true, error: null }));

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setState({
          coords: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          },
          loading: false,
          error: null,
        });
      },
      (err) => {
        console.warn("Geolocation fallback:", err.message);
        setState((prev) => ({
          ...prev,
          loading: false,
          error: "Position GPS non accessible (position par défaut utilisée).",
        }));
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
  }, []);

  return {
    ...state,
    getCurrentLocation,
    setCoords: (coords: Coordinates) => setState((prev) => ({ ...prev, coords })),
  };
}
