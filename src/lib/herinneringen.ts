// Maandelijkse "opnieuw meten"-mail per woning. Draait mee in de dagelijkse cron,
// alleen als TOOLS_CONFIG.herinnering.aan true is (mails naar echte leden: eerst akkoord van Jan Willem).
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { TOOLS_CONFIG } from "@/lib/tools-config";
import { beoordeelLidRij, haalLidRij } from "@/lib/leden";
import type { Meting } from "@/lib/woning-scores";
import { bouwHerinneringMail } from "@/lib/herinnering-mail";

export async function stuurHerinneringen(baseUrl: string): Promise<string> {
  if (!TOOLS_CONFIG.herinnering.aan) return "uit";
  const admin = createAdminClient();
  const grens = new Date(Date.now() - TOOLS_CONFIG.herinnering.naDagen * 86400000).toISOString();
  const { data: woningen, error } = await admin
    .from("woningen")
    .select("id, user_id, naam, laatste_herinnering_op, aangemaakt_op")
    .eq("gearchiveerd", false)
    .or(`laatste_herinnering_op.is.null,laatste_herinnering_op.lt.${grens}`)
    .lt("aangemaakt_op", grens);
  if (error) throw error;

  const resend = new Resend(process.env.RESEND_API_KEY);
  let verstuurd = 0;
  for (const w of woningen || []) {
    const { data: metingen } = await admin.from("metingen").select("*").eq("woning_id", w.id);
    const lijst = (metingen as Meting[]) || [];
    const laatste = lijst.map((m) => m.gemeten_op).sort().pop();
    if (laatste && laatste > grens) continue; // recent gemeten: geen herinnering nodig
    const { data: u } = await admin.auth.admin.getUserById(w.user_id);
    const email = u?.user?.email;
    if (!email || beoordeelLidRij(await haalLidRij(email)) !== "lid") continue;
    const mail = bouwHerinneringMail(w.naam, lijst, `${baseUrl}/dashboard`);
    const { error: mailFout } = await resend.emails.send({ from: "Boni van Host Boni <boni@verhuurai.nl>", to: email, subject: mail.onderwerp, html: mail.html });
    if (mailFout) { console.error("[herinnering] mail mislukt:", mailFout); continue; }
    await admin.from("woningen").update({ laatste_herinnering_op: new Date().toISOString() }).eq("id", w.id);
    verstuurd++;
  }
  return `${verstuurd} verstuurd`;
}
