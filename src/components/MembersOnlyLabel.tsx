import { losseAankopenAan } from "@/lib/verkoop";

// Label "🔒 Members only" op kaarten van diensten waar niet-leden niet bij kunnen.
// Verdwijnt vanzelf als losse aankopen weer aan gaan. De kaart moet `relative` zijn.
export function MembersOnlyLabel({ kant = "rechts" }: { kant?: "links" | "rechts" }) {
  if (losseAankopenAan()) return null;
  return (
    <div className={`absolute -top-3 ${kant === "links" ? "left-6" : "right-6"}`}>
      <span className="inline-flex items-center gap-1 bg-primary text-white text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap">
        <span aria-hidden="true">🔒</span> Members only
      </span>
    </div>
  );
}
