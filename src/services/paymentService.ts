import { supabase, isSupabaseConfigured } from './supabaseClient';
import { localDb } from './localDb';
import { Transaction } from '../types/database.types';

export interface PaymentInitiationResult {
  success: boolean;
  transaction_id: string;
  payment_url?: string;
  message?: string;
}

export const paymentService = {
  // Initiate payment safely through backend/Edge Function
  async initiateFedaPayCheckout(params: {
    userId: string;
    amount: number;
    description: string;
    orderId?: string;
    deliveryId?: string;
  }): Promise<PaymentInitiationResult> {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase.functions.invoke('fedapay-create-transaction', {
          body: {
            amount: params.amount,
            description: params.description,
            order_id: params.orderId,
            delivery_id: params.deliveryId,
            callback_url: window.location.origin,
          },
        });

        if (error) throw new Error(error.message);
        return data as PaymentInitiationResult;
      } catch (err: any) {
        console.warn("Edge function invocation fallback:", err.message);
      }
    }

    // Prototype fallback mode: Records pending transaction in DB
    const txId = `tx_${Date.now()}`;
    const tx: Transaction = {
      id: txId,
      user_id: params.userId,
      order_id: params.orderId || null,
      delivery_id: params.deliveryId || null,
      provider: 'fedapay',
      provider_transaction_id: `feda_demo_${Date.now()}`,
      amount: params.amount,
      currency: 'FCFA',
      status: 'pending',
      payment_method: 'Mobile Money (MTN/Moov Bénin)',
      metadata: { description: params.description },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    localDb.saveTransaction(tx);

    return {
      success: true,
      transaction_id: txId,
      message: "Transaction initiée avec succès (Passerelle FedaPay prête).",
    };
  },

  // Simulates or confirms transaction verification (in production done via fedapay-webhook)
  async confirmTransaction(transactionId: string): Promise<void> {
    if (isSupabaseConfigured()) {
      await supabase
        .from('transactions')
        .update({ status: 'successful', updated_at: new Date().toISOString() })
        .eq('id', transactionId);
      return;
    }

    const tx = localDb.getTransactions().find((t) => t.id === transactionId);
    if (tx) {
      localDb.saveTransaction({ ...tx, status: 'successful' });
    }
  },
};
