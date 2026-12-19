"use client";

import { useState } from "react";
import type {
  EnhancementModus,
  CameraAngleRichting,
  GuestAantal,
  GuestType,
  GuestActiviteit,
  GuestZichtbaarheid,
} from "@/lib/foto-optimizer/claude-analyse";

export interface HerverwerkOptie {
  id: string;
  label: string;
  beschrijving: string;
  kans: number; // percentage
  prompt: string;
}

export const HERVERWERK_OPTIES: HerverwerkOptie[] = [
  {
    id: "helderder",
    label: "Foto helderder maken",
    beschrijving: "Belichting verhogen, schaduwen oplichten",
    kans: 90,
    prompt: "Make this room significantly brighter and better exposed. Increase brightness, lift shadows, and improve the overall lighting to make the space feel bright and welcoming. Keep all colors, furniture, and layout identical.",
  },
  {
    id: "beddengoed",
    label: "Beddengoed & kussens gladstrijken",
    beschrijving: "Kreukels verwijderen, hotel-kwaliteit uitstraling",
    kans: 75,
    prompt: "Smooth out all wrinkled, creased, or untidy bedding, pillows, cushions, and bed linens to look perfectly crisp and hotel-quality neat. Do not change anything else in the room.",
  },
  {
    id: "lucht",
    label: "Grijze lucht blauw maken",
    beschrijving: "Alleen voor buiten- en uitzichtfoto's",
    kans: 78,
    prompt: "Replace the grey, overcast, or dull sky with a clear bright blue sky with natural sunlight. Only change the sky visible through windows or in outdoor shots. Keep all interior elements, furniture, and colors identical.",
  },
  {
    id: "rommel",
    label: "Zichtbare rommel verwijderen",
    beschrijving: "Kopjes, tassen, kabels, schoenen, losse spullen",
    kans: 65,
    prompt: "Remove visible everyday clutter from the photo: cups, glasses, bags, cables, shoes, remote controls, papers, or other loose items on surfaces, tables, and floors. Keep all furniture, decorations, and room layout identical.",
  },
  {
    id: "persoonlijk",
    label: "Persoonlijke items verwijderen",
    beschrijving: "Toiletspullen, kleding, persoonlijke foto's",
    kans: 60,
    prompt: "Remove personal items visible in the photo: toiletries, cosmetics, clothing, personal photographs, medication, and other personal belongings. Keep all furniture, towels, and room structure identical.",
  },
  {
    id: "gordijnen",
    label: "Gordijnen & lakens gladstrijken",
    beschrijving: "Kreukels in stof verwijderen",
    kans: 65,
    prompt: "Smooth out wrinkled, creased, or bunched curtains, drapes, and fabric elements to look neatly arranged and professional. Do not change colors or positions, only remove creases.",
  },
  {
    id: "hoeken",
    label: "Donkere hoeken verlichten",
    beschrijving: "Lokale schaduwgebieden helderder maken",
    kans: 82,
    prompt: "Brighten dark corners and shadowed areas in the room to reveal more detail and create a more evenly lit space. Keep the overall color temperature and atmosphere natural.",
  },
  {
    id: "aanzicht",
    label: "Ander aanzicht / ruimere hoek",
    beschrijving: "Andere kijkhoek of ruimere compositie simuleren",
    kans: 38,
    prompt: "Recompose this room photo to show a wider, more spacious perspective. Adjust the camera angle to show more of the room — ideally a wider field of view at natural eye level. Keep all existing furniture, colors, and room elements identical, just show more of the space.",
  },
];

export interface GeavanceerdPayload {
  modus: EnhancementModus;
  angle: CameraAngleRichting;
  mensen: {
    aantal: GuestAantal;
    type: GuestType;
    activiteit: GuestActiviteit;
    zichtbaarheid: GuestZichtbaarheid;
  } | null;
}

const MODUS_OPTIES: { id: EnhancementModus; label: string; beschrijving: string }[] = [
  { id: "safe", label: "Safe", beschrijving: "Alleen licht, kleur, scherpte en perspectief — geen objecten toegevoegd/verwijderd" },
  { id: "premium", label: "Premium", beschrijving: "Ook lichte styling en het opruimen van kleine afleidingen" },
  { id: "hero", label: "Hero shot", beschrijving: "Voor gebruik als hoofdfoto — maximale visuele impact" },
];

