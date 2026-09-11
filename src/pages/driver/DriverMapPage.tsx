import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { driverService } from '../../services/driverService';
import { Delivery } from '../../types/database.types';
import { COTONOU_COORDS } from '../../lib/distance';
import { MapView } from '../../components/map/MapView';
import { Button } from '../../components/ui/Button';
import { MapPin, Navigation, RefreshCw } from 'lucide-react';

export const DriverMapPage: React.FC = () => {
  const { user } = useAuth();
  const [activeDelivery, setActiveDelivery] = useState<Delivery | null>(null);
  const [driverPos, setDriverPos] = useState<{ lat: number; lng: number }>(COTONOU_COORDS);

  useEffect(() => {
    if (user?.id) {
      driverService.getDriverDeliveries(user.id).then((dels) => {
        const current = dels.find(
          (d) => d.status === 'driver_assigned' || d.status === 'driver_arriving' || d.status === 'picked_up' || d.status === 'in_transit'
        );
        setActiveDelivery(current || null);
      });
    }

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setDriverPos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        () => {}
      );
    }
  }, [user?.id]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 text-left space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Carte & Navigation</h1>
          <p className="text-xs text-slate-500">Visualisation de l'itinéraire en cours.</p>
        </div>
      </div>

      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
        <MapView
          center={[driverPos.lat, driverPos.lng]}
          pickup={
            activeDelivery?.pickup_latitude && activeDelivery?.pickup_longitude
              ? {
                  lat: activeDelivery.pickup_latitude,
                  lng: activeDelivery.pickup_longitude,
                  label: 'Point de départ: ' + activeDelivery.sender_name,
                }
              : null
          }
          destination={
            activeDelivery?.destination_latitude && activeDelivery?.destination_longitude
              ? {
                  lat: activeDelivery.destination_latitude,
                  lng: activeDelivery.destination_longitude,
                  label: 'Point d\'arrivée: ' + (activeDelivery.recipient_name || 'Destinataire'),
                }
              : null
          }
          driver={{
            lat: driverPos.lat,
            lng: driverPos.lng,
            label: 'Votre position actuelle',
          }}
          height="550px"
        />
      </div>
    </div>
  );
};
