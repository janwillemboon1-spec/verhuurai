import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export type RoomType =
  | "living_room"
  | "bedroom"
  | "kitchen"
  | "bathroom"
  | "dining_room"
  | "outdoor"
  | "exterior"
  | "pool"
  | "view"
  | "workspace"
  | "hallway"
  | "other";

export type EnhancementModus = "safe" | "premium" | "hero";

export interface FotoAnalyse {
  room_type: RoomType;
  lighting: {
    brightness: "poor" | "average" | "good";
    natural_light: "poor" | "average" | "good";
    artificial_lights_visible: boolean;
    window_exposure: "underexposed" | "balanced" | "overexposed" | "not_applicable";
    shadow_level: "low" | "medium" | "high";
    color_temperature: "too_cold" | "balanced" | "too_warm";
  };
  photo_quality: {
    sharpness: "poor" | "average" | "good";
    resolution: "poor" | "average" | "good";
    noise: "low" | "medium" | "high";
    white_balance: "poor" | "average" | "good";
    contrast: "poor" | "average" | "good";
  };
  composition: {
    perspective_problem: boolean;
    vertical_lines_need_correction: boolean;
    main_focal_point: string;
    composition_quality: "poor" | "average" | "good";
  };
  presentation: {
    clutter_detected: boolean;
    bed_visible: boolean;
    bed_needs_styling: boolean;
    surfaces_need_cleanup: boolean;
    distracting_objects: string[];
  };
  must_preserve: string[];
  recommended_enhancements: string[];
  enhancement_strength: "subtle" | "moderate";
  risk_of_ai_hallucination: "low" | "medium" | "high";
}

export interface QCResultaat {
  property_integrity_score: number;
  visual_quality_score: number;
  professionalism_score: number;
  booking_appeal_score: number;
  ai_artifact_risk: "low" | "medium" | "high";
  misleading_changes_detected: string[];
  quality_improvements_detected: string[];
  approve: boolean;
  reason: string;
}

// ============================================================
// Stap 1 — Photo Analyzer
// ============================================================

const PHOTO_ANALYZER_PROMPT = `You are an expert vacation rental photographer, luxury hospitality stylist, real estate photo editor, and visual quality inspector.

Analyze this vacation rental listing photo.

Your task is to determine exactly what needs to be improved to make this photo more attractive, professional, premium, and booking-oriented while keeping the property truthful and recognizable.

Return ONLY valid JSON.

Analyze:

1. room_type
Choose one:
living_room
bedroom
kitchen
bathroom
dining_room
outdoor
exterior
pool
view
workspace
hallway
other

2. lighting
Analyze:
- brightness
- natural light
- window exposure
- visible artificial lights
- shadows
- color temperature

3. photo_quality
Analyze:
- sharpness
- resolution
- noise
- white balance
- contrast
- dynamic range

4. composition
Analyze:
- camera angle
- perspective
- vertical lines
- orientation
- visual balance
- main focal point

5. presentation
Analyze:
- clutter
- untidy elements
- bed presentation
- surface cleanliness
- distracting objects
- empty or lifeless areas

6. property_integrity
Identify important elements that MUST NOT be changed:
- architecture
- room layout
- windows
- doors
- furniture
- permanent fixtures
- views
- amenities

7. enhancement_recommendations
Recommend specific, subtle improvements.

Use this exact JSON structure:

{
  "room_type": "",
  "lighting": {
    "brightness": "poor|average|good",
    "natural_light": "poor|average|good",
    "artificial_lights_visible": true,
    "window_exposure": "underexposed|balanced|overexposed|not_applicable",
    "shadow_level": "low|medium|high",
    "color_temperature": "too_cold|balanced|too_warm"
  },
  "photo_quality": {
    "sharpness": "poor|average|good",
    "resolution": "poor|average|good",
    "noise": "low|medium|high",
    "white_balance": "poor|average|good",
    "contrast": "poor|average|good"
  },
  "composition": {
    "perspective_problem": true,
    "vertical_lines_need_correction": true,
    "main_focal_point": "",
    "composition_quality": "poor|average|good"
  },
  "presentation": {
    "clutter_detected": true,
    "bed_visible": false,
    "bed_needs_styling": false,
    "surfaces_need_cleanup": true,
    "distracting_objects": []
  },
  "must_preserve": [],
  "recommended_enhancements": [],
  "enhancement_strength": "subtle|moderate",
  "risk_of_ai_hallucination": "low|medium|high"
}`;

