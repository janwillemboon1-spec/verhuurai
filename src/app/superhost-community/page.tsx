import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BoniAvatar } from "@/components/BoniAvatar";
import { TOOLS_CONFIG } from "@/lib/tools-config";
import { ledenDiensten } from "@/lib/diensten";
import { prijsanker } from "@/lib/verkoop";

// Salespagina van de Superhost Community, voor niet-leden. Alle "Word lid"-knoppen op de site komen hier uit;
// de knoppen op deze pagina gaan naar de Plug&Pay-checkout.
// Feiten komen uit de checkout (19-12-2026) en de kennis van Jan Willem. Geen verzonnen cijfers of quotes.

export const metadata: Metadata = {
  title: "Superhost Community | Host Boni",
  description:
    "Trainingen, een maandelijkse workshop, persoonlijk antwoord van Jan Willem en alle HostBoni-tools. Voor Airbnb-hosts die meer uit hun verhuur willen halen.",
};

const VOORDELEN = [
  { emoji: "🎓", titel: "Trainingen in de online leeromgeving", tekst: "Video's, werkboeken en checklists over je advertentie, je prijzen en je gasten. Elke maand komen er nieuwe video's bij." },
  { emoji: "📅", titel: "Elke maand een live workshop", tekst: "Een uur via Zoom over één onderwerp, met ruimte voor jouw vragen. Er is een opname als je er niet bij kunt zijn." },
  { emoji: "💬", titel: "Persoonlijk antwoord op je vragen", tekst: "Loop je ergens tegenaan? Stel je vraag in de community en je krijgt antwoord van Jan Willem zelf." },
  { emoji: "🤖", titel: "Alle HostBoni-tools", tekst: "Listing Optimizer, Host Performance Audit, Photo Optimizer, gastgids en meer. Voor leden inbegrepen, voor al je woningen." },
  { emoji: "🤝", titel: "Kortingen bij partners", tekst: "Voordeel op handige software voor verhuurders, zoals PriceLabs, Smoobu en Hostaway." },
  { emoji: "🏘️", titel: "Verhuurders onder elkaar", tekst: "Deel je successen, leer van andere hosts en vraag om feedback op je advertentie." },
];

const RESULTATEN = [
  { emoji: "📸", titel: "Een advertentie die gekozen wordt", tekst: "Een titel die opvalt, foto's in de juiste volgorde en een beschrijving die gasten overtuigt om te boeken." },
  { emoji: "💶", titel: "Prijzen die kloppen", tekst: "Prijzen die meebewegen met seizoenen, weekenden en evenementen. Zo laat je geen geld liggen in de drukke weken en blijf je boekbaar in de rustige." },
  { emoji: "⭐", titel: "Gasten die 5 sterren geven", tekst: "Je weet wat gasten verwachten en wat ze in hun reviews noemen. Je verbetert gericht, en je antwoordt goed op elke review." },
  { emoji: "⏱️", titel: "Minder tijd kwijt aan je verhuur", tekst: "De tools doen het zware werk: een gastgids in een paar minuten, een concept-antwoord op een review, bewaking van je kalender." },
];

// Ledenquotes letterlijk uit de community op Huddle (verzameld door Hugo, 27-10-2026). Jan Willem 19-12-2026: mogen erop, met voornaam.
// Cijfers van Jan Willem zelf, van zijn eerdere salespagina (vault/company.md, SRC-003/SRC-005). Niet onafhankelijk geverifieerd.
const CIJFERS = [
  { getal: "10+", label: "jaar verhuurervaring" },
  { getal: "70+", label: "huiseigenaren geholpen" },
  { getal: "10.000+", label: "boekingen afgehandeld" },
  { getal: "50.000+", label: "nachten verhuurd" },
];

// Markten van de woningen in beheer: de 39 actieve listings in PriceLabs (gelezen 19-12-2026). Alleen regio's, geen adressen.
const MARKTEN = [
  { vlag: "🇳🇱", land: "Nederland", regio: "Amsterdam en omgeving, Friesland, Brabant" },
  { vlag: "🇪🇸", land: "Spanje", regio: "Gran Canaria" },
  { vlag: "🇫🇷", land: "Frankrijk", regio: "" },
  { vlag: "🇮🇹", land: "Italië", regio: "Lago Maggiore" },
  { vlag: "🇦🇹", land: "Oostenrijk", regio: "Tirol" },
  { vlag: "🇨🇼", land: "Curaçao", regio: "" },
  { vlag: "🇮🇩", land: "Indonesië", regio: "Bali" },
];

