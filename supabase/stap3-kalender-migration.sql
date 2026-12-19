-- Kalenderbewaking en wissels (stap 3, ledentool 4, december 2026)
-- Alleen additief. Veilig om meerdere keren uit te voeren. Uitvoeren vóór de merge van tool 4.
-- Er worden GEEN boekingen of gastgegevens opgeslagen: die worden bij elk bezoek live uit de iCal-links gehaald.
-- Opgeslagen: de iCal-links van de host, zijn instellingen per woning en welke schoonmaakpunten zijn afgevinkt.

-- Instellingen per woning (één rij per woning uit "Mijn woningen")
CREATE TABLE IF NOT EXISTS kalender_woningen (
  woning_id UUID PRIMARY KEY REFERENCES woningen(id),
  user_id UUID NOT NULL,
  email TEXT NOT NULL,                          -- eigenaar; export- en schoonmaaklink werken alleen zolang dit adres lid is
  min_nachten INT NOT NULL DEFAULT 2,
  incheck_tijd TEXT NOT NULL DEFAULT '15:00',
  uitcheck_tijd TEXT NOT NULL DEFAULT '10:00',
  checklist JSONB NOT NULL DEFAULT '[]'::jsonb, -- schoonmaakpunten, lijst met korte teksten
  export_token TEXT NOT NULL UNIQUE,            -- geheime code in de exportlink voor de kanalen
  schoonmaak_token TEXT NOT NULL UNIQUE,        -- geheime code in de link voor de schoonmaker
  aangemaakt_op TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  bijgewerkt_op TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS kalender_woningen_user_idx ON kalender_woningen (user_id);

-- iCal-links per woning en kanaal
CREATE TABLE IF NOT EXISTS kalender_feeds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  woning_id UUID NOT NULL REFERENCES woningen(id),
  user_id UUID NOT NULL,
  kanaal TEXT NOT NULL,                         -- airbnb, booking, vrbo of anders
  url TEXT NOT NULL,
  actief BOOLEAN NOT NULL DEFAULT true,         -- weggehaald door de host; niet verwijderd
  aangemaakt_op TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS kalender_feeds_woning_idx ON kalender_feeds (woning_id);

-- Wat de schoonmaker heeft afgevinkt, per woning per wisseldag
CREATE TABLE IF NOT EXISTS schoonmaak_afvinken (
  woning_id UUID NOT NULL REFERENCES woningen(id),
  datum DATE NOT NULL,
  afgevinkt JSONB NOT NULL DEFAULT '[]'::jsonb, -- teksten van de afgevinkte punten
  klaar BOOLEAN NOT NULL DEFAULT false,
  bijgewerkt_op TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (woning_id, datum)
);

-- Eén schoonmaaklink voor alle woningen van een host (als één schoonmaker alles doet). Toegevoegd 19-12-2026.
CREATE TABLE IF NOT EXISTS kalender_hosts (
  user_id UUID PRIMARY KEY,
  email TEXT NOT NULL,                          -- eigenaar; de link werkt alleen zolang dit adres lid is
  schoonmaak_token TEXT NOT NULL UNIQUE,
  aangemaakt_op TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  bijgewerkt_op TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Alleen de server (service role) leest en schrijft; geen policies = geen directe toegang voor gebruikers.
ALTER TABLE kalender_woningen ENABLE ROW LEVEL SECURITY;
ALTER TABLE kalender_feeds ENABLE ROW LEVEL SECURITY;
ALTER TABLE schoonmaak_afvinken ENABLE ROW LEVEL SECURITY;
ALTER TABLE kalender_hosts ENABLE ROW LEVEL SECURITY;