// ============================================================
// Stap 2 — Basisprompt
// ============================================================

const BASIS_PROMPT = `Transform this exact vacation rental listing photograph into a premium, professional hospitality photograph.

IMPORTANT: This is an enhancement task, NOT a redesign task.

Preserve the exact property and keep it completely recognizable.

DO NOT:
- change the architecture
- change the room dimensions
- change the room layout
- move, replace, remove, enlarge, or redesign permanent furniture
- add new windows, doors, rooms, or architectural elements
- change important amenities
- invent features that do not exist
- alter the actual view
- make the property look larger than it really is
- create fake renovations
- create unrealistic luxury upgrades

Improve the photograph using professional vacation rental and luxury hospitality photography standards.

Create:
- balanced, realistic exposure
- soft, natural-looking light
- realistic brightness
- improved dynamic range
- balanced window exposure
- natural white balance
- slightly warm and inviting tones
- realistic contrast
- natural sharpness
- improved clarity
- clean and detailed textures
- straight and professional-looking architectural lines
- a polished premium vacation rental photography look

The final result should look like the SAME REAL PROPERTY photographed by an experienced professional vacation rental photographer.

Make the property feel:
bright
clean
warm
premium
spacious
inviting
guest-ready
authentic

Avoid:
- excessive HDR
- overexposure
- unrealistic sunlight
- oversaturated colors
- orange color casts
- blue color casts
- plastic-looking surfaces
- excessive sharpness
- distorted furniture
- warped architecture
- fake decorations
- surreal styling
- unrealistic luxury

Prioritize realism and trustworthiness.

The final image must accurately represent what a guest will actually experience.`;

// ============================================================
// Stap 3 — Kamer-specifieke instructies
// ============================================================

const ROOM_SPECIFIC_PROMPTS: Partial<Record<RoomType, string>> = {
  living_room: `ROOM-SPECIFIC INSTRUCTIONS:

This is a living room or lounge area.

Prioritize creating a bright, comfortable and inviting atmosphere.

Enhance the sense of space naturally without changing the actual room size or layout.

Balance natural light from windows with the interior exposure.

If visible lamps are already present, make them appear naturally switched on with a subtle warm glow.

Enhance the seating area as the visual focal point.

Improve the appearance of:
- sofas
- cushions
- blankets
- rugs
- coffee tables
- wood
- fabrics
- natural materials

Remove only small temporary distractions.

Do not add furniture.

Do not change furniture positions.

Do not make the room look staged beyond what realistically exists.

Create the visual impression of a premium, welcoming vacation rental that guests can immediately imagine themselves staying in.`,

  bedroom: `ROOM-SPECIFIC INSTRUCTIONS:

This is a bedroom.

Create a premium boutique hotel atmosphere while preserving the exact room, furniture, bed, colors, and layout.

If the bed is visible:
- make the bedding look freshly made
- make sheets look clean and crisp
- arrange existing pillows neatly
- smooth obvious wrinkles naturally
- make the bed look inviting and hotel-ready

Do not:
- change the bed size
- add pillows that do not exist
- change the bedding color
- add fake luxury accessories
- change the furniture

Improve the bedroom lighting so it feels soft, warm, calm, and inviting.

Preserve realism at all times.`,

  kitchen: `ROOM-SPECIFIC INSTRUCTIONS:

This is a kitchen.

Make the kitchen look bright, clean, premium, and guest-ready.

Improve:
- natural light
- countertop appearance
- cabinet details
- metal surfaces
- wood textures
- tile
- appliances

Remove only small temporary distractions or obvious visual clutter.

Keep all appliances, cabinets, countertops, fixtures, and furniture exactly recognizable.

Do not:
- change materials
- add appliances
- remove important amenities
- redesign the kitchen
- make countertops larger
- add expensive finishes that do not exist

The kitchen should look like the exact same real kitchen, professionally photographed and carefully prepared for arriving guests.`,

  bathroom: `ROOM-SPECIFIC INSTRUCTIONS:

This is a bathroom.

Make the bathroom look exceptionally clean, bright, fresh, and premium.

Improve:
- lighting
- mirrors
- glass
- tiles
- shower
- vanity
- countertops
- metal fixtures
- towels

Make surfaces look clean and well-maintained.

Remove only small temporary distractions.

Preserve every permanent fixture and the exact layout.

Do not:
- redesign the bathroom
- change tiles
- replace the shower
- add luxury fixtures
- change materials
- create fake renovations

Create a subtle premium hotel or spa feeling while keeping the bathroom completely realistic.`,

  exterior: `ROOM-SPECIFIC INSTRUCTIONS:

This is an exterior property photograph.

Keep the building, architecture, garden, landscaping, driveway, pool, furniture, and surroundings exactly recognizable.

Improve:
- exposure
- natural lighting
- contrast
- color balance
- clarity
- architectural detail

If the sky is dull or overcast, improve it only with a realistic natural sky that matches the existing lighting conditions.

Do not:
- alter the architecture
- add a pool
- add a view
- change the garden significantly
- add mountains, ocean, or landmarks
- add luxury landscaping
- change the size of the property

The final image should look like the same property photographed on a naturally beautiful day.`,
};