const ANGLE_OPTIES: { id: CameraAngleRichting; label: string }[] = [
  { id: "origineel", label: "Originele hoek behouden" },
  { id: "links", label: "Meer naar links kijken" },
  { id: "rechts", label: "Meer naar rechts kijken" },
  { id: "hoger", label: "Iets hoger" },
  { id: "lager", label: "Iets lager" },
  { id: "recht_van_voren", label: "Meer recht van voren" },
  { id: "breder", label: "Breder perspectief" },
];

const AANTAL_OPTIES: { id: GuestAantal; label: string }[] = [
  { id: "1", label: "Eén persoon" },
  { id: "2", label: "Twee personen" },
  { id: "familie", label: "Familie" },
  { id: "groep", label: "Groep" },
];

const GUEST_TYPE_OPTIES: { id: GuestType; label: string; aanbevolen?: boolean }[] = [
  { id: "mixed", label: "Mixed / diverse", aanbevolen: true },
  { id: "european", label: "European" },
  { id: "asian", label: "Asian" },
  { id: "south_american", label: "South American" },
  { id: "african", label: "African" },
  { id: "middle_eastern", label: "Middle Eastern" },
];

const ACTIVITEIT_OPTIES: { id: GuestActiviteit; label: string }[] = [
  { id: "relaxing", label: "Relaxing" },
  { id: "dining", label: "Dining" },
  { id: "swimming", label: "Swimming" },
  { id: "working", label: "Working" },
  { id: "arriving", label: "Arriving" },
  { id: "family_time", label: "Family time" },
];

const ZICHTBAARHEID_OPTIES: { id: GuestZichtbaarheid; label: string; beschrijving: string }[] = [
  { id: "subtiel", label: "⭐ Subtiele aanwezigheid", beschrijving: "Klein of op de achtergrond zichtbaar — de woning blijft de hoofdrol" },
  { id: "lifestyle", label: "Lifestyle", beschrijving: "Mensen duidelijker zichtbaar, de woning gebruikend" },
  { id: "volledig", label: "Volledige lifestyle", beschrijving: "Sterk lifestyle-georiënteerd beeld" },
];

interface Props {
  onBevestig: (prompt: string, optieLabel: string) => void;
  onBevestigGeavanceerd: (payload: GeavanceerdPayload) => void;
  onAnnuleer: () => void;
}

