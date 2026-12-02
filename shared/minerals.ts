// Reference set used by both the server (to constrain the model's answer)
// and the app (to run the look-alike tests offline).
// null on a property = that test doesn't apply (e.g. streak on a whole rock).

export type StreakAnswer =
  | 'white' | 'gray' | 'greenblack' | 'redbrown' | 'brown' | 'green' | 'blue' | 'metal';
export type Magnet = 'none' | 'weak' | 'strong';
export type Acid = 'yes' | 'weak' | 'no';
export type ValueTier = 'precious' | 'ore' | 'indicator' | 'gem' | 'common';

export interface Mineral {
  id: string;
  name: string;
  kind: 'mineral' | 'rock';
  hardness: [number, number] | null; // Mohs
  streak: StreakAnswer[] | null;
  magnet: Magnet[]; // responses consistent with this mineral
  sg: number | null; // specific gravity (typical)
  acid: Acid | null; // reaction to vinegar / dilute acid
  malleable: boolean | null;
  value: ValueTier;
  note: string; // one line, plain language, for prospectors
  wiki: string; // Wikipedia page title for a reference photo
}

const M = (m: Mineral) => m;

export const MINERALS: Mineral[] = [
  // ── Precious / native metals
  M({ id: 'gold', name: 'Gold', kind: 'mineral', hardness: [2.5, 3], streak: ['metal'], magnet: ['none'], sg: 19.3, acid: 'no', malleable: true, value: 'precious',
    note: 'Soft, very heavy and dents rather than breaks. Stays the same buttery yellow in shade and sun.', wiki: 'Gold' }),
  M({ id: 'silver', name: 'Native silver', kind: 'mineral', hardness: [2.5, 3], streak: ['metal'], magnet: ['none'], sg: 10.5, acid: 'no', malleable: true, value: 'precious',
    note: 'Tarnishes gray to black; usually wiry or in thin sheets. Very heavy and bendable.', wiki: 'Silver' }),
  M({ id: 'copper', name: 'Native copper', kind: 'mineral', hardness: [2.5, 3], streak: ['metal'], magnet: ['none'], sg: 8.9, acid: 'no', malleable: true, value: 'ore',
    note: 'Copper-red where fresh, often coated green. Heavy and bendable.', wiki: 'Native copper' }),

  // ── Sulfides and metallic ore minerals
  M({ id: 'pyrite', name: 'Pyrite', kind: 'mineral', hardness: [6, 6.5], streak: ['greenblack', 'gray'], magnet: ['none'], sg: 5.0, acid: 'no', malleable: false, value: 'indicator',
    note: '"Fool\'s gold." Brassy, often cubes. Too hard to scratch with a knife and shatters instead of denting. Can carry invisible gold.', wiki: 'Pyrite' }),
  M({ id: 'chalcopyrite', name: 'Chalcopyrite', kind: 'mineral', hardness: [3.5, 4], streak: ['greenblack', 'gray'], magnet: ['none'], sg: 4.2, acid: 'no', malleable: false, value: 'ore',
    note: 'Main copper ore. Deeper brassy yellow than pyrite, often with a rainbow tarnish. A knife scratches it.', wiki: 'Chalcopyrite' }),
  M({ id: 'marcasite', name: 'Marcasite', kind: 'mineral', hardness: [6, 6.5], streak: ['gray', 'greenblack'], magnet: ['none'], sg: 4.9, acid: 'no', malleable: false, value: 'common',
    note: 'Paler than pyrite, often in cockscomb or radiating crusts. Crumbles to white powder over time.', wiki: 'Marcasite' }),
  M({ id: 'arsenopyrite', name: 'Arsenopyrite', kind: 'mineral', hardness: [5.5, 6], streak: ['gray'], magnet: ['none'], sg: 6.1, acid: 'no', malleable: false, value: 'indicator',
    note: 'Silver-white, heavy, smells of garlic when struck. A classic gold pathfinder. Contains arsenic: wash hands.', wiki: 'Arsenopyrite' }),
  M({ id: 'galena', name: 'Galena', kind: 'mineral', hardness: [2.5, 2.75], streak: ['gray'], magnet: ['none'], sg: 7.5, acid: 'no', malleable: false, value: 'ore',
    note: 'Lead ore. Bright lead-gray cubes that break into smaller cubes. Very heavy. Often carries silver.', wiki: 'Galena' }),
  M({ id: 'sphalerite', name: 'Sphalerite', kind: 'mineral', hardness: [3.5, 4], streak: ['white', 'brown'], magnet: ['none'], sg: 4.0, acid: 'no', malleable: false, value: 'ore',
    note: 'Zinc ore. Resinous yellow-brown to black. Pale streak even when the crystal is dark.', wiki: 'Sphalerite' }),
  M({ id: 'magnetite', name: 'Magnetite', kind: 'mineral', hardness: [5.5, 6.5], streak: ['gray'], magnet: ['strong'], sg: 5.2, acid: 'no', malleable: false, value: 'indicator',
    note: 'Black and strongly magnetic. Main part of black sand, which collects with placer gold.', wiki: 'Magnetite' }),
  M({ id: 'hematite', name: 'Hematite', kind: 'mineral', hardness: [5.5, 6.5], streak: ['redbrown'], magnet: ['none', 'weak'], sg: 5.3, acid: 'no', malleable: false, value: 'common',
    note: 'Silver-gray to red-black, but always a red-brown streak. Iron ore.', wiki: 'Hematite' }),
  M({ id: 'goethite', name: 'Goethite / limonite', kind: 'mineral', hardness: [4, 5.5], streak: ['brown'], magnet: ['none'], sg: 4.0, acid: 'no', malleable: false, value: 'indicator',
    note: 'Rusty yellow-brown iron oxide. Boxwork limonite in quartz marks weathered sulfides: sample it.', wiki: 'Goethite' }),
  M({ id: 'cinnabar', name: 'Cinnabar', kind: 'mineral', hardness: [2, 2.5], streak: ['redbrown'], magnet: ['none'], sg: 8.1, acid: 'no', malleable: false, value: 'ore',
    note: 'Mercury ore. Bright red, soft and very heavy. Don\'t heat it, and wash hands after handling.', wiki: 'Cinnabar' }),
  M({ id: 'stibnite', name: 'Stibnite', kind: 'mineral', hardness: [2, 2], streak: ['gray'], magnet: ['none'], sg: 4.6, acid: 'no', malleable: false, value: 'ore',
    note: 'Antimony ore. Lead-gray bladed or needle crystals, soft enough to scratch with a fingernail. Common in Nevada gold districts.', wiki: 'Stibnite' }),
  M({ id: 'molybdenite', name: 'Molybdenite', kind: 'mineral', hardness: [1, 1.5], streak: ['gray', 'greenblack'], magnet: ['none'], sg: 4.7, acid: 'no', malleable: false, value: 'ore',
    note: 'Soft, greasy blue-gray flakes that mark paper like pencil lead. Porphyry copper indicator.', wiki: 'Molybdenite' }),
  M({ id: 'scheelite', name: 'Scheelite', kind: 'mineral', hardness: [4.5, 5], streak: ['white'], magnet: ['none'], sg: 6.0, acid: 'no', malleable: false, value: 'ore',
    note: 'Tungsten ore. Pale, glassy and surprisingly heavy. Glows bright blue-white under shortwave UV.', wiki: 'Scheelite' }),
  M({ id: 'wolframite', name: 'Wolframite', kind: 'mineral', hardness: [4, 4.5], streak: ['redbrown', 'brown', 'gray'], magnet: ['none', 'weak'], sg: 7.3, acid: 'no', malleable: false, value: 'ore',
    note: 'Tungsten ore. Dark brown-black bladed crystals, very heavy, one perfect cleavage.', wiki: 'Wolframite' }),
  M({ id: 'cassiterite', name: 'Cassiterite', kind: 'mineral', hardness: [6, 7], streak: ['white', 'brown'], magnet: ['none'], sg: 6.9, acid: 'no', malleable: false, value: 'ore',
    note: 'Tin ore. Brown-black, very hard and very heavy, with a pale streak.', wiki: 'Cassiterite' }),
  M({ id: 'chromite', name: 'Chromite', kind: 'mineral', hardness: [5.5, 5.5], streak: ['brown'], magnet: ['none', 'weak'], sg: 4.6, acid: 'no', malleable: false, value: 'ore',
    note: 'Chrome ore. Black grains in serpentinite, with a brown streak (magnetite\'s is black).', wiki: 'Chromite' }),
  M({ id: 'bornite', name: 'Bornite', kind: 'mineral', hardness: [3, 3], streak: ['gray'], magnet: ['none'], sg: 5.1, acid: 'no', malleable: false, value: 'ore',
    note: '"Peacock ore." Copper ore that tarnishes purple and blue; bronze on a fresh break.', wiki: 'Bornite' }),
  M({ id: 'tetrahedrite', name: 'Tetrahedrite', kind: 'mineral', hardness: [3.5, 4], streak: ['gray', 'brown'], magnet: ['none'], sg: 4.9, acid: 'no', malleable: false, value: 'ore',
    note: 'Steel-gray copper sulfosalt that often carries silver.', wiki: 'Tetrahedrite' }),
  M({ id: 'pyrrhotite', name: 'Pyrrhotite', kind: 'mineral', hardness: [3.5, 4.5], streak: ['gray'], magnet: ['weak', 'strong'], sg: 4.6, acid: 'no', malleable: false, value: 'indicator',
    note: 'Bronze-colored and magnetic, unlike pyrite. Associated with nickel and copper.', wiki: 'Pyrrhotite' }),
  M({ id: 'ilmenite', name: 'Ilmenite', kind: 'mineral', hardness: [5, 6], streak: ['gray'], magnet: ['none', 'weak'], sg: 4.7, acid: 'no', malleable: false, value: 'common',
    note: 'Black titanium-iron oxide in black sand, weakly magnetic at most.', wiki: 'Ilmenite' }),

  // ── Copper oxides
  M({ id: 'malachite', name: 'Malachite', kind: 'mineral', hardness: [3.5, 4], streak: ['green'], magnet: ['none'], sg: 3.9, acid: 'weak', malleable: false, value: 'indicator',
    note: 'Bright banded green copper carbonate. Marks copper mineralization nearby.', wiki: 'Malachite' }),
  M({ id: 'azurite', name: 'Azurite', kind: 'mineral', hardness: [3.5, 4], streak: ['blue'], magnet: ['none'], sg: 3.8, acid: 'weak', malleable: false, value: 'indicator',
    note: 'Deep blue copper carbonate, often found with malachite.', wiki: 'Azurite' }),
  M({ id: 'chrysocolla', name: 'Chrysocolla', kind: 'mineral', hardness: [2, 4], streak: ['white', 'green', 'blue'], magnet: ['none'], sg: 2.2, acid: 'no', malleable: false, value: 'indicator',
    note: 'Blue-green, light and often sticks to the tongue. A copper oxide-zone mineral.', wiki: 'Chrysocolla' }),
  M({ id: 'cuprite', name: 'Cuprite', kind: 'mineral', hardness: [3.5, 4], streak: ['redbrown'], magnet: ['none'], sg: 6.1, acid: 'no', malleable: false, value: 'ore',
    note: 'Dark red copper oxide, often with native copper.', wiki: 'Cuprite' }),
  M({ id: 'turquoise', name: 'Turquoise', kind: 'mineral', hardness: [5, 6], streak: ['white', 'green', 'blue'], magnet: ['none'], sg: 2.7, acid: 'no', malleable: false, value: 'gem',
    note: 'Sky-blue to green with dark matrix veins. Nevada is a major source.', wiki: 'Turquoise' }),

  // ── Gangue and common minerals
  M({ id: 'quartz', name: 'Quartz', kind: 'mineral', hardness: [7, 7], streak: ['white'], magnet: ['none'], sg: 2.65, acid: 'no', malleable: false, value: 'common',
    note: 'Glassy, scratches glass and steel. Rusty, vuggy or banded quartz is worth sampling for gold.', wiki: 'Quartz' }),
  M({ id: 'calcite', name: 'Calcite', kind: 'mineral', hardness: [3, 3], streak: ['white'], magnet: ['none'], sg: 2.7, acid: 'yes', malleable: false, value: 'common',
    note: 'Often mistaken for quartz, but a knife scratches it and it fizzes in acid.', wiki: 'Calcite' }),
  M({ id: 'dolomite', name: 'Dolomite', kind: 'mineral', hardness: [3.5, 4], streak: ['white'], magnet: ['none'], sg: 2.85, acid: 'weak', malleable: false, value: 'common',
    note: 'Like calcite but only fizzes when powdered. Often curved, pearly crystals.', wiki: 'Dolomite (mineral)' }),
  M({ id: 'fluorite', name: 'Fluorite', kind: 'mineral', hardness: [4, 4], streak: ['white'], magnet: ['none'], sg: 3.2, acid: 'no', malleable: false, value: 'common',
    note: 'Glassy cubes or octahedra in purple, green or yellow. Often fluoresces.', wiki: 'Fluorite' }),
  M({ id: 'barite', name: 'Barite', kind: 'mineral', hardness: [3, 3.5], streak: ['white'], magnet: ['none'], sg: 4.5, acid: 'no', malleable: false, value: 'common',
    note: 'Looks like ordinary white gangue but feels far too heavy for its size.', wiki: 'Baryte' }),
  M({ id: 'gypsum', name: 'Gypsum', kind: 'mineral', hardness: [2, 2], streak: ['white'], magnet: ['none'], sg: 2.3, acid: 'no', malleable: false, value: 'common',
    note: 'Soft enough to scratch with a fingernail. Clear (selenite), fibrous or chalky.', wiki: 'Gypsum' }),
  M({ id: 'muscovite', name: 'Mica (muscovite)', kind: 'mineral', hardness: [2, 2.5], streak: ['white'], magnet: ['none'], sg: 2.8, acid: 'no', malleable: false, value: 'common',
    note: 'Flaky, shiny sheets that peel apart. Weathered mica flakes in a pan fool many beginners.', wiki: 'Muscovite' }),
  M({ id: 'biotite', name: 'Mica (biotite)', kind: 'mineral', hardness: [2.5, 3], streak: ['white', 'gray'], magnet: ['none', 'weak'], sg: 3.0, acid: 'no', malleable: false, value: 'common',
    note: 'Black mica. Weathers to brassy flakes that look like gold in the pan but float and crumble.', wiki: 'Biotite' }),
  M({ id: 'feldspar', name: 'Feldspar', kind: 'mineral', hardness: [6, 6.5], streak: ['white'], magnet: ['none'], sg: 2.6, acid: 'no', malleable: false, value: 'common',
    note: 'Blocky pink, white or gray crystals with flat cleavage faces. The most common mineral in granite.', wiki: 'Feldspar' }),
  M({ id: 'garnet', name: 'Garnet', kind: 'mineral', hardness: [6.5, 7.5], streak: ['white'], magnet: ['none', 'weak'], sg: 3.9, acid: 'no', malleable: false, value: 'gem',
    note: 'Round dark-red to brown crystals, hard and fairly heavy. Common in black-sand concentrates.', wiki: 'Garnet' }),
  M({ id: 'tourmaline', name: 'Tourmaline', kind: 'mineral', hardness: [7, 7.5], streak: ['white'], magnet: ['none'], sg: 3.1, acid: 'no', malleable: false, value: 'gem',
    note: 'Long striated prisms, usually black (schorl), with a rounded triangular cross-section.', wiki: 'Tourmaline' }),
  M({ id: 'opal', name: 'Opal', kind: 'mineral', hardness: [5.5, 6.5], streak: ['white'], magnet: ['none'], sg: 2.1, acid: 'no', malleable: false, value: 'gem',
    note: 'Glassy to waxy, light; precious opal shows play of color. Nevada\'s Virgin Valley is famous for it.', wiki: 'Opal' }),
  M({ id: 'jasper', name: 'Jasper / chert', kind: 'mineral', hardness: [6.5, 7], streak: ['white'], magnet: ['none'], sg: 2.6, acid: 'no', malleable: false, value: 'common',
    note: 'Dense, opaque, very hard quartz with a smooth curved fracture. Red, brown, yellow or green.', wiki: 'Jasper' }),

  // ── Rocks and common finds
  M({ id: 'granite', name: 'Granite', kind: 'rock', hardness: null, streak: null, magnet: ['none'], sg: 2.7, acid: 'no', malleable: false, value: 'common',
    note: 'Speckled, coarse grains of quartz, feldspar and mica.', wiki: 'Granite' }),
  M({ id: 'basalt', name: 'Basalt', kind: 'rock', hardness: null, streak: null, magnet: ['none', 'weak'], sg: 3.0, acid: 'no', malleable: false, value: 'common',
    note: 'Dark, fine-grained lava rock, often with gas holes. May tug weakly on a magnet.', wiki: 'Basalt' }),
  M({ id: 'rhyolite', name: 'Rhyolite', kind: 'rock', hardness: null, streak: null, magnet: ['none'], sg: 2.5, acid: 'no', malleable: false, value: 'common',
    note: 'Light-colored volcanic rock, often flow-banded. Host to many Nevada epithermal gold-silver deposits.', wiki: 'Rhyolite' }),
  M({ id: 'andesite', name: 'Andesite', kind: 'rock', hardness: null, streak: null, magnet: ['none', 'weak'], sg: 2.6, acid: 'no', malleable: false, value: 'common',
    note: 'Gray to purple volcanic rock with small light crystals. Altered (bleached, clay-rich) andesite can host gold veins.', wiki: 'Andesite' }),
  M({ id: 'obsidian', name: 'Obsidian', kind: 'rock', hardness: [5, 5.5], streak: ['white'], magnet: ['none'], sg: 2.4, acid: 'no', malleable: false, value: 'common',
    note: 'Natural volcanic glass with sharp, shell-shaped breaks.', wiki: 'Obsidian' }),
  M({ id: 'pumice', name: 'Pumice', kind: 'rock', hardness: null, streak: null, magnet: ['none'], sg: 0.9, acid: 'no', malleable: false, value: 'common',
    note: 'Frothy, very light volcanic rock. Some pieces float.', wiki: 'Pumice' }),
  M({ id: 'serpentinite', name: 'Serpentinite', kind: 'rock', hardness: null, streak: null, magnet: ['none', 'weak', 'strong'], sg: 2.6, acid: 'no', malleable: false, value: 'indicator',
    note: 'Green, waxy, slick rock. Host to chromite, nickel, platinum-group metals and some gold.', wiki: 'Serpentinite' }),
  M({ id: 'gossan', name: 'Gossan (iron cap)', kind: 'rock', hardness: null, streak: ['brown', 'redbrown'], magnet: ['none', 'weak'], sg: 3.2, acid: 'no', malleable: false, value: 'indicator',
    note: 'Rusty, cavernous, weathered cap over sulfide bodies. Prime sampling target.', wiki: 'Gossan' }),
  M({ id: 'sandstone', name: 'Sandstone', kind: 'rock', hardness: null, streak: null, magnet: ['none'], sg: 2.3, acid: 'no', malleable: false, value: 'common',
    note: 'Cemented sand grains; rough and gritty to the touch.', wiki: 'Sandstone' }),
  M({ id: 'limestone', name: 'Limestone', kind: 'rock', hardness: [3, 3], streak: ['white'], magnet: ['none'], sg: 2.7, acid: 'yes', malleable: false, value: 'common',
    note: 'Gray to tan, fizzes in acid. Contacts with intrusions can host skarn (tungsten, copper, gold).', wiki: 'Limestone' }),
  M({ id: 'marble', name: 'Marble', kind: 'rock', hardness: [3, 3], streak: ['white'], magnet: ['none'], sg: 2.7, acid: 'yes', malleable: false, value: 'common',
    note: 'Recrystallized limestone with a sugary texture. Fizzes in acid.', wiki: 'Marble' }),
  M({ id: 'schist', name: 'Schist', kind: 'rock', hardness: null, streak: null, magnet: ['none'], sg: 2.8, acid: 'no', malleable: false, value: 'common',
    note: 'Flaky, sparkly layered rock rich in mica.', wiki: 'Schist' }),
  M({ id: 'slate', name: 'Slate', kind: 'rock', hardness: null, streak: null, magnet: ['none'], sg: 2.75, acid: 'no', malleable: false, value: 'common',
    note: 'Fine-grained rock that splits into flat, thin sheets.', wiki: 'Slate' }),
  M({ id: 'conglomerate', name: 'Conglomerate', kind: 'rock', hardness: null, streak: null, magnet: ['none'], sg: 2.6, acid: null, malleable: false, value: 'common',
    note: 'Rounded pebbles cemented together. Ancient stream gravels can carry placer gold.', wiki: 'Conglomerate (geology)' }),
  M({ id: 'petrified-wood', name: 'Petrified wood', kind: 'rock', hardness: [6.5, 7], streak: ['white'], magnet: ['none'], sg: 2.6, acid: 'no', malleable: false, value: 'gem',
    note: 'Wood replaced by silica; you can still see growth rings and bark texture.', wiki: 'Petrified wood' }),
  M({ id: 'slag', name: 'Slag', kind: 'rock', hardness: null, streak: null, magnet: ['none', 'weak', 'strong'], sg: 3.2, acid: 'no', malleable: false, value: 'common',
    note: 'Glassy, bubbly smelter waste found near old mill sites. Often mistaken for meteorites or ore.', wiki: 'Slag' }),
  M({ id: 'meteorite', name: 'Meteorite', kind: 'rock', hardness: null, streak: ['white', 'gray'], magnet: ['strong', 'weak'], sg: 3.6, acid: 'no', malleable: false, value: 'gem',
    note: 'Rare. Real ones are heavy, magnetic, have a thin fusion crust and no bubbles. Most suspects turn out to be magnetite or slag.', wiki: 'Meteorite' }),
];

export const MINERAL_BY_ID: Record<string, Mineral> = Object.fromEntries(MINERALS.map((m) => [m.id, m]));
