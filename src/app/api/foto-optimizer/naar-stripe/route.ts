import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { berekenPrijsInCenten } from "@/lib/foto-optimizer/pricing";
import { stripe } from "@/lib/stripe";
import { verifieerCommunityToken } from "@/lib/community-tokens";
import { alleenLedenBlokkade } from "@/lib/verkoop-server";
import { eigenWoning, registreerMeting } from "@/lib/woningen";
import { fotosDezeMaand, lidUitToken, limietMelding, tegoed } from "@/lib/foto-optimizer/maandlimiet";

export async function POST(request: Request) {
  try {
    const { sessieId, community_token, woning_id } = await request.json();
    if (!sessieId) {
      return NextResponse.json({ error: "sessieId verplicht" }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: sessie, error } = await admin
      .from("foto_sessies")
      .select("id, naam, email, aantal_fotos, status")
      .eq("id", sessieId)
      .single();

    if (error || !sessie) {
      return NextResponse.json({ error: "Sessie niet gevonden" }, { status: 404 });
    }

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://www.hostboni.com";

    // Community bypass: leden gebruiken gratis
    if (community_token && (await verifieerCommunityToken(community_token))) {
      // Maandgrens, laatste controle vóór de sessie wordt vrijgegeven.
      const lid = await lidUitToken(community_token);
      if (lid) {
        const { over } = tegoed(await fotosDezeMaand(lid.userId, sessieId));
        if ((sessie.aantal_fotos || 0) > over) {
          return NextResponse.json({ error: limietMelding(over), limiet: true, over }, { status: 403 });
        }
      }
      await admin
        .from("foto_sessies")
        .update({ status: "betaald" })
        .eq("id", sessieId);
      // Gestart vanuit "Mijn woningen": de foto's als stap bij die woning vastleggen (alleen bij een eigen woning).
      if (woning_id) {
        const { data: toegang } = await admin.from("community_toegang").select("user_id").eq("token", community_token).maybeSingle();
        const woning = toegang?.user_id ? await eigenWoning(toegang.user_id, woning_id) : null;
        if (woning) {
          await registreerMeting({ woningId: woning.id, userId: woning.user_id, type: "fotos", rapportTabel: "foto_sessies", rapportId: sessieId });
        }
      }
      return NextResponse.json({
        stripeUrl: `${baseUrl}/photo-optimizer/succes?sessie_id=${sessieId}`,
      });
    }

    // Alleen voor leden: geen losse aankoop meer
    const blokkade = alleenLedenBlokkade();
    if (blokkade) return blokkade;

    // Test-bypass: sla Stripe over en markeer direct als betaald
    if (process.env.FOTO_TEST_MODE === "true") {
      await admin
        .from("foto_sessies")
        .update({ status: "betaald" })
        .eq("id", sessieId);
      return NextResponse.json({
        stripeUrl: `${baseUrl}/photo-optimizer/succes?sessie_id=${sessieId}`,
      });
    }

    const prijsInCenten = berekenPrijsInCenten(sessie.aantal_fotos);
    const n = sessie.aantal_fotos;

    const stripeSession = await stripe.checkout.sessions.create({
      payment_method_types: ["card", "ideal"],
      customer_email: sessie.email,
      line_items: [
        {
          price_data: {
            currency: "eur",
            product_data: {
              name: `Host Boni — Foto Optimizer (${n} foto${n !== 1 ? "'s" : ""})`,
              description: `Professionele AI-bewerking van ${n} vakantieverhuur foto${n !== 1 ? "'s" : ""}`,
            },
            unit_amount: prijsInCenten,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      allow_promotion_codes: true,
      success_url: `${baseUrl}/photo-optimizer/succes?session_id={CHECKOUT_SESSION_ID}&sessie_id=${sessieId}`,
      cancel_url: `${baseUrl}/photo-optimizer`,
      metadata: {
        tool: "foto-optimizer",
        sessieId,
        naam: sessie.naam,
        email: sessie.email,
      },
    });

    // Stripe session ID opslaan
    await admin
      .from("foto_sessies")
      .update({ stripe_session_id: stripeSession.id })
      .eq("id", sessieId);

    return NextResponse.json({ stripeUrl: stripeSession.url });

  } catch (error) {
    console.error("Naar Stripe fout:", error);
    return NextResponse.json({ error: "Stripe sessie aanmaken mislukt" }, { status: 500 });
  }
}