export function HerverwerkModal({ onBevestig, onBevestigGeavanceerd, onAnnuleer }: Props) {
  const [tab, setTab] = useState<"snel" | "geavanceerd">("snel");

  // Snelle fix
  const [geselecteerd, setGeselecteerd] = useState<string | null>(null);
  const [extraInstructie, setExtraInstructie] = useState("");

  // Geavanceerd
  const [modus, setModus] = useState<EnhancementModus>("premium");
  const [angle, setAngle] = useState<CameraAngleRichting>("origineel");
  const [mensenAan, setMensenAan] = useState(false);
  const [aantal, setAantal] = useState<GuestAantal>("2");
  const [guestType, setGuestType] = useState<GuestType>("mixed");
  const [activiteit, setActiviteit] = useState<GuestActiviteit>("relaxing");
  const [zichtbaarheid, setZichtbaarheid] = useState<GuestZichtbaarheid>("subtiel");

  const optie = HERVERWERK_OPTIES.find(o => o.id === geselecteerd);
  const geavanceerdGeldig = angle !== "origineel" || mensenAan;

  const bevestig = () => {
    if (!optie) return;
    const prompt = extraInstructie.trim()
      ? `${optie.prompt} Additional instruction: ${extraInstructie.trim()}.`
      : optie.prompt;
    onBevestig(prompt, optie.label);
  };

  const bevestigGeavanceerd = () => {
    if (!geavanceerdGeldig) return;
    onBevestigGeavanceerd({
      modus,
      angle,
      mensen: mensenAan ? { aantal, type: guestType, activiteit, zichtbaarheid } : null,
    });
  };

  const kansKleur = (kans: number) =>
    kans >= 80 ? "text-success bg-success/10" :
    kans >= 65 ? "text-warning bg-warning/10" :
    "text-danger bg-danger/10";

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={onAnnuleer}>
      <div className="card p-6 max-w-lg w-full space-y-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div>
          <h3 className="font-display text-xl text-primary">Wat wil je aanpassen? 🔄</h3>
          <p className="text-sm text-text-secondary mt-1">
            Kies wat er bewerkt moet worden. De kans van slagen verschilt per bewerking.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-border">
          <button
            onClick={() => setTab("snel")}
            className={`px-3 py-2 text-sm font-semibold border-b-2 -mb-px transition-colors ${
              tab === "snel" ? "border-accent text-accent" : "border-transparent text-text-secondary hover:text-primary"
            }`}
          >
            Snelle fix
          </button>
          <button
            onClick={() => setTab("geavanceerd")}
            className={`px-3 py-2 text-sm font-semibold border-b-2 -mb-px transition-colors ${
              tab === "geavanceerd" ? "border-accent text-accent" : "border-transparent text-text-secondary hover:text-primary"
            }`}
          >
            Geavanceerd
          </button>
        </div>

        {tab === "snel" && (
          <>
            {/* Opties */}
            <div className="space-y-2">
              {HERVERWERK_OPTIES.map(o => (
                <label
                  key={o.id}
                  className={`flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                    geselecteerd === o.id
                      ? "border-accent bg-accent/5"
                      : "border-border hover:border-primary/20"
                  }`}
                >
                  <input
                    type="radio"
                    name="optie"
                    value={o.id}
                    checked={geselecteerd === o.id}
                    onChange={() => setGeselecteerd(o.id)}
                    className="mt-0.5 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-primary text-sm">{o.label}</p>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full shrink-0 ${kansKleur(o.kans)}`}>
                        {o.kans}%
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary mt-0.5">{o.beschrijving}</p>
                  </div>
                </label>
              ))}
            </div>

            {/* Legenda */}
            <div className="flex gap-3 text-xs text-text-secondary">
              <span className="flex items-center gap-1"><span className="text-success font-bold">●</span> ≥80% groot succes</span>
              <span className="flex items-center gap-1"><span className="text-warning font-bold">●</span> 65–79% redelijk</span>
              <span className="flex items-center gap-1"><span className="text-danger font-bold">●</span> &lt;65% wisselvallig</span>
            </div>

            {/* Extra instructie */}
            {geselecteerd && (
              <div>
                <label className="block text-sm font-semibold text-primary mb-1.5">
                  Extra toelichting <span className="text-text-secondary font-normal">(optioneel)</span>
                </label>
                <textarea
                  value={extraInstructie}
                  onChange={e => setExtraInstructie(e.target.value)}
                  placeholder="Bijv. 'het kleed is bijzonder rommelig' of 'focus op het rechtergedeelte'..."
                  className="textarea h-16 w-full text-sm"
                />
              </div>
            )}

            {geselecteerd && (
              <p className="text-xs text-warning bg-warning/10 rounded-lg p-3">
                ⚠ Dit kan niet ongedaan worden gemaakt. Je kunt deze foto daarna niet meer zelf herverwerken.
              </p>
            )}

            <div className="flex gap-3">
              <button onClick={onAnnuleer} className="btn-secondary flex-1">Annuleren</button>
              <button
                onClick={bevestig}
                disabled={!geselecteerd}
                className={`btn-primary flex-1 ${!geselecteerd ? "opacity-40 cursor-not-allowed" : ""}`}
              >
                Herverwerken (~45s)
              </button>
            </div>
          </>
        )}

        {tab === "geavanceerd" && (
          <>
            {/* Enhancement-modus */}
            <div>
              <p className="text-sm font-semibold text-primary mb-1.5">✨ Enhancement</p>
              <div className="grid grid-cols-3 gap-2">
                {MODUS_OPTIES.map(m => (
                  <label
                    key={m.id}
                    title={m.beschrijving}
                    className={`text-center p-2 rounded-xl border-2 cursor-pointer text-xs font-semibold transition-all ${
                      modus === m.id ? "border-accent bg-accent/5 text-accent" : "border-border text-text-secondary hover:border-primary/20"
                    }`}
                  >
                    <input type="radio" name="modus" value={m.id} checked={modus === m.id} onChange={() => setModus(m.id)} className="sr-only" />
                    {m.label}
                  </label>
                ))}
              </div>
            </div>

            {/* Camera angle */}
            <div>
              <p className="text-sm font-semibold text-primary mb-1.5">📐 Camera angle</p>
              <div className="grid grid-cols-2 gap-2">
                {ANGLE_OPTIES.map(a => (
                  <label
                    key={a.id}
                    className={`flex items-center gap-2 p-2 rounded-xl border-2 cursor-pointer text-xs transition-all ${
                      angle === a.id ? "border-accent bg-accent/5" : "border-border hover:border-primary/20"
                    }`}
                  >
                    <input type="radio" name="angle" value={a.id} checked={angle === a.id} onChange={() => setAngle(a.id)} className="shrink-0" />
                    <span className="text-primary">{a.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Mensen toevoegen */}
            <div className="space-y-3">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-sm font-semibold text-primary">👥 Mensen toevoegen</span>
                <input
                  type="checkbox"
                  checked={mensenAan}
                  onChange={e => setMensenAan(e.target.checked)}
                  className="w-5 h-5 accent-accent"
                />
              </label>

              {mensenAan && (
                <div className="space-y-3 pl-1 border-l-2 border-accent/20 ml-1">
                  <div className="pl-3">
                    <p className="text-xs font-semibold text-text-secondary mb-1.5">Aantal</p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {AANTAL_OPTIES.map(o => (
                        <label
                          key={o.id}
                          className={`text-center p-1.5 rounded-lg border-2 cursor-pointer text-xs transition-all ${
                            aantal === o.id ? "border-accent bg-accent/5 text-accent font-semibold" : "border-border text-text-secondary hover:border-primary/20"
                          }`}
                        >
                          <input type="radio" name="aantal" value={o.id} checked={aantal === o.id} onChange={() => setAantal(o.id)} className="sr-only" />
                          {o.label}
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="pl-3">
                    <p className="text-xs font-semibold text-text-secondary mb-1.5">Uiterlijk</p>
                    <select value={guestType} onChange={e => setGuestType(e.target.value as GuestType)} className="input text-sm py-2">
                      {GUEST_TYPE_OPTIES.map(o => (
                        <option key={o.id} value={o.id}>{o.label}{o.aanbevolen ? " — aanbevolen" : ""}</option>
                      ))}
                    </select>
                  </div>

                  <div className="pl-3">
                    <p className="text-xs font-semibold text-text-secondary mb-1.5">Activiteit</p>
                    <select value={activiteit} onChange={e => setActiviteit(e.target.value as GuestActiviteit)} className="input text-sm py-2">
                      {ACTIVITEIT_OPTIES.map(o => (
                        <option key={o.id} value={o.id}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="pl-3">
                    <p className="text-xs font-semibold text-text-secondary mb-1.5">Zichtbaarheid</p>
                    <div className="space-y-1.5">
                      {ZICHTBAARHEID_OPTIES.map(o => (
                        <label
                          key={o.id}
                          className={`flex items-start gap-2 p-2 rounded-xl border-2 cursor-pointer text-xs transition-all ${
                            zichtbaarheid === o.id ? "border-accent bg-accent/5" : "border-border hover:border-primary/20"
                          }`}
                        >
                          <input type="radio" name="zichtbaarheid" value={o.id} checked={zichtbaarheid === o.id} onChange={() => setZichtbaarheid(o.id)} className="mt-0.5 shrink-0" />
                          <span>
                            <span className="block font-semibold text-primary">{o.label}</span>
                            <span className="block text-text-secondary">{o.beschrijving}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <p className="text-xs text-warning bg-warning/10 rounded-lg p-3">
              ⚠ Dit kan niet ongedaan worden gemaakt. Je kunt deze foto daarna niet meer zelf herverwerken.
            </p>

            <div className="flex gap-3">
              <button onClick={onAnnuleer} className="btn-secondary flex-1">Annuleren</button>
              <button
                onClick={bevestigGeavanceerd}
                disabled={!geavanceerdGeldig}
                className={`btn-primary flex-1 ${!geavanceerdGeldig ? "opacity-40 cursor-not-allowed" : ""}`}
              >
                Herverwerken (~60s)
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
