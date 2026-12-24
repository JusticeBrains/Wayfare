import type { Briefing } from "../types/briefing";

export const EDITORIAL_COVERS = [
  "/src/assets/images/briefing_cover_transit_1798120799667.jpg",
  "/src/assets/images/briefing_cover_research_1798120809593.jpg",
  "/src/assets/images/briefing_cover_studio_1798120799925.jpg",
] as const;

export function pickCoverForCategory(category: string, index = 0): string {
  const lower = category.toLowerCase();
  if (
    lower.includes("urban") ||
    lower.includes("transit") ||
    lower.includes("policy") ||
    lower.includes("city")
  ) {
    return EDITORIAL_COVERS[0];
  }
  if (
    lower.includes("research") ||
    lower.includes("science") ||
    lower.includes("bio") ||
    lower.includes("energy")
  ) {
    return EDITORIAL_COVERS[1];
  }
  return EDITORIAL_COVERS[index % EDITORIAL_COVERS.length];
}

export interface SampleArticle {
  id: string;
  title: string;
  category: string;
  wordCount: number;
  text: string;
}

export const SAMPLE_ARTICLES: SampleArticle[] = [
  {
    id: "sample-sodium-ion",
    title: "Grid-Scale Sodium-Ion Storage: Manufacturing Field Notes",
    category: "Energy",
    wordCount: 318,
    text: `Research Memo: Sodium-Ion Stationary Storage Supply Chain (Q4 Review)

1. Why Utilities Are Re-evaluating Lithium-Iron-Phosphate (LFP)
While LFP remains dominant for passenger EVs due to volumetric energy density, stationary grid installations face different constraints. Footprint on substation land is far cheaper than vehicle chassis space, whereas thermal runaway insurance and cold-weather derating dominate total lifecycle cost. Recent pilot deployments in northern China and Scandinavia show sodium-ion cells retaining roughly 88 percent of discharge capacity at minus twenty degrees Celsius without active cabin heating.

2. Cathode Chemistry Tradeoffs
Three primary cathode architectures are competing for gigafactory floor space: layered transition metal oxides, Prussian blue analogues, and polyanionic compounds. Layered oxides mirror existing lithium NMC coating lines, allowing manufacturers to retool idle lines within nine months. However, polyanionic cathodes offer far higher cycle stability—exceeding 6,000 full depth-of-discharge cycles—which aligns closely with daily solar peak-shifting contracts that demand fifteen-year asset warranties.

3. The Hard Carbon Anode Bottleneck
Unlike lithium cells, sodium ions cannot intercalate efficiently into standard graphite anodes. Manufacturers rely instead on disordered hard carbon derived from biomass precursors such as coconut shells, bamboo waste, or resin-derived coal pitch. Scaling consistent pore-size distribution at industrial tonnage remains the largest cost swing variable. Current cell-level pricing sits near seventy-two dollars per kilowatt-hour at pilot scale, but supply chain models indicate sub-forty-five-dollar packs once hard carbon calcination plants reach ten-gigawatt annual capacity.

4. Key Takeaway for Infrastructure Planners
Sodium-ion will not displace lithium in long-range aviation or premium sedans. Its decisive wedge is four-hour peak shaving in cold climates and telecom backup cabinets where zero-volt shipping safety eliminates hazardous-freight surcharges.`,
  },
  {
    id: "sample-transit-priority",
    title: "Bus Rapid Transit Signal Priority: Corridor Performance Notes",
    category: "Urban Policy",
    wordCount: 284,
    text: `Corridor Field Report: Conditional Transit Signal Priority (TSP) Across Twelve Arterials

Executive Context
Cities routinely spend hundreds of millions on rail extensions while overlooking the single highest-return intervention on existing surface corridors: giving buses reliable green waves through congested intersections. Over eighteen months, we tracked twelve high-frequency bus corridors before and after deploying cellular vehicle-to-infrastructure signal priority paired with all-door boarding.

Operational Findings
Average end-to-end travel times dropped by 17 percent during morning peak hours, but the more transformative shift occurred in schedule reliability. Standard deviation between scheduled and actual headway fell by 38 percent. When buses stop bunching in pairs, agencies can maintain five-minute frequencies with two fewer vehicles per corridor—directly reducing driver overtime and fleet wear.

Why Unconditional Priority Fails
Early implementations granted immediate green extensions to every approaching bus, which created cross-street queue spillback and triggered political backlash from local merchants. Modern conditional priority resolves this by checking real-time vehicle occupancy and schedule adherence first. Only buses running more than ninety seconds behind schedule—or carrying more than thirty passengers—request a twelve-second green extension or early green recall.

Implementation Checklist
Hardware cost averaged forty-two thousand dollars per intersection, largely covered by upgrading legacy traffic controllers. The decisive institutional hurdle was not engineering; it was aligning municipal traffic engineering departments—historically measured solely on private car throughput—around person-throughput per signal cycle.`,
  },
  {
    id: "sample-crispr-delivery",
    title: "In-Vivo Base Editing Beyond the Liver: Delivery Review",
    category: "Biotech",
    wordCount: 268,
    text: `Literature Synthesis: Extrahepatic Lipid Nanoparticle Delivery for Base Editors

Current Clinical Baseline
First-generation in-vivo CRISPR and base-editing therapies achieved remarkable clinical durability by targeting hepatocytes. Because standard lipid nanoparticles naturally adsorb apolipoprotein E in circulation, they clear rapidly into the liver with minimal engineering. Reaching lung epithelium, hematopoietic stem cells, or cardiac tissue without triggering systemic hepatotoxicity remains the central translational hurdle.

Selective Organ Targeting (SORT) Chemistry
Recent preclinical studies demonstrate that adding a fifth permanently charged lipid component shifts nanoparticle tropism dramatically. Cationic supplemental lipids redirect payloads toward pulmonary endothelial cells, whereas anionic compositions preferentially accumulate in splenic macrophages and bone marrow niches. Importantly, adjusting apparent surface pKa between 6.2 and 7.4 governs endosomal escape efficiency once cells internalize the particle.

Dosage and Repeat-Administration Constraints
Unlike small-molecule drugs, base-editing therapies aim for single-dose durability, yet incomplete tissue editing still motivates low-toxicity redosing regimens. Replacing standard polyethylene glycol coatings with zwitterionic polymer lipids reduced anti-PEG antibody formation in non-human primates by more than seventy percent, opening a credible path toward staged multi-dose protocols for neuromuscular disorders.

Open Questions for Next Year
Manufacturing reproducibility of five-component microfluidic formulations at clinical scale and long-term off-target deamination profiling across non-dividing neurons will determine which candidates reach Phase II trials.`,
  },
];

