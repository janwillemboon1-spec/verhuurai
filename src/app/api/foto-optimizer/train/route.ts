import { NextResponse } from "next/server";

// Tijdelijk uitgeschakeld: de nieuwe enhancement-pipeline gebruikt een samengestelde
// prompt (basis + kamer-specifiek + dynamisch + modus, hardcoded in claude-analyse.ts)
// i.p.v. één trainbare promptstring in foto_optimizer_config. De oude implementatie
// (feedback verzamelen → Claude laat een nieuw prompt genereren → activeren in
// foto_optimizer_config) staat in de git-historie van dit bestand.
export async function POST() {
  return NextResponse.json({
    ok: false,
    reden: "Auto-training is tijdelijk uitgeschakeld terwijl de nieuwe enhancement-pipeline wordt uitgerold.",
  });
}