// ============================================================
// Stap 5 — Enhancement-modi
// ============================================================

const MODE_BLOCKS: Record<EnhancementModus, string> = {
  safe: `Enhancement strength: subtle.

Only improve lighting, color, exposure, sharpness, clarity, and perspective.

Do not remove objects.

Do not add objects.

Do not modify furniture or styling.`,

  premium: `Enhancement strength: moderate.

Improve lighting, exposure, colors, sharpness, clarity, perspective, and overall presentation.

You may remove minor temporary visual distractions.

You may subtly improve the presentation of existing bedding, cushions, towels, and decorative objects.

Do not add significant new furniture or amenities.

The final result must remain a truthful representation of the actual property.`,

  hero: `This image will be used as a hero image and must create an exceptional first impression at thumbnail size.

Identify and emphasize the strongest visual selling point already present in the photograph.

Optimize:
- immediate visual impact
- brightness
- depth
- focal point
- composition
- emotional appeal
- perceived quality

Make the image more scroll-stopping while preserving the exact real property.

Do not create fake amenities or misleading features.

The image should feel premium and aspirational but completely believable.`,
};

// ============================================================
// Stap 6 — AI quality check
// ============================================================

const QC_PROMPT = `You are a strict quality control inspector for AI-enhanced vacation rental listing photography.

Compare the ORIGINAL image with the ENHANCED image.

Determine whether the enhanced image is still a truthful representation of the actual property.

Check for:

- changed architecture
- changed room dimensions
- changed room layout
- missing important furniture
- invented furniture
- altered amenities
- invented windows or doors
- fake views
- distorted geometry
- unrealistic lighting
- fake renovations
- excessive staging
- unrealistic colors
- warped objects
- AI artifacts
- duplicate objects
- distorted text
- misleading changes

Also score the improvement in:

lighting
professionalism
clarity
composition
premium appearance
booking appeal

Return ONLY valid JSON:

{
  "property_integrity_score": 0,
  "visual_quality_score": 0,
  "professionalism_score": 0,
  "booking_appeal_score": 0,
  "ai_artifact_risk": "low|medium|high",
  "misleading_changes_detected": [],
  "quality_improvements_detected": [],
  "approve": true,
  "reason": ""
}

Approve only if the image is a truthful representation of the original property and visually improves the original image.`;

function parseJson<T>(rawText: string): T {
  const clean = rawText.replace(/^```json?\n?/i, "").replace(/\n?```$/i, "").trim();
  return JSON.parse(clean) as T;
}

// ============================================================
// Analyse
// ============================================================

function fallbackAnalyse(): FotoAnalyse {
  return {
    room_type: "other",
    lighting: {
      brightness: "average",
      natural_light: "average",
      artificial_lights_visible: false,
      window_exposure: "not_applicable",
      shadow_level: "medium",
      color_temperature: "balanced",
    },
    photo_quality: {
      sharpness: "average",
      resolution: "average",
      noise: "low",
      white_balance: "average",
      contrast: "average",
    },
    composition: {
      perspective_problem: false,
      vertical_lines_need_correction: false,
      main_focal_point: "",
      composition_quality: "average",
    },
    presentation: {
      clutter_detected: false,
      bed_visible: false,
      bed_needs_styling: false,
      surfaces_need_cleanup: false,
      distracting_objects: [],
    },
    must_preserve: [],
    recommended_enhancements: [],
    enhancement_strength: "subtle",
    risk_of_ai_hallucination: "medium",
  };
}

