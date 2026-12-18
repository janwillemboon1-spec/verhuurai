-- Gastgidsen (stap 3, ledentool, december 2026)
-- Alleen additief. Veilig om meerdere keren uit te voeren. Uitvoeren vóór de merge van stap 3.
-- Bevat alleen wat de host invult (woninginfo). Geen gastgegevens.
-- Een gids is alleen zichtbaar voor gasten zolang de eigenaar lid is.

CREATE TABLE IF NOT EXISTS gastgidsen (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  email TEXT NOT NULL,                       -- eigenaar; de gids is alleen online zolang dit adres lid is
  slug TEXT NOT NULL UNIQUE,                 -- willekeurige code in de deelbare link /gids/<slug>
  woning_naam TEXT NOT NULL,
  inhoud JSONB NOT NULL,                     -- notities van de host, vaste gegevens en teksten per taal
  gearchiveerd BOOLEAN NOT NULL DEFAULT false, -- offline gehaald; niet verwijderd
  aangemaakt_op TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  bijgewerkt_op TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS gastgidsen_user_idx ON gastgidsen (user_id);

-- Alleen de server (service role) leest en schrijft; geen policies = geen directe toegang voor gebruikers.
ALTER TABLE gastgidsen ENABLE ROW LEVEL SECURITY;