export const INITIAL_BRIEFINGS: Briefing[] = [
  {
    id: "briefing-starter-transit",
    title: "How Signal Priority Eliminates Bus Bunching on Commuter Arterials",
    category: "Urban Policy",
    summary:
      "An eighteen-month corridor study reveals how conditional signal priority cuts headway variance by 38 percent without gridlocking cross streets.",
    takeaways: [
      "Conditional green extensions reduce peak travel times by 17 percent and headway variance by 38 percent.",
      "Prioritizing only late or high-occupancy buses prevents cross-street queue spillback.",
      "Measuring person-throughput per signal cycle matters more than hardware cost.",
    ],
    format: "concise",
    voice: "Kore",
    narratorStyle:
      "Clear, measured editorial anchor with natural cadence and crisp diction",
    coverImage: EDITORIAL_COVERS[0],
    createdAt: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    archived: false,
    sourceWordCount: 284,
    chapters: [
      {
        id: "ch-starter-transit-1",
        title: "Why Reliability Beats Raw Top Speed",
        narrationText:
          "Cities routinely spend hundreds of millions of dollars on rail extensions while overlooking one of the fastest improvements available on surface streets: giving high-frequency buses reliable green waves through congested intersections. Over eighteen months across twelve major corridors, pairing cellular signal priority with all-door boarding cut morning peak travel times by seventeen percent. Even more important for daily riders, schedule variance dropped by thirty-eight percent. Once buses stop bunching in pairs, transit agencies can hold five-minute headways with fewer vehicles on the road.",
        estimatedSeconds: 36,
        audioReady: false,
        completed: false,
      },
      {
        id: "ch-starter-transit-2",
        title: "Conditional Priority and the Governance Hurdle",
        narrationText:
          "Early signal-priority rollouts often triggered pushback because they extended green lights for every approaching bus, backing up cross-street traffic. Modern conditional priority solves that tradeoff by checking real-time schedule adherence and passenger load before requesting a change. Only buses running more than ninety seconds late, or carrying over thirty riders, trigger a brief twelve-second extension. At forty-two thousand dollars per intersection, the real barrier is rarely hardware. It is shifting traffic departments from counting private cars to measuring total people moved through every signal cycle.",
        estimatedSeconds: 37,
        audioReady: false,
        completed: false,
      },
    ],
  },
  {
    id: "briefing-starter-sodium",
    title: "Sodium-Ion Grid Storage and the Hard Carbon Bottleneck",
    category: "Energy",
    summary:
      "Why cold-weather stationary storage is driving a shift toward sodium-ion cells—and why biomass hard carbon scaling sets the floor on pack pricing.",
    takeaways: [
      "Sodium-ion retains roughly 88 percent capacity at minus twenty degrees Celsius without active heating.",
      "Polyanionic cathodes exceed 6,000 full cycles, matching fifteen-year utility warranties.",
      "Scaling consistent hard carbon anodes is the decisive cost lever below forty-five dollars per kilowatt-hour.",
    ],
    format: "dialogue",
    voice: "Kore",
    secondVoice: "Charon",
    narratorStyle:
      "Engaging, direct briefing voice as if explaining research to a colleague",
    coverImage: EDITORIAL_COVERS[1],
    createdAt: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
    archived: false,
    sourceWordCount: 318,
    chapters: [
      {
        id: "ch-starter-sodium-1",
        title: "Cold Weather Economics for Stationary Grids",
        narrationText:
          "Alex: Most battery coverage focuses on electric cars, where packing energy into a tight chassis is everything. Why are grid operators taking a fresh look at sodium-ion?\nSam: Because substations have plenty of land, and utilities care far more about cold-weather performance and fire insurance than shaving a few kilograms. Field pilots in northern climates show sodium cells holding nearly eighty-eight percent of their capacity at minus twenty degrees Celsius without power-hungry heating systems.\nAlex: And on longevity, polyanionic cathodes are now clearing six thousand full cycles—right in line with fifteen-year solar peak-shifting contracts.",
        dialogueTurns: [
          {
            speaker: "Alex",
            text: "Most battery coverage focuses on electric cars, where packing energy into a tight chassis is everything. Why are grid operators taking a fresh look at sodium-ion?",
          },
          {
            speaker: "Sam",
            text: "Because substations have plenty of land, and utilities care far more about cold-weather performance and fire insurance than shaving a few kilograms. Field pilots in northern climates show sodium cells holding nearly eighty-eight percent of their capacity at minus twenty degrees Celsius without power-hungry heating systems.",
          },
          {
            speaker: "Alex",
            text: "And on longevity, polyanionic cathodes are now clearing six thousand full cycles, right in line with fifteen-year solar peak-shifting contracts.",
          },
        ],
        estimatedSeconds: 39,
        audioReady: false,
        completed: false,
      },
      {
        id: "ch-starter-sodium-2",
        title: "Solving the Hard Carbon Supply Chain",
        narrationText:
          "Sam: The real bottleneck isn't sodium itself—it's the anode. Sodium ions won't fit cleanly into standard graphite, so cell makers depend on disordered hard carbon made from coconut shells, bamboo waste, or coal pitch.\nAlex: Right now pilot cells sit around seventy-two dollars per kilowatt-hour, which is still close to lithium iron phosphate. What unlocks the drop below forty-five dollars?\nSam: Industrial-scale calcination plants that keep pore sizes uniform at ten-gigawatt tonnage. Once that matures, sodium-ion owns four-hour peak shaving and zero-volt safe telecom backup.",
        dialogueTurns: [
          {
            speaker: "Sam",
            text: "The real bottleneck isn't sodium itself, it's the anode. Sodium ions won't fit cleanly into standard graphite, so cell makers depend on disordered hard carbon made from coconut shells, bamboo waste, or coal pitch.",
          },
          {
            speaker: "Alex",
            text: "Right now pilot cells sit around seventy-two dollars per kilowatt-hour, which is still close to lithium iron phosphate. What unlocks the drop below forty-five dollars?",
          },
          {
            speaker: "Sam",
            text: "Industrial-scale calcination plants that keep pore sizes uniform at ten-gigawatt tonnage. Once that matures, sodium-ion owns four-hour peak shaving and zero-volt safe telecom backup.",
          },
        ],
        estimatedSeconds: 38,
        audioReady: false,
        completed: false,
      },
    ],
  },
];

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}