export async function analyseFoto(imageBuffer: Buffer): Promise<FotoAnalyse> {
  const base64 = imageBuffer.toString("base64");

  try {
    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 800,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: base64 } },
            { type: "text", text: PHOTO_ANALYZER_PROMPT },
          ],
        },
      ],
    });

    const text = response.content[0].type === "text" ? response.content[0].text.trim() : "";
    return parseJson<FotoAnalyse>(text);
  } catch (err) {
    // Nooit overslaan bij een analysefout: verwerking gaat door met een terughoudende, generieke basis
    console.error("Foto-analyse mislukt, gebruik terughoudende fallback:", err);
    return fallbackAnalyse();
  }
}

export async function voerKwaliteitscheckUit(
  origineelBuffer: Buffer,
  resultaatBuffer: Buffer
): Promise<QCResultaat> {
  const origineelBase64 = origineelBuffer.toString("base64");
  const resultaatBase64 = resultaatBuffer.toString("base64");

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 500,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: "ORIGINAL IMAGE:" },
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: origineelBase64 } },
          { type: "text", text: "ENHANCED IMAGE:" },
          { type: "image", source: { type: "base64", media_type: "image/png", data: resultaatBase64 } },
          { type: "text", text: QC_PROMPT },
        ],
      },
    ],
  });

  const text = response.content[0].type === "text" ? response.content[0].text.trim() : "";
  return parseJson<QCResultaat>(text);
}

// ============================================================
// Promptbouw
// ============================================================

function bouwDynamischBlok(analyse: FotoAnalyse, extraInstructies?: string[]): string {
  const { lighting, photo_quality, composition, presentation } = analyse;

  const verbeteringen: string[] = [];
  if (lighting.brightness === "poor" || lighting.window_exposure === "underexposed") {
    verbeteringen.push("lift dark areas naturally");
  }
  if (lighting.window_exposure === "overexposed") {
    verbeteringen.push("recover window detail", "preserve highlight detail");
  }
  if (lighting.shadow_level === "high") {
    verbeteringen.push("reduce excessive shadows");
  }
  if (lighting.color_temperature === "too_cold") {
    verbeteringen.push("warm the color temperature slightly");
  }
  if (lighting.color_temperature === "too_warm") {
    verbeteringen.push("cool the color temperature slightly");
  }
  if (photo_quality.noise === "medium" || photo_quality.noise === "high") {
    verbeteringen.push("reduce image noise");
  }
  if (composition.perspective_problem) {
    verbeteringen.push("correct perspective subtly");
  }
  if (composition.vertical_lines_need_correction) {
    verbeteringen.push("straighten vertical architectural lines");
  }
  if (presentation.surfaces_need_cleanup) {
    verbeteringen.push("clean up and tidy visible surfaces");
  }
  if (presentation.bed_needs_styling) {
    verbeteringen.push("style the bed neatly and make it look freshly made");
  }
  if (presentation.clutter_detected || presentation.distracting_objects.length > 0) {
    const items = presentation.distracting_objects.length > 0
      ? presentation.distracting_objects.join(", ")
      : "minor temporary clutter";
    verbeteringen.push(`remove only these minor temporary distractions: ${items}`);
  }
  for (const aanbeveling of analyse.recommended_enhancements) {
    verbeteringen.push(aanbeveling);
  }

  const regels = [
    "PHOTO-SPECIFIC INSTRUCTIONS:",
    "",
    `Brightness is currently: ${lighting.brightness}.`,
    `Natural light is currently: ${lighting.natural_light}.`,
    `Window exposure is: ${lighting.window_exposure}.`,
    `Shadow level is: ${lighting.shadow_level}.`,
    `Color temperature is: ${lighting.color_temperature}.`,
    `Noise level is: ${photo_quality.noise}.`,
    `Perspective correction is needed: ${composition.perspective_problem}.`,
    `Vertical line correction is needed: ${composition.vertical_lines_need_correction}.`,
    `Clutter is detected: ${presentation.clutter_detected}.`,
    "",
    "Specific improvements:",
    ...verbeteringen.map((v) => `- ${v}`),
  ];

  if (analyse.must_preserve.length > 0) {
    regels.push("", "Elements that must be preserved exactly:", ...analyse.must_preserve.map((v) => `- ${v}`));
  }

  if (extraInstructies && extraInstructies.length > 0) {
    regels.push(
      "",
      "This is a corrected retry. Strictly avoid repeating these previously detected problems:",
      ...extraInstructies.map((v) => `- ${v}`)
    );
  }

  return regels.join("\n");
}

