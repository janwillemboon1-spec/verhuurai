import Link from "next/link";
import { BoniAvatar } from "@/components/BoniAvatar";
import { TOOLS_CONFIG } from "@/lib/tools-config";
import { prijsanker } from "@/lib/verkoop";

// Getoond waar vroeger een losse aankoop kon. HostBoni is nu voor leden van de Superhost Community.
export function AlleenLeden({ tool, compact = false }: { tool?: string; compact?: boolean }) {
  const anker = prijsanker();
  const lidWordenUrl = TOOLS_CONFIG.leden.lidWordenUrl;

  const inhoud = (
    <div className="card p-6 md:p-8 space-y-5 text-center">
      {!compact && <BoniAvatar size={80} className="mx-auto" />}
      <div className="space-y-2">
        <h1 className="font-display text-2xl md:text-3xl text-primary">
          {tool ? `${tool} is er voor leden` : "HostBoni is er voor leden"}
        </h1>
        <p className="text-text-secondary">
          Alle tools van HostBoni zitten in de Superhost Community. Als lid gebruik je ze gratis, voor al je woningen.
        </p>
      </div>

      <div className="bg-background rounded-xl p-4 text-left space-y-1">
        <p className="text-sm text-primary">
          Los kostte dit samen <strong>{anker.totaalTekst}</strong>.
        </p>
        <p className="text-xs text-text-secondary">{anker.uitleg}</p>
        <p className="text-sm text-primary pt-2">
          Als lid: <strong>gratis</strong>, plus de trainingen, de maandelijkse workshop en vragen stellen aan Jan Willem. Lid zijn kost {anker.ledenprijs}.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        {lidWordenUrl ? (
          <a href={lidWordenUrl} className="btn-primary">Word lid van de Superhost Community →</a>
        ) : (
          <Link href="/" className="btn-primary">Meer over de Superhost Community →</Link>
        )}
        <Link href="/login?next=/community" className="text-sm text-accent hover:underline">
          Ben je al lid? Log in
        </Link>
      </div>

      <p className="text-xs text-text-secondary">
        Gratis zonder lidmaatschap: de <Link href="/gratis" className="underline">titelanalyse</Link>,{" "}
        de <Link href="/prijscalculator" className="underline">prijscalculator</Link> en de{" "}
        <Link href="/review-remover" className="underline">Review Remover</Link>.
      </p>
    </div>
  );

  if (compact) return inhoud;
  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full">{inhoud}</div>
    </div>
  );
}
