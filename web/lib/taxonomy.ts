// Departments and the categories inside them. A product's `cat` is one category name below.
// A category may sit in two departments (e.g. "Sink mixers" in Taps and in Kitchen).
// Urdu names live in lib/i18n/ur/catalog.ts.

export type Dept = { slug: string; name: string; img: string; cats: string[] };

export const DEPTS: Dept[] = [
  {
    slug: "bathroom-fittings",
    name: "Bathroom Fittings",
    img: "/img/vanity-brass.jpg",
    cats: [
      "Wash basins", "Bathroom sinks", "Toilets / WC", "Western commodes", "Indian toilets", "Toilet seats", "Urinals",
      "Bathtubs", "Shower cabins", "Bathroom cabinets", "Mirrors", "Towel racks", "Soap dishes", "Toilet paper holders", "Robe hooks",
    ],
  },
  {
    slug: "taps-faucets",
    name: "Taps & Faucets",
    img: "/img/p-tap.jpg",
    cats: [
      "Basin mixers", "Kitchen taps", "Wall-mounted taps", "Pillar taps", "Bib taps", "Shower mixers", "Sink mixers",
      "Angle valves", "Concealed mixers", "Sensor taps",
    ],
  },
  {
    slug: "shower-items",
    name: "Shower Items",
    img: "/img/rain-walnut.jpg",
    cats: ["Shower heads", "Hand showers", "Shower pipes", "Shower arms", "Shower panels", "Rain showers", "Shower sets", "Shower curtains", "Shower diverters"],
  },
  {
    slug: "pipes-fittings",
    name: "Plumbing Pipes & Fittings",
    img: "/img/cat/pvc-pipes.jpg",
    cats: [
      "PVC pipes", "UPVC pipes", "PPRC pipes", "HDPE pipes", "GI pipes", "Elbows", "Tees", "Sockets", "Reducers",
      "Pipe unions", "Pipe clamps", "Pipe connectors", "Nipples", "End caps",
    ],
  },
  {
    slug: "water-supply",
    name: "Water Supply",
    img: "/img/plastic-tanks.jpg",
    cats: [
      "Water tanks", "Water tank fittings", "Float valves", "Non-return valves", "Gate valves", "Ball valves", "Check valves",
      "Pressure valves", "Water pumps", "Booster pumps",
    ],
  },
  {
    slug: "drainage",
    name: "Drainage",
    img: "/img/cat/channel-drains.jpg",
    cats: ["Floor drains", "Shower drains", "Drain covers", "Waste pipes", "Bottle traps", "P-traps", "S-traps", "Gully traps", "Channel drains", "Manhole covers"],
  },
  {
    slug: "bathroom-accessories",
    name: "Bathroom Accessories",
    img: "/img/cat/towel-rings.jpg",
    cats: ["Towel holders", "Towel rings", "Soap dispensers", "Toothbrush holders", "Bathroom shelves", "Toilet brushes", "Dustbins", "Laundry baskets", "Hand dryers"],
  },
  {
    slug: "kitchen-sink",
    name: "Kitchen & Sink",
    img: "/img/kitchen.jpg",
    cats: ["Kitchen sinks", "Stainless steel sinks", "Sink strainers", "Sink waste fittings", "Sink mixers", "Kitchen faucets", "Sink traps", "Flexible hoses"],
  },
  {
    slug: "installation",
    name: "Installation Materials",
    img: "/img/cat/screws-and-bolts.jpg",
    cats: ["Teflon tape", "PVC glue", "Pipe sealant", "Silicone sealant", "Rubber washers", "O-rings", "Screws and bolts", "Pipe clips", "Plumbing clamps"],
  },
  {
    slug: "heaters-flush",
    name: "Water Heaters & Flush",
    img: "/img/cat/instant-water-heaters.jpg",
    cats: [
      "Geysers", "Instant water heaters", "Electric water heaters", "Gas water heaters", "Flush tanks", "Flush valves",
      "Cistern mechanisms", "Toilet flush buttons", "Hand bidet sprays", "Muslim showers",
    ],
  },
  {
    slug: "tiles",
    name: "Tiles & Finishing",
    img: "/img/cat/floor-tiles.jpg",
    cats: ["Wall tiles", "Floor tiles", "Ceramic tiles", "Porcelain tiles", "Tile grout", "Tile adhesive", "Tile spacers", "Tile trims"],
  },
  {
    slug: "household-plastic",
    name: "Household Plastic",
    img: "/img/stools.jpg",
    cats: ["Stools", "Buckets", "Storage crates", "Bathroom sets"],
  },
];

/** URL slug for a department or category name: "Toilets / WC" -> "toilets-wc". */
export const slugOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** Every category name, in menu order, without repeats. */
export const ALL_CATS: string[] = [...new Set(DEPTS.flatMap((d) => d.cats))];

/** Department(s) a category belongs to. */
export const deptsOf = (cat: string) => DEPTS.filter((d) => d.cats.includes(cat));

/** First department of a category (for breadcrumbs). */
export const deptOf = (cat: string): Dept | undefined => DEPTS.find((d) => d.cats.includes(cat));
