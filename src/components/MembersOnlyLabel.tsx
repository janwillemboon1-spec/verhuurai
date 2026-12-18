import { losseAankopenAan } from "@/lib/verkoop";

// Label "🔒 Members only" op kaarten van diensten waar niet-leden niet bij kunnen.
// Verdwijnt vanzelf als losse aankopen weer aan gaan, behalve met `altijd` (tools die nooit los te koop zijn).
// De kaart moet `relative` zijn.
export function MembersOnlyLabel({ kant = "rechts", altijd = false }: { kant?: "links" | "rechts"; altijd?: boolean }) {
  if (losseAankopenAan() && !altijd) return null;
  return (
    <div className={`absolute -top-3 ${kant === "links" ? "left-6" : "right-6"}`}>
      <span className="inline-flex items-center gap-1 bg-primary text-white text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap">
        <span aria-hidden="true">🔒</span> Members only
      </span>
    </div>
  );
}
