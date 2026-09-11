import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { deliveryService } from '../../services/deliveryService';
import { Delivery } from '../../types/database.types';
import { formatCurrency } from '../../lib/utils';
import { MapView } from '../../components/map/MapView';
import { COTONOU_COORDS } from '../../lib/distance';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import {
  Download,
  Search,
  MapPin,
  CheckCircle2,
  Package,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';

export const ReceivePackagePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialCode = searchParams.get('code') || '';

  const { user } = useAuth();
  const navigate = useNavigate();

  const [code, setCode] = useState(initialCode);
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  // Recipient input fields
  const [recipientName, setRecipientName] = useState(user?.full_name || '');
  const [recipientPhone, setRecipientPhone] = useState(user?.phone || '');
  const [destinationAddress, setDestinationAddress] = useState('Cotonou (Cadjehoun)');
  const [destCoords, setDestCoords] = useState<{ lat: number; lng: number }>({
    lat: COTONOU_COORDS.lat - 0.015,
    lng: COTONOU_COORDS.lng + 0.012,
  });
  const [instructions, setInstructions] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;

    try {
      setIsSearching(true);
      setSearchError(null);
      const found = await deliveryService.getDeliveryByTrackingCode(code);
      if (!found) {
        setSearchError("Aucune livraison trouvée avec ce code. Vérifiez et réessayez.");
        setDelivery(null);
      } else {
        setDelivery(found);
      }
    } catch (err: any) {
      setSearchError(err.message || "Erreur lors de la recherche");
    } finally {
      setIsSearching(false);
    }
  };

  const handleConfirmDestination = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!delivery) return;

    try {
      setIsSubmitting(true);
      const updated = await deliveryService.claimByRecipient({
        trackingCode: delivery.tracking_code,
        recipientId: user?.id || null,
        recipientName: recipientName || 'Destinataire',
        recipientPhone: recipientPhone || '+229 00 00 00 00',
        destinationAddress,
        destinationLatitude: destCoords.lat,
        destinationLongitude: destCoords.lng,
        specialInstructions: instructions,
      });

      // Redirect to live tracking view
      navigate(`/delivery/${updated.tracking_code}`);
    } catch (err: any) {
      alert(err.message || 'Erreur lors de la validation');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-800 text-xs font-semibold mb-2 border border-blue-200">
          <Download className="w-3.5 h-3.5 text-blue-600" />
          Réception de colis
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Recevoir un colis
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Saisissez le code unique transmis par l'expéditeur pour indiquer votre point de livraison.
        </p>
      </div>

      {/* Step 1: Search Form */}
      {!delivery && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <form onSubmit={handleLookup} className="space-y-3">
            <label className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Code unique de la livraison
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Ex: DEL-839241"
                className="flex-1 h-12 px-4 rounded-xl border border-slate-300 text-slate-900 font-mono text-base uppercase font-bold tracking-widest focus:ring-2 focus:ring-slate-900 focus:outline-none"
              />
              <Button type="submit" variant="primary" size="lg" isLoading={isSearching}>
                <Search className="w-4 h-4" />
                Vérifier
              </Button>
            </div>
            {searchError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{searchError}</span>
              </div>
            )}
          </form>
        </div>
      )}

      {/* Step 2: Found Delivery & Destination Form */}
      {delivery && (
        <div className="space-y-6">
          {/* Summary of what sender posted */}
          <div className="bg-slate-900 text-white p-6 rounded-2xl border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-emerald-400 font-bold tracking-wider">
                {delivery.tracking_code}
              </span>
              <span className="text-xs text-slate-400">
                Expédié par: <strong className="text-white">{delivery.sender_name}</strong>
              </span>
            </div>
            <div className="border-t border-slate-800 pt-3">
              <p className="text-xs text-slate-400">Colis:</p>
              <p className="text-sm font-semibold text-white">{delivery.package_description}</p>
            </div>
          </div>

          {/* Recipient Form */}
          <form onSubmit={handleConfirmDestination} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-600" />
              Renseignez votre destination (Arrivée)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Votre nom complet"
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Ex: Sophie Hounkpatin"
              />
              <Input
                label="Votre numéro de téléphone"
                required
                type="tel"
                value={recipientPhone}
                onChange={(e) => setRecipientPhone(e.target.value)}
                placeholder="Ex: +229 96 11 22 33"
              />
            </div>

            <Input
              label="Adresse ou repère précis de livraison"
              required
              value={destinationAddress}
              onChange={(e) => setDestinationAddress(e.target.value)}
              placeholder="Ex: Cadjehoun, face au restaurant La Terrasse"
            />

            <Input
              label="Instructions supplémentaires pour le livreur"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Ex: Appelez dès que vous êtes au carrefour"
            />

            {/* Map point selector */}
            <div className="pt-2 space-y-2">
              <label className="text-xs font-semibold text-slate-700">
                Précisez l'emplacement exact de réception sur la carte
              </label>
              <MapView
                center={[destCoords.lat, destCoords.lng]}
                pickup={
                  delivery.pickup_latitude && delivery.pickup_longitude
                    ? {
                        lat: delivery.pickup_latitude,
                        lng: delivery.pickup_longitude,
                        label: 'Départ: ' + delivery.sender_name,
                      }
                    : null
                }
                destination={{
                  lat: destCoords.lat,
                  lng: destCoords.lng,
                  label: 'Votre destination',
                }}
                selectable
                onLocationSelect={(c) => setDestCoords(c)}
                height="280px"
              />
            </div>

            <div className="pt-4 flex gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDelivery(null)}
              >
                Annuler
              </Button>
              <Button
                type="submit"
                variant="secondary"
                size="lg"
                className="flex-1"
                isLoading={isSubmitting}
              >
                Confirmer l'adresse et lancer la livraison
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
