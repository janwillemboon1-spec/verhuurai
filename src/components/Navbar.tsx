"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useTranslations } from "next-intl";
import { gratisDiensten, ledenDiensten, type Dienst } from "@/lib/diensten";

type Menu = "leden" | "gratis" | null;

const Pijltje = ({ open, size = 14 }: { open: boolean; size?: number }) => (
  <svg
    width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2"
    viewBox="0 0 24 24"
    className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
  >
    <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export function Navbar() {
  const t = useTranslations("nav");
  const td = useTranslations("diensten");
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState<Menu>(null);
  const [ingelogd, setIngelogd] = useState(false);
  const desktopRef = useRef<HTMLDivElement>(null);
  const mobielRef = useRef<HTMLDivElement>(null);

  // Twee uitklapmenu's: ledentools (met slotje) en gratis tools. Lijsten uit src/lib/diensten.ts.
  const groepen: { sleutel: Exclude<Menu, null>; label: string; diensten: Dienst[]; slot: boolean }[] = [
    { sleutel: "leden", label: t("ledenTools"), diensten: ledenDiensten(), slot: true },
    { sleutel: "gratis", label: t("gratisTools"), diensten: gratisDiensten(), slot: false },
  ];

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      setIngelogd(!!user);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setIngelogd(!!session);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    // Sluit het uitklapmenu alleen bij een klik buiten het desktopmenu én het mobiele menu.
    // Anders sluit een tik op een mobiele link het submenu al bij mousedown, nog voordat de klik de link bereikt.
    function handleClickOutside(e: MouseEvent) {
      const doel = e.target as Node;
      const binnenDesktop = desktopRef.current?.contains(doel) ?? false;
      const binnenMobiel = mobielRef.current?.contains(doel) ?? false;
      if (!binnenDesktop && !binnenMobiel) setMenu(null);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const sluitAlles = () => { setOpen(false); setMenu(null); };
  const wissel = (m: Exclude<Menu, null>) => setMenu((huidig) => (huidig === m ? null : m));

  const dienstLabel = (d: Dienst, slot: boolean) => (
    <span className="flex items-center justify-between gap-3">
      {td(`${d.sleutel}.titel`)}
      {slot && <span aria-label="Alleen voor leden" className="text-xs">🔒</span>}
    </span>
  );

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-background/90 backdrop-blur-md border-b border-border">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 font-display font-bold text-xl text-primary">
          <img src="/boni.png" alt="Boni" className="w-8 h-8 object-contain" />
          <span>{t("logo")}</span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-6" ref={desktopRef}>
          {groepen.map((g) => (
            <div key={g.sleutel} className="relative">
              <button
                onClick={() => wissel(g.sleutel)}
                aria-expanded={menu === g.sleutel}
                className="flex items-center gap-1 text-text-secondary hover:text-primary transition-colors text-sm font-medium"
              >
                {g.label}
                <Pijltje open={menu === g.sleutel} />
              </button>
              {menu === g.sleutel && (
                <div className="absolute top-full left-0 mt-2 w-60 bg-background border border-border rounded-xl shadow-lg py-1 z-50">
                  {g.diensten.map((d) => (
                    <Link
                      key={d.sleutel}
                      href={d.href}
                      onClick={() => setMenu(null)}
                      className="block px-4 py-2.5 text-sm text-text-secondary hover:text-primary hover:bg-primary/5 transition-colors"
                    >
                      {dienstLabel(d, g.slot)}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}

          <Link href="/superhost-community" className="text-text-secondary hover:text-primary transition-colors text-sm font-medium">
            {t("superhostCommunity")}
          </Link>

          {ingelogd ? (
            <Link href="/dashboard" className="btn-primary text-sm py-2 px-4">
              {t("mijnDashboard")}
            </Link>
          ) : (
            <>
              <Link href="/login" className="btn-secondary text-sm py-2 px-4">
                {t("inloggen")}
              </Link>
              <Link href="/superhost-community" className="btn-primary text-sm py-2 px-4">
                {t("wordLid")}
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu knop */}
        <button
          onClick={() => setOpen(!open)}
          className="md:hidden p-2 text-primary"
          aria-label="Menu"
        >
          <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
            {open ? (
              <path d="M6 18L18 6M6 6l12 12" strokeLinecap="round" />
            ) : (
              <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile menu */}
      {open && (
        <div ref={mobielRef} className="md:hidden bg-background border-t border-border px-4 py-4 flex flex-col gap-4 max-h-[calc(100vh-4rem)] overflow-y-auto">
          {groepen.map((g) => (
            <div key={g.sleutel}>
              <button
                onClick={() => wissel(g.sleutel)}
                aria-expanded={menu === g.sleutel}
                className="flex items-center justify-between w-full text-text-secondary font-medium"
              >
                {g.label}
                <Pijltje open={menu === g.sleutel} size={16} />
              </button>
              {menu === g.sleutel && (
                <div className="pl-4 mt-3 flex flex-col gap-3 border-l border-border ml-1">
                  {g.diensten.map((d) => (
                    <Link
                      key={d.sleutel}
                      href={d.href}
                      onClick={sluitAlles}
                      className="text-text-secondary text-sm hover:text-primary transition-colors"
                    >
                      {dienstLabel(d, g.slot)}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}

          <Link href="/superhost-community" onClick={sluitAlles} className="text-text-secondary font-medium">
            {t("superhostCommunity")}
          </Link>

          {ingelogd ? (
            <Link href="/dashboard" onClick={sluitAlles} className="btn-primary text-center">
              {t("mijnDashboard")}
            </Link>
          ) : (
            <>
              <Link href="/login" onClick={sluitAlles} className="btn-secondary text-center">
                {t("inloggen")}
              </Link>
              <Link href="/superhost-community" onClick={sluitAlles} className="btn-primary text-center">
                {t("wordLid")}
              </Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
