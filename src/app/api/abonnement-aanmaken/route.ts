import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { alleenLedenBlokkade } from "@/lib/verkoop-server";

export async function POST(request: Request) {
  // Alleen voor leden: losse aankopen staan uit (tools-config.verkoop.losseAankopen)
  const blokkade = alleenLedenBlokkade();
  if (blokkade) return blokkade;
  try {
    const { airbnb_url, naam, voornaam, frequentie, interval, taal } = await request.json();
    const supabase = await createClient();

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

    // Voorkom duplicaat abonnement voor dezelfde URL
    const { data: bestaand } = await supabase
      .from("abonnementen")
      .select("id")
      .eq("user_id", user.id)
      .eq("airbnb_url", airbnb_url)
      .maybeSingle();

    if (bestaand) {
      return NextResponse.json({ ok: true, abonnementId: bestaand.id, bestaand: true });
    }

    const { data: abo, error } = await supabase
      .from("abonnementen")
      .insert({
        user_id: user.id,
        airbnb_url,
        listing_naam: naam || null,
        voornaam: voornaam || null,
        frequentie: frequentie || "monthly",
        billing_interval: interval || "month",
        taal: taal || "nl",
        status: "trial",
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ ok: true, abonnementId: abo.id });
  } catch (error) {
    console.error("Abonnement aanmaken fout:", error);
    return NextResponse.json({ error: "Er ging iets mis" }, { status: 500 });
  }
}
