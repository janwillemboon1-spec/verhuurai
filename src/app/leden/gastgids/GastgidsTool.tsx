"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  GIDS_TALEN,
  GIDS_TITELS,
  KORT_MAX,
  LEGE_INVOER,
  LINK_TITEL_MAX,
  LINK_URL_MAX,
  LINKS_MAX,
  NOTITIE_MAX,
  SECTIES,
  TAAL_NAMEN,
  type GidsInhoud,
  type GidsInvoer,
  type GidsLink,
  type GidsTaal,
  type Sectie,
} from "@/lib/gastgids";

type LijstItem = { id: string; slug: string; woning_naam: string; bijgewerkt_op: string; url: string };
type Open = { id: string; slug: string; url: string; inhoud: GidsInhoud };
type Scherm = { soort: "lijst" } | { soort: "formulier"; id?: string } | { soort: "gids" };

const VAST_VELDEN: { sleutel: keyof GidsInvoer["vast"]; type?: string }[] = [
  { sleutel: "adres" },
  { sleutel: "incheckTijd", type: "time" },
  { sleutel: "uitcheckTijd", type: "time" },
  { sleutel: "wifiNaam" },
  { sleutel: "wifiWachtwoord" },
  { sleutel: "contactNaam" },
  { sleutel: "contactTelefoon", type: "tel" },
];

/** Links die de host zelf toevoegt (website, eigen reisgids). Gaan niet naar de AI. */
function LinksBewerker({ links, onChange, idVoorvoegsel }: { links: GidsLink[]; onChange: (l: GidsLink[]) => void; idVoorvoegsel: string }) {
  const t = useTranslations("gastgids");
  const zet = (i: number, veld: keyof GidsLink, w: string) => onChange(links.map((l, j) => (j === i ? { ...l, [veld]: w } : l)));
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold text-primary mb-1">{t("linksKop")}</legend>
      <p className="text-xs text-text-secondary">{t("linksHulp")}</p>
      {links.map((l, i) => (
        <div key={i} className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2 items-end">
          <div className="space-y-1">
            <label htmlFor={`${idVoorvoegsel}-titel-${i}`} className="text-xs font-semibold text-text-secondary">{t("linkTitel")}</label>
            <input id={`${idVoorvoegsel}-titel-${i}`} value={l.titel} maxLength={LINK_TITEL_MAX} onChange={(e) => zet(i, "titel", e.target.value)} placeholder={t("plaatshouders.linkTitel")} className="input" />
          </div>
          <div className="space-y-1">
            <label htmlFor={`${idVoorvoegsel}-url-${i}`} className="text-xs font-semibold text-text-secondary">{t("linkUrl")}</label>
            <input id={`${idVoorvoegsel}-url-${i}`} type="url" inputMode="url" value={l.url} maxLength={LINK_URL_MAX} onChange={(e) => zet(i, "url", e.target.value)} placeholder="https://" className="input" />
          </div>
          <button type="button" onClick={() => onChange(links.filter((_, j) => j !== i))} className="text-sm text-danger hover:underline py-2 sm:py-3 text-left sm:text-center" aria-label={t("linkWeg")}>{t("linkWeg")}</button>
        </div>
      ))}
      {links.length < LINKS_MAX && (
        <button type="button" onClick={() => onChange([...links, { titel: "", url: "" }])} className="btn-secondary text-sm py-2 px-3">{t("linkErbij")}</button>
      )}
    </fieldset>
  );
}

