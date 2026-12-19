"use client";

import { useEffect, useState } from "react";
import { BoniAvatar } from "@/components/BoniAvatar";
import { ScreenshotInvoer } from "@/components/ScreenshotInvoer";
import { useTranslations } from "next-intl";
import { KANALEN, TOOLS_CONFIG } from "@/lib/tools-config";

// Ledenportaal. Toegang = ingelogd met de e-mailcode + lid in community_leden (zie /api/community/verifieer).
// Niet ingelogd? Dan stuurt de middleware je eerst naar /login en daarna terug.

type Fase = "laden" | "tools" | "geen_lid" | "uitgezet" | "fout";
type HpInvoer = "url" | "handmatig";

// woning: vanuit "Mijn woningen" op het dashboard, zodat de foto's als stap bij die woning komen te staan.
// url: de Airbnb-link van die woning, zodat de foto's meteen opgehaald kunnen worden.
const fotoStartUrl = (token: string, email: string, woning?: string | null, url?: string | null) =>
  `/photo-optimizer/starten?community_token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}${woning ? `&woning=${encodeURIComponent(woning)}` : ""}${url ? `&url=${encodeURIComponent(url)}` : ""}`;

export default function CommunityPage() {
  const tl = useTranslations("ledenTools");
  const tr = useTranslations("reviewAntwoord");
  const tg = useTranslations("gastgids");
  const tp = useTranslations("prijsplan");
  const td = useTranslations("diensten");
  const nieuweTools = [
    TOOLS_CONFIG.ledenTools.reviewAntwoord && { href: "/leden/review-antwoord", titel: tr("titel"), tekst: tr("kaartTekst") },
    TOOLS_CONFIG.ledenTools.gastgids && { href: "/leden/gastgids", titel: tg("titel"), tekst: tg("kaartTekst") },
    TOOLS_CONFIG.ledenTools.prijsplan && { href: "/prijscalculator", titel: tp("titel"), tekst: tp("kaartTekst") },
    TOOLS_CONFIG.ledenTools.kalender && { href: "/leden/kalender", titel: td("kalender.titel"), tekst: td("kalender.tekst") },
  ].filter(Boolean) as { href: string; titel: string; tekst: string }[];
  const [fase, setFase] = useState<Fase>("laden");
  const [toonHpForm, setToonHpForm] = useState(false);
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [tag, setTag] = useState("");
  const [laden, setLaden] = useState(false);
  const [fout, setFout] = useState<string | null>(null);

  // HP form state
  const [hpInvoer, setHpInvoer] = useState<HpInvoer>(TOOLS_CONFIG.invoer.scrapen ? "url" : "handmatig");
  const [airbnbUrl, setAirbnbUrl] = useState("");
  const [kanaal, setKanaal] = useState("airbnb");
  const [reviews, setReviews] = useState("");
  const [listingNaam, setListingNaam] = useState("");
  const [voornaam, setVoornaam] = useState("");
  const [taal, setTaal] = useState("nl");
  const [hpLaden, setHpLaden] = useState(false);
  const [hpFout, setHpFout] = useState<string | null>(null);
  // Vanuit "Mijn woning" op het dashboard: woning en tool zitten in de link
  const [woningId, setWoningId] = useState<string | null>(null);
  const [fairUse, setFairUse] = useState<{ tekst: string; verder: string } | null>(null);
  // Vanuit de tegels "Alle diensten" op het dashboard: ?tool=lo|foto start meteen, ?tool=hp toont alleen het HP-formulier
  const [direct, setDirect] = useState<"lo" | "foto" | null>(null);
  const [alleenHp, setAlleenHp] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("woning")) setWoningId(q.get("woning"));
    const tool = q.get("tool");
    if (tool === "lo" || tool === "foto") setDirect(tool);
    if (tool === "hp") {
      setToonHpForm(true);
      setAlleenHp(true);
      if (q.get("naam")) setListingNaam(q.get("naam")!);
      const k = q.get("kanaal");
      const u = q.get("url") || "";
      if (k && k !== "airbnb") { setHpInvoer("handmatig"); setKanaal(k); }
      else if (u.includes("airbnb.") && TOOLS_CONFIG.invoer.scrapen) setAirbnbUrl(u);
    }
    const controleer = async () => {
      try {
        const res = await fetch("/api/community/verifieer", { cache: "no-store" });
        if (res.status === 401) {
          window.location.href = `/login?next=${encodeURIComponent("/community" + window.location.search)}`;
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setEmail(data.email || "");
        if (data.ok) {
          setToken(data.token);
          setTag(data.tag || "");
          setFase("tools");
          if (tool === "lo") startLO(true);
          if (tool === "foto") {
            navigator.sendBeacon?.("/api/gebruik", new Blob([JSON.stringify({ tool: "foto-optimizer", woning_id: q.get("woning") })], { type: "application/json" }));
            window.location.replace(fotoStartUrl(data.token, data.email || "", q.get("woning"), q.get("url")));
          }
        } else {
          setFase(data.status === "uitgezet" || data.status === "verlopen" ? "uitgezet" : "geen_lid");
        }
      } catch {
        setFase("fout");
      }
    };
    controleer();
    // Eén keer bij het laden; startLO hoeft niet opnieuw te draaien als die functie verandert.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // vervang=true: vanuit een dashboardtegel. Dan komt "terug" uit bij het dashboard en start er niet opnieuw een sessie.
  const startLO = async (vervang = false) => {
    setLaden(true);
    try {
      const res = await fetch("/api/community/start-lo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ woning_id: woningId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const verder = `/analyseer/${data.sessieId}`;
      if (data.fairUse) { setFairUse({ tekst: data.fairUse, verder }); setLaden(false); setDirect(null); return; }
      if (vervang) window.location.replace(verder);
      else window.location.href = verder;
    } catch {
      setFout("Kon Listing Optimizer niet starten. Probeer opnieuw.");
      setLaden(false);
      setDirect(null);
    }
  };

  const urlGeldig = airbnbUrl.includes("airbnb.");
  const hpKlaar = hpInvoer === "url" ? urlGeldig : reviews.trim().length > 20;

  const startHP = async () => {
    if (!hpKlaar) return;
    setHpLaden(true);
    setHpFout(null);
    try {
      const res = await fetch("/api/community/start-hp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          invoer: hpInvoer,
          kanaal: hpInvoer === "handmatig" ? kanaal : "airbnb",
          airbnb_url: hpInvoer === "url" ? airbnbUrl.trim() : null,
          listing_naam: listingNaam.trim() || null,
          voornaam: voornaam.trim() || null,
          taal,
          woning_id: woningId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      let url = `/host-performance/rapport-genereren/${data.abonnementId}?stripe_sid=${encodeURIComponent(data.token)}`;
      if (hpInvoer === "handmatig") {
        // Alleen tijdelijk in deze browser; de rapportpagina stuurt het mee en wist het daarna.
        sessionStorage.setItem(`hb-reviews-${data.abonnementId}`, reviews.trim());
        url += "&invoer=handmatig";
      }
      if (data.fairUse) { setFairUse({ tekst: data.fairUse, verder: url }); setHpLaden(false); return; }
      window.location.href = url;
    } catch (err: any) {
      setHpFout(err?.message || "Er ging iets mis. Probeer opnieuw.");
      setHpLaden(false);
    }
  };

  if (fase === "laden" || (fase === "tools" && direct)) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" />
        {direct && (
          <p className="text-text-secondary text-sm">
            {direct === "lo" ? "Listing Optimizer starten..." : "Photo Optimizer openen..."}
          </p>
        )}
      </div>
    );
  }

  if (fase === "geen_lid" || fase === "uitgezet" || fase === "fout") {
    const tekst = {
      geen_lid: `Je bent ingelogd als ${email}, maar dit adres staat bij ons niet als lid van de Superhost Community. Ben je lid met een ander e-mailadres? Log dan in met dat adres.`,
      uitgezet: `Je bent ingelogd als ${email}. Je lidmaatschap is op dit moment niet actief (opgezegd, gepauzeerd of verlopen), dus de gratis tools staan uit. Klopt dat niet? Laat het ons weten, dan kijken we het na.`,
      fout: "Het controleren van je lidmaatschap lukte niet. Probeer het over een minuut opnieuw.",
    }[fase];
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="max-w-md w-full card p-6 space-y-4 text-center">
          <BoniAvatar size={80} className="mx-auto" />
          <h1 className="font-display text-2xl text-primary">Leden Portal</h1>
          <p className="text-text-secondary text-sm">{tekst}</p>
          <div className="flex flex-col gap-2">
            {fase === "fout" ? (
              <button onClick={() => window.location.reload()} className="btn-primary">Opnieuw proberen</button>
            ) : TOOLS_CONFIG.leden.lidWordenUrl ? (
              <a href={fase === "uitgezet" ? TOOLS_CONFIG.leden.afrekenUrl : TOOLS_CONFIG.leden.lidWordenUrl} className="btn-primary">
                {fase === "uitgezet" ? "Word weer lid →" : "Word lid van de Superhost Community →"}
              </a>
            ) : (
              <a href="/" className="btn-primary">Bekijk de tools →</a>
            )}
            <a href="/dashboard" className="text-sm text-accent hover:underline">Naar mijn dashboard</a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <BoniAvatar size={80} className="mx-auto mb-4" />
          <h1 className="font-display text-3xl text-primary mb-1">Welkom terug!</h1>
          <p className="text-text-secondary text-sm">{email}</p>
          {tag && (
            <span className="inline-block mt-2 text-xs font-semibold bg-accent/10 text-accent px-3 py-1 rounded-full">
              {tag}
            </span>
          )}
          <p className="text-success font-semibold mt-3">Je bent lid: alle tools zijn gratis voor je</p>
        </div>

        {fout && (
          <div className="mb-4 bg-danger/10 border border-danger/20 rounded-xl p-3 text-danger text-sm">
            {fout}
          </div>
        )}

        {fairUse && (
          <div className="mb-4 bg-warning/10 border border-warning/20 rounded-xl p-4 text-sm text-primary space-y-2">
            <p>{fairUse.tekst}</p>
            <a href={fairUse.verder} className="btn-secondary text-xs inline-block">Toch starten →</a>
          </div>
        )}

        <div className="grid gap-4">
          {/* Listing Optimizer */}
          {!alleenHp && (
          <div className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl text-primary">Listing Optimizer</h2>
              <p className="text-text-secondary text-sm mt-1">AI-analyse van je advertentie met verbeterpunten en een score. Werkt voor elk kanaal: je vult zelf in, plakt tekst of uploadt screenshots.</p>
            </div>
            <button
              onClick={() => startLO()}
              disabled={laden}
              className={`btn-primary shrink-0 ${laden ? "opacity-40 cursor-not-allowed" : ""}`}
            >
              {laden ? "Starten..." : "Starten →"}
            </button>
          </div>
          )}

          {/* Host Performance Audit */}
          <div className="card p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl text-primary">Host Performance Audit</h2>
                <p className="text-text-secondary text-sm mt-1">Review-analyse van je woning: complimenten, klachten en verbeterpunten.</p>
              </div>
              {!toonHpForm && (
                <button onClick={() => setToonHpForm(true)} className="btn-primary shrink-0">
                  Aanmelden →
                </button>
              )}
            </div>

            {toonHpForm && (
              <div className="space-y-3 border-t border-border pt-4">
                {TOOLS_CONFIG.invoer.scrapen && TOOLS_CONFIG.invoer.zelfInvullen && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {([
                      { waarde: "url", label: "Met mijn Airbnb-link", uitleg: "Boni haalt de reviews zelf op" },
                      { waarde: "handmatig", label: "Reviews zelf aanleveren", uitleg: "Plakken of screenshots, elk kanaal" },
                    ] as const).map((optie) => (
                      <button
                        key={optie.waarde}
                        type="button"
                        onClick={() => setHpInvoer(optie.waarde)}
                        className={`text-left px-4 py-3 rounded-xl border text-sm transition-colors ${hpInvoer === optie.waarde ? "border-accent bg-accent/10" : "border-border hover:border-accent/50"}`}
                      >
                        <span className="block font-semibold text-primary">{optie.label}</span>
                        <span className="block text-xs text-text-secondary">{optie.uitleg}</span>
                      </button>
                    ))}
                  </div>
                )}

                {hpInvoer === "url" ? (
                  <input
                    type="url"
                    value={airbnbUrl}
                    onChange={(e) => setAirbnbUrl(e.target.value)}
                    placeholder="Airbnb URL (verplicht)"
                    className={`input ${airbnbUrl && !urlGeldig ? "border-danger" : ""}`}
                  />
                ) : (
                  <>
                    <select value={kanaal} onChange={(e) => setKanaal(e.target.value)} className="input">
                      {KANALEN.map((k) => (
                        <option key={k.waarde} value={k.waarde}>{k.label}</option>
                      ))}
                    </select>
                    <textarea
                      value={reviews}
                      onChange={(e) => setReviews(e.target.value)}
                      rows={8}
                      placeholder="Plak hier je reviews (hoe meer, hoe beter). Namen van gasten mag je weglaten."
                      className="input"
                    />
                    <ScreenshotInvoer
                      soort="reviews"
                      onTekst={(tekst) => setReviews((oud) => (oud.trim() ? `${oud.trim()}\n\n${tekst}` : tekst))}
                    />
                  </>
                )}

                <input
                  type="text"
                  value={listingNaam}
                  onChange={(e) => setListingNaam(e.target.value)}
                  placeholder="Naam van de woning (optioneel)"
                  className="input"
                />
                <input
                  type="text"
                  value={voornaam}
                  onChange={(e) => setVoornaam(e.target.value)}
                  placeholder="Jouw voornaam (optioneel)"
                  className="input"
                />
                <div className="flex gap-3">
                  {[{ waarde: "nl", label: "🇳🇱 Nederlands" }, { waarde: "en", label: "🇬🇧 English" }].map((optie) => (
                    <label key={optie.waarde} className={`flex items-center gap-2 px-4 py-2 rounded-xl border cursor-pointer text-sm font-medium transition-colors ${taal === optie.waarde ? "border-accent bg-accent/10 text-accent" : "border-border text-text-secondary hover:border-accent/50"}`}>
                      <input type="radio" name="taal" value={optie.waarde} checked={taal === optie.waarde} onChange={() => setTaal(optie.waarde)} className="sr-only" />
                      {optie.label}
                    </label>
                  ))}
                </div>
                {hpFout && (
                  <p className="text-danger text-sm">{hpFout}</p>
                )}
                <button
                  onClick={startHP}
                  disabled={!hpKlaar || hpLaden}
                  className={`btn-primary w-full ${!hpKlaar || hpLaden ? "opacity-40 cursor-not-allowed" : ""}`}
                >
                  {hpLaden ? "Rapport genereren..." : "Rapport genereren →"}
                </button>
              </div>
            )}
          </div>

          {/* Foto Optimizer */}
          {!alleenHp && (
          <div className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl text-primary">Photo Optimizer</h2>
              <p className="text-text-secondary text-sm mt-1">AI verbetert licht, scherpte en kleur van je advertentiefoto&apos;s, zonder iets toe te voegen wat er niet is.</p>
            </div>
            <a
              href={fotoStartUrl(token, email, woningId)}
              onClick={() => {
                // Gebruik vastleggen (meten + fair use); blokkeert het starten niet
                navigator.sendBeacon?.("/api/gebruik", new Blob([JSON.stringify({ tool: "foto-optimizer", woning_id: woningId })], { type: "application/json" }));
              }}
              className="btn-primary shrink-0 text-center"
            >
              Starten →
            </a>
          </div>
          )}
        </div>

        {alleenHp && (
          <p className="mt-6 text-center">
            <a href="/dashboard#diensten" className="text-sm text-accent hover:underline">Alle ledentools bekijken →</a>
          </p>
        )}

        {/* Stap 3: nieuwe ledentools, elk achter een eigen vlag */}
        {!alleenHp && nieuweTools.length > 0 && (
          <div className="mt-8 space-y-4">
            <h2 className="font-display text-2xl text-primary">{tl("kopNieuw")}</h2>
            <div className="grid gap-4">
              {nieuweTools.map((tool) => (
                <div key={tool.href} className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display text-xl text-primary">{tool.titel}</h3>
                    <p className="text-text-secondary text-sm mt-1">{tool.tekst}</p>
                  </div>
                  <a href={tool.href} className="btn-primary shrink-0 text-center">{tl("openen")}</a>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