const QUOTES = [
  { quote: "Ik focus op een fijne gastbeleving en wil graag leren van andere verhuurders. De trainingen, workshops, informatie en tips van Jan Willem vind ik daarbij ook erg waardevol.", naam: "Bibi, Altea", over: "Lid van de community" },
  { quote: "Na maanden radiostilte (…) Heb ik de laatste tijd het huis opgeknapt, verbouwd, de advertentie geoptimaliseerd (…) en hebben we nu dus eindelijk weer een boeking van 3 weken staan!", naam: "Mandy, Curaçao", over: "Lid van de community" },
  { quote: "De toeristische verhuur is nieuw voor mij. Ik ben reuze blij dat ik in contact ben gekomen met Jan Willem Boon.", naam: "Yvette, Costa del Sol", over: "Lid van de community" },
  { quote: "Meer duidelijkheid in een wirwar van verhuurland en die templates zijn superhandig.", naam: "Danny", over: "Superhost Community" },
  { quote: "De Host Performance Audit werkt echt fantastisch. Bizar wat een goede actiepunten ik meekreeg. De adviezen heb ik opgevolgd en worden goed ontvangen door gasten!", naam: "Peter, Abcoude", over: "Host Performance Audit" },
  { quote: "Ik deed nooit iets met mijn prijzen, omdat ik geen idee had hoe ik die moest bepalen. Het rapport dat ik kreeg van Boni was ontzettend waardevol voor mij.", naam: "Sophie, Estepona", over: "Prijscalculator" },
];

const VRAGEN = [
  { v: "Voor wie is dit?", a: "Voor Airbnb-hosts in binnen- en buitenland die serieus bezig zijn en meer willen halen uit hun verhuur, of je nu net begint of al jaren verhuurt. Je hoeft geen expert te zijn, maar je moet wel bereid zijn om actief aan de slag te gaan." },
  { v: "Kan ik opzeggen wanneer ik wil?", a: "Ja, je zit nergens aan vast. Zodra je opzegt, wordt je abonnement niet meer verlengd." },
  { v: "Wat als ik niet tevreden ben?", a: "Niet tevreden binnen de eerste 14 dagen? Stuur een berichtje en je krijgt je geld terug. Geen vragen, geen gedoe." },
  { v: "Hoe gebruik ik de HostBoni-tools?", a: "Log in op hostboni.com met het e-mailadres waarmee je lid bent geworden. Je ledentoegang staat uiterlijk de dag na je aanmelding klaar." },
  { v: "Verdien ik het terug?", a: "Eén extra nacht per kwartaal is al genoeg om je lidmaatschap ruim terug te verdienen." },
];

function Knop({ className = "" }: { className?: string }) {
  return (
    <a href={TOOLS_CONFIG.leden.afrekenUrl} className={`btn-primary text-center inline-flex items-center justify-center px-8 py-3.5 text-base ${className}`}>
      Word lid van de Superhost Community →
    </a>
  );
}

