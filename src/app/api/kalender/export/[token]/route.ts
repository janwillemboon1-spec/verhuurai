import { NextRequest, NextResponse } from "next/server";
import { ledenToolAan } from "@/lib/ledentools";
import { exportKalender } from "@/lib/kalender-db";
import { KALENDER_KANALEN, maakIcal, type KalenderKanaal } from "@/lib/ical";

export const dynamic = "force-dynamic";
// Nooit databasevragen cachen: lidmaatschap, links en codes moeten altijd actueel zijn.
export const fetchCache = "force-no-store";

// Geheime exportlink voor de kanalen (Airbnb, Booking.com, ...). ?zonder=airbnb laat de eigen boekingen van dat kanaal weg.
export async function GET(req: NextRequest, { params }: { params: { token: string } }) {
  if (!ledenToolAan("kalender")) return new NextResponse("Niet gevonden", { status: 404 });
  const z = req.nextUrl.searchParams.get("zonder");
  const zonder = KALENDER_KANALEN.includes(z as KalenderKanaal) ? (z as KalenderKanaal) : undefined;
  const r = await exportKalender(params.token, zonder);
  if (r.status === 404) return new NextResponse("Niet gevonden", { status: 404 });
  if (r.status === 403) return new NextResponse("Deze kalender is niet meer beschikbaar", { status: 403 });
  // Liever een fout dan een onvolledige kalender: het kanaal houdt dan de vorige versie.
  if (r.status !== 200) return new NextResponse("Tijdelijk niet beschikbaar", { status: 503, headers: { "Retry-After": "900" } });
  return new NextResponse(maakIcal(r.ical, { naam: r.naam, zonder, sleutel: r.sleutel }), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="hostboni.ics"',
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
