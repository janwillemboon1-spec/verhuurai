import { NextResponse } from "next/server";
import { losseAankopenAan } from "@/lib/verkoop";

/** Geeft een 403 terug als losse aankopen uit staan, anders null. Bovenaan elke afreken-route. */
export function alleenLedenBlokkade(): NextResponse | null {
  if (losseAankopenAan()) return null;
  return NextResponse.json(
    { error: "HostBoni is er nu alleen voor leden van de Superhost Community. Als lid gebruik je alle tools gratis.", alleenLeden: true },
    { status: 403 }
  );
}
