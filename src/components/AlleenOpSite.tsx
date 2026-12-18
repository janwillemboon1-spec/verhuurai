"use client";

import { usePathname } from "next/navigation";

// Verbergt site-onderdelen (menu, footer) op pagina's voor gasten en schoonmakers: /gids/<code> en /schoonmaak/<code>.
export function AlleenOpSite({ children }: { children: React.ReactNode }) {
  const pad = usePathname() || "";
  if (pad.startsWith("/gids/") || pad.startsWith("/schoonmaak/")) return null;
  return <>{children}</>;
}
