import type { SeasonEffectType } from "./seasonalEffectsHelpers.ts";

export type CalendarBoardNumber = 1 | 2 | 3 | 4;

export type CalendarMotionPattern = "rising" | "falling" | "swirl" | "burst" | "float";

export interface CalendarBoardMeta {
  board: CalendarBoardNumber;
  title: string;
  shortLabel: string;
  rangeLabel: string;
  referenceImage: string;
}

export interface GlobalCalendarMotion {
  index: number;
  code: string;
  id: string;
  board: CalendarBoardNumber;
  name: string;
  dateLabel: string;
  shapeName: string;
  shapeKind: string;
  motionPattern: CalendarMotionPattern;
  motionLabel: string;
  primaryColor: string;
  secondaryColor: string;
  bgColor: string;
  accentColor: string;
  legacySeasonType: SeasonEffectType;
}

export const CALENDAR_BOARDS: readonly CalendarBoardMeta[] = [
  {
    board: 1,
    title: "Religious, Sacred & Poya",
    shortLabel: "Religious & Poya",
    rangeLabel: "01–25",
    referenceImage: "/assets/aistudio/Gemini_Generated_Image_e03f98fdb5606a2f_eb396deb.jpeg",
  },
  {
    board: 2,
    title: "Cultural & Traditional",
    shortLabel: "Cultural",
    rangeLabel: "26–50",
    referenceImage: "/assets/aistudio/Gemini_Generated_Image_e03f98fdb5606a2f__1__0e4b7f68.jpeg",
  },
  {
    board: 3,
    title: "Human, Family & Social",
    shortLabel: "Human & Social",
    rangeLabel: "51–75",
    referenceImage: "/assets/aistudio/Gemini_Generated_Image_e03f98fdb5606a2f__2__f68cea96.jpeg",
  },
  {
    board: 4,
    title: "Animal, Nature & Interest",
    shortLabel: "Animal & Nature",
    rangeLabel: "76–100",
    referenceImage: "/assets/aistudio/Gemini_Generated_Image_e03f98fdb5606a2f__3__f02f5f4c.jpeg",
  },
] as const;

type RawMotionTuple = readonly [
  index: number,
  board: CalendarBoardNumber,
  idSlug: string,
  name: string,
  dateLabel: string,
  shapeName: string,
  shapeKind: string,
  motionPattern: CalendarMotionPattern,
  primaryColor: string,
  secondaryColor: string,
  bgColor: string,
  accentColor: string,
  legacySeasonType: SeasonEffectType,
];

const MOTION_PATTERN_LABEL: Record<CalendarMotionPattern, string> = {
  rising: "Rising",
  falling: "Falling",
  swirl: "Swirl",
  burst: "Burst",
  float: "Float",
};

