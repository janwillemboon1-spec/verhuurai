import { NextResponse } from "next/server";
import { haalLidStatus } from "@/lib/leden";
import { maakCommunityToken } from "@/lib/community-tokens";

// Het e-mailadres komt altijd uit de inlogsessie (e-mailcode), nooit uit het formulier.
// Een e-mailadres in de body wordt genegeerd.
async function verifieer() {
  try {
    const lid = await haalLidStatus();

    if (lid.status === "niet_ingelogd") {
      return NextResponse.json({ ok: false, status: "niet_ingelogd" }, { status: 401 });
    }
    if (lid.status !== "lid") {
      return NextResponse.json({
        ok: false,
        status: lid.status,
        email: lid.email,
        verlopen: lid.status === "verlopen" || lid.status === "uitgezet",
      });
    }

    const token = await maakCommunityToken(lid.email, lid.userId);
    return NextResponse.json({ ok: true, status: "lid", token, tag: lid.tag, email: lid.email });
  } catch (error) {
    console.error("Community verifieer fout:", error);
    return NextResponse.json({ error: "Verificatie mislukt" }, { status: 500 });
  }
}

export async function GET() {
  return verifieer();
}

export async function POST() {
  return verifieer();
}