export function bouwEnhancementPrompt(
  analyse: FotoAnalyse,
  modus: EnhancementModus,
  extraInstructies?: string[]
): string {
  const delen = [BASIS_PROMPT];

  const kamerBlok = ROOM_SPECIFIC_PROMPTS[analyse.room_type];
  if (kamerBlok) {
    delen.push(kamerBlok);
  }

  delen.push(bouwDynamischBlok(analyse, extraInstructies));
  delen.push(MODE_BLOCKS[modus]);

  return delen.join("\n\n");
}

// ============================================================
// Geavanceerde herverwerking — camera angle + mensen toevoegen
// ============================================================

export type CameraAngleRichting =
  | "origineel"
  | "links"
  | "rechts"
  | "hoger"
  | "lager"
  | "recht_van_voren"
  | "breder";

export type GuestAantal = "1" | "2" | "familie" | "groep";
export type GuestType = "european" | "asian" | "south_american" | "african" | "middle_eastern" | "mixed";
export type GuestActiviteit = "relaxing" | "dining" | "swimming" | "working" | "arriving" | "family_time";
export type GuestZichtbaarheid = "subtiel" | "lifestyle" | "volledig";

const QUALITY_CONSTRAINTS_BLOK = `[QUALITY CONSTRAINTS]

The final image must look like a real professional photograph.

Avoid:
- distorted people
- unnatural hands
- duplicate limbs
- floating objects
- impossible geometry
- changed architecture
- fake amenities
- unrealistic furniture
- stock photo appearance

The property must remain the primary focus.`;

// "links" en "rechts" zijn de letterlijk aangeleverde teksten. De overige vier richtingen
// zijn geëxtrapoleerd volgens hetzelfde sjabloon (niet letterlijk aangeleverd).
const CAMERA_ANGLE_MODULES: Partial<Record<CameraAngleRichting, string>> = {
  links: `CAMERA ANGLE ADJUSTMENT:

Recreate this exact scene from a camera position slightly further to the left.

The camera should appear to have moved naturally to the left while still showing the same real room or property.

Maintain:
- the same architecture
- the same room
- the same furniture
- the same layout
- realistic spatial relationships

Generate only details that would naturally become visible from this slightly left-shifted camera position.

Do not redesign or invent the property.

Do not create impossible geometry.

Keep the perspective realistic, as if a professional photographer physically moved the camera slightly to the left.`,

  rechts: `CAMERA ANGLE ADJUSTMENT:

Recreate this exact scene from a camera position slightly further to the right.

The camera should appear to have moved naturally to the right while still showing the same real room or property.

Maintain:
- the same architecture
- the same room
- the same furniture
- the same layout
- realistic spatial relationships

Generate only details that would naturally become visible from this slightly right-shifted camera position.

Do not redesign or invent the property.

Do not create impossible geometry.

Keep the perspective realistic, as if a professional photographer physically moved the camera slightly to the right.`,

  hoger: `CAMERA ANGLE ADJUSTMENT:

Recreate this exact scene from a camera position slightly higher up, as if the photographer raised the camera a little.

The camera should appear to have moved naturally upward while still showing the same real room or property.

Maintain:
- the same architecture
- the same room
- the same furniture
- the same layout
- realistic spatial relationships

Generate only details that would naturally become visible from this slightly raised camera position.

Do not redesign or invent the property.

Do not create impossible geometry.

Keep the perspective realistic, as if a professional photographer physically raised the camera slightly.`,

  lager: `CAMERA ANGLE ADJUSTMENT:

Recreate this exact scene from a camera position slightly lower down, as if the photographer lowered the camera a little.

The camera should appear to have moved naturally downward while still showing the same real room or property.

Maintain:
- the same architecture
- the same room
- the same furniture
- the same layout
- realistic spatial relationships

Generate only details that would naturally become visible from this slightly lowered camera position.

Do not redesign or invent the property.

Do not create impossible geometry.

Keep the perspective realistic, as if a professional photographer physically lowered the camera slightly.`,

  recht_van_voren: `CAMERA ANGLE ADJUSTMENT:

Recreate this exact scene from a camera position that faces the room more directly straight-on, reducing any angled or oblique viewpoint.

The camera should appear to have moved naturally to a more frontal position while still showing the same real room or property.

Maintain:
- the same architecture
- the same room
- the same furniture
- the same layout
- realistic spatial relationships

Generate only details that would naturally become visible from this more frontal camera position.

Do not redesign or invent the property.

Do not create impossible geometry.

Keep the perspective realistic, as if a professional photographer physically repositioned the camera to face the room more directly.`,

  breder: `CAMERA ANGLE ADJUSTMENT:

Recreate this exact scene from a camera position slightly further back, giving a wider view of the space.

The camera should appear to have moved naturally backward while still showing the same real room or property.

Maintain:
- the same architecture
- the same room
- the same furniture
- the same layout
- realistic spatial relationships

Generate only details that would naturally become visible from this slightly wider camera position.

Do not redesign or invent the property.

Do not create impossible geometry.

Keep the perspective realistic, as if a professional photographer physically stepped back slightly with the camera.`,
};

