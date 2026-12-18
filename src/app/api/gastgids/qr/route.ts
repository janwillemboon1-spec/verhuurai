import { NextResponse } from "next/server";
import { eigenaarIsLid, publiekeGids, qrPng, qrSvg } from "@/lib/gastgidsen-db";

// QR-code van een gastgids. Openbaar, net als de gids zelf; alleen voor bestaande, online gidsen.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug") || "";
  const gids = await publiekeGids(slug);
  if (!gids || !(await eigenaarIsLid(gids))) return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });

  const bestandsnaam = `qr-gastgids-${gids.woning_naam.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "woning"}`;
  if (url.searchParams.get("formaat") === "png") {
    const png = await qrPng(slug);
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename="${bestandsnaam}.png"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  }
  return new NextResponse(await qrSvg(slug), {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "private, max-age=3600" },
  });
}