export default async function SuperhostCommunityPage() {
  const td = await getTranslations("diensten");
  const tools = ledenDiensten();
  const anker = prijsanker();
  const { prijsPerMaand, prijsPerJaar } = TOOLS_CONFIG.leden;

  return (
    <>
      {/* Hero */}
      <section className="section bg-gradient-to-br from-background to-orange-50/30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row items-center gap-10 md:gap-16">
            <div className="flex-1 text-center md:text-left">
              <span className="inline-block text-xs font-semibold bg-accent/10 text-accent px-3 py-1 rounded-full mb-4">🏘️ Superhost Community</span>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-primary leading-tight mb-5">
                De community waar je altijd antwoord krijgt
              </h1>
              <p className="text-text-secondary text-lg sm:text-xl mb-8 max-w-xl mx-auto md:mx-0">
                Geen eenmalige cursus die je in je eentje doorloopt, maar een actieve community. Met trainingen, tools en een maandelijkse workshop, en persoonlijk antwoord als je ergens tegenaan loopt.
              </p>
              <div className="flex flex-col sm:flex-row items-center gap-4 justify-center md:justify-start">
                <Knop />
                <a href="#wat-je-krijgt" className="text-sm text-accent font-semibold hover:underline">Bekijk wat je krijgt ↓</a>
              </div>
              <p className="text-sm text-text-secondary mt-4">
                €{prijsPerMaand} per maand · maandelijks opzegbaar · 14 dagen geld-terug-garantie
              </p>
            </div>
            <div className="flex-shrink-0">
              <BoniAvatar size={240} animate={true} />
            </div>
          </div>
        </div>
      </section>

      {/* Cijfers van Jan Willem */}
      <section className="bg-primary text-white py-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-y-8 gap-x-4 text-center">
            {CIJFERS.map((c) => (
              <div key={c.label}>
                <p className="font-display text-4xl sm:text-5xl font-bold">{c.getal}</p>
                <p className="text-sm text-white/75 mt-1">{c.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 pt-8 border-t border-white/15 text-center">
            <p className="font-display text-xl sm:text-2xl font-bold">Mijn klanten verhuren in {MARKTEN.length} landen</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {MARKTEN.map((m) => (
                <span key={m.land} className="inline-flex items-center gap-2 bg-white/10 rounded-full px-3 py-1.5 text-sm">
                  <span aria-hidden="true">{m.vlag}</span>
                  <span className="font-semibold">{m.land}</span>
                  {m.regio && <span className="text-white/65">· {m.regio}</span>}
                </span>
              ))}
            </div>
          </div>
          <p className="text-center text-xs text-white/60 mt-6">Jan Willem Boon, verhuurder sinds 2014 in Nederland en op Curaçao</p>
        </div>
      </section>

      {/* Wat je krijgt */}
      <section id="wat-je-krijgt" className="section bg-surface scroll-mt-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-primary mb-3">Wat je krijgt als lid</h2>
            <p className="text-text-secondary max-w-2xl mx-auto">Alles wat je nodig hebt om het maximale uit je verhuur te halen, en altijd iemand die je helpt.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {VOORDELEN.map((v) => (
              <div key={v.titel} className="card p-6">
                <div className="text-4xl mb-4">{v.emoji}</div>
                <h3 className="font-display text-xl font-bold text-primary mb-2">{v.titel}</h3>
                <p className="text-text-secondary text-sm leading-relaxed">{v.tekst}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Resultaten */}
      <section className="section bg-background">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-primary mb-3">Waar je naartoe werkt</h2>
            <p className="text-text-secondary max-w-2xl mx-auto">
              Tegenvallende verhuur ligt bijna altijd aan één van drie dingen: je advertentie, je prijzen of je hosting. In de community pak je ze alle drie aan.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {RESULTATEN.map((r) => (
              <div key={r.titel} className="card p-6 flex gap-4">
                <div className="text-3xl shrink-0">{r.emoji}</div>
                <div>
                  <h3 className="font-display text-xl font-bold text-primary mb-1">{r.titel}</h3>
                  <p className="text-text-secondary text-sm leading-relaxed">{r.tekst}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-8 card p-6 md:p-8 border-accent/30">
            <p className="text-xs font-semibold text-accent uppercase tracking-wide mb-2">Uit de praktijk</p>
            <div className="flex flex-col md:flex-row md:items-center gap-6">
              <div className="flex-1">
                <p className="font-display text-xl font-bold text-primary">+18% omzet voor één woning</p>
                <p className="text-text-secondary text-sm mt-1">Na het optimaliseren van de advertentie en de prijzen steeg de omzet van een woning die ik beheer van €33.457 naar €39.603. Dezelfde aanpak leer je in de community.</p>
              </div>
              <div className="flex items-center gap-3 font-display font-bold text-primary shrink-0">
                <span className="text-xl text-text-secondary line-through decoration-1">€33.457</span>
                <span className="text-accent">→</span>
                <span className="text-3xl text-success">€39.603</span>
              </div>
            </div>
          </div>
          <div className="mt-6 card p-6 bg-success/5 border-success/30 text-center">
            <p className="font-display text-xl font-bold text-primary">Terugverdiend na één boeking</p>
            <p className="text-text-secondary text-sm mt-1">Eén extra nacht per kwartaal is al genoeg om je lidmaatschap ruim terug te verdienen.</p>
          </div>
        </div>
      </section>

      {/* Tools */}
      <section className="section bg-surface">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-primary mb-3">Alle HostBoni-tools inbegrepen</h2>
            <p className="text-text-secondary max-w-2xl mx-auto">
              Los kostte alleen de Listing Optimizer, de Host Performance Audit en een set foto&apos;s al samen <strong className="text-primary">{anker.totaalTekst}</strong>. Als lid gebruik je alles, voor al je woningen.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {tools.map((d) => (
              <div key={d.sleutel} className="card p-4 flex items-start gap-3">
                <span className="text-2xl">{d.emoji}</span>
                <div>
                  <p className="font-semibold text-primary">{td(`${d.sleutel}.titel`)}</p>
                  <p className="text-sm text-text-secondary">{td(`${d.sleutel}.tekst`)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Over Jan Willem */}
      <section className="section bg-background">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="card p-6 md:p-10 flex flex-col md:flex-row items-center gap-8">
            <Image src="/jan-willem.jpg" alt="Jan Willem Boon" width={180} height={180} className="rounded-full shrink-0 object-cover" />
            <div className="text-center md:text-left">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-primary mb-3">Hoi, ik ben Jan Willem</h2>
              <p className="text-text-secondary leading-relaxed">
                In 2014 begon ik met verhuren via Airbnb, zonder enige ervaring. In 2016 startte ik mijn eigen beheerbedrijf en deed ik alles zelf: foto&apos;s, advertenties, prijzen, inchecken, schoonmaak, onderhoud en reviews. Inmiddels heb ik meer dan 70 huiseigenaren geholpen en meer dan 10.000 boekingen afgehandeld. Met Boon Vakantieverhuur beheer ik nu de prijzen en advertenties van bijna 40 vakantiewoningen.
              </p>
              <p className="text-text-secondary leading-relaxed mt-3">
                Wat daar werkt, deel ik in de Superhost Community: geen theorie, maar wat ik elke dag in de praktijk zie. En de tools van Boni heb ik gebouwd om jou het zware werk uit handen te nemen.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Quotes */}
      <section className="section bg-surface">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-primary mb-10 text-center">Wat verhuurders zeggen</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {QUOTES.map((q) => (
              <div key={q.naam} className="card p-6 flex flex-col">
                <span className="text-xs font-semibold text-accent bg-accent/10 px-2.5 py-1 rounded-full self-start mb-4">{q.over}</span>
                <p className="text-text-secondary leading-relaxed italic flex-1">&ldquo;{q.quote}&rdquo;</p>
                <p className="mt-4 pt-4 border-t border-border font-semibold text-primary text-sm">{q.naam}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Prijs */}
      <section id="prijs" className="section bg-background scroll-mt-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-8">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-primary mb-3">Word lid</h2>
            <p className="text-text-secondary">
              €{prijsPerMaand} per maand voor de eerste 39 leden. Dat is jouw prijs, en die wordt nooit verhoogd.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="card p-6 text-center">
              <p className="text-sm font-semibold text-text-secondary">Per maand</p>
              <p className="font-display text-4xl font-bold text-primary my-2">€{prijsPerMaand}</p>
              <p className="text-sm text-text-secondary">Flexibel, maandelijks opzegbaar</p>
            </div>
            <div className="card p-6 text-center border-accent relative">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-accent text-white text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap">3 maanden gratis</div>
              <p className="text-sm font-semibold text-text-secondary">Per jaar</p>
              <p className="font-display text-4xl font-bold text-primary my-2">€{prijsPerJaar}</p>
              <p className="text-sm text-text-secondary">9 maanden betalen, 12 maanden lid</p>
            </div>
          </div>
          <p className="text-xs text-text-secondary text-center mt-3">Prijzen inclusief btw. Je kiest maand of jaar bij het afrekenen.</p>
          <div className="text-center mt-8 space-y-3">
            <Knop className="w-full sm:w-auto" />
            <p className="text-sm text-text-secondary">✓ 14 dagen geld-terug-garantie &nbsp; ✓ Nergens aan vast</p>
            <p className="text-sm">
              <Link href="/login?next=/dashboard" className="text-accent hover:underline">Al lid? Log in</Link>
            </p>
          </div>
        </div>
      </section>

      {/* Vragen */}
      <section className="section bg-surface">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-primary mb-8 text-center">Veelgestelde vragen</h2>
          <div className="space-y-3">
            {VRAGEN.map((q) => (
              <details key={q.v} className="card p-5 group">
                <summary className="font-semibold text-primary cursor-pointer list-none flex justify-between items-center gap-4">
                  {q.v}
                  <span className="text-accent text-xl group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="text-text-secondary text-sm leading-relaxed mt-3">{q.a}</p>
              </details>
            ))}
          </div>
          <div className="text-center mt-10">
            <Knop />
          </div>
        </div>
      </section>
    </>
  );
}
