-- Ledentoegang en plan B (stap 1, december 2026)
-- Alleen additief: er wordt niets verwijderd. Veilig om meerdere keren uit te voeren.
-- Voer dit uit VOORDAT de branch thijs/leden-fundament naar main gaat.

-- 1. Toegang uitzetten zonder te verwijderen.
--    toegang_uit_op gezet = geen ledenrechten meer vanaf dat moment.
--    toegang_uit_reden: 'tag_weg' (sync: tag in MailBlue kwijt; komt de tag terug, dan gaat toegang vanzelf weer aan)
--                       'gepauzeerd' (handmatig via /admin/community; alleen handmatig weer aan te zetten)
ALTER TABLE community_leden ADD COLUMN IF NOT EXISTS toegang_uit_op TIMESTAMPTZ;
ALTER TABLE community_leden ADD COLUMN IF NOT EXISTS toegang_uit_reden TEXT;

-- 2. Ledentoken in de database in plaats van in het servergeheugen.
--    Wordt alleen uitgegeven aan een ingelogde gebruiker die op dat moment lid is.
CREATE TABLE IF NOT EXISTS community_toegang (
  token UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  email TEXT NOT NULL,
  aangemaakt_op TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verloopt_op TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS community_toegang_verloopt_idx ON community_toegang (verloopt_op);

-- Alleen de server (service role) mag erbij; geen policies = geen toegang voor anon/ingelogde gebruikers.
ALTER TABLE community_toegang ENABLE ROW LEVEL SECURITY;

-- 3. Plan B voor de Host Performance Audit: zonder Airbnb-URL, met kanaal.
--    Het weghalen van NOT NULL verwijdert geen data; bestaande rijen blijven zoals ze zijn.
ALTER TABLE abonnementen ALTER COLUMN airbnb_url DROP NOT NULL;
ALTER TABLE abonnementen ADD COLUMN IF NOT EXISTS kanaal TEXT DEFAULT 'airbnb';
ALTER TABLE abonnementen ADD COLUMN IF NOT EXISTS invoer TEXT DEFAULT 'url';  -- 'url' | 'handmatig'

-- Opruimen van verlopen tokens kan later met:
--   DELETE FROM community_toegang WHERE verloopt_op < NOW() - INTERVAL '1 day';
-- (Niet automatisch ingesteld.)
