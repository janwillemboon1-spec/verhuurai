import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// De klant kiest de andere versie van een foto: bewerkt_pad en alternatief_pad worden omgewisseld.
// Daardoor gebruiken de ZIP, herverwerken en feedback vanzelf de gekozen versie.
export async function POST(request: Request) {
  const { bewerkingId } = await request.json().catch(() => ({}));
  if (typeof bewerkingId !== "string" || !UUID.test(bewerkingId)) {
    return NextResponse.json({ error: "Ongeldige foto" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: b } = await admin
    .from("foto_bewerkingen")
    .select("id, sessie_id, bewerkt_pad, analyse_json")
    .eq("id", bewerkingId)
    .maybeSingle();

  const analyse = (b?.analyse_json ?? {}) as Record<string, any>;
  const andere: unknown = analyse.alternatief_pad;
  if (!b || !b.bewerkt_pad || typeof andere !== "string" || !andere.startsWith(`${b.sessie_id}/`)) {
    return NextResponse.json({ error: "Voor deze foto is geen tweede versie" }, { status: 404 });
  }

  const { error } = await admin
    .from("foto_bewerkingen")
    .update({
      bewerkt_pad: andere,
      analyse_json: {
        ...analyse,
        model: analyse.alternatief_model ?? null,
        alternatief_pad: b.bewerkt_pad,
        alternatief_model: analyse.model ?? null,
      },
    })
    .eq("id", b.id)
    .eq("bewerkt_pad", b.bewerkt_pad); // niet dubbel wisselen bij twee snelle klikken

  if (error) return NextResponse.json({ error: "Opslaan mislukt" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
