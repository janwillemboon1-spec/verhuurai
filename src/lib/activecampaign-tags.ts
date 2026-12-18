// Tag toevoegen aan een contact in ActiveCampaign (MailBlue). Alleen aangeroepen als
// TOOLS_CONFIG.activeCampaign.tagsAan true is. Maakt een ontbrekende tag aan.
const AC_BASE = "https://boonvakantieverhuur.api-us1.com/api/3";

async function ac(path: string, init?: RequestInit) {
  const res = await fetch(`${AC_BASE}${path}`, {
    ...init,
    headers: { "Api-Token": process.env.ACTIVECAMPAIGN_API_KEY!, "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  if (!res.ok) throw new Error(`ActiveCampaign ${res.status} op ${path.split("?")[0]}`);
  return res.json();
}

const tagIdCache = new Map<string, string>();

async function tagId(naam: string): Promise<string> {
  const bekend = tagIdCache.get(naam);
  if (bekend) return bekend;
  const data = await ac(`/tags?search=${encodeURIComponent(naam)}`);
  let tag = (data.tags || []).find((t: any) => t.tag === naam);
  if (!tag) tag = (await ac("/tags", { method: "POST", body: JSON.stringify({ tag: { tag: naam, tagType: "contact" } }) })).tag;
  tagIdCache.set(naam, tag.id);
  return tag.id;
}

export async function tagInActiveCampaign(email: string, tagNaam: string): Promise<void> {
  const data = await ac(`/contacts?email=${encodeURIComponent(email.toLowerCase().trim())}`);
  const contact = (data.contacts || [])[0];
  if (!contact) return; // geen contact = niets doen, niet aanmaken
  await ac("/contactTags", { method: "POST", body: JSON.stringify({ contactTag: { contact: contact.id, tag: await tagId(tagNaam) } }) });
}
