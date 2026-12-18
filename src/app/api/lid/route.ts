import { NextResponse } from "next/server";
import { haalLidStatus } from "@/lib/leden";

// Is de ingelogde bezoeker lid? Alleen de status, geen gegevens. Voor ledenonderdelen op openbare pagina's.
export async function GET() {
  try {
    const lid = await haalLidStatus();
    return NextResponse.json({ status: lid.status }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ status: "onbekend" }, { headers: { "Cache-Control": "private, no-store" } });
  }
}