export function bouwCameraAnglePrompt(richting: CameraAngleRichting, modus: EnhancementModus): string {
  const module = CAMERA_ANGLE_MODULES[richting];
  if (!module) {
    throw new Error(`Geen camera-angle module voor richting: ${richting}`);
  }
  return [BASIS_PROMPT, module, MODE_BLOCKS[modus], QUALITY_CONSTRAINTS_BLOK].join("\n\n");
}

const HUMAN_PRESENCE_BASIS = `HUMAN PRESENCE:

Add [NUMBER] realistic guests to the existing property photograph.

The people must look like natural vacation rental guests genuinely using and enjoying the space.

They must:
- be realistically sized for the environment
- have anatomically correct bodies and hands
- have natural facial features
- cast realistic shadows
- match the lighting direction
- match the color temperature of the scene
- interact naturally with the existing environment
- appear naturally integrated into the photograph

Do not make them look posed for a stock photo.

Do not make them stare directly at the camera unless explicitly requested.

Do not block important features of the property.

Do not make the people the main focus of the photograph.

The property must remain the hero of the image.`;

const GUEST_AANTAL_TEKST: Record<GuestAantal, string> = {
  "1": "one",
  "2": "two",
  familie: "a family of three or four",
  groep: "a small group of four to five",
};

const GUEST_TYPE_MODULES: Record<GuestType, string> = {
  european: "The guests should have a realistic European appearance.",
  asian: "The guests should have a realistic Asian appearance.",
  south_american: "The guests should have a realistic South American appearance.",
  african: "The guests should have a realistic African appearance.",
  middle_eastern: "The guests should have a realistic Middle Eastern appearance.",
  mixed: "Create a naturally diverse group of guests.",
};

// "arriving" heeft geen aangeleverde tekst — geëxtrapoleerd volgens hetzelfde sjabloon.
const GUEST_ACTIVITEIT_MODULES: Record<GuestActiviteit, string> = {
  relaxing: "Show the guests naturally relaxing and enjoying the space.\nTheir body language should feel casual and authentic.",
  dining: "Show the guests naturally enjoying a meal at the existing dining area.\nDo not alter the dining table or add unrealistic furniture.",
  swimming: "Show the guests naturally enjoying the existing swimming pool.\nTheir body positions and interaction with the water must look physically realistic.",
  working: "Show the guest naturally working in the existing workspace.\nDo not add a workspace if one does not already exist.",
  arriving: "Show the guests naturally arriving at the property, for example walking in with light luggage or approaching the entrance.\nKeep it candid and unposed, not a staged welcome scene.",
  family_time: "Show the guests naturally spending time together.\nCreate authentic interaction and relaxed body language.",
};

const GUEST_ZICHTBAARHEID_MODULES: Record<GuestZichtbaarheid, string> = {
  subtiel: `Keep the people visually secondary.

Position them naturally in the background or midground.

Do not show prominent facial details.

The image should primarily sell the property, while the people add atmosphere and a sense of lifestyle.`,
  lifestyle: `Show the people clearly enjoying the property.

Create an aspirational but believable vacation lifestyle scene.`,
  volledig: `Create a strong lifestyle-oriented hospitality image while keeping the property clearly visible and recognizable.`,
};

export function bouwMensenPrompt(
  aantal: GuestAantal,
  type: GuestType,
  activiteit: GuestActiviteit,
  zichtbaarheid: GuestZichtbaarheid,
  modus: EnhancementModus
): string {
  const basis = HUMAN_PRESENCE_BASIS.replace("[NUMBER]", GUEST_AANTAL_TEKST[aantal]);
  return [
    BASIS_PROMPT,
    basis,
    GUEST_TYPE_MODULES[type],
    GUEST_ACTIVITEIT_MODULES[activiteit],
    GUEST_ZICHTBAARHEID_MODULES[zichtbaarheid],
    MODE_BLOCKS[modus],
    QUALITY_CONSTRAINTS_BLOK,
  ].join("\n\n");
}
