"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { BoniAvatar } from "@/components/BoniAvatar";
import { createClient } from "@/lib/supabase/client";
import { berekenPrijs, FOTO_MAX } from "@/lib/foto-optimizer/pricing";
import { AlleenLeden } from "@/components/AlleenLeden";
import { losseAankopenAan } from "@/lib/verkoop";
import { useIngelogdEmail } from "@/lib/useIngelogdEmail";
import { TOOLS_CONFIG } from "@/lib/tools-config";

const FOTOS_PER_MAAND = TOOLS_CONFIG.fotoOptimizer.fotosPerLidPerMaand;
const CONTACT_EMAIL = TOOLS_CONFIG.fotoOptimizer.contactEmail;

/** Fout van de server bij de maandgrens: tonen zonder "Er ging iets mis". */
function limietFout(body: { error?: string }): Error {
  const e = new Error(body.error || "Maandgrens bereikt");
  e.name = "limiet";
  return e;
}

/** Tekst met het contactadres als klikbare mailto-link. */
function MetMailLink({ tekst }: { tekst: string }) {
  const [voor, ...rest] = tekst.split(CONTACT_EMAIL);
  if (!rest.length) return <>{tekst}</>;
  return (
    <>
      {voor}
      <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Meer foto's bewerken met de Photo Optimizer")}`} className="underline font-semibold">{CONTACT_EMAIL}</a>
      {rest.join(CONTACT_EMAIL)}
    </>
  );
}

const TOEGESTANE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_MB = 20;
const MAX_BYTES = MAX_MB * 1024 * 1024;

// Plan A: foto's van de Airbnb-advertentie (alleen leden). Plan B: zelf uploaden.
const AIRBNB_MAX = 40;
interface AirbnbFotoItem { url: string; breedte: number | null; bijschrift: string | null; klein: string }

interface FotoItem {
  id: string;
  bestand: File;
  preview: string;
  fout: string | null;
}

// Alleen voor leden: zonder ledentoken geen (betaalde) start meer.
function FotoToegang() {
  const searchParams = useSearchParams();
  if (!losseAankopenAan() && !searchParams.get("community_token")) return <AlleenLeden tool="De Foto Optimizer" />;
  return <FotoOptimizerInhoud />;
}

