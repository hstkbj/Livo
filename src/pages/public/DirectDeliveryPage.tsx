import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { deliveryService } from '../../services/deliveryService';
import { Delivery } from '../../types/database.types';
import { COTONOU_COORDS } from '../../lib/distance';
import { MapView } from '../../components/map/MapView';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import {
  Package,
  MapPin,
  Share2,
  Copy,
  Check,
  CheckCircle2,
  ArrowRight,
  Shield,
} from 'lucide-react';

export const DirectDeliveryPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [senderName, setSenderName] = useState(user?.full_name || '');
  const [senderPhone, setSenderPhone] = useState(user?.phone || '');
  const [pickupAddress, setPickupAddress] = useState('Cotonou (Haie Vive)');
  const [pickupCoords, setPickupCoords] = useState<{ lat: number; lng: number }>(COTONOU_COORDS);
  const [packageDescription, setPackageDescription] = useState('');
  const [packageWeight, setPackageWeight] = useState('Moins de 5 kg');
  const [specialInstructions, setSpecialInstructions] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdDelivery, setCreatedDelivery] = useState<Delivery | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!packageDescription.trim()) return;

    try {
      setIsSubmitting(true);
      const delivery = await deliveryService.createDirectDelivery({
        senderId: user?.id || null,
        senderName: senderName || 'Expéditeur',
        senderPhone: senderPhone || '+229 00 00 00 00',
        pickupAddress,
        pickupLatitude: pickupCoords.lat,
        pickupLongitude: pickupCoords.lng,
        packageDescription,
        packageWeight,
        specialInstructions,
      });

      setCreatedDelivery(delivery);
    } catch (err: any) {
      alert(err.message || 'Erreur lors de la création de la livraison');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCode = () => {
    if (!createdDelivery) return;
    navigator.clipboard.writeText(createdDelivery.tracking_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const shareText = createdDelivery
    ? `Bonjour ! J'ai créé une livraison pour vous sur Livo. Veuillez saisir le code [${createdDelivery.tracking_code}] sur ${window.location.origin}/receive-package pour indiquer votre adresse de réception.`
    : '';

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: 'Livraison Livo',
        text: shareText,
        url: `${window.location.origin}/receive-package`,
      }).catch(() => {});
    } else {
      handleCopyCode();
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left space-y-8">
      {/* Page Header */}
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold mb-2 border border-emerald-200">
          <Package className="w-3.5 h-3.5 text-emerald-600" />
          Livraison directe A → B
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Envoyer un colis
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Renseignez le point de récupération. Un code unique sera généré pour votre destinataire.
        </p>
      </div>

      {!createdDelivery ? (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Form Fields */}
          <div className="space-y-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-600" />
              1. Point de récupération (Départ)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Votre nom (Expéditeur)"
                required
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Ex: Paul Dossou"
              />
              <Input
                label="Téléphone de contact"
                required
                type="tel"
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                placeholder="Ex: +229 97 12 34 56"
              />
            </div>

            <Input
              label="Adresse / Repère de récupération"
              required
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              placeholder="Ex: Cotonou, Haie Vive, Rue du Général De Gaulle"
            />

            <div className="border-t border-slate-100 pt-4 space-y-4">
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Package className="w-4 h-4 text-emerald-600" />
                2. Détails du colis
              </h2>

              <Input
                label="Description courte du contenu"
                required
                value={packageDescription}
                onChange={(e) => setPackageDescription(e.target.value)}
                placeholder="Ex: Enveloppe de documents, boîte de chaussures, vêtements..."
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1 text-left">
                  <label className="text-xs font-semibold text-slate-700">Poids estimé</label>
                  <select
                    value={packageWeight}
                    onChange={(e) => setPackageWeight(e.target.value)}
                    className="w-full h-11 rounded-lg border border-slate-300 bg-white px-3 text-xs focus:ring-2 focus:ring-slate-900 focus:outline-none"
                  >
                    <option>Moins de 2 kg (Léger / Document)</option>
                    <option>2 kg à 5 kg (Moyen)</option>
                    <option>5 kg à 15 kg (Colis lourd)</option>
                  </select>
                </div>

                <Input
                  label="Instructions pour le coursier"
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="Ex: Fragile, téléphoner en arrivant"
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="secondary"
              size="lg"
              className="w-full mt-4"
              isLoading={isSubmitting}
            >
              Générer le code de livraison
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>

          {/* Interactive Map Preview for Pickup */}
          <div className="space-y-3">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">Emplacement de départ sur la carte</span>
                <span className="text-[11px] text-slate-500">Cliquer pour ajuster le repère</span>
              </div>

              <MapView
                center={[pickupCoords.lat, pickupCoords.lng]}
                pickup={{ lat: pickupCoords.lat, lng: pickupCoords.lng, label: 'Point de départ' }}
                selectable
                onLocationSelect={(c) => setPickupCoords(c)}
                height="320px"
              />

              <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-slate-400" />
                Le livreur utilisera ces coordonnées GPS pour venir récupérer votre colis.
              </p>
            </div>
          </div>
        </form>
      ) : (
        /* Confirmation & Code Reveal */
        <div className="max-w-xl mx-auto bg-white p-8 rounded-3xl border border-slate-200 shadow-lg text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-900">Colis enregistré !</h2>
            <p className="text-xs text-slate-500">
              Transmettez ce code unique à votre destinataire pour qu'il renseigne son adresse de réception.
            </p>
          </div>

          {/* Large Tracking Code Badge */}
          <div className="p-6 rounded-2xl bg-slate-900 text-white flex flex-col items-center justify-center gap-2">
            <span className="text-xs text-slate-400 uppercase tracking-widest font-mono">Code Unique</span>
            <span className="text-3xl sm:text-4xl font-black tracking-widest text-emerald-400 font-mono select-all">
              {createdDelivery.tracking_code}
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button
              variant="outline"
              size="md"
              className="flex-1"
              onClick={handleCopyCode}
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Code copié !' : 'Copier le code'}
            </Button>
            <Button
              variant="secondary"
              size="md"
              className="flex-1"
              onClick={handleShare}
            >
              <Share2 className="w-4 h-4" />
              Transmettre au destinataire
            </Button>
          </div>

          <div className="border-t border-slate-100 pt-4 flex justify-between items-center text-xs">
            <button
              onClick={() => {
                setCreatedDelivery(null);
                setPackageDescription('');
              }}
              className="text-slate-500 hover:text-slate-800"
            >
              Créer un autre colis
            </button>

            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate(`/delivery/${createdDelivery.tracking_code}`)}
            >
              Suivre le colis
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
