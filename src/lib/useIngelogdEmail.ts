"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * E-mailadres van de ingelogde gebruiker, of null (niet ingelogd of nog aan het laden).
 * Ingelogd = e-mailadres bevestigd met de inlogcode, dus formulieren hoeven er niet meer om te vragen.
 */
export function useIngelogdEmail(): string | null {
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    let actief = true;
    try {
      createClient().auth.getUser()
        .then(({ data: { user } }) => { if (actief && user?.email) setEmail(user.email); })
        .catch(() => {});
    } catch {
      // geen Supabase-config: gewoon als niet ingelogd behandelen
    }
    return () => { actief = false; };
  }, []);
  return email;
}
