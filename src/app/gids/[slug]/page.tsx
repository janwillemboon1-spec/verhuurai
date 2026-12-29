import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { GIDS_TALEN, GIDS_TITELS, TAAL_NAMEN, normaliseerUrl, type GidsTaal } from "@/lib/gastgids";
import { eigenaarIsLid, publiekeGids, qrSvg } from "@/lib/gastgidsen-db";
import { ledenToolAan } from "@/lib/ledentools";
import { KopieerKnop, PrintKnop } from "./GidsKnoppen";

// Openbare gastgids: voor gasten, zonder inloggen. Alleen te vinden met de link of QR-code.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const gids = ledenToolAan("gastgids") ? await publiekeGids(params.slug) : null;
  const zichtbaar = gids ? await eigenaarIsLid(gids) : false;
  return { title: gids && zichtbaar ? gids.woning_naam : "Gastgids", robots: { index: false, follow: false } };
}

function kiesTaal(beschikbaar: GidsTaal[], gevraagd?: string): GidsTaal {
  if (gevraagd && beschikbaar.includes(gevraagd as GidsTaal)) return gevraagd as GidsTaal;
  const browser = (headers().get("accept-language") || "").toLowerCase();
  for (const deel of browser.split(",")) {
    const code = deel.trim().slice(0, 2) as GidsTaal;
    if (beschikbaar.includes(code)) return code;
  }
  return beschikbaar[0];
}

