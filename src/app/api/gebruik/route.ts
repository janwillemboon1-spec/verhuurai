import { NextResponse } from "next/server";
import { haalLidStatus } from "@/lib/leden";
import { fairUseMelding, logGebruik } from "@/lib/gebruik";
import { eigenWoning } from "@/lib/woningen";
import { TOOLS_CONFIG, type ToolNaam } from "@/lib/tools-config";

// Voor tools die in de browser starten (Foto Optimizer): gebruik vastleggen.
export async function POST(request: Request) {
  const lid = await haalLidStatus();
  if (lid.status !== "lid") return NextResponse.json({ error: "Alleen voor leden" }, { status: 401 });
  const { tool, woning_id } = await request.json();
  if (!(tool in TOOLS_CONFIG.activeCampaign.tags)) return NextResponse.json({ error: "Onbekende tool" }, { status: 400 });
  const woning = woning_id ? await eigenWoning(lid.userId, woning_id) : null;
  await logGebruik({ userId: lid.userId, email: lid.email, tool: tool as ToolNaam, woningId: woning?.id });
  return NextResponse.json({ ok: true, fairUse: await fairUseMelding(lid.userId, woning?.id) });
}
