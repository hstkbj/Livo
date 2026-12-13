import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useCart } from '../../contexts/CartContext';
import { useAuth } from '../../contexts/AuthContext';
import { orderService } from '../../services/orderService';
import { paymentService } from '../../services/paymentService';
import { deliveryService } from '../../services/deliveryService';
import { storeService } from '../../services/storeService';
import { formatCurrency } from '../../lib/utils';
import { X, Trash2, Plus, Minus, ShoppingBag, LocateFixed, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import type { PaymentMethod } from '../../types/database.types';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

type Step = 'cart' | 'checkout' | 'success';

export const CartDrawer: React.FC<CartDrawerProps> = ({ isOpen, onClose }) => {
  const { items, removeItem, updateQuantity, clearCart, subtotal, itemCount, currentStoreId } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>('cart');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [notes, setNotes] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ code?: string; message?: string } | null>(null);

  useEffect(() => {
    if (user) {
      setName((n) => n || user.full_name || '');
      setPhone((p) => p || user.phone || '');
    }
  }, [user]);

  const { data: store } = useQuery({
    queryKey: ['cart-store', currentStoreId],
    queryFn: async () => (await storeService.getAllStores()).find((s) => s.id === currentStoreId) || null,
    enabled: isOpen && !!currentStoreId,
  });

  const { data: quote } = useQuery({
    queryKey: ['quote', store?.id, coords?.lat, coords?.lng],
    queryFn: () => deliveryService.quote({ pickupLat: store?.latitude, pickupLng: store?.longitude, destLat: coords?.lat, destLng: coords?.lng }),
    enabled: isOpen && !!store && step !== 'success',
  });

  if (!isOpen) return null;

  const fee = items.length > 0 ? quote?.fee ?? 0 : 0;
  const total = subtotal + fee;

  const close = () => {
    onClose();
    if (step === 'success') { setStep('cart'); setDone(null); }
  };

  const locate = () => {
    if (!navigator.geolocation) { setError("La localisation n'est pas disponible sur cet appareil."); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setCoords({ lat: p.coords.latitude, lng: p.coords.longitude }); setLocating(false); setError(null); },
      () => { setLocating(false); setError("Position refusée. Décrivez votre adresse, le tarif sera estimé."); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) { close(); navigate('/login?redirect=/marketplace'); return; }
    if (!currentStoreId || items.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const order = await orderService.createOrder({
        customerId: user.id,
        storeId: currentStoreId,
        shippingName: name.trim(),
        shippingPhone: phone.trim(),
        shippingAddress: address.trim(),
        shippingLatitude: coords?.lat ?? null,
        shippingLongitude: coords?.lng ?? null,
        notes: notes.trim() || undefined,
        paymentMethod: method,
        items: items.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
      });
      clearCart();
      if (method === 'mobile_money') {
        try {
          const pay = await paymentService.payOrder({ orderId: order.id, phone: phone.trim() });
          if (pay.payment_url) { window.location.href = pay.payment_url; return; }
          setDone({ code: order.tracking_code, message: pay.message });
        } catch (payErr) {
          setDone({ code: order.tracking_code, message: `Commande enregistrée, mais le paiement n'a pas démarré : ${payErr instanceof Error ? payErr.message : 'erreur'}. Vous pouvez le relancer depuis « Mes commandes ».` });
        }
      } else {
        setDone({ code: order.tracking_code });
      }
      setStep('success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'La commande a échoué');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Panier">
      <div className="absolute inset-0 bg-ink/50" onClick={close} />
      <div className="absolute inset-y-0 right-0 w-full max-w-md bg-paper shadow-2xl flex flex-col">
        <div className="px-5 h-16 border-b border-slate-200 flex items-center justify-between shrink-0">
          <h2 className="font-display text-lg font-semibold">
            {step === 'cart' && `Panier (${itemCount})`}
            {step === 'checkout' && 'Livraison et paiement'}
            {step === 'success' && 'Commande envoyée'}
          </h2>
          <button onClick={close} aria-label="Fermer" className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"><X className="w-5 h-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {step === 'cart' && (items.length === 0 ? (
            <div className="text-center py-16 text-slate-600">
              <ShoppingBag className="w-10 h-10 mx-auto text-slate-300 mb-3" aria-hidden="true" />
              <p className="font-medium text-ink">Votre panier est vide</p>
              <p className="text-sm mt-1">Choisissez une boutique et ajoutez des produits.</p>
              <Link to="/marketplace" onClick={close}><Button className="mt-5" variant="dark">Voir la marketplace</Button></Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map(({ product, quantity }) => (
                <li key={product.id} className="bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{product.name}</p>
                    <p className="text-sm text-slate-600">{formatCurrency(product.price, product.currency)}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button aria-label="Retirer une unité" onClick={() => updateQuantity(product.id, quantity - 1)} className="w-8 h-8 rounded-lg border border-slate-300 flex items-center justify-center"><Minus className="w-4 h-4" /></button>
                    <span className="w-7 text-center tabular-nums">{quantity}</span>
                    <button aria-label="Ajouter une unité" onClick={() => updateQuantity(product.id, quantity + 1)} className="w-8 h-8 rounded-lg border border-slate-300 flex items-center justify-center"><Plus className="w-4 h-4" /></button>
                  </div>
                  <button aria-label={`Supprimer ${product.name}`} onClick={() => removeItem(product.id)} className="p-2 text-slate-400 hover:text-laterite"><Trash2 className="w-4 h-4" /></button>
                </li>
              ))}
            </ul>
          ))}

          {step === 'checkout' && (
            <form id="checkout" onSubmit={submit} className="space-y-4">
              <Input label="Nom du destinataire" required value={name} onChange={(e) => setName(e.target.value)} />
              <Input label="Téléphone" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+229 01 90 00 00 00" />
              <div>
                <Input label="Adresse de livraison" required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Quartier, rue, repère connu" />
                <button type="button" onClick={locate} className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium underline underline-offset-2">
                  <LocateFixed className="w-4 h-4" aria-hidden="true" />
                  {locating ? 'Localisation…' : coords ? 'Position enregistrée, mettre à jour' : 'Utiliser ma position'}
                </button>
              </div>
              <Input label="Précisions pour le livreur (facultatif)" value={notes} onChange={(e) => setNotes(e.target.value)} />

              <fieldset>
                <legend className="text-sm font-medium text-slate-700 mb-2">Paiement</legend>
                <div className="space-y-2">
                  {([['cash', 'À la livraison', 'Vous payez le livreur en espèces.'], ['mobile_money', 'Mobile Money', 'MTN MoMo ou Moov Money, via FedaPay.']] as const).map(([v, t, d]) => (
                    <label key={v} className={`flex gap-3 p-3 rounded-xl border cursor-pointer bg-white ${method === v ? 'border-ink ring-1 ring-ink' : 'border-slate-300'}`}>
                      <input type="radio" name="pay" className="mt-1 accent-ink" checked={method === v} onChange={() => setMethod(v)} />
                      <span><span className="block font-medium">{t}</span><span className="block text-sm text-slate-600">{d}</span></span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {error && <p role="alert" className="text-sm text-laterite">{error}</p>}
            </form>
          )}

          {step === 'success' && (
            <div className="text-center py-10">
              <CheckCircle2 className="w-12 h-12 mx-auto text-savane" aria-hidden="true" />
              <p className="font-display text-xl font-semibold mt-3">Le commerçant a reçu votre commande</p>
              {done?.message && <p className="text-sm text-slate-600 mt-2">{done.message}</p>}
              <p className="text-sm text-slate-600 mt-2">Un livreur est appelé dès que la commande est prête.</p>
              <div className="mt-6 flex flex-col gap-2">
                <Link to="/my-orders" onClick={close}><Button variant="dark" className="w-full">Voir mes commandes</Button></Link>
                <Button variant="ghost" onClick={close}>Continuer mes achats</Button>
              </div>
            </div>
          )}
        </div>

        {step !== 'success' && items.length > 0 && (
          <div className="border-t border-slate-200 bg-white p-5 space-y-3 shrink-0">
            <dl className="text-sm space-y-1">
              <div className="flex justify-between"><dt className="text-slate-600">Sous-total</dt><dd className="tabular-nums">{formatCurrency(subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-600">Livraison{quote ? ` (${quote.distance_km} km${coords ? '' : ', estimée'})` : ''}</dt><dd className="tabular-nums">{quote ? formatCurrency(fee) : '…'}</dd></div>
              <div className="flex justify-between font-semibold text-base pt-1"><dt>Total</dt><dd className="tabular-nums">{formatCurrency(total)}</dd></div>
            </dl>
            {step === 'cart' ? (
              <Button className="w-full" size="lg" onClick={() => (user ? setStep('checkout') : (close(), navigate('/login?redirect=/marketplace')))}>
                {user ? 'Continuer' : 'Se connecter pour commander'}
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep('cart')}>Retour</Button>
                <Button type="submit" form="checkout" size="lg" className="flex-1" isLoading={busy}>Commander</Button>
              </div>
            )}
            <p className="text-xs text-slate-500">Prix et frais de livraison sont vérifiés par Livo au moment de la commande.</p>
          </div>
        )}
      </div>
    </div>
  );
};