/** Maakt webadressen in een regel aanklikbaar (alleen http/https). */
function MetLinks({ tekst }: { tekst: string }) {
  const delen = tekst.split(/((?:https?:\/\/|www\.)[^\s<>"]+)/gi);
  return (
    <>
      {delen.map((deel, i) => {
        if (i % 2 === 0) return deel;
        const schoon = deel.replace(/[.,;:!?)\]]+$/, "");
        const rest = deel.slice(schoon.length);
        const url = normaliseerUrl(schoon);
        if (!url) return deel;
        return (
          <span key={i}>
            <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="text-accent font-semibold underline break-all">{schoon}</a>
            {rest}
          </span>
        );
      })}
    </>
  );
}

/** Tekst met regels; regels die met "- " beginnen worden een lijstje. */
function Tekst({ tekst }: { tekst: string }) {
  const blokken: React.ReactNode[] = [];
  let lijst: string[] = [];
  const sluitLijst = () => {
    if (lijst.length) blokken.push(<ul key={`l${blokken.length}`} className="list-disc pl-5 space-y-1">{lijst.map((r, i) => <li key={i}><MetLinks tekst={r} /></li>)}</ul>);
    lijst = [];
  };
  for (const regel of tekst.split("\n")) {
    const r = regel.trim();
    if (/^[-•]\s+/.test(r)) { lijst.push(r.replace(/^[-•]\s+/, "")); continue; }
    sluitLijst();
    if (r) blokken.push(<p key={`p${blokken.length}`}><MetLinks tekst={r} /></p>);
  }
  sluitLijst();
  return <div className="space-y-2 text-[15px] leading-relaxed text-primary/90">{blokken}</div>;
}

export default async function GidsPagina({ params, searchParams }: { params: { slug: string }; searchParams: { taal?: string } }) {
  if (!ledenToolAan("gastgids")) notFound();
  const gids = await publiekeGids(params.slug);
  if (!gids) notFound();

  // Alleen online zolang de host lid is. Gasten zien dan een neutrale melding, zonder woninggegevens.
  if (!(await eigenaarIsLid(gids))) {
    const taalNiet = kiesTaal([...GIDS_TALEN]);
    return (
      <div className="-mt-16 min-h-screen bg-background py-16 px-4">
        <div className="max-w-xl mx-auto card p-6 text-center">
          <p className="text-[15px] text-primary">{GIDS_TITELS[taalNiet].nietBeschikbaar}</p>
        </div>
      </div>
    );
  }

  const { invoer, teksten } = gids.inhoud;
  const talen = GIDS_TALEN.filter((t) => invoer.talen.includes(t) && teksten[t]);
  if (!talen.length) notFound();
  const taal = kiesTaal(talen, searchParams.taal);
  const t = GIDS_TITELS[taal];
  const tekst = teksten[taal]!;
  const v = invoer.vast;
  const links = (invoer.links || [])
    .map((l) => ({ titel: l.titel, url: normaliseerUrl(l.url) }))
    .filter((l): l is { titel: string; url: string } => Boolean(l.titel && l.url));
  const qr = await qrSvg(gids.slug);

  return (
    <div className="-mt-16 min-h-screen bg-background py-8 px-4">
      <div className="max-w-xl mx-auto space-y-4">
        {talen.length > 1 && (
          <div className="flex justify-end gap-1.5 print:hidden">
            {talen.map((code) => (
              <Link
                key={code}
                href={`?taal=${code}`}
                className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${code === taal ? "bg-primary text-white border-primary" : "border-border text-text-secondary"}`}
                aria-current={code === taal ? "true" : undefined}
              >
                {TAAL_NAMEN[code]}
              </Link>
            ))}
          </div>
        )}

        <header className="card p-6 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">{t.welkomKop}</p>
          <h1 className="font-display text-3xl text-primary">{gids.woning_naam}</h1>
          {tekst.welkom && <Tekst tekst={tekst.welkom} />}
          {v.adres && <p className="text-sm text-text-secondary">📍 {v.adres}</p>}
        </header>

        {(v.incheckTijd || v.uitcheckTijd) && (
          <section className="card p-5 grid grid-cols-2 gap-3 text-center">
            {v.incheckTijd && <div><p className="text-xs text-text-secondary">{t.inchecken}</p><p className="font-display text-2xl text-primary">{v.incheckTijd}</p></div>}
            {v.uitcheckTijd && <div><p className="text-xs text-text-secondary">{t.uitchecken}</p><p className="font-display text-2xl text-primary">{v.uitcheckTijd}</p></div>}
          </section>
        )}

        {(v.wifiNaam || v.wifiWachtwoord) && (
          <section className="card p-5 space-y-3">
            <h2 className="font-display text-xl text-primary">📶 {t.wifi}</h2>
            {v.wifiNaam && (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0"><p className="text-xs text-text-secondary">{t.netwerk}</p><p className="font-semibold text-primary break-all">{v.wifiNaam}</p></div>
              </div>
            )}
            {v.wifiWachtwoord && (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0"><p className="text-xs text-text-secondary">{t.wachtwoord}</p><p className="font-mono font-semibold text-primary break-all">{v.wifiWachtwoord}</p></div>
                <span className="print:hidden shrink-0"><KopieerKnop tekst={v.wifiWachtwoord} label={t.kopieer} klaar={t.gekopieerd} /></span>
              </div>
            )}
          </section>
        )}

        {tekst.secties.map((s) => (
          <section key={s.sleutel} className="card p-5 space-y-2">
            <h2 className="font-display text-xl text-primary">{t[s.sleutel]}</h2>
            <Tekst tekst={s.tekst} />
          </section>
        ))}

        {links.length > 0 && (
          <section className="card p-5 space-y-3">
            <h2 className="font-display text-xl text-primary">🔗 {t.links}</h2>
            <ul className="space-y-2">
              {links.map((l, i) => (
                <li key={i}>
                  <a
                    href={l.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3 hover:border-accent hover:bg-accent/5"
                  >
                    <span className="font-semibold text-primary min-w-0 break-words">{l.titel}</span>
                    <span className="text-accent shrink-0 print:hidden" aria-hidden="true">↗</span>
                  </a>
                  <p className="hidden print:block text-xs text-text-secondary break-all mt-1">{l.url}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="card p-5 space-y-2">
          <h2 className="font-display text-xl text-primary">{t.contact}</h2>
          {(v.contactNaam || v.contactTelefoon) && (
            <p className="text-primary">
              {v.contactNaam}
              {v.contactNaam && v.contactTelefoon ? " · " : ""}
              {v.contactTelefoon && <a href={`tel:${v.contactTelefoon.replace(/[^+\d]/g, "")}`} className="text-accent font-semibold">{v.contactTelefoon}</a>}
            </p>
          )}
          <p className="text-sm font-semibold text-danger">🚨 {t.nood}</p>
        </section>

        {/* Alleen op papier: QR-code naar deze gids */}
        <section className="hidden print:flex card p-5 items-center gap-4">
          <div className="w-32 h-32 shrink-0" dangerouslySetInnerHTML={{ __html: qr }} />
          <p className="text-sm text-primary">{gids.woning_naam}</p>
        </section>

        <footer className="flex items-center gap-3 pt-2 text-xs text-text-secondary">
          <PrintKnop label={t.print} />
        </footer>
      </div>
    </div>
  );
}
