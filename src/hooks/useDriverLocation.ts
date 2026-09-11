import { useState, useEffect } from 'react';
import { DriverLocation } from '../types/database.types';
import { driverService } from '../services/driverService';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';

export function useDriverLocation(deliveryId: string | null) {
  const [location, setLocation] = useState<DriverLocation | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!deliveryId) {
      setLocation(null);
      setIsLoading(false);
      return;
    }

    let isMounted = true;

    const fetchInitial = async () => {
      try {
        const loc = await driverService.getDriverLocationForDelivery(deliveryId);
        if (isMounted) {
          setLocation(loc);
          setIsLoading(false);
        }
      } catch (err) {
        console.warn("Driver location fetch:", err);
        if (isMounted) setIsLoading(false);
      }
    };

    fetchInitial();

    if (isSupabaseConfigured()) {
      // Subscribe to Supabase Realtime changes on driver_locations
      const channel = supabase
        .channel(`driver_loc_${deliveryId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'driver_locations',
            filter: `delivery_id=eq.${deliveryId}`,
          },
          (payload) => {
            if (isMounted && payload.new) {
              setLocation(payload.new as DriverLocation);
            }
          }
        )
        .subscribe();

      return () => {
        isMounted = false;
        supabase.removeChannel(channel);
      };
    } else {
      // Local polling interval for active prototype
      const interval = setInterval(async () => {
        const loc = await driverService.getDriverLocationForDelivery(deliveryId);
        if (isMounted && loc) {
          setLocation(loc);
        }
      }, 4000);

      return () => {
        isMounted = false;
        clearInterval(interval);
      };
    }
  }, [deliveryId]);

  return { location, isLoading };
}