function FotoOptimizerInhoud() {
  const searchParams = useSearchParams();
  const communityToken = searchParams.get("community_token") || "";
  const communityEmail = searchParams.get("email") || "";
  const woningId = searchParams.get("woning") || undefined;
  const kanViaLink = !!communityToken;
  const [modus, setModus] = useState<"link" | "upload">(kanViaLink ? "link" : "upload");
  const [link, setLink] = useState(searchParams.get("url") || "");
  const [ophalen, setOphalen] = useState(false);
  const [linkFout, setLinkFout] = useState<string | null>(null);
  const [airbnbFotos, setAirbnbFotos] = useState<AirbnbFotoItem[]>([]);
  const [gekozen, setGekozen] = useState<Set<string>>(new Set());

  const [naam, setNaam] = useState("");
  const [email, setEmail] = useState(communityEmail);
  const ingelogdEmail = useIngelogdEmail();
  useEffect(() => { if (ingelogdEmail) setEmail(ingelogdEmail); }, [ingelogdEmail]);
  const [fotos, setFotos] = useState<FotoItem[]>([]);
  const [uploaden, setUploaden] = useState(false);
  const [voortgang, setVoortgang] = useState(0);
  const [fout, setFout] = useState<string | null>(null);
  const [sleepActief, setSleepActief] = useState(false);
  const invoerRef = useRef<HTMLInputElement>(null);
  // Maandgrens voor leden: hoeveel foto's er deze maand nog bewerkt kunnen worden.
  const [tegoed, setTegoed] = useState<{ max: number; gebruikt: number; over: number } | null>(null);
  const haalTegoed = useCallback(async () => {
    if (!communityToken) return;
    try {
      const res = await fetch("/api/foto-optimizer/tegoed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ community_token: communityToken }),
      });
      if (res.ok) setTegoed(await res.json());
    } catch { /* de server controleert de grens hoe dan ook */ }
  }, [communityToken]);
  useEffect(() => { haalTegoed(); }, [haalTegoed]);

  const geldigeFotos = fotos.filter(f => !f.fout);
  const ongeldige = fotos.filter(f => f.fout);
  const viaLink = modus === "link";
  // Aantal foto's dat bewerkt wordt: aangevinkte Airbnb-foto's of geüploade foto's
  const aantal = viaLink ? gekozen.size : geldigeFotos.length;
  const prijs = aantal > 0 ? berekenPrijs(aantal) : null;
  // Leden (via de community-link) betalen niets: de normale prijs wordt doorgestreept.
  const gratis = !!communityToken;
  const euro = (n: number) => `€${n.toFixed(2).replace(".", ",")}`;
  const teVeel = viaLink ? gekozen.size > AIRBNB_MAX : geldigeFotos.length > FOTO_MAX;
  const boveGrens = !!tegoed && aantal > tegoed.over;
  const formulierGeldig =
    naam.trim().length >= 2 &&
    email.includes("@") &&
    aantal >= 1 &&
    !teVeel &&
    !boveGrens &&
    !uploaden;

  const haalOp = async () => {
    if (!link.trim()) return;
    setOphalen(true);
    setLinkFout(null);
    try {
      const res = await fetch("/api/foto-optimizer/airbnb", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ link: link.trim(), community_token: communityToken }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Ophalen mislukt");
      setAirbnbFotos(data.fotos || []);
      setGekozen(new Set());
      // Naam van de woning: de titel van de advertentie, aan te passen.
      if (data.titel) setNaam(String(data.titel).slice(0, 100));
    } catch (err) {
      setAirbnbFotos([]);
      setLinkFout(err instanceof Error ? err.message : "Ophalen mislukt");
    }
    setOphalen(false);
  };

  const wissel = (url: string) => {
    setGekozen(prev => {
      const n = new Set(prev);
      if (n.has(url)) n.delete(url);
      else if (n.size < AIRBNB_MAX) n.add(url);
      return n;
    });
  };

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => fotos.forEach(f => URL.revokeObjectURL(f.preview));
  }, []);

  const voegToe = useCallback((bestanden: File[]) => {
    const items: FotoItem[] = bestanden.map(b => ({
      id: crypto.randomUUID(),
      bestand: b,
      preview: URL.createObjectURL(b),
      fout: !TOEGESTANE_TYPES.includes(b.type)
        ? "Ongeldig type — gebruik JPEG, PNG of WEBP"
        : b.size > MAX_BYTES
          ? `Te groot — max ${MAX_MB} MB`
          : null,
    }));
    setFotos(prev => [...prev, ...items]);
  }, []);

  const verwijder = (id: string) => {
    setFotos(prev => {
      const item = prev.find(f => f.id === id);
      if (item) URL.revokeObjectURL(item.preview);
      return prev.filter(f => f.id !== id);
    });
  };

  const betaal = async () => {
    if (!formulierGeldig) return;
    setUploaden(true);
    setVoortgang(0);
    setFout(null);

    try {
      if (viaLink) {
        // Plan A: de server haalt de gekozen foto's bij Airbnb op en zet ze in de opslag.
        setVoortgang(30);
        const keuze = airbnbFotos.filter(f => gekozen.has(f.url)).map(f => ({ url: f.url, breedte: f.breedte }));
        const startRes = await fetch("/api/foto-optimizer/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ naam: naam.trim(), email: email.trim(), airbnbFotos: keuze, community_token: communityToken }),
        });
        if (!startRes.ok) {
          const body = await startRes.json().catch(() => ({}));
          if (body?.limiet) throw limietFout(body);
          throw new Error(`Foto's ophalen bij Airbnb mislukt (${startRes.status}): ${body?.error || "onbekend"}`);
        }
        const { sessieId } = await startRes.json();
        setVoortgang(100);
        const stripeRes = await fetch("/api/foto-optimizer/naar-stripe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessieId, community_token: communityToken, woning_id: woningId }),
        });
        if (!stripeRes.ok) {
          const body = await stripeRes.json().catch(() => ({}));
          if (body?.limiet) throw limietFout(body);
          throw new Error(`Starten mislukt (${stripeRes.status}): ${body?.error || "onbekend"}`);
        }
        const { stripeUrl } = await stripeRes.json();
        window.location.href = stripeUrl;
        return;
      }

      const fotoMeta = geldigeFotos.map((f, i) => ({
        volgnummer: i + 1,
        bestandsnaam: f.bestand.name,
        type: f.bestand.type,
      }));

      // Stap 1: sessie + signed upload URLs aanmaken
      const startRes = await fetch("/api/foto-optimizer/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ naam: naam.trim(), email: email.trim(), fotos: fotoMeta, community_token: communityToken || undefined }),
      });
      if (!startRes.ok) {
        const body = await startRes.json().catch(() => ({}));
        if (body?.limiet) throw limietFout(body);
        throw new Error(`Stap 1 mislukt (${startRes.status}): ${body?.error || "onbekend"}`);
      }
      const { sessieId, uploadTokens } = await startRes.json();

      // Stap 2: foto's uploaden naar Supabase Storage (3 tegelijk)
      const supabase = createClient();
      let klaar = 0;

      for (let i = 0; i < uploadTokens.length; i += 3) {
        const batch = uploadTokens.slice(i, i + 3);
        await Promise.all(
          batch.map(async (t: { volgnummer: number; pad: string; token: string }) => {
            const foto = geldigeFotos[t.volgnummer - 1];
            const { error } = await supabase.storage
              .from("foto-originelen")
              .uploadToSignedUrl(t.pad, t.token, foto.bestand, {
                contentType: foto.bestand.type,
              });
            if (error) throw new Error(`Stap 2 mislukt (foto ${t.volgnummer}): ${error.message}`);
            klaar++;
            setVoortgang(Math.round((klaar / geldigeFotos.length) * 100));
          })
        );
      }

      // Stap 3: Stripe sessie aanmaken (nu foto's veilig zijn opgeslagen)
      const stripeRes = await fetch("/api/foto-optimizer/naar-stripe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessieId, community_token: communityToken || undefined, woning_id: woningId }),
      });
      if (!stripeRes.ok) {
        const body = await stripeRes.json().catch(() => ({}));
        if (body?.limiet) throw limietFout(body);
        throw new Error(`Stap 3 mislukt (${stripeRes.status}): ${body?.error || "onbekend"}`);
      }
      const { stripeUrl } = await stripeRes.json();

      window.location.href = stripeUrl;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Onbekende fout";
      console.error("Foto Optimizer fout:", msg);
      if (err instanceof Error && err.name === "limiet") {
        setFout(msg);
        haalTegoed();
      } else {
        setFout(`Er ging iets mis: ${msg}`);
      }
      setUploaden(false);
    }
  };

  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-2xl mx-auto">

        {/* Header */}
        <div className="text-center mb-8">
          <BoniAvatar size={80} className="mx-auto mb-4" />
          <h1 className="font-display text-3xl md:text-4xl text-primary mb-3">
            Photo Optimizer
          </h1>
          <p className="text-text-secondary max-w-lg mx-auto leading-relaxed">
            {kanViaLink ? "Plak de link van je Airbnb-advertentie of upload je foto's." : "Upload jouw advertentie foto's."} Boni verbetert ze naar 5-sterren kwaliteit.
          </p>
        </div>

        {/* Wat wordt verbeterd */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6 text-center">
          {[
            { icon: "💡", label: "Helderheid" },
            { icon: "🔍", label: "Scherpte" },
            { icon: "⚖️", label: "Witbalans" },
            { icon: "✨", label: "Duidelijkheid" },
          ].map(item => (
            <div key={item.label} className="bg-surface border border-border rounded-xl py-3 px-2">
              <div className="text-xl mb-1">{item.icon}</div>
              <div className="text-xs font-medium text-text-secondary">{item.label}</div>
            </div>
          ))}
        </div>


        <div className="card p-6 md:p-8 space-y-6">

          {/* Naam + email */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-primary mb-1.5">
                {viaLink ? "Naam van je woning" : "Voornaam"} <span className="text-accent">*</span>
              </label>
              <input
                type="text"
                value={naam}
                onChange={e => setNaam(e.target.value)}
                placeholder={viaLink ? "Wordt ingevuld na het ophalen" : "Bijv. Sophie"}
                className="input"
                disabled={uploaden}
                autoFocus={!viaLink}
              />
            </div>
            {ingelogdEmail ? (
              <div className="sm:pt-7 text-sm text-text-secondary">
                Ingelogd als <strong className="text-primary break-all">{ingelogdEmail}</strong>
              </div>
            ) : (
              <div>
                <label className="block text-sm font-semibold text-primary mb-1.5">
                  E-mailadres <span className="text-accent">*</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="jij@voorbeeld.nl"
                  className="input"
                  disabled={uploaden}
                />
              </div>
            )}
          </div>

          {/* Plan A: Airbnb-link */}
          {viaLink && (
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-primary">
                Link van je Airbnb-advertentie <span className="text-accent">*</span>
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  inputMode="url"
                  value={link}
                  onChange={e => setLink(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); haalOp(); } }}
                  placeholder="https://www.airbnb.nl/rooms/..."
                  className="input flex-1"
                  disabled={uploaden || ophalen}
                  autoFocus
                />
                <button
                  onClick={haalOp}
                  disabled={!link.trim() || ophalen || uploaden}
                  className={`btn-secondary shrink-0 ${!link.trim() ? "opacity-40 cursor-not-allowed" : ""}`}
                >
                  {ophalen ? "Ophalen..." : airbnbFotos.length ? "Opnieuw ophalen" : "Foto's ophalen"}
                </button>
              </div>
              {ophalen && <p className="text-xs text-text-secondary">Boni haalt de foto&apos;s van je advertentie op. Dit duurt meestal een paar seconden.</p>}
              {linkFout && <p className="text-sm text-danger">{linkFout}</p>}

              {airbnbFotos.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className={`text-sm ${gekozen.size === 0 ? "text-primary font-semibold" : "text-text-secondary"}`}>
                      {gekozen.size === 0
                        ? `Kies welke foto's Boni moet verbeteren (max ${AIRBNB_MAX})`
                        : `${gekozen.size} van ${airbnbFotos.length} gekozen · max ${AIRBNB_MAX}`}
                    </p>
                    <div className="flex gap-3 text-xs">
                      <button
                        onClick={() => setGekozen(new Set(airbnbFotos.slice(0, AIRBNB_MAX).map(f => f.url)))}
                        disabled={uploaden}
                        className="text-accent font-semibold hover:underline"
                      >
                        {airbnbFotos.length > AIRBNB_MAX ? `Eerste ${AIRBNB_MAX} kiezen` : "Alles kiezen"}
                      </button>
                      {gekozen.size > 0 && (
                        <button onClick={() => setGekozen(new Set())} disabled={uploaden} className="text-text-secondary hover:underline">
                          Niets kiezen
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                    {airbnbFotos.map((f, i) => {
                      const aan = gekozen.has(f.url);
                      const vol = !aan && gekozen.size >= AIRBNB_MAX;
                      return (
                        <button
                          key={f.url}
                          onClick={() => wissel(f.url)}
                          disabled={uploaden || vol}
                          aria-pressed={aan}
                          title={f.bijschrift || `Foto ${i + 1}`}
                          className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all ${
                            aan ? "border-accent ring-2 ring-accent/30" : "border-transparent"
                          } ${vol ? "opacity-40 cursor-not-allowed" : ""}`}
                        >
                          <img src={f.klein} alt={f.bijschrift || ""} className={`w-full h-full object-cover ${aan ? "" : "opacity-80"}`} loading="lazy" />
                          <span
                            className={`absolute top-1 right-1 h-5 w-5 rounded-full border-2 flex items-center justify-center text-[11px] font-bold ${
                              aan ? "bg-accent border-accent text-white" : "bg-white/80 border-white"
                            }`}
                            aria-hidden="true"
                          >
                            {aan ? "✓" : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {gekozen.size >= AIRBNB_MAX && (
                    <p className="text-xs text-warning">Je hebt het maximum van {AIRBNB_MAX} foto&apos;s gekozen.</p>
                  )}
                </div>
              )}

              <button
                onClick={() => { setModus("upload"); setLinkFout(null); }}
                disabled={uploaden}
                className="text-sm text-text-secondary hover:text-primary hover:underline"
              >
                Liever zelf foto&apos;s uploaden? →
              </button>
            </div>
          )}

          {/* Plan B: upload zone */}
          {!viaLink && (
          <div>
            {kanViaLink && (
              <button
                onClick={() => setModus("link")}
                disabled={uploaden}
                className="text-sm text-accent font-semibold hover:underline mb-3"
              >
                ← Foto&apos;s ophalen via je Airbnb-link
              </button>
            )}
            <label className="block text-sm font-semibold text-primary mb-2">
              Foto's <span className="text-accent">*</span>
              <span className="text-text-secondary font-normal ml-2 text-xs">
                max {FOTO_MAX} foto's · max {MAX_MB} MB · JPEG / PNG / WEBP
              </span>
            </label>

            <div
              onDragOver={e => { e.preventDefault(); setSleepActief(true); }}
              onDragLeave={() => setSleepActief(false)}
              onDrop={e => {
                e.preventDefault();
                setSleepActief(false);
                voegToe(Array.from(e.dataTransfer.files));
              }}
              onClick={() => !uploaden && invoerRef.current?.click()}
              className={`
                border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200
                ${uploaden ? "pointer-events-none opacity-50" : "cursor-pointer"}
                ${sleepActief
                  ? "border-accent bg-accent/5 scale-[1.01]"
                  : "border-border hover:border-primary/40 hover:bg-primary/[0.02]"}
              `}
            >
              <input
                ref={invoerRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={e => e.target.files && voegToe(Array.from(e.target.files))}
              />
              <div className="text-4xl mb-2">📷</div>
              <p className="font-semibold text-primary">Sleep foto's hiernaartoe</p>
              <p className="text-text-secondary text-sm mt-1">of klik om te bladeren</p>
            </div>

            {/* Thumbnails */}
            {fotos.length > 0 && (
              <div className="mt-4 grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-2">
                {fotos.map(foto => (
                  <div key={foto.id} className="relative group aspect-square">
                    <img
                      src={foto.preview}
                      alt=""
                      className={`w-full h-full object-cover rounded-lg ${
                        foto.fout ? "opacity-30 grayscale" : ""
                      }`}
                    />
                    {foto.fout && (
                      <div className="absolute inset-0 flex items-end p-1">
                        <span className="w-full text-[9px] text-danger font-bold bg-white/95 rounded px-1 py-0.5 leading-tight text-center">
                          {foto.fout.split(" — ")[0]}
                        </span>
                      </div>
                    )}
                    {!uploaden && (
                      <button
                        onClick={e => { e.stopPropagation(); verwijder(foto.id); }}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-danger text-white rounded-full text-xs font-bold leading-none items-center justify-center hidden group-hover:flex shadow-sm"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}

                {/* Meer toevoegen knop */}
                {!uploaden && geldigeFotos.length < FOTO_MAX && (
                  <button
                    onClick={() => invoerRef.current?.click()}
                    className="aspect-square border-2 border-dashed border-border rounded-lg flex items-center justify-center text-text-secondary hover:border-primary/40 hover:text-primary transition-colors text-2xl"
                  >
                    +
                  </button>
                )}
              </div>
            )}

            {/* Teller + meldingen */}
            <div className="mt-2 space-y-1">
              {geldigeFotos.length > 0 && (
                <p className={`text-xs ${teVeel ? "text-danger font-semibold" : "text-text-secondary"}`}>
                  {geldigeFotos.length} {geldigeFotos.length === 1 ? "foto" : "foto's"} geselecteerd
                  {teVeel && ` — verwijder ${geldigeFotos.length - FOTO_MAX} foto${geldigeFotos.length - FOTO_MAX > 1 ? "'s" : ""}`}
                </p>
              )}
              {ongeldige.length > 0 && (
                <p className="text-xs text-warning">
                  {ongeldige.length} {ongeldige.length === 1 ? "foto" : "foto's"} overgeslagen (ongeldig type of te groot)
                </p>
              )}
            </div>
          </div>
          )}

          {/* Maandgrens voor leden */}
          {tegoed && (boveGrens || tegoed.over === 0 ? (
            <div className="bg-warning/10 border border-warning/30 rounded-xl p-4 text-sm text-primary" data-test="foto-maandgrens">
              <p className="font-semibold mb-1">
                {tegoed.over === 0
                  ? `Je hebt deze maand al ${FOTOS_PER_MAAND} foto's laten bewerken`
                  : `Je kunt deze maand nog ${tegoed.over} foto${tegoed.over === 1 ? "" : "'s"} laten bewerken`}
              </p>
              <p className="text-text-secondary">
                {tegoed.over > 0 && `Je hebt er nu ${aantal} gekozen. `}
                Leden kunnen maximaal {FOTOS_PER_MAAND} foto&apos;s per maand laten bewerken. Wil je meer? Neem contact op met Jan Willem via{" "}
                <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Meer foto's bewerken met de Photo Optimizer")}`} className="text-accent underline font-semibold">{CONTACT_EMAIL}</a>.
              </p>
            </div>
          ) : (
            <p className="text-xs text-text-secondary text-center" data-test="foto-maandtegoed">
              Deze maand nog {tegoed.over} van {FOTOS_PER_MAAND} foto&apos;s
            </p>
          ))}

          {/* Prijsoverzicht */}
          {prijs && !teVeel && (
            <div className="bg-primary/5 rounded-xl p-4 space-y-2">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-primary text-sm">
                  Totaal — {aantal} foto{aantal !== 1 ? "'s" : ""}
                </span>
                {gratis ? (
                  <span className="flex items-baseline gap-2">
                    <s className="text-base text-text-secondary">{euro(prijs.totaal)}</s>
                    <span className="text-2xl font-bold text-success">Gratis</span>
                  </span>
                ) : (
                  <span className="text-2xl font-bold text-primary">{euro(prijs.totaal)}</span>
                )}
              </div>
              <p className="text-xs text-text-secondary">
                {gratis ? "Inbegrepen in je lidmaatschap van de Superhost Community" : `Gem. ${euro(prijs.gemiddeldPerFoto)} per foto`}
              </p>
              {!gratis && prijs.schijfDetails.length > 1 && (
                <div className="border-t border-border/50 pt-2 space-y-0.5">
                  {prijs.schijfDetails.map(s => (
                    <div key={s.label} className="flex justify-between text-xs text-text-secondary">
                      <span>{s.label} ({s.aantal} × €{s.prijs.toFixed(2).replace(".", ",")})</span>
                      <span>€{s.subtotaal.toFixed(2).replace(".", ",")}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Upload voortgang */}
          {uploaden && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="font-semibold text-primary">
                  {voortgang < 100
                    ? viaLink ? "📥 Foto's ophalen bij Airbnb..." : `📤 Foto's uploaden...`
                    : gratis ? "✓ Upload klaar — even geduld..." : "✓ Upload klaar — doorsturen naar betaling..."}
                </span>
                <span className="text-text-secondary">{voortgang}%</span>
              </div>
              <div className="h-2.5 bg-border rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent rounded-full transition-all duration-300"
                  style={{ width: `${voortgang}%` }}
                />
              </div>
              <p className="text-xs text-text-secondary text-center">
                Even geduld — foto's worden veilig opgeslagen
              </p>
            </div>
          )}

          {/* Foutmelding */}
          {fout && (
            <div className="bg-danger/10 border border-danger/20 rounded-xl p-4 text-danger text-sm">
              <MetMailLink tekst={fout} />
            </div>
          )}

          {/* Submit knop */}
          <button
            onClick={betaal}
            disabled={!formulierGeldig}
            className={`btn-primary w-full text-lg py-4 flex items-center justify-center gap-2 ${
              !formulierGeldig ? "opacity-40 cursor-not-allowed" : ""
            }`}
          >
            {uploaden ? (
              <>
                <svg className="animate-spin w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                </svg>
                Bezig...
              </>
            ) : prijs && gratis ? (
              <>
                <s className="opacity-70 font-normal">{euro(prijs.totaal)}</s> Gratis starten →
              </>
            ) : prijs ? (
              `Betaal ${euro(prijs.totaal)} en start →`
            ) : (
              viaLink ? (airbnbFotos.length ? "Kies foto's om te starten" : "Haal eerst je foto's op") : "Voeg foto's toe om te starten"
            )}
          </button>

          <p className="text-xs text-text-secondary text-center">
            {communityToken
              ? "Gratis toegang als community lid · iDEAL niet nodig"
              : "Eenmalige betaling · Geen abonnement · Veilig betalen via Stripe · iDEAL mogelijk"}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function FotoOptimizerPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <FotoToegang />
    </Suspense>
  );
}