const RAW_CALENDAR_MOTIONS: readonly RawMotionTuple[] = [
  // BOARD 1 (01–25): Religious, Sacred & Poya Days
  [1, 1, "duruthu-poya", "Duruthu Poya", "Jan", "Sacred Stupa", "stupa", "rising", "#fbbf24", "#fde68a", "#1e293b", "#f59e0b", "vesak"],
  [2, 1, "navam-poya", "Navam Poya", "Feb", "Sacred Elephant", "elephant", "swirl", "#f59e0b", "#fed7aa", "#1f2937", "#fbbf24", "vesak"],
  [3, 1, "medin-poya", "Medin Poya", "Mar", "Bodhi Leaf", "bodhi_leaf", "rising", "#4ade80", "#f9a8d4", "#14532d", "#86efac", "spring"],
  [4, 1, "bak-poya", "Bak Poya", "Apr", "Dharma Wheel", "dharma_wheel", "swirl", "#fbbf24", "#f9a8d4", "#1e1b4b", "#fde047", "vesak"],
  [5, 1, "vesak-poya", "Vesak Poya", "May", "Vesak Lantern", "vesak_lantern", "rising", "#fbbf24", "#f472b6", "#312e81", "#fde68a", "vesak"],
  [6, 1, "poson-poya", "Poson Poya", "Jun", "Mihintale Rock", "mountain", "rising", "#e2e8f0", "#86efac", "#1e293b", "#fde047", "vesak"],
  [7, 1, "esala-poya", "Esala Poya", "Jul", "Casket & Flame", "flame_casket", "rising", "#fb923c", "#fde047", "#431407", "#f59e0b", "diwali"],
  [8, 1, "nikini-poya", "Nikini Poya", "Aug", "Dharma Scroll", "scroll", "float", "#fcd34d", "#f9a8d4", "#1e293b", "#fbbf24", "vesak"],
  [9, 1, "binara-poya", "Binara Poya", "Sep", "Jasmine Flower", "jasmine", "rising", "#ffffff", "#fde68a", "#1e293b", "#fbbf24", "vesak"],
  [10, 1, "vap-poya", "Vap Poya", "Oct", "Rice Sheaf", "wheat", "float", "#fbbf24", "#f9a8d4", "#3f2e12", "#fde047", "autumn"],
  [11, 1, "il-poya", "Il Poya", "Nov", "Lotus Lamp", "lotus_lamp", "rising", "#fbbf24", "#f472b6", "#1e1b4b", "#fde68a", "vesak"],
  [12, 1, "unduvap-poya", "Unduvap Poya", "Dec", "Sri Pada Footprint", "footprint", "rising", "#fde68a", "#86efac", "#1e293b", "#fbbf24", "vesak"],
  [13, 1, "diwali", "Diwali", "Nov", "Diya Lamp", "diya", "rising", "#fbbf24", "#fb923c", "#3b0764", "#fde047", "diwali"],
  [14, 1, "eid-al-fitr", "Eid al-Fitr", "Shawwal", "Crescent Moon", "crescent", "float", "#fde047", "#93c5fd", "#0f172a", "#fbbf24", "new_year"],
  [15, 1, "eid-al-adha", "Eid al-Adha", "Dhu al-Hijjah", "Islamic Star", "islamic_star", "float", "#fbbf24", "#38bdf8", "#0f172a", "#fde047", "new_year"],
  [16, 1, "christmas", "Christmas", "Dec 25", "Christmas Star", "christmas_star", "falling", "#ffffff", "#fde047", "#0f3d3e", "#f59e0b", "christmas"],
  [17, 1, "easter", "Easter", "Mar/Apr", "Easter Lily", "lily", "rising", "#ffffff", "#fde68a", "#1e3a5f", "#a7f3d0", "spring"],
  [18, 1, "good-friday", "Good Friday", "Mar/Apr", "Cross & Thorns", "cross", "float", "#d6d3d1", "#fbbf24", "#1c1917", "#a8a29e", "new_year"],
  [19, 1, "hanukkah", "Hanukkah", "Kislev", "Menorah", "menorah", "rising", "#60a5fa", "#fde047", "#0f172a", "#93c5fd", "new_year"],
  [20, 1, "rosh-hashanah", "Rosh Hashanah", "Tishrei", "Shofar", "shofar", "swirl", "#f59e0b", "#ef4444", "#271710", "#fcd34d", "autumn"],
  [21, 1, "yom-kippur", "Yom Kippur", "Tishrei", "White Dove", "dove", "float", "#ffffff", "#cbd5e1", "#0f172a", "#e2e8f0", "christmas"],
  [22, 1, "holi", "Holi", "Mar", "Powder Splatter", "splatter", "burst", "#ec4899", "#22d3ee", "#1e1b4b", "#fde047", "diwali"],
  [23, 1, "maha-shivaratri", "Maha Shivaratri", "Feb/Mar", "Trishula", "trishula", "rising", "#fbbf24", "#38bdf8", "#0f172a", "#f59e0b", "diwali"],
  [24, 1, "buddha-purnima", "Buddha Purnima", "May", "Seated Buddha", "buddha", "rising", "#fbbf24", "#86efac", "#1e293b", "#fde68a", "vesak"],
  [25, 1, "guru-nanak-gurpurab", "Guru Nanak Gurpurab", "Nov", "Khanda", "khanda", "rising", "#f97316", "#fde047", "#431407", "#fbbf24", "diwali"],

  // BOARD 2 (26–50): Cultural & Traditional Festivals
  [26, 2, "lunar-new-year", "Lunar New Year", "Jan/Feb", "Red Lantern", "red_lantern", "rising", "#ef4444", "#fbbf24", "#450a0a", "#fde047", "diwali"],
  [27, 2, "lantern-festival", "Lantern Festival", "Feb", "Floating Lantern", "vesak_lantern", "rising", "#fb923c", "#fde047", "#1e1b4b", "#fbbf24", "vesak"],
  [28, 2, "songkran", "Songkran", "Apr", "Water Splash", "water_drop", "burst", "#38bdf8", "#bae6fd", "#0c4a6e", "#7dd3fc", "spring"],
  [29, 2, "sinhala-tamil-new-year", "Sinhala & Tamil New Year", "Apr", "Surya Sun", "sun", "swirl", "#f59e0b", "#ef4444", "#7c2d12", "#fcd34d", "avurudu"],
  [30, 2, "thai-pongal", "Thai Pongal", "Jan", "Pongal Pot", "pongal_pot", "rising", "#f59e0b", "#84cc16", "#431407", "#fde047", "avurudu"],
  [31, 2, "mid-autumn-festival", "Mid-Autumn Festival", "Sep/Oct", "Mooncake", "mooncake", "float", "#fbbf24", "#f8fafc", "#1e1b4b", "#fde68a", "autumn"],
  [32, 2, "dragon-boat-festival", "Dragon Boat Festival", "Jun", "Zongzi Dumpling", "zongzi", "swirl", "#22c55e", "#ef4444", "#064e3b", "#fbbf24", "spring"],
  [33, 2, "day-of-the-dead", "Day of the Dead", "Nov 1–2", "Sugar Skull", "skull", "swirl", "#f97316", "#f43f5e", "#2e1065", "#fde047", "diwali"],
  [34, 2, "st-patricks-day", "St. Patrick's Day", "Mar 17", "Shamrock", "shamrock", "falling", "#22c55e", "#fbbf24", "#052e16", "#4ade80", "spring"],
  [35, 2, "oktoberfest", "Oktoberfest", "Sep/Oct", "Bavarian Pretzel", "pretzel", "falling", "#d97706", "#fef08a", "#1e3a8a", "#fbbf24", "autumn"],
  [36, 2, "thanksgiving", "Thanksgiving", "Nov", "Cornucopia", "maple_leaf", "falling", "#ea580c", "#fbbf24", "#431407", "#fb923c", "autumn"],
  [37, 2, "halloween", "Halloween", "Oct 31", "Jack-o'-Lantern", "pumpkin", "swirl", "#f97316", "#a855f7", "#1e1b4b", "#fb923c", "autumn"],
  [38, 2, "carnival-mardi-gras", "Carnival / Mardi Gras", "Feb/Mar", "Carnival Mask", "mask", "swirl", "#a855f7", "#fbbf24", "#3b0764", "#22c55e", "diwali"],
  [39, 2, "bastille-day", "Bastille Day", "Jul 14", "Eiffel Tower", "eiffel", "burst", "#3b82f6", "#ef4444", "#0f172a", "#ffffff", "new_year"],
  [40, 2, "independence-day-usa", "Independence Day", "Jul 4", "Starburst", "starburst", "burst", "#ef4444", "#60a5fa", "#0f172a", "#ffffff", "new_year"],
  [41, 2, "loy-krathong", "Loy Krathong", "Nov", "Krathong Basket", "lotus_lamp", "float", "#f472b6", "#fde047", "#1e1b4b", "#fbbf24", "vesak"],
  [42, 2, "hanami-sakura", "Hanami / Sakura", "Apr", "Sakura Petal", "sakura", "falling", "#f9a8d4", "#fbcfe8", "#1e293b", "#f472b6", "spring"],
  [43, 2, "chuseok", "Chuseok", "Sep/Oct", "Full Moon", "full_moon", "float", "#fef08a", "#f9a8d4", "#1e1b4b", "#fde047", "autumn"],
  [44, 2, "hogmanay", "Hogmanay", "Dec 31", "Fireball", "fireball", "swirl", "#f97316", "#fde047", "#0f172a", "#fb923c", "new_year"],
  [45, 2, "guy-fawkes-night", "Guy Fawkes Night", "Nov 5", "Bonfire Spark", "fireball", "rising", "#fb923c", "#fde047", "#1c1917", "#f97316", "diwali"],
  [46, 2, "winter-solstice", "Winter Solstice", "Dec 21", "Holly Leaf", "holly", "falling", "#22c55e", "#ef4444", "#0f3d3e", "#bae6fd", "christmas"],
  [47, 2, "summer-solstice", "Summer Solstice", "Jun 21", "Sun Wheel", "sun", "rising", "#fbbf24", "#f97316", "#431407", "#fde047", "avurudu"],
  [48, 2, "spring-equinox", "Spring Equinox", "Mar 20", "Butterfly", "butterfly", "float", "#f472b6", "#4ade80", "#14532d", "#fde047", "spring"],
  [49, 2, "autumn-equinox", "Autumn Equinox", "Sep 22", "Maple Leaf", "maple_leaf", "falling", "#ea580c", "#f59e0b", "#431407", "#fb923c", "autumn"],
  [50, 2, "burns-night", "Burns Night", "Jan 25", "Scottish Thistle", "thistle", "float", "#a855f7", "#22c55e", "#1e1b4b", "#c084fc", "new_year"],

  // BOARD 3 (51–75): Human, Family & Social Days
  [51, 3, "mothers-day", "Mother's Day", "May", "Rose Blossom", "rose", "swirl", "#fb7185", "#f9a8d4", "#881337", "#fecdd3", "valentine"],
  [52, 3, "fathers-day", "Father's Day", "Jun", "Oak Leaf", "oak_leaf", "falling", "#d97706", "#fbbf24", "#1e293b", "#f59e0b", "autumn"],
  [53, 3, "world-childrens-day", "World Children's Day", "Nov 20", "Pinwheel", "pinwheel", "rising", "#38bdf8", "#f472b6", "#0f172a", "#fde047", "spring"],
  [54, 3, "grandparents-day", "Grandparents Day", "Sep", "Hand in Hand", "heart", "float", "#fbbf24", "#93c5fd", "#1e293b", "#fde68a", "valentine"],
  [55, 3, "teachers-day", "Teachers' Day", "Oct 5", "Apple & Book", "book", "rising", "#ef4444", "#fde047", "#1e293b", "#fbbf24", "autumn"],
  [56, 3, "intl-womens-day", "International Women's Day", "Mar 8", "Mimosa Flower", "mimosa", "swirl", "#fde047", "#f472b6", "#4c1d95", "#f9a8d4", "spring"],
  [57, 3, "intl-mens-day", "International Men's Day", "Nov 19", "Laurel Leaf", "laurel", "float", "#4ade80", "#fbbf24", "#0f172a", "#86efac", "new_year"],
  [58, 3, "earth-day", "Earth Day", "Apr 22", "Earth Seedling", "seedling", "rising", "#22c55e", "#38bdf8", "#052e16", "#4ade80", "spring"],
  [59, 3, "world-environment-day", "World Environment Day", "Jun 5", "Recycled Leaf", "recycle_leaf", "swirl", "#22c55e", "#86efac", "#064e3b", "#4ade80", "spring"],
  [60, 3, "world-water-day", "World Water Day", "Mar 22", "Water Droplet", "water_drop", "falling", "#38bdf8", "#bae6fd", "#0c4a6e", "#7dd3fc", "christmas"],
  [61, 3, "world-health-day", "World Health Day", "Apr 7", "Healing Heart", "healing_heart", "rising", "#ef4444", "#fca5a5", "#1e293b", "#f87171", "valentine"],
  [62, 3, "world-mental-health-day", "World Mental Health Day", "Oct 10", "Green Ribbon", "ribbon", "float", "#22c55e", "#86efac", "#052e16", "#4ade80", "spring"],
  [63, 3, "valentines-day", "Valentine's Day", "Feb 14", "Floating Heart", "heart", "rising", "#fb7185", "#fda4af", "#881337", "#fecdd3", "valentine"],
  [64, 3, "world-peace-day", "World Peace Day", "Sep 21", "Flying Dove", "dove", "float", "#ffffff", "#86efac", "#0f172a", "#e2e8f0", "christmas"],
  [65, 3, "human-rights-day", "Human Rights Day", "Dec 10", "Flame Torch", "torch", "rising", "#fb923c", "#fde047", "#1e293b", "#fbbf24", "diwali"],
  [66, 3, "intl-day-of-happiness", "Day of Happiness", "Mar 20", "Smiley Sun", "smiley", "burst", "#fde047", "#fb923c", "#1e293b", "#facc15", "avurudu"],
  [67, 3, "world-oceans-day", "World Oceans Day", "Jun 8", "Ocean Wave", "wave", "swirl", "#38bdf8", "#0ea5e9", "#0c4a6e", "#7dd3fc", "christmas"],
  [68, 3, "world-book-day", "World Book Day", "Apr 23", "Open Book", "book", "float", "#fde68a", "#cbd5e1", "#1e293b", "#fbbf24", "autumn"],
  [69, 3, "world-music-day", "World Music Day", "Jun 21", "Treble Clef", "music_note", "swirl", "#f472b6", "#38bdf8", "#1e1b4b", "#fde047", "diwali"],
  [70, 3, "intl-youth-day", "International Youth Day", "Aug 12", "Energy Spark", "lightning", "burst", "#fde047", "#38bdf8", "#0f172a", "#fbbf24", "new_year"],
  [71, 3, "world-senior-citizens-day", "Senior Citizens Day", "Aug 21", "Warm Sun", "sun", "float", "#fbbf24", "#fde68a", "#3f2e12", "#fcd34d", "avurudu"],
  [72, 3, "intl-nurses-day", "International Nurses Day", "May 12", "Red Cross", "medical_cross", "rising", "#ef4444", "#ffffff", "#1e293b", "#f87171", "valentine"],
  [73, 3, "world-doctors-day", "World Doctors' Day", "Mar 30", "Caduceus", "caduceus", "float", "#38bdf8", "#ffffff", "#0f172a", "#7dd3fc", "christmas"],
  [74, 3, "world-food-day", "World Food Day", "Oct 16", "Wheat Stalk", "wheat", "falling", "#fbbf24", "#f97316", "#3f2e12", "#fde047", "autumn"],
  [75, 3, "intl-labor-day", "Labor Day / May Day", "May 1", "Gear Wheel", "gear", "swirl", "#94a3b8", "#f472b6", "#1e293b", "#e2e8f0", "new_year"],

  // BOARD 4 (76–100): Animal, Nature & Interest Days
  [76, 4, "world-animal-day", "World Animal Day", "Oct 4", "Paw Print", "paw", "swirl", "#e2e8f0", "#fbbf24", "#1e293b", "#cbd5e1", "autumn"],
  [77, 4, "world-wildlife-day", "World Wildlife Day", "Mar 3", "Wildlife Shield", "shield", "float", "#4ade80", "#86efac", "#052e16", "#22c55e", "spring"],
  [78, 4, "global-tiger-day", "Global Tiger Day", "Jul 29", "Tiger Silhouette", "tiger", "swirl", "#f97316", "#4ade80", "#1c1917", "#fb923c", "autumn"],
  [79, 4, "world-elephant-day", "World Elephant Day", "Aug 12", "Elephant", "elephant", "float", "#cbd5e1", "#86efac", "#1e293b", "#94a3b8", "autumn"],
  [80, 4, "world-lion-day", "World Lion Day", "Aug 10", "Lion Silhouette", "lion", "float", "#fbbf24", "#fde68a", "#271710", "#f59e0b", "avurudu"],
  [81, 4, "world-whale-day", "World Whale Day", "Feb", "Whale Tail", "whale_tail", "swirl", "#38bdf8", "#bae6fd", "#0c4a6e", "#7dd3fc", "christmas"],
  [82, 4, "world-penguin-day", "World Penguin Day", "Apr 25", "Penguin", "penguin", "falling", "#e2e8f0", "#38bdf8", "#0f172a", "#bae6fd", "christmas"],
  [83, 4, "world-bee-day", "World Bee Day", "May 20", "Honeybee", "bee", "swirl", "#fde047", "#f59e0b", "#271710", "#facc15", "avurudu"],
  [84, 4, "world-cat-day", "World Cat Day", "Aug 8", "Cat Face", "cat", "float", "#e2e8f0", "#f472b6", "#1e293b", "#cbd5e1", "valentine"],
  [85, 4, "world-dog-day", "World Dog Day", "Aug 26", "Dog Silhouette", "dog", "swirl", "#fbbf24", "#e2e8f0", "#1e293b", "#fde68a", "autumn"],
  [86, 4, "world-panda-day", "World Panda Day", "Mar 16", "Giant Panda", "panda", "float", "#ffffff", "#4ade80", "#052e16", "#86efac", "spring"],
  [87, 4, "world-sea-turtle-day", "World Sea Turtle Day", "Jun 16", "Sea Turtle", "turtle", "swirl", "#2dd4bf", "#7dd3fc", "#0c4a6e", "#5eead4", "spring"],
  [88, 4, "world-gorilla-day", "World Gorilla Day", "Sep 24", "Gorilla", "gorilla", "float", "#94a3b8", "#4ade80", "#052e16", "#cbd5e1", "spring"],
  [89, 4, "world-rhino-day", "World Rhino Day", "Sep 22", "Rhino Horn", "rhino", "float", "#cbd5e1", "#86efac", "#1e293b", "#94a3b8", "autumn"],
  [90, 4, "world-bird-day", "World Bird Day", "May", "Flying Bird", "dove", "float", "#e2e8f0", "#bae6fd", "#0f172a", "#93c5fd", "spring"],
  [91, 4, "world-forest-day", "World Forest Day", "Mar 21", "Pine Tree", "pine_tree", "falling", "#22c55e", "#86efac", "#052e16", "#4ade80", "spring"],
  [92, 4, "arbor-day", "Arbor Day", "Last Fri Apr", "Tree Sapling", "seedling", "rising", "#4ade80", "#86efac", "#052e16", "#22c55e", "spring"],
  [93, 4, "world-habitat-day", "World Habitat Day", "First Mon Oct", "Birdhouse", "birdhouse", "float", "#d97706", "#86efac", "#1e293b", "#fbbf24", "autumn"],
  [94, 4, "world-meteorological-day", "Meteorological Day", "Mar 23", "Weather Cloud", "cloud", "falling", "#cbd5e1", "#fde047", "#0f172a", "#38bdf8", "christmas"],
  [95, 4, "intl-space-day", "International Space Day", "May", "Rocket Ship", "rocket", "rising", "#e2e8f0", "#fb923c", "#0f172a", "#38bdf8", "new_year"],
  [96, 4, "world-photography-day", "World Photography Day", "Aug 19", "Camera", "camera", "burst", "#e2e8f0", "#fde047", "#0f172a", "#94a3b8", "new_year"],
  [97, 4, "world-science-day", "World Science Day", "Nov 10", "Atom Ring", "atom", "swirl", "#38bdf8", "#a855f7", "#0f172a", "#7dd3fc", "new_year"],
  [98, 4, "world-art-day", "World Art Day", "Apr 15", "Painter Palette", "palette", "burst", "#f472b6", "#38bdf8", "#1e1b4b", "#fde047", "diwali"],
  [99, 4, "world-bicycle-day", "World Bicycle Day", "Jun 3", "Bicycle", "bicycle", "float", "#e2e8f0", "#38bdf8", "#0f172a", "#94a3b8", "new_year"],
  [100, 4, "intl-chess-day", "International Chess Day", "Jul 20", "Chess Knight", "chess_knight", "float", "#f8fafc", "#cbd5e1", "#0f172a", "#e2e8f0", "new_year"],
] as const;

