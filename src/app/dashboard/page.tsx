import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";
import DashboardClient from "./DashboardClient";
import { beoordeelLidRij, haalLidRij } from "@/lib/leden";
import { haalWoningen } from "@/lib/woningen";
import { gebruikDezeMaand } from "@/lib/gebruik";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { welkom?: string };
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const admin = createAdminClient();

  const { data: listingRapporten } = await admin
    .from("listing_rapporten")
    .select("id, host_naam, accommodatie_naam, aangemaakt_op, gearchiveerd")
    .or(`user_id.eq.${user.id},email.eq.${user.email ?? ""}`)
    .order("aangemaakt_op", { ascending: false });

  const { data: calculatorRapporten } = await admin
    .from("prijscalculator_rapporten")
    .select("id, locatie, land, basisprijs, aangemaakt_op")
    .or(`user_id.eq.${user.id},email.eq.${user.email ?? ""}`)
    .order("aangemaakt_op", { ascending: false });

  // Photo Optimizer-sessies (ook zonder woning), voor "Alle resultaten". Onbetaalde/afgebroken uploads niet.
  const { data: fotoSessies } = await admin
    .from("foto_sessies")
    .select("id, naam, aantal_fotos, status, aangemaakt_op")
    .or(`user_id.eq.${user.id},email.eq.${user.email ?? ""}`)
    .neq("status", "upload_bezig")
    .order("aangemaakt_op", { ascending: false })
    .limit(50);

  const { data: abonnementen } = await supabase
    .from("abonnementen")
    .select("*, rapporten(id, periode_omschrijving, aangemaakt_op, gearchiveerd)")
    .eq("user_id", user.id)
    .order("aangemaakt_op", { ascending: false });

  const { data: credits } = await supabase
    .from("listing_credits")
    .select("credits_totaal, credits_gebruikt")
    .eq("user_id", user.id)
    .maybeSingle();

  const resterendeCredits = credits ? credits.credits_totaal - credits.credits_gebruikt : 0;

  // Ledendeel: lidbanner, start hier, mijn woningen. Mag het dashboard nooit laten crashen.
  let lid: { tag: string | null } | null = null;
  let lidNietActief = false;
  let woningData: Awaited<ReturnType<typeof haalWoningen>> = { woningen: [], metingen: [] };
  let gebruik = { totaal: 0, perWoning: {} as Record<string, number> };
  try {
    const rij = user.email ? await haalLidRij(user.email) : null;
    const lidStatus = beoordeelLidRij(rij);
    lidNietActief = lidStatus === "uitgezet" || lidStatus === "verlopen";
    if (lidStatus === "lid") {
      lid = { tag: rij?.tag ?? null };
      [woningData, gebruik] = await Promise.all([haalWoningen(user.id), gebruikDezeMaand(user.id)]);
    }
  } catch (err) {
    console.error("Dashboard ledendeel mislukt:", err);
  }

  return (
    <DashboardClient
      email={user.email ?? ""}
      abonnementen={abonnementen ?? []}
      listingRapporten={listingRapporten ?? []}
      calculatorRapporten={calculatorRapporten ?? []}
      fotoSessies={fotoSessies ?? []}
      welkom={!!searchParams.welkom}
      resterendeCredits={resterendeCredits}
      lid={lid}
      lidNietActief={lidNietActief}
      woningen={woningData.woningen.map(({ id, naam, kanaal, url }) => ({ id, naam, kanaal, url }))}
      metingen={woningData.metingen}
      gebruik={gebruik}
    />
  );
}
