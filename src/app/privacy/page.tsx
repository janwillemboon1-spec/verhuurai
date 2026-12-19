import type { Metadata } from "next";

// Privacyverklaring HostBoni. Gebaseerd op wat de code werkelijk doet (inventaris 19-12-2026).
// Verandert er iets in de verwerking (nieuwe tool, nieuwe partij, bewaartermijn), werk deze pagina dan bij.

export const metadata: Metadata = {
  title: "Privacyverklaring | Host Boni",
  description: "Welke gegevens HostBoni verwerkt, waarom, met wie we ze delen en welke rechten je hebt.",
};

const lijst = "list-disc list-inside space-y-2 text-text-secondary text-sm leading-relaxed";
const tekst = "text-text-secondary text-sm leading-relaxed";

export default function PrivacyPage() {
  const blokken: { titel: string; inhoud: React.ReactNode }[] = [
    {
      titel: "1. Wie zijn wij",
      inhoud: (
        <p className={tekst}>
          HostBoni (hostboni.com) is een dienst van de eenmanszaak Boon Vakantieverhuur, Hunzestraat 111-2, 1079 VX Amsterdam, KvK 73846384. Wij zijn verantwoordelijk voor de verwerking van je persoonsgegevens zoals in deze verklaring beschreven. Vragen? Mail naar{" "}
          <a href="mailto:info@boonvakantieverhuur.nl" className="text-accent underline">info@boonvakantieverhuur.nl</a>.
        </p>
      ),
    },
    {
      titel: "2. Welke gegevens we verwerken",
      inhoud: (
        <ul className={lijst}>
          <li><strong className="text-primary">Account en inloggen:</strong> je e-mailadres. Je logt in met een code die we naar je mailen; die code is 10 minuten geldig.</li>
          <li><strong className="text-primary">Lidmaatschap:</strong> of je lid bent van de Superhost Community, sinds wanneer, en of je toegang aan of uit staat.</li>
          <li><strong className="text-primary">Wat je in de tools invult:</strong> je (voor)naam, de naam en link van je advertentie, de teksten van je advertentie, je locatie en prijzen, en je woningen.</li>
          <li><strong className="text-primary">Reviews:</strong> reviews die je plakt of die we via je advertentielink ophalen. Daarin kan de voornaam van een gast staan. We gebruiken reviews alleen om jouw rapport of antwoord te maken.</li>
          <li><strong className="text-primary">Foto&apos;s:</strong> de foto&apos;s die je uploadt in de Photo Optimizer, en de bewerkte versies.</li>
          <li><strong className="text-primary">Screenshots:</strong> screenshots die je bij de Review Remover uploadt, bewaren we bij je bezwaarbrief. Screenshots die je bij de Listing Optimizer of Host Performance Audit uploadt, lezen we alleen uit en slaan we niet op.</li>
          <li><strong className="text-primary">Gastgids:</strong> wat je in je gastgids zet, zoals het adres, de wifi-gegevens en je naam en telefoonnummer.</li>
          <li><strong className="text-primary">Kalender:</strong> de iCal-links van je kanalen en je schoonmaakchecklist. Boekingen halen we alleen op als datums; namen van gasten slaan we niet op.</li>
          <li><strong className="text-primary">Gebruik:</strong> welke tool je wanneer gebruikt, om redelijk gebruik te bewaken en de tools te verbeteren.</li>
        </ul>
      ),
    },
    {
      titel: "3. Waarvoor we je gegevens gebruiken",
      inhoud: (
        <ul className={lijst}>
          <li><strong className="text-primary">De tools leveren</strong> (uitvoering van de overeenkomst): je rapporten, analyses, foto&apos;s, gidsen en kalenders maken en bewaren, en je de resultaten mailen.</li>
          <li><strong className="text-primary">Je ledentoegang regelen</strong> (uitvoering van de overeenkomst): controleren of je lid bent.</li>
          <li><strong className="text-primary">Marketing</strong> (toestemming): mails over tips, workshops en de Superhost Community, alleen als je daar toestemming voor gaf. Afmelden kan altijd via de link onderaan elke mail.</li>
          <li><strong className="text-primary">Veiligheid en misbruik voorkomen</strong> (gerechtvaardigd belang): bijvoorbeeld een limiet op het aantal inlogpogingen en AI-aanvragen.</li>
          <li><strong className="text-primary">Wettelijke plichten:</strong> zoals het bewaren van betaalgegevens voor de belastingdienst.</li>
        </ul>
      ),
    },
    {
      titel: "4. AI",
      inhoud: (
        <p className={tekst}>
          De tools werken met kunstmatige intelligentie. De tekst, reviews, screenshots en foto&apos;s die je invoert, sturen we daarvoor naar de AI-dienst (Anthropic voor tekst, OpenAI voor foto&apos;s). Die diensten gebruiken je gegevens om het resultaat te maken. Wifi-gegevens, adres en telefoonnummer uit je gastgids sturen we niet naar de AI.
        </p>
      ),
    },
    {
      titel: "5. Met wie we gegevens delen",
      inhoud: (
        <>
          <p className={tekst}>We verkopen je gegevens nooit. We werken met deze partijen, die je gegevens alleen voor ons verwerken:</p>
          <ul className={lijst}>
            <li><strong className="text-primary">Supabase:</strong> database, inloggen en opslag van foto&apos;s.</li>
            <li><strong className="text-primary">Railway:</strong> hosting van de website.</li>
            <li><strong className="text-primary">Anthropic en OpenAI:</strong> AI voor de tools (zie punt 4).</li>
            <li><strong className="text-primary">Apify:</strong> ophalen van reviews via de link van je advertentie.</li>
            <li><strong className="text-primary">Resend:</strong> versturen van inlogcodes en rapportmails.</li>
            <li><strong className="text-primary">ActiveCampaign (MailBlue):</strong> onze maillijst en de ledenlijst van de Superhost Community.</li>
            <li><strong className="text-primary">Plug&amp;Pay en Stripe:</strong> betalingen. Je betaalgegevens zien wij zelf niet.</li>
          </ul>
          <p className={tekst}>
            Sommige van deze partijen zitten buiten de Europese Unie, bijvoorbeeld in de Verenigde Staten. Voor die doorgifte gelden passende waarborgen, zoals de standaardcontractbepalingen van de Europese Commissie.
          </p>
        </>
      ),
    },
    {
      titel: "6. Wat openbaar is",
      inhoud: (
        <ul className={lijst}>
          <li>Een <strong className="text-primary">gastgids</strong> is te openen voor iedereen met de link of QR-code. Zoekmachines indexeren hem niet. Zet er alleen in wat je gasten mag zien.</li>
          <li>Foto&apos;s uit de Photo Optimizer en screenshots bij de Review Remover staan op een adres dat je alleen met de exacte link kunt openen.</li>
          <li>Een enkele bewerkte foto kunnen we als voorbeeld op hostboni.com laten zien. Wil je dat niet, mail ons, dan halen we hem weg.</li>
        </ul>
      ),
    },
    {
      titel: "7. Hoe lang we gegevens bewaren",
      inhoud: (
        <ul className={lijst}>
          <li>Je account, rapporten, foto&apos;s, gidsen en instellingen bewaren we zolang je HostBoni gebruikt of lid bent, zodat je ze terug kunt zien. Wil je dat we ze verwijderen, mail ons dan.</li>
          <li>Betaalgegevens bewaren we 7 jaar, omdat de wet dat verplicht.</li>
          <li>Inlogcodes zijn 10 minuten geldig, en de toegang tot de ledentools wordt elke 2 uur opnieuw gecontroleerd.</li>
        </ul>
      ),
    },
    {
      titel: "8. Cookies",
      inhoud: (
        <p className={tekst}>
          We gebruiken alleen cookies die nodig zijn om je ingelogd te houden. We gebruiken geen analyse-, tracking- of advertentiecookies. Sommige tools onthouden een instelling in je browser (zoals je naam bij Review-antwoord), zodat je die niet elke keer opnieuw hoeft in te vullen.
        </p>
      ),
    },
    {
      titel: "9. Je rechten",
      inhoud: (
        <>
          <p className={tekst}>
            Je mag je gegevens inzien, laten verbeteren of laten verwijderen. Je mag ook bezwaar maken tegen het gebruik ervan, het gebruik laten beperken, je gegevens opvragen om mee te nemen, en een gegeven toestemming intrekken. Mail daarvoor naar{" "}
            <a href="mailto:info@boonvakantieverhuur.nl" className="text-accent underline">info@boonvakantieverhuur.nl</a>. We reageren binnen een maand.
          </p>
          <p className={tekst}>
            Ben je niet tevreden over hoe we met je gegevens omgaan? Laat het ons weten. Je kunt ook een klacht indienen bij de Autoriteit Persoonsgegevens.
          </p>
        </>
      ),
    },
    {
      titel: "10. Wijzigingen",
      inhoud: (
        <p className={tekst}>
          Verandert er iets in hoe we met je gegevens omgaan, dan passen we deze verklaring aan. Bovenaan zie je wanneer dat voor het laatst gebeurde.
        </p>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-3xl mx-auto space-y-8">
        <div>
          <h1 className="font-display text-4xl font-bold text-primary mb-2">Privacyverklaring</h1>
          <p className="text-text-secondary text-sm">HostBoni — Boon Vakantieverhuur · Laatst bijgewerkt: 19 december 2026</p>
        </div>

        {blokken.map(({ titel, inhoud }) => (
          <div key={titel} className="card p-6 space-y-3">
            <h2 className="font-display text-lg font-bold text-primary">{titel}</h2>
            {inhoud}
          </div>
        ))}

        <div className="card p-6 bg-surface text-center space-y-1">
          <p className="text-sm font-semibold text-primary">Boon Vakantieverhuur — HostBoni</p>
          <p className="text-xs text-text-secondary">Hunzestraat 111-2, 1079 VX Amsterdam · KvK 73846384</p>
          <p className="text-xs text-text-secondary">info@boonvakantieverhuur.nl</p>
        </div>
      </div>
    </div>
  );
}