export const GLOBAL_CALENDAR_MOTIONS: readonly GlobalCalendarMotion[] = RAW_CALENDAR_MOTIONS.map(
  ([
    index,
    board,
    idSlug,
    name,
    dateLabel,
    shapeName,
    shapeKind,
    motionPattern,
    primaryColor,
    secondaryColor,
    bgColor,
    accentColor,
    legacySeasonType,
  ]) => ({
    index,
    code: String(index).padStart(2, "0"),
    id: `cal-${String(index).padStart(2, "0")}-${idSlug}`,
    board,
    name,
    dateLabel,
    shapeName,
    shapeKind,
    motionPattern,
    motionLabel: MOTION_PATTERN_LABEL[motionPattern],
    primaryColor,
    secondaryColor,
    bgColor,
    accentColor,
    legacySeasonType,
  })
);

const MOTION_BY_ID = new Map<string, GlobalCalendarMotion>(
  GLOBAL_CALENDAR_MOTIONS.map((m) => [m.id, m])
);

export function getGlobalCalendarMotionById(
  id: string | null | undefined
): GlobalCalendarMotion | null {
  if (!id || typeof id !== "string") return null;
  return MOTION_BY_ID.get(id.trim()) || null;
}

export function filterGlobalCalendarMotions(
  options: {
    board?: CalendarBoardNumber | "all";
    query?: string;
    motionPattern?: CalendarMotionPattern | "all";
  } = {}
): GlobalCalendarMotion[] {
  const board = options.board ?? "all";
  const motionPattern = options.motionPattern ?? "all";
  const q = (options.query || "").trim().toLowerCase();

  return GLOBAL_CALENDAR_MOTIONS.filter((item) => {
    if (board !== "all" && item.board !== board) return false;
    if (motionPattern !== "all" && item.motionPattern !== motionPattern) return false;
    if (!q) return true;
    return (
      item.code.includes(q) ||
      item.name.toLowerCase().includes(q) ||
      item.dateLabel.toLowerCase().includes(q) ||
      item.shapeName.toLowerCase().includes(q) ||
      item.motionLabel.toLowerCase().includes(q)
    );
  });
}
