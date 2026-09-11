import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../contexts/CartContext';
import { useAuth } from '../../contexts/AuthContext';
import { orderService } from '../../services/orderService';
import { formatCurrency } from '../../lib/utils';
import { X, Trash2, Plus, Minus, ArrowRight, ShoppingBag, MapPin, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({ isOpen, onClose }) => {
  const { items, removeItem, updateQuantity, clearCart, subtotal, itemCount, currentStoreId } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<'cart' | 'checkout' | 'success'>('cart');
  const [shippingName, setShippingName] = useState(user?.full_name || '');
  const [shippingPhone, setShippingPhone] = useState(user?.phone || '');
  const [shippingAddress, setShippingAddress] = useState('Cotonou (Haie Vive)');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<any>(null);

  if (!isOpen) return null;

  const estimatedDeliveryFee = 500;
  const totalAmount = subtotal + (items.length > 0 ? estimatedDeliveryFee : 0);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onClose();
      navigate('/login?redirect=/marketplace');
      return;
    }

    if (!currentStoreId || items.length === 0) return;

    try {
      setIsSubmitting(true);
      const order = await orderService.createOrder({
        customerId: user.id,
        storeId: currentStoreId,
        shippingName,
        shippingPhone,
        shippingAddress,
        notes,
        items: items.map((i) => ({
          productId: i.product.id,
          productName: i.product.name,
          productPrice: i.product.price,
          quantity: i.quantity,
        })),
      });

      setCreatedOrder(order);
      clearCart();
      setStep('success');
    } catch (err: any) {
      alert(err.message || 'Erreur lors de la validation de la commande');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col text-left">
          {/* Header */}
          <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-slate-800" />
              <h2 className="text-base font-bold text-slate-900">
                {step === 'cart' && `Mon Panier (${itemCount})`}
                {step === 'checkout' && 'Livraison & Commande'}
                {step === 'success' && 'Commande confirmée'}
              </h2>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {step === 'cart' && (
              <>
                {items.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-12 text-slate-500">
                    <ShoppingBag className="w-12 h-12 stroke-[1.2] text-slate-300 mb-3" />
                    <p className="text-sm font-semibold text-slate-800">Votre panier est vide</p>
                    <p className="text-xs text-slate-500 mt-1">Découvrez les boutiques et ajoutez vos produits.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {items.map(({ product, quantity }) => (
                      <div
                        key={product.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {product.name}
                          </p>
                          <p className="text-xs text-emerald-700 font-medium">
                            {formatCurrency(product.price, product.currency)}
                          </p>
                        </div>

                        {/* Quantity controls */}
                        <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                          <button
                            onClick={() => updateQuantity(product.id, quantity - 1)}
                            className="p-1.5 hover:bg-slate-200 text-slate-600"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2 text-xs font-semibold text-slate-800">
                            {quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(product.id, quantity + 1)}
                            className="p-1.5 hover:bg-slate-200 text-slate-600"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          onClick={() => removeItem(product.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {step === 'checkout' && (
              <form id="checkout-form" onSubmit={handleCheckout} className="space-y-4">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                  <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                    Adresse de livraison au Bénin
                  </span>
                  <p>Le livreur se rendra à cette adresse avec votre commande.</p>
                </div>

                <Input
                  label="Nom complet du destinataire"
                  required
                  value={shippingName}
                  onChange={(e) => setShippingName(e.target.value)}
                  placeholder="Ex: Jean Agossa"
                />

                <Input
                  label="Numéro de téléphone (Bénin)"
                  required
                  type="tel"
                  value={shippingPhone}
                  onChange={(e) => setShippingPhone(e.target.value)}
                  placeholder="Ex: +229 97 00 00 00"
                />

                <Input
                  label="Quartier / Adresse précise"
                  required
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Ex: Cotonou, Haie Vive près de l'église"
                />

                <div className="space-y-1 text-left">
                  <label className="text-xs font-semibold text-slate-700">Instructions pour le livreur (facultatif)</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ex: Portail bleu à côté de la pharmacie"
                    className="w-full rounded-lg border border-slate-300 p-2 text-xs focus:ring-2 focus:ring-slate-900 focus:outline-none"
                  />
                </div>
              </form>
            )}

            {step === 'success' && (
              <div className="text-center py-8 space-y-4">
                <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">Commande validée !</h3>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  Votre commande a été transmise au vendeur. Une livraison automatique a été générée.
                </p>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-left space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">N° Commande:</span>
                    <span className="font-mono font-bold text-slate-800">{createdOrder?.id?.slice(0, 8)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Total payé:</span>
                    <span className="font-bold text-slate-900">{formatCurrency(createdOrder?.total || totalAmount)}</span>
                  </div>
                </div>

                <div className="pt-4 space-y-2">
                  <Button
                    variant="primary"
                    className="w-full"
                    onClick={() => {
                      onClose();
                      navigate('/my-orders');
                    }}
                  >
                    Voir mes commandes
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      onClose();
                      navigate('/marketplace');
                    }}
                  >
                    Continuer mes achats
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Footer with totals */}
          {items.length > 0 && step !== 'success' && (
            <div className="p-6 border-t border-slate-200 bg-slate-50 space-y-4">
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Sous-total:</span>
                  <span className="font-medium text-slate-900">{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Frais de livraison:</span>
                  <span className="font-medium text-slate-900">{formatCurrency(estimatedDeliveryFee)}</span>
                </div>
                <div className="border-t border-slate-200 pt-2 flex justify-between text-sm font-bold text-slate-900">
                  <span>Total:</span>
                  <span className="text-emerald-700">{formatCurrency(totalAmount)}</span>
                </div>
              </div>

              {step === 'cart' ? (
                <Button
                  onClick={() => {
                    if (!user) {
                      onClose();
                      navigate('/login?redirect=/marketplace');
                    } else {
                      setStep('checkout');
                    }
                  }}
                  variant="primary"
                  className="w-full"
                  size="lg"
                >
                  Passer la commande
                  <ArrowRight className="w-4 h-4" />
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setStep('cart')}
                  >
                    Retour
                  </Button>
                  <Button
                    type="submit"
                    form="checkout-form"
                    variant="primary"
                    className="flex-2"
                    isLoading={isSubmitting}
                  >
                    Confirmer et Livrer
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
