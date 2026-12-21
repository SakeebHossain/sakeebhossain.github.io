import { NextResponse } from "next/server";
import Stripe from "stripe";
import { demoAddCredits } from "@/lib/demo-store";
import { createUserClient, supabaseConfigured } from "@/lib/supabase";

const PACK_CREDITS = 15;
const PACK_CENTS = 500;

export async function POST(request: Request) {
  if (!supabaseConfigured() || !process.env.STRIPE_SECRET_KEY) {
    const credits = await demoAddCredits(PACK_CREDITS);
    return NextResponse.json({ mode: "local-demo", credits });
  }

  const supabase = await createUserClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const origin = process.env.PUBLIC_APP_URL ?? new URL(request.url).origin;
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    success_url: `${origin}/dashboard?paid=1`,
    cancel_url: `${origin}/dashboard?paid=0`,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: PACK_CENTS,
          product_data: { name: "15 animation credits" },
        },
      },
    ],
    metadata: { user_id: auth.user.id, credits: String(PACK_CREDITS) },
  });
  return NextResponse.json({ url: session.url });
}
