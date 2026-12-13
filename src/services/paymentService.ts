import { supabase, isSupabaseConfigured } from './supabaseClient';
import { localDb } from './localDb';
import type { Transaction } from '../types/database.types';

export interface PaymentInitiationResult {
  success: boolean;
  transaction_id: string;
  /** Page de paiement FedaPay vers laquelle rediriger le client. */
  payment_url?: string;
  message?: string;
}

export const paymentService = {
  /**
   * Lance le paiement Mobile Money d'une commande.
   * Le montant n'est jamais envoyé : la fonction serveur le lit dans la commande.
   */
  async payOrder(params: { orderId: string; phone?: string }): Promise<PaymentInitiationResult> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.functions.invoke('fedapay-create-transaction', {
        body: { order_id: params.orderId, phone: params.phone },
      });
      if (error) {
        // Les erreurs métier de la fonction sont dans le corps de la réponse
        let message = error.message;
        try {
          const body = await (error as { context?: Response }).context?.json();
          if (body?.error) message = body.error;
        } catch {
          /* corps non JSON */
        }
        throw new Error(message);
      }
      return data as PaymentInitiationResult;
    }

    // Mode démo : aucun argent ne circule, le paiement est simulé et clairement indiqué.
    const order = localDb.getOrders().find((o) => o.id === params.orderId);
    if (!order) throw new Error('Commande introuvable');
    const now = new Date().toISOString();
    const tx: Transaction = {
      id: `tx_${Date.now()}`,
      user_id: order.customer_id,
      order_id: order.id,
      delivery_id: null,
      provider: 'fedapay',
      provider_transaction_id: `demo_${Date.now()}`,
      amount: order.total,
      currency: 'FCFA',
      status: 'successful',
      payment_method: 'mobile_money',
      metadata: { demo: true },
      created_at: now,
      updated_at: now,
    };
    localDb.saveTransaction(tx);
    localDb.saveOrder({ ...order, payment_status: 'paid', updated_at: now }, localDb.getOrderItems(order.id));
    return { success: true, transaction_id: tx.id, message: 'Paiement simulé (mode démo, aucun débit).' };
  },
};
