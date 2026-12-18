-- Dashboard voor leden (stap 2, december 2026)
-- Alleen additief. Veilig om meerdere keren uit te voeren. Uitvoeren vóór de merge van stap 2.
-- Vereist eerst: supabase/leden-toegang-migration.sql

-- Woningen van een gebruiker ("Mijn woning")
CREATE TABLE IF NOT EXISTS woningen (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  naam TEXT NOT NULL,
  kanaal TEXT NOT NULL DEFAULT 'airbnb',
  url TEXT,
  gearchiveerd BOOLEAN NOT NULL DEFAULT false,   -- niet verwijderen, alleen verbergen
  laatste_herinnering_op TIMESTAMPTZ,
  aangemaakt_op TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS woningen_user_idx ON woningen (user_id);

-- Eén meting = één rapport dat bij een woning hoort
CREATE TABLE IF NOT EXISTS metingen (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  woning_id UUID NOT NULL REFERENCES woningen (id),
  user_id UUID NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('advertentie', 'reviews', 'prijzen')),
  score INTEGER CHECK (score IS NULL OR (score >= 0 AND score <= 100)),  -- NULL bij prijzen (geen score)
  rapport_tabel TEXT,   -- listing_rapporten | rapporten | prijscalculator_rapporten
  rapport_id UUID,
  gemeten_op TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS metingen_woning_idx ON metingen (woning_id, type, gemeten_op DESC);

-- Gebruik van tools door leden (meten + fair use). Geen inhoud, alleen wie/wat/wanneer.
CREATE TABLE IF NOT EXISTS gebruik_leden (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  email TEXT NOT NULL,
  tool TEXT NOT NULL,
  woning_id UUID,
  datum TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS gebruik_leden_user_idx ON gebruik_leden (user_id, datum DESC);

-- Koppeling van een Host Performance-rapport aan een woning
ALTER TABLE abonnementen ADD COLUMN IF NOT EXISTS woning_id UUID;

-- Alleen de server (service role) leest en schrijft; geen policies = geen directe toegang voor gebruikers.
ALTER TABLE woningen ENABLE ROW LEVEL SECURITY;
ALTER TABLE metingen ENABLE ROW LEVEL SECURITY;
ALTER TABLE gebruik_leden ENABLE ROW LEVEL SECURITY;
