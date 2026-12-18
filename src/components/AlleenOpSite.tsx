"use client";

import { usePathname } from "next/navigation";

// Verbergt site-onderdelen (menu, footer) op pagina's voor gasten, zoals de gastgids /gids/<code>.
export function AlleenOpSite({ children }: { children: React.ReactNode }) {
  const pad = usePathname() || "";
  if (pad.startsWith("/gids/")) return null;
  return <>{children}</>;
}
