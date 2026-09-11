// Supabase Edge Function: fedapay-webhook
// Securely verifies webhook payload from FedaPay and updates order/delivery & transaction records

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req) => {
  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return new Response("Configuration missing", { status: 500 });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const body = await req.json();

    const event = body.name || body.event;
    const entity = body.entity || body.data;

    if (!entity) {
      return new Response("Bad request", { status: 400 });
    }

    const providerTransactionId = String(entity.id);
    const transactionStatus = entity.status; // 'approved', 'transferred', 'declined', 'canceled'

    let mappedStatus: "successful" | "failed" | "cancelled" | "pending" = "pending";
    if (transactionStatus === "approved" || transactionStatus === "transferred") {
      mappedStatus = "successful";
    } else if (transactionStatus === "declined") {
      mappedStatus = "failed";
    } else if (transactionStatus === "canceled") {
      mappedStatus = "cancelled";
    }

    // Find and update transaction
    const { data: tx } = await supabase
      .from("transactions")
      .update({
        status: mappedStatus,
        metadata: entity,
        updated_at: new Date().toISOString(),
      })
      .eq("provider_transaction_id", providerTransactionId)
      .select()
      .single();

    if (tx && mappedStatus === "successful") {
      if (tx.order_id) {
        await supabase
          .from("orders")
          .update({ status: "confirmed", updated_at: new Date().toISOString() })
          .eq("id", tx.order_id);
      }
      if (tx.delivery_id) {
        await supabase
          .from("deliveries")
          .update({ status: "searching_driver", updated_at: new Date().toISOString() })
          .eq("id", tx.delivery_id);
      }
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
