// Edge Function : fedapay-create-transaction
// Crée un paiement FedaPay pour une commande Mobile Money.
//
// Sécurité :
//  - l'utilisateur est authentifié via son JWT ;
//  - le montant est lu en base (orders.total), jamais fourni par le navigateur ;
//  - seule la commande de l'utilisateur, en attente de paiement, peut être payée.
//
// Secrets requis : FEDAPAY_SECRET_KEY, FEDAPAY_ENVIRONMENT (sandbox | live), APP_URL
// Fournis automatiquement par Supabase : SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const APP_URL = (Deno.env.get("APP_URL") || "").replace(/\/$/, "");

function cors(req: Request) {
  const origin = req.headers.get("origin") || "";
  // Si APP_URL est défini, seule cette origine est autorisée ; sinon on reflète l'origine (développement).
  const allowed = APP_URL ? (origin === APP_URL ? origin : APP_URL) : origin || "*";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Vary": "Origin",
  };
}

function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(req), "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Méthode non autorisée" }, 405);

  try {
    const secret = Deno.env.get("FEDAPAY_SECRET_KEY");
    const env = Deno.env.get("FEDAPAY_ENVIRONMENT") || "sandbox";
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    if (!secret) {
      return json(req, { error: "Le paiement Mobile Money n'est pas encore configuré." }, 503);
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json(req, { error: "Non autorisé" }, 401);

    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return json(req, { error: "Utilisateur non authentifié" }, 401);

    const { order_id, phone } = await req.json();
    if (!order_id || typeof order_id !== "string") return json(req, { error: "Commande manquante" }, 400);

    const admin = createClient(url, service);
    const { data: order, error: orderError } = await admin
      .from("orders")
      .select("id, customer_id, total, status, payment_method, payment_status, shipping_name, shipping_phone")
      .eq("id", order_id)
      .maybeSingle();

    if (orderError || !order || order.customer_id !== user.id) {
      return json(req, { error: "Commande introuvable" }, 404);
    }
    if (order.payment_method !== "mobile_money" || order.payment_status !== "unpaid" || order.status !== "pending") {
      return json(req, { error: "Cette commande ne peut pas être payée" }, 409);
    }

    const base = env === "live" ? "https://api.fedapay.com/v1" : "https://sandbox-api.fedapay.com/v1";
    const headers = { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" };
    const amount = Math.round(Number(order.total));

    const created = await fetch(`${base}/transactions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        description: `Commande Livo #${order.id.slice(0, 8)}`,
        amount,
        currency: { iso: "XOF" },
        callback_url: `${APP_URL || req.headers.get("origin") || ""}/my-orders`,
        customer: {
          email: user.email,
          firstname: order.shipping_name,
          phone_number: { number: phone || order.shipping_phone, country: "bj" },
        },
      }),
    });
    const createdJson = await created.json();
    const tx = createdJson["v1/transaction"] ?? createdJson?.v1?.transaction;
    if (!created.ok || !tx?.id) {
      console.error("FedaPay create error", created.status, JSON.stringify(createdJson).slice(0, 500));
      return json(req, { error: "Le service de paiement est indisponible. Réessayez dans un instant." }, 502);
    }

    const tokenRes = await fetch(`${base}/transactions/${tx.id}/token`, { method: "POST", headers });
    const tokenJson = await tokenRes.json();
    if (!tokenRes.ok || !tokenJson?.url) {
      console.error("FedaPay token error", tokenRes.status, JSON.stringify(tokenJson).slice(0, 500));
      return json(req, { error: "Impossible d'ouvrir la page de paiement. Réessayez." }, 502);
    }

    const { error: insertError } = await admin.from("transactions").insert({
      user_id: user.id,
      order_id: order.id,
      provider: "fedapay",
      provider_transaction_id: String(tx.id),
      amount,
      currency: "FCFA",
      status: "pending",
      payment_method: "mobile_money",
      metadata: { reference: tx.reference ?? null },
    });
    if (insertError) {
      console.error("transactions insert", insertError.message);
      return json(req, { error: "Paiement créé mais non enregistré. Contactez le support." }, 500);
    }

    return json(req, { success: true, transaction_id: String(tx.id), payment_url: tokenJson.url });
  } catch (err) {
    console.error(err);
    return json(req, { error: "Erreur interne" }, 500);
  }
});