export function GastgidsTool() {
  const t = useTranslations("gastgids");
  const tl = useTranslations("ledenTools");

  const [scherm, setScherm] = useState<Scherm>({ soort: "lijst" });
  const [lijst, setLijst] = useState<LijstItem[] | null>(null);
  const [invoer, setInvoer] = useState<GidsInvoer>(LEGE_INVOER);
  const [open, setOpen] = useState<Open | null>(null);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState("");
  const [melding, setMelding] = useState("");

  const foutTekst = (data: { fout?: string; error?: string }) =>
    data.fout ? t(`fouten.${data.fout}`) : data.error || t("fouten.mislukt");

  const laadLijst = useCallback(async () => {
    const res = await fetch("/api/gastgids");
    const data = await res.json().catch(() => ({}));
    setLijst(data.gidsen || []);
  }, []);

  useEffect(() => { laadLijst(); }, [laadLijst]);

  function nieuw() {
    setInvoer(LEGE_INVOER);
    setFout("");
    setScherm({ soort: "formulier" });
  }

  async function openGids(id: string) {
    setFout("");
    setMelding("");
    const res = await fetch(`/api/gastgids/${id}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setFout(foutTekst(data));
    setOpen(data);
    setScherm({ soort: "gids" });
  }

  async function genereer() {
    setBezig(true);
    setFout("");
    try {
      const id = scherm.soort === "formulier" ? scherm.id : undefined;
      const res = await fetch("/api/gastgids", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoer, id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setFout(foutTekst(data));
      setOpen(data);
      setMelding(t("klaarMelding"));
      setScherm({ soort: "gids" });
      laadLijst();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setFout(t("fouten.mislukt"));
    } finally {
      setBezig(false);
    }
  }

  async function bewaar() {
    if (!open) return;
    setBezig(true);
    setFout("");
    setMelding("");
    const res = await fetch(`/api/gastgids/${open.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inhoud: open.inhoud }),
    });
    const data = await res.json().catch(() => ({}));
    setBezig(false);
    if (!res.ok) return setFout(foutTekst(data));
    setMelding(t("bewaard"));
    laadLijst();
  }

  async function offline() {
    if (!open || !window.confirm(t("offlineVraag"))) return;
    const res = await fetch(`/api/gastgids/${open.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gearchiveerd: true }),
    });
    if (!res.ok) return setFout(t("fouten.mislukt"));
    setOpen(null);
    setScherm({ soort: "lijst" });
    laadLijst();
  }

  const zetVast = (k: keyof GidsInvoer["vast"], w: string) => setInvoer((i) => ({ ...i, vast: { ...i.vast, [k]: w } }));
  const zetLinks = (links: GidsLink[]) => setInvoer((i) => ({ ...i, links }));
  const zetNotitie = (k: Sectie, w: string) => setInvoer((i) => ({ ...i, notities: { ...i.notities, [k]: w } }));
  const wisselTaal = (taal: GidsTaal) =>
    setInvoer((i) => ({ ...i, talen: i.talen.includes(taal) ? i.talen.filter((x) => x !== taal) : GIDS_TALEN.filter((x) => x === taal || i.talen.includes(x)) }));

  const formulierKlaar = invoer.woningNaam.trim() && invoer.talen.length > 0 && SECTIES.some((s) => invoer.notities[s]?.trim());

  // Bewerken van een geopende gids (zonder AI)
  const zetOpenVast = (k: keyof GidsInvoer["vast"], w: string) =>
    setOpen((o) => (o ? { ...o, inhoud: { ...o.inhoud, invoer: { ...o.inhoud.invoer, vast: { ...o.inhoud.invoer.vast, [k]: w } } } } : o));
  const zetOpenLinks = (links: GidsLink[]) =>
    setOpen((o) => (o ? { ...o, inhoud: { ...o.inhoud, invoer: { ...o.inhoud.invoer, links } } } : o));
  const zetOpenTekst = (taal: GidsTaal, sleutel: "welkom" | Sectie, w: string) =>
    setOpen((o) => {
      if (!o) return o;
      const huidig = o.inhoud.teksten[taal];
      if (!huidig) return o;
      const nieuw = sleutel === "welkom"
        ? { ...huidig, welkom: w }
        : { ...huidig, secties: huidig.secties.map((s) => (s.sleutel === sleutel ? { ...s, tekst: w } : s)) };
      return { ...o, inhoud: { ...o.inhoud, teksten: { ...o.inhoud.teksten, [taal]: nieuw } } };
    });

  return (
    <div className="min-h-screen bg-background py-10 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <Link href="/dashboard#diensten" className="text-sm text-accent hover:underline">{tl("terug")}</Link>
        <div className="space-y-2">
          <span className="inline-block text-xs font-semibold bg-accent/10 text-accent px-3 py-1 rounded-full">{tl("nieuwVoorLeden")}</span>
          <h1 className="font-display text-3xl text-primary flex items-center gap-3">
            {t("titel")}
            <span className="text-xs font-body font-semibold uppercase tracking-wide bg-warning/15 text-warning border border-warning/30 px-2 py-0.5 rounded-full">{t("beta")}</span>
          </h1>
          <p className="text-text-secondary">{t("intro")}</p>
          <p className="text-sm text-primary bg-warning/10 border border-warning/20 rounded-xl px-4 py-3">{t("betaTekst")}</p>
        </div>

        {fout && <p className="text-danger text-sm" role="alert">{fout}</p>}
        {melding && <p className="text-success text-sm font-semibold" role="status">{melding}</p>}

        {scherm.soort === "lijst" && (
          <div className="space-y-4">
            {lijst && lijst.length > 0 && (
              <div className="card divide-y divide-border">
                {lijst.map((g) => (
                  <div key={g.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-primary truncate">{g.woning_naam}</p>
                      <p className="text-xs text-text-secondary">{t("bijgewerkt", { datum: new Date(g.bijgewerkt_op).toLocaleDateString("nl-NL") })}</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <a href={g.url} target="_blank" rel="noopener" className="btn-secondary text-xs py-1.5 px-3">{t("bekijk")}</a>
                      <button onClick={() => openGids(g.id)} className="btn-primary text-xs py-1.5 px-3">{t("beheer")}</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {lijst && lijst.length === 0 && <p className="text-sm text-text-secondary">{t("nogGeen")}</p>}
            <button onClick={nieuw} className="btn-primary w-full">{t("nieuweGids")}</button>
          </div>
        )}

        {scherm.soort === "formulier" && (
          <div className="card p-5 md:p-6 space-y-5">
            <div className="space-y-1.5">
              <label htmlFor="woningNaam" className="text-sm font-semibold text-primary">{t("velden.woningNaam")}</label>
              <input id="woningNaam" value={invoer.woningNaam} maxLength={80} onChange={(e) => setInvoer({ ...invoer, woningNaam: e.target.value })} className="input" placeholder={t("plaatshouders.woningNaam")} />
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-primary">{t("talenLabel")}</p>
              <div className="flex flex-wrap gap-2">
                {GIDS_TALEN.map((taal) => (
                  <button
                    key={taal}
                    type="button"
                    onClick={() => wisselTaal(taal)}
                    aria-pressed={invoer.talen.includes(taal)}
                    className={`px-4 py-2 rounded-xl border text-sm font-medium ${invoer.talen.includes(taal) ? "border-accent bg-accent/10 text-accent" : "border-border text-text-secondary"}`}
                  >
                    {invoer.talen.includes(taal) ? "✓ " : ""}{TAAL_NAMEN[taal]}
                  </button>
                ))}
              </div>
            </div>

            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-primary mb-1">{t("vastKop")}</legend>
              <p className="text-xs text-text-secondary">{t("vastHulp")}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {VAST_VELDEN.map((v) => (
                  <div key={v.sleutel} className={`space-y-1 ${v.sleutel === "adres" ? "sm:col-span-2" : ""}`}>
                    <label htmlFor={v.sleutel} className="text-xs font-semibold text-text-secondary">{t(`velden.${v.sleutel}`)}</label>
                    <input id={v.sleutel} type={v.type || "text"} value={invoer.vast[v.sleutel]} maxLength={KORT_MAX} onChange={(e) => zetVast(v.sleutel, e.target.value)} className="input" />
                  </div>
                ))}
              </div>
            </fieldset>

            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-primary mb-1">{t("notitiesKop")}</legend>
              <p className="text-xs text-text-secondary">{t("notitiesHulp")}</p>
              {SECTIES.map((s) => (
                <div key={s} className="space-y-1">
                  <label htmlFor={`n-${s}`} className="text-xs font-semibold text-text-secondary">{t(`secties.${s}`)}</label>
                  <textarea id={`n-${s}`} rows={3} maxLength={NOTITIE_MAX} value={invoer.notities[s] || ""} onChange={(e) => zetNotitie(s, e.target.value)} placeholder={t(`plaatshouders.${s}`)} className="input" />
                </div>
              ))}
            </fieldset>

            <LinksBewerker links={invoer.links || []} onChange={zetLinks} idVoorvoegsel="n-link" />

            <p className="text-xs text-text-secondary">{t("privacy")}</p>
            <div className="flex gap-3">
              <button onClick={() => setScherm(open ? { soort: "gids" } : { soort: "lijst" })} className="btn-secondary">{t("annuleer")}</button>
              <button onClick={genereer} disabled={!formulierKlaar || bezig} className={`btn-primary flex-1 ${!formulierKlaar || bezig ? "opacity-40 cursor-not-allowed" : ""}`}>
                {bezig ? t("bezig") : scherm.id ? t("opnieuwSchrijven") : t("maakGids")}
              </button>
            </div>
          </div>
        )}

        {scherm.soort === "gids" && open && (
          <div className="space-y-5">
            <div className="card p-5 md:p-6 space-y-4 border-accent/40">
              <h2 className="font-display text-xl text-primary">{open.inhoud.invoer.woningNaam}</h2>
              <div className="flex flex-col sm:flex-row gap-5 items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/gastgids/qr?slug=${open.slug}`} alt={t("qrAlt")} width={144} height={144} className="w-36 h-36 rounded-lg border border-border bg-white" />
                <div className="space-y-2 w-full min-w-0">
                  <p className="text-xs text-text-secondary">{t("deelLink")}</p>
                  <p className="text-sm font-mono text-primary break-all">{open.url}</p>
                  <div className="flex flex-wrap gap-2">
                    <a href={open.url} target="_blank" rel="noopener" className="btn-primary text-xs py-2 px-3">{t("openGids")}</a>
                    <button onClick={() => navigator.clipboard.writeText(open.url).then(() => setMelding(t("linkGekopieerd")))} className="btn-secondary text-xs py-2 px-3">{t("kopieerLink")}</button>
                    <a href={`/api/gastgids/qr?slug=${open.slug}&formaat=png`} className="btn-secondary text-xs py-2 px-3">{t("downloadQr")}</a>
                  </div>
                  <p className="text-xs text-text-secondary">{t("qrUitleg")}</p>
                </div>
              </div>
            </div>

            <div className="card p-5 md:p-6 space-y-4">
              <h2 className="font-display text-lg text-primary">{t("bewerkKop")}</h2>
              <p className="text-xs text-text-secondary">{t("bewerkHulp")}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {VAST_VELDEN.map((v) => (
                  <div key={v.sleutel} className={`space-y-1 ${v.sleutel === "adres" ? "sm:col-span-2" : ""}`}>
                    <label htmlFor={`o-${v.sleutel}`} className="text-xs font-semibold text-text-secondary">{t(`velden.${v.sleutel}`)}</label>
                    <input id={`o-${v.sleutel}`} type={v.type || "text"} value={open.inhoud.invoer.vast[v.sleutel]} maxLength={KORT_MAX} onChange={(e) => zetOpenVast(v.sleutel, e.target.value)} className="input" />
                  </div>
                ))}
              </div>
              <LinksBewerker links={open.inhoud.invoer.links || []} onChange={zetOpenLinks} idVoorvoegsel="o-link" />
              {open.inhoud.invoer.talen.map((taal) => {
                const tk = open.inhoud.teksten[taal];
                if (!tk) return null;
                return (
                  <details key={taal} className="rounded-xl border border-border p-4" open={taal === open.inhoud.invoer.talen[0]}>
                    <summary className="text-sm font-semibold text-primary cursor-pointer">{TAAL_NAMEN[taal]}</summary>
                    <div className="space-y-3 mt-3">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-text-secondary">{GIDS_TITELS[taal].welkomKop}</label>
                        <textarea rows={3} value={tk.welkom} onChange={(e) => zetOpenTekst(taal, "welkom", e.target.value)} className="input" />
                      </div>
                      {tk.secties.map((s) => (
                        <div key={s.sleutel} className="space-y-1">
                          <label className="text-xs font-semibold text-text-secondary">{GIDS_TITELS[taal][s.sleutel]}</label>
                          <textarea rows={5} value={s.tekst} onChange={(e) => zetOpenTekst(taal, s.sleutel, e.target.value)} className="input" />
                        </div>
                      ))}
                    </div>
                  </details>
                );
              })}
              <button onClick={bewaar} disabled={bezig} className={`btn-primary w-full ${bezig ? "opacity-40" : ""}`}>{bezig ? t("bewaren") : t("bewaar")}</button>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-between">
              <button onClick={() => { setInvoer(open.inhoud.invoer); setMelding(""); setScherm({ soort: "formulier", id: open.id }); }} className="btn-secondary text-sm">{t("notitiesAanpassen")}</button>
              <button onClick={() => { setScherm({ soort: "lijst" }); setMelding(""); }} className="text-sm text-accent hover:underline">{t("naarLijst")}</button>
              <button onClick={offline} className="text-sm text-danger hover:underline">{t("offline")}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
