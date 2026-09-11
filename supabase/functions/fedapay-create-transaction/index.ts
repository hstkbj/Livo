// Supabase Edge Function: fedapay-create-transaction
// Safely creates a FedaPay checkout transaction without exposing FEDAPAY_SECRET_KEY to frontend.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const FEDAPAY_SECRET = Deno.env.get("FEDAPAY_SECRET_KEY");
    const FEDAPAY_ENV = Deno.env.get("FEDAPAY_ENVIRONMENT") || "sandbox";
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Non autorisé" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);
    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    );

    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Utilisateur non authentifié" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { amount, description, order_id, delivery_id, callback_url } = await req.json();

    if (!amount || amount <= 0) {
      return new Response(JSON.stringify({ error: "Montant invalide" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // FedaPay API endpoint
    const fedapayBaseUrl = FEDAPAY_ENV === "live"
      ? "https://api.fedapay.com/v1"
      : "https://sandbox-api.fedapay.com/v1";

    let fedapayData: any = null;

    if (FEDAPAY_SECRET) {
      const response = await fetch(`${fedapayBaseUrl}/transactions`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${FEDAPAY_SECRET}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          description: description || "Paiement Livo",
          amount: Math.round(amount),
          currency: { iso: "XOF" },
          callback_url: callback_url || `${req.headers.get("origin")}/orders`,
          customer: {
            email: user.email,
            firstname: user.user_metadata?.full_name || "Client",
          },
        }),
      });

      fedapayData = await response.json();
    } else {
      // Mock gateway response for local/testing without secret key configured yet
      fedapayData = {
        v1: {
          transaction: {
            id: `test_tx_${Date.now()}`,
            status: "pending",
            token: `token_${Date.now()}`,
            url: `https://checkout.fedapay.com/mock?id=${Date.now()}`,
          },
        },
      };
    }

    const transactionId = fedapayData?.v1?.transaction?.id || `tx_${Date.now()}`;
    const paymentUrl = fedapayData?.v1?.transaction?.url || "";
    const token = fedapayData?.v1?.transaction?.token || "";

    // Record pending transaction in Supabase
    await supabase.from("transactions").insert({
      user_id: user.id,
      order_id: order_id || null,
      delivery_id: delivery_id || null,
      provider: "fedapay",
      provider_transaction_id: String(transactionId),
      amount: amount,
      currency: "FCFA",
      status: "pending",
      metadata: { fedapay_response: fedapayData, token },
    });

    return new Response(
      JSON.stringify({
        success: true,
        transaction_id: transactionId,
        payment_url: paymentUrl,
        token: token,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
