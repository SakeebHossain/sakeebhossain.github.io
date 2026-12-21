import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createServiceClient, supabaseConfigured } from "@/lib/supabase";

export async function POST(request: Request) {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripeKey || !webhookSecret || !supabaseConfigured()) {
    return NextResponse.json({ error: "Stripe is not configured" }, { status: 503 });
  }
  const stripe = new Stripe(stripeKey);
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "missing signature" }, { status: 400 });
  const raw = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(raw, signature, webhookSecret);
  } catch {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const userId = session.metadata?.user_id;
    const credits = Number(session.metadata?.credits ?? "0");
    if (!userId || credits <= 0 || !session.id) {
      return NextResponse.json({ error: "missing checkout metadata" }, { status: 400 });
    }
    const service = createServiceClient();
    const { error } = await service.rpc("fulfill_credit_pack", {
      p_user_id: userId,
      p_credits: credits,
      p_stripe_session_id: session.id,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
