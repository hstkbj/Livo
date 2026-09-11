import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { storeService } from '../../services/storeService';
import { Store } from '../../types/database.types';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Store as StoreIcon, ArrowLeft, CheckCircle2 } from 'lucide-react';

export const SellerStoreSettingsPage: React.FC = () => {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [name, setName] = useState('');
  const [city, setCity] = useState('Cotonou');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [description, setDescription] = useState('');
  const [isSaved, setIsSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.id) {
      storeService.getStoreByOwner(user.id).then((s) => {
        setStore(s);
        if (s) {
          setName(s.name);
          setCity(s.city);
          setAddress(s.address || '');
          setPhone(s.phone || '');
          setDescription(s.description || '');
        }
        setLoading(false);
      });
    }
  }, [user?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store?.id) return;
    try {
      await storeService.updateStore(store.id, {
        name,
        city,
        address,
        phone,
        description,
      });
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 2500);
    } catch (err: any) {
      alert(err.message || 'Erreur mise à jour boutique');
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left space-y-6">
      <div>
        <Link
          to="/seller/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Retour au Dashboard Vendeur
        </Link>
        <h1 className="text-2xl font-bold text-slate-900">Paramètres de la Boutique</h1>
        <p className="text-xs text-slate-500">Mettez à jour les coordonnées et informations publiques de votre commerce.</p>
      </div>

      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs space-y-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Nom de l'enseigne"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1 text-left">
              <label className="text-xs font-semibold text-slate-700">Ville</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none"
              >
                <option value="Cotonou">Cotonou</option>
                <option value="Abomey-Calavi">Abomey-Calavi</option>
                <option value="Porto-Novo">Porto-Novo</option>
                <option value="Ouidah">Ouidah</option>
                <option value="Parakou">Parakou</option>
              </select>
            </div>

            <Input
              label="Téléphone professionnel"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <Input
            label="Adresse / Localisation"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Ex: Haie Vive, rue 342"
          />

          <div className="space-y-1 text-left">
            <label className="text-xs font-semibold text-slate-700">Description publique</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Présentez votre boutique, vos spécialités..."
              className="w-full rounded-lg border border-slate-300 p-2 text-xs focus:ring-2 focus:ring-slate-900 focus:outline-none"
            />
          </div>

          <div className="pt-4 flex items-center justify-between">
            {isSaved && (
              <span className="text-xs text-emerald-700 flex items-center gap-1 font-medium">
                <CheckCircle2 className="w-4 h-4" /> Modifications enregistrées !
              </span>
            )}
            <Button type="submit" variant="primary" className="ml-auto">
              Enregistrer les modifications
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
