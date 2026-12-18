import { NextResponse } from "next/server";
import { syncCommunityLeden } from "@/lib/sync-community-leden";
import { createClient } from "@/lib/supabase/server";

const ADMIN_EMAIL = "info@bnbassistant.com";

// Toegang: ingelogde admin (knop op /admin/community) of de CRON_SECRET (voor een geplande aanroep).
async function magSyncen(request: Request): Promise<boolean> {
  const secret = new URL(request.url).searchParams.get("secret") ?? request.headers.get("x-cron-secret");
  if (process.env.CRON_SECRET && secret === process.env.CRON_SECRET) return true;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.email === ADMIN_EMAIL;
}

export async function POST(request: Request) {
  if (!(await magSyncen(request))) {
    return NextResponse.json({ error: "Niet geautoriseerd" }, { status: 401 });
  }

  try {
    const resultaat = await syncCommunityLeden();
    return NextResponse.json({ ok: true, ...resultaat });
  } catch (error: any) {
    console.error("Community sync fout:", error);
    return NextResponse.json({ error: error?.message || "Sync mislukt" }, { status: 500 });
  }
}
