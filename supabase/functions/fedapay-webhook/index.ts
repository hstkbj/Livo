// Edge Function : fedapay-webhook
// Reçoit les notifications FedaPay et marque les commandes comme payées.
//
// Sécurité :
//  1. la signature HMAC (en-tête X-FEDAPAY-SIGNATURE) est vérifiée avec FEDAPAY_WEBHOOK_SECRET ;
//  2. le statut est relu directement chez FedaPay avant toute écriture ;
//  3. le montant doit correspondre à celui enregistré à la création du paiement.
//
// Déployer SANS vérification JWT (FedaPay n'envoie pas de jeton Supabase) :
//   supabase functions deploy fedapay-webhook --no-verify-jwt
//
// Secrets requis : FEDAPAY_WEBHOOK_SECRET, FEDAPAY_SECRET_KEY, FEDAPAY_ENVIRONMENT

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const encoder = new TextEncoder();

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply({ error: "Méthode non autorisée" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const webhookSecret = Deno.env.get("FEDAPAY_WEBHOOK_SECRET");
  const apiSecret = Deno.env.get("FEDAPAY_SECRET_KEY");
  const env = Deno.env.get("FEDAPAY_ENVIRONMENT") || "sandbox";
  if (!url || !service || !webhookSecret || !apiSecret) return reply({ error: "Configuration manquante" }, 500);

  // 1. Signature
  const raw = await req.text();
  const header = req.headers.get("x-fedapay-signature") || "";
  const parts = Object.fromEntries(header.split(",").map((p) => p.trim().split("=") as [string, string]));
  const timestamp = parts["t"];
  const signature = parts["s"];
  if (!timestamp || !signature) return reply({ error: "Signature absente" }, 401);

  const expected = await hmacHex(webhookSecret, `${timestamp}.${raw}`);
  if (!safeEqual(expected, signature)) return reply({ error: "Signature invalide" }, 401);
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 600) return reply({ error: "Requête expirée" }, 401);

  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply({ error: "Corps invalide" }, 400);
  }
  const entity = body.entity || body.data;
  if (!entity?.id) return reply({ error: "Requête invalide" }, 400);
  const providerId = String(entity.id);

  // 2. Statut relu chez FedaPay (source de vérité)
  const base = env === "live" ? "https://api.fedapay.com/v1" : "https://sandbox-api.fedapay.com/v1";
  const check = await fetch(`${base}/transactions/${providerId}`, { headers: { Authorization: `Bearer ${apiSecret}` } });
  if (!check.ok) return reply({ error: "Vérification impossible" }, 502);
  const checkJson = await check.json();
  const remote = checkJson["v1/transaction"] ?? checkJson?.v1?.transaction;
  if (!remote) return reply({ error: "Réponse inattendue" }, 502);

  const mapped =
    remote.status === "approved" || remote.status === "transferred" ? "successful"
    : remote.status === "declined" ? "failed"
    : remote.status === "canceled" || remote.status === "refunded" ? "cancelled"
    : "pending";

  const admin = createClient(url, service);
  const { data: tx } = await admin
    .from("transactions")
    .select("id, order_id, user_id, amount, status")
    .eq("provider_transaction_id", providerId)
    .maybeSingle();

  if (!tx) return reply({ received: true, ignored: "transaction inconnue" });
  if (tx.status === "successful") return reply({ received: true, duplicate: true });

  // 3. Montant
  if (mapped === "successful" && Math.round(Number(remote.amount)) !== Math.round(Number(tx.amount))) {
    console.error("Montant différent", providerId, remote.amount, tx.amount);
    await admin.from("transactions").update({ status: "failed", metadata: { reason: "amount_mismatch" } }).eq("id", tx.id);
    return reply({ error: "Montant incohérent" }, 409);
  }

  await admin
    .from("transactions")
    .update({ status: mapped, metadata: { fedapay_status: remote.status }, updated_at: new Date().toISOString() })
    .eq("id", tx.id);

  if (mapped === "successful" && tx.order_id) {
    const { data: order } = await admin
      .from("orders")
      .update({ payment_status: "paid", updated_at: new Date().toISOString() })
      .eq("id", tx.order_id)
      .eq("payment_status", "unpaid")
      .select("id, customer_id, store_id, total")
      .maybeSingle();

    if (order) {
      const { data: store } = await admin.from("stores").select("owner_id, name").eq("id", order.store_id).maybeSingle();
      const notes = [
        { user_id: order.customer_id, title: "Paiement reçu", message: `Votre paiement de ${Math.round(order.total)} FCFA est confirmé.`, type: "order", link: "/my-orders" },
      ];
      if (store?.owner_id) {
        notes.push({ user_id: store.owner_id, title: "Commande payée", message: `Le client a payé ${Math.round(order.total)} FCFA par Mobile Money. Vous pouvez accepter la commande.`, type: "order", link: "/seller/orders" });
      }
      await admin.from("notifications").insert(notes);
    }
  }

  return reply({ received: true });
});
