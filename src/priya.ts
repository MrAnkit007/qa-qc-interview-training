// ─── Priya's coursework ──────────────────────────────────────────────────────
// This training space is shared study material: Ankit and Priya Chand both
// prepare from it. These panels carry Priya's WSU coursework, mapped module
// by module in ~/workspace/wsu-uni-content/priya-work.md from the child
// extracts priya-extract-food-a.md, priya-extract-research-b.md,
// priya-extract-nutrition-c.md and priya-extract-methods-d.md in that folder.
//
// Honesty rules carried in every panel:
// - Every panel is labelled "Priya's coursework". Nothing here is Ankit's
//   work, experience or results, and Ankit must never claim it in his
//   interviews. In Priya's interviews it is hers to claim, with the caveats.
// - The joint MATH7016 Nature of Data assignment is marked co-authored;
//   Priya's individual questions are not identifiable in the file.
// - The Nice Chicken quality manual is meat FSMS study material, co-submitted
//   with Annie Lata Das. It says nothing about Priya's views on meat and is
//   not Ankit's product preference. It contains NO numeric critical limits.
// - Bitter-leaf research: Priya's report; volunteer team work co-authored
//   with Ankit per his account. Iron/selenium were proposed, never done —
//   proximate only. Store 3 protein carries the transcription correction
//   (28.76, not 22.76), which reverses the report's protein conclusion.
// - Omega-3 survey: DHA formula and correlations are invalid and the
//   t-tests are zero-padded — raw price/EPA/DHA rows only.
// - Nature of Data Quiz 3: the written conclusion is reversed (ratings
//   fell, not rose) — taught as a checking lesson.
// - Preservation practicals: two report versions are the same report; the
//   workbook is an alternate conflicting version. Numbers are never merged.
// - No grades appear anywhere in the source files, so none are claimed.
//
// Like the "From your coursework" panels, these sit beside the lessons:
// lesson keys, order, quizzes and Listen audio are untouched.

import type { CourseModule } from "./coursework";

export const PRIYA_COURSEWORK: Record<string, CourseModule> = {
  roles: {
    title: "Priya's coursework — which hat did Priya wear?",
    plain: "Priya's coursework put her in the same four hats, in her own documents: she wrote a quality system manual, checked food in a lab, developed a product in a group, and ran a research project. This panel maps each hat to her document, so both of you can study the roles from two sets of evidence.",
    analogy: "Think of two toolboxes side by side. Ankit's box and Priya's box hold similar tools, but each tool belongs to the person who used it — in an interview, only open your own box.",
    chunks: [
      {
        heading: "QA-system writer — the Nice Chicken quality manual",
        points: [
          "Priya co-wrote an ISO 22000:2018 quality manual for Nice Chicken Pty Ltd, a chilled ready-to-eat curry company (with Annie Lata Das).",
          "It follows the standard clause by clause: policy, planning, PRPs, traceability, emergency plan, internal audit, management review.",
          "That is QA work: designing the system, not checking one batch.",
        ],
        why: "QA interviews test whether you can build and run a system. A manual you wrote yourself is direct evidence of that skill.",
        source: "Priya- Quality Manual for Nice Chicken Pty Ltd..pdf (Food Quality Management, Assessment 4)",
      },
      {
        heading: "QC / lab checker — Sample 384 and the micro bench",
        points: [
          "Priya analysed an unknown food (Sample 384) end to end: moisture, protein, fat, ash, sucrose, sodium, potassium, energy.",
          "She also ran bench microbiology: Salmonella in mayonnaise at two pH levels, Staph. aureus in pasta salad at three temperatures.",
          "That is QC work: measure, compare, decide what the number means.",
        ],
        why: "QC interviews test measurement discipline — replicates, selective media, honest limits. Her reports show all three.",
        source: "NATS7015_FoodAnalysisReport_Sample384_PriyaChand.pdf; 22168072_Microbial quality and food safety report.pdf",
      },
      {
        heading: "Food Technologist — gluten-free wrap and yoghurt sensory",
        points: [
          "In a group of six, Priya helped develop a gluten-free wrap over six workshops: survey, recipe screening, xanthan and chia trials, sensory test with 25 people.",
          "Separately she ran a consumer acceptance test of four strawberry yoghurt prototypes with 90 tasters and picked a launch winner.",
          "That is technologist work: turn a brief into a product people will actually eat.",
        ],
        why: "Technologist interviews test iteration and consumer evidence. A hedonic test with a launch decision is exactly that evidence.",
        source: "priya food design workbook.pdf (Group 10); Priya ppt.pptx (strawberry yoghurt sensory)",
      },
      {
        heading: "Researcher — bitter-leaf proximate study",
        points: [
          "Priya's MSc research project measured the proximate composition of bitter leaf from three Sydney outlets: moisture, ash, fat, protein.",
          "Volunteer team work, co-authored with Ankit per his account; the submitted report carries Priya's name.",
          "That is researcher work: a question, a method, raw data, statistics, and honest limitations.",
        ],
        why: "Research experience answers \"can you run a study end to end?\" — design, bench work, Q-tests, ANOVA and a limitations section.",
        source: "NATS7033-Prita Chand-Proximate Composition of Commercially Dried Vernonia amygdalina.docx",
      },
    ],
    sayIt: "\"In my coursework I have worn each hat once: I co-wrote an ISO 22000 quality manual, I ran proximate and microbiological analysis in the lab, I helped develop a gluten-free wrap and ran a 90-person yoghurt acceptance test, and I completed a research project on bitter-leaf composition. I can show you the document behind each one.\"",
    cannotClaim: "Cannot claim: these are Priya's documents, not Ankit's — he studies from them but never presents them as his own work. The chicken manual was co-submitted with Annie Lata Das for a fictional company, and the wrap was a group project, so neither is solo commercial work.",
  },

  gmp: {
    title: "Priya's coursework — PRPs in the Nice Chicken manual, plus lab WHS",
    plain: "Prerequisite programs are the everyday hygiene foundations under HACCP. Priya's quality manual specifies them for a chilled curry factory — cleaning schedules, allergen segregation, pest control — and her lab risk assessment shows the same thinking at bench scale.",
    analogy: "PRPs are like housekeeping rules in a shared kitchen: who cleans what, how often, and where the sharp knives live. HACCP cannot work in a dirty kitchen, no matter how good the recipe is.",
    chunks: [
      {
        heading: "Cleaning, allergen and pest PRPs (Nice Chicken manual)",
        points: [
          "Hygiene and sanitation run on daily, weekly and monthly cleaning checklists — not \"clean when it looks dirty\".",
          "Allergens are segregated with dedicated tools and labelling, so an allergen ingredient never shares equipment silently.",
          "Pest control means inspection, baiting and a certified contractor, on a programme rather than after a sighting.",
        ],
        why: "PRPs exist so hazards are controlled by routine, every shift, without anyone having to make a judgement call under pressure.",
        source: "Priya- Quality Manual for Nice Chicken Pty Ltd..pdf (operation / PRP section)",
      },
      {
        heading: "Training and supplier routines with numbers attached",
        points: [
          "Objective: 100% annual food-safety training completion — a target you can audit, not a hope.",
          "Suppliers are evaluated quarterly, so a drifting supplier is caught by the calendar, not by a customer complaint.",
          "Monitoring kit — temperature sensors and pH meters — sits on calibration records.",
        ],
        why: "A PRP without a frequency and a record is just a wish. Numbers and dates are what an auditor can verify.",
        source: "Priya- Quality Manual for Nice Chicken Pty Ltd..pdf (planning and support sections)",
      },
      {
        heading: "Lab WHS — the hierarchy of controls, learned the hard way",
        points: [
          "Priya's WHS quizzes: Module 1 Orientation 100%, Module 2 Risk Management 88%.",
          "All three errors were hierarchy-of-controls levels: elimination is Level 1 (highest), administrative controls and PPE are Level 3 (lowest).",
          "Her bitter-leaf lab risk assessment then applied it for real: ethanol extraction and HPLC solvent prep rated High before controls, brought down with fume hood, PPE, SOPs and segregated waste.",
        ],
        why: "Factories ask WHS questions early. Knowing elimination beats PPE — and having a real risk form to point to — is a strong answer.",
        source: "WHS Risk Assessment/Priya/Quiz questions.pdf and Quiz questions2.pdf; Risk assessment form_22168072_AK_Priya_v2.docx",
      },
    ],
    sayIt: "\"In the quality manual I co-wrote, the PRPs ran on schedules: daily, weekly and monthly cleaning checklists, allergen segregation with dedicated tools, contracted pest control, 100% annual training completion and quarterly supplier evaluations. I have also completed a lab risk assessment using the hierarchy of controls.\"",
    cannotClaim: "Cannot claim: the manual is a university exercise for a fictional company, co-submitted with Annie Lata Das — it is documentation skill, not a factory she ran. The WHS quiz files are attributed by folder, with no name inside them.",
  },

  haccp: {
    title: "Priya's coursework — CCP stages in a chilled curry, and hurdle design",
    plain: "Priya's manual names cooking and cooling as the high-risk CCP stages for chilled ready-to-eat curry — the two moments where pathogens are killed or given time to grow. Her natural-preservatives proposal shows the other side of HACCP thinking: designing hurdles so no single step carries all the risk.",
    analogy: "A CCP is like a lock on the one door a burglar must use. Cooking and cooling are the two doors in a chilled curry factory; everything else is fences and lighting.",
    chunks: [
      {
        heading: "Cooking and cooling as the CCP stages",
        points: [
          "The manual splits hazards into biological, chemical and physical, then flags cooking and cooling as the high-risk stages.",
          "Cooking is the kill step; cooling is where surviving spores can germinate if the product sits warm too long.",
          "Verification around them: microbiological testing, visual examination and process-data review by the Food Safety Team Leader.",
        ],
        why: "Naming the right stages is half of HACCP. In chilled ready meals, cook and cool are where audits concentrate.",
        source: "Priya- Quality Manual for Nice Chicken Pty Ltd..pdf (hazard control section)",
      },
      {
        heading: "The honest gap — no numeric critical limits",
        points: [
          "The manual contains no cooking core temperature or time, no cooling curve, no chilled-storage temperature and no shelf life.",
          "There is no flow diagram and no hazard-analysis table with CCP/OPRP decisions.",
          "So it is a clause-by-clause policy manual, not an operational HACCP plan you could run a shift from.",
        ],
        why: "Knowing what your own document does not contain is an interview strength. Pair it with real cook/cool/chill limits learned elsewhere.",
        source: "Priya- Quality Manual for Nice Chicken Pty Ltd..pdf (whole document — limits absent)",
      },
      {
        heading: "Hurdle design — natural preservatives proposal",
        points: [
          "Priya proposed four natural treatments on fresh-cut Fuji apple against a sodium benzoate control: rosemary oil 2%, citric acid 1.5%, nisin 0.5%, chitosan 1%.",
          "Each attacks microbes differently: essential-oil phenolics, acid pH drop, nisin pores in Gram-positive membranes, chitosan film barrier.",
          "Challenge design: inoculate at 10⁴ CFU/g with E. coli, Listeria and Aspergillus niger, store at 4°C, sample days 0, 3, 7 and 14.",
        ],
        why: "Hurdle thinking is how shelf life is designed when one preservative is not enough — several small barriers microbes cannot all jump.",
        source: "NATS7016_22168072_chand_Use of natural preservatives in food preservation.pdf",
      },
    ],
    sayIt: "\"In the manual I co-wrote for a chilled curry operation, cooking and cooling were identified as the CCP stages, with microbiological testing and process-data review as verification. I have also designed a challenge study comparing four natural preservative hurdles against a benzoate control.\"",
    cannotClaim: "Cannot claim: the manual has no numeric critical limits, so never quote cook or cool limits as coming from it. The preservatives work is a proposal only — no experiments were run and its literature numbers are not Priya's results.",
  },

  fsms: {
    title: "Priya's coursework — a second ISO 22000 manual to compare",
    plain: "Priya co-wrote a full ISO 22000:2018 quality manual for Nice Chicken Pty Ltd, a chilled ready-to-eat curry company. Study it beside Ankit's fish-meatball manual: same standard, different product, and a clear view of what a clause-by-clause manual does and does not do.",
    analogy: "Two students building the same flat-pack wardrobe from the same instruction book. Comparing where each one put the shelves teaches you the instruction book itself.",
    chunks: [
      {
        heading: "The manual, clause by clause (ISO 22000 clauses 4–10)",
        points: [
          "Context and stakeholders, leadership and food safety policy, then planning: risks, opportunities, objectives, change control.",
          "Support: people, infrastructure, work environment. Operation: PRPs, traceability, emergency preparedness, hazard control, calibration, verification, nonconformity control.",
          "Performance evaluation: monitoring, internal audit, annual management review. Improvement: corrective action and FSMS updating.",
          "Cover details: approved by \"Bean Richards, QA Manager\", issued 13 Oct 2024, Revision 2; submitted by Priya Chand and Annie Lata Das.",
        ],
        why: "Interviewers ask \"how is an ISO 22000 system structured?\" Walking the clauses in order, from a manual you wrote, is the strongest possible answer.",
        source: "Priya- Quality Manual for Nice Chicken Pty Ltd..pdf (16 pp)",
      },
      {
        heading: "Traceability and emergency preparedness",
        points: [
          "Traceability runs on raw-material batch numbers, production date and storage conditions, with periodic recall and traceability testing.",
          "Emergency plan: backup power for refrigeration, a backup supplier list, and an annual emergency exercise.",
          "Normative references: ISO 22000:2018 and ISO 22005 for traceability, with FSANZ named for regulatory compliance.",
        ],
        why: "Traceability and emergency plans are where paper systems meet real crises. A tested recall is worth more than a written one.",
        source: "Priya- Quality Manual for Nice Chicken Pty Ltd..pdf (operation section)",
      },
      {
        heading: "What this manual is not",
        points: [
          "No numeric critical limits anywhere — no cook temperature, cooling curve, storage temperature or shelf life.",
          "No flow diagram, no hazard-analysis table, and several figures are image-only.",
          "It is a policy manual for a fictional company, not a certified operation and not an operational HACCP plan.",
        ],
        why: "Saying exactly where a document stops is what separates a QA professional from someone reciting a template.",
        source: "Priya- Quality Manual for Nice Chicken Pty Ltd..pdf (gaps noted on extraction)",
      },
    ],
    sayIt: "\"I co-wrote an ISO 22000:2018 quality manual structured clause by clause — context, leadership, planning, support, operation with PRPs and traceability, internal audit, annual management review and corrective action. It was a university exercise for a fictional chilled ready-meal company, so I present it as documentation skill.\"",
    cannotClaim: "Cannot claim: Nice Chicken is a fictional coursework company and the manual was co-submitted with Annie Lata Das — never present it as a certified site Priya worked at. It is meat FSMS study material; it says nothing about Priya's views on meat and it is not Ankit's product preference.",
  },

  micro: {
    title: "Priya's coursework — pH and temperature hurdles on the bench",
    plain: "Priya ran two bench experiments that show the two classic hurdles: acid and cold. Salmonella in mayonnaise at pH 4.0 versus 6.3, and Staph. aureus in pasta salad at 4, 21 and 30 degrees — counted on selective agar, the way a QC lab does it.",
    analogy: "Think of pH and temperature as two different locks on the same door. Acid stops Salmonella getting in; the fridge stops Staph. multiplying. Leave either lock open and the numbers explode.",
    chunks: [
      {
        heading: "Mayonnaise pH — Salmonella and the 4.2 line",
        points: [
          "High-pH mayo (pH 6.3) after 2 hours at 30°C: about 1.12 × 10⁵ to 9.2 × 10⁵ CFU/g of Salmonella.",
          "Low-pH mayo (pH 4.0): plates too little or too numerous to count — read as acid inhibition below the pH 4.2 threshold.",
          "Method: 10 g sample + 90 mL diluent, stomacher, serial dilutions 10⁻¹ to 10⁻³, 100 µL spread plates on XLD agar, 37°C overnight.",
        ],
        why: "Acidification is a real control for mayonnaise-style products, and pH 4.2 is the line FSANZ guidance works to. This experiment shows why the line exists.",
        source: "22168072_Microbial quality and food safety report.pdf (mayonnaise experiment)",
      },
      {
        heading: "Pasta salad — cold holding and the enterotoxin line",
        points: [
          "At 4°C, Staph. aureus stayed negligible at every dilution — cold holding works.",
          "At 21°C and 30°C for 3 hours, counts reached about 8.25 × 10⁴ to 6.0 × 10⁵ CFU/g — around and above the 10⁵ CFU/g level linked to enterotoxin risk.",
          "Counted on Baird-Parker agar, the selective medium for Staph. aureus. Framed against cold holding at or below 5°C and the 2-hour/4-hour danger-zone rule.",
        ],
        why: "Staph. enterotoxin is heat-stable — reheating will not save the food. That is why time and temperature control, not cooking, is the control.",
        source: "22168072_Microbial quality and food safety report.pdf (pasta salad experiment)",
      },
      {
        heading: "Data-quality lessons hiding in the plates",
        points: [
          "The 21°C and 30°C counts are identical at both dilutions, so the report cannot actually separate those two temperatures.",
          "Low-pH mayo was never quantified, so no log-reduction can be calculated from it.",
          "Two dilutions of the same sample gave CFU/g estimates about 8-fold apart, unreconciled. Her own fixes: extend dilutions to 10⁻⁴ and allow longer incubation for acid-stressed cells.",
        ],
        why: "Spotting what your own data cannot prove is a lab skill. Interviewers love a candidate who finds the flaw before they do.",
        source: "22168072_Microbial quality and food safety report.pdf (limitations)",
      },
      {
        heading: "Sample 384 — the chemistry side of the lab",
        points: [
          "Per 100 g: moisture 5.80 g, protein 6.93 g, fat 5.59 g, ash 1.50 g, sucrose 37.41 g, starch by difference 42.77 g, energy 1,713.7 kJ.",
          "Sodium only 12.68 mg/100 g against a reference sample at 580 — read as a reduced-salt sweet cereal or muesli-bar type product.",
          "One ash replicate was rejected by Q-test (Q = 1.00, above the 0.941 critical value) before averaging.",
        ],
        why: "Identifying an unknown from its numbers — and defending an outlier rejection — is exactly the judgement a QC lab hires for.",
        source: "NATS7015_FoodAnalysisReport_Sample384_PriyaChand.pdf",
      },
    ],
    sayIt: "\"I ran hurdle experiments on the bench: Salmonella in mayonnaise at pH 4.0 versus 6.3, and Staph. aureus in pasta salad at 4, 21 and 30 degrees, counted on XLD and Baird-Parker agar. The acid and the fridge both held the line; room temperature did not.\"",
    cannotClaim: "Cannot claim: a log-reduction for the low-pH mayo (it was never quantified), or any difference between 21°C and 30°C storage (the counts are identical). Sample 384 fat rests on a single replicate and fibre was assumed, not measured.",
  },

  hazards: {
    title: "Priya's coursework — challenge tests, microplastics and allergens",
    plain: "Priya's hazard material covers three modern angles: designing a challenge test against named pathogens, food-contact microplastics from take-out containers, and allergen segregation in her quality manual. Two of the three are synthesis and design, not her own experimental results — and the panel says so.",
    analogy: "Hazard work is like weather forecasting for food: you name the storm, estimate how likely it is to hit, and decide what roof you need before it arrives.",
    chunks: [
      {
        heading: "Challenge-test design — three organisms, four hurdles",
        points: [
          "Organisms chosen on purpose: E. coli (hygiene indicator), Listeria monocytogenes (the chilled-food killer) and Aspergillus niger (mould spoilage).",
          "Inoculum 10⁴ CFU/g on fresh-cut apple, stored 4°C for 14 days, sampled days 0, 3, 7 and 14 for log-reduction curves.",
          "Selective media matched to each organism: VRBG for E. coli, Oxford agar for Listeria, PDA with chloramphenicol for the mould.",
        ],
        why: "A challenge test is how you prove a preservative or shelf life actually works, instead of hoping. Design quality is the whole game.",
        source: "NATS7016_22168072_chand_Use of natural preservatives in food preservation.pdf",
      },
      {
        heading: "Microplastics in take-out containers — poster synthesis",
        points: [
          "Priya's poster summarises Du et al. (2020): microplastics in all container types, 3–29 items per container.",
          "Polystyrene foam was worst at about 29 items — roughly 3× polypropylene and 10× PET — because of its loose foam structure.",
          "Hot water at 100°C for 30 minutes made no significant difference; about 70% of particles came from atmospheric fallout, 30% from container flaking.",
        ],
        why: "Food-contact materials are a real QA hazard area now. Knowing the numbers — and whose numbers they are — keeps the conversation honest.",
        source: "NATS7055_Microplastics_Poster_PriyaChand.pptx (summarising Du et al. 2020, J. Hazardous Materials 399)",
      },
      {
        heading: "Allergen segregation as a designed control",
        points: [
          "In the Nice Chicken manual, allergens are segregated with dedicated tools and labelling.",
          "Hazards are split biological, chemical and physical, with cooking and cooling flagged as the high-risk stages.",
          "Allergen control sits in the PRPs — routine every shift, not a special event.",
        ],
        why: "Allergens are the hazard most likely to hurt a named customer today. Segregation plus labelling is the everyday control that prevents it.",
        source: "Priya- Quality Manual for Nice Chicken Pty Ltd..pdf (PRP and hazard control sections)",
      },
    ],
    sayIt: "\"I have designed a challenge study against E. coli, Listeria and Aspergillus niger with matched selective media and a 14-day sampling plan, and I presented the evidence on microplastics from take-out containers, where polystyrene foam released the most particles.\"",
    cannotClaim: "Cannot claim: the preservatives work is a proposal with no results, and the microplastics numbers are Du et al.'s data presented in Priya's poster — never present either as her experimental findings.",
  },

  equipment: {
    title: "Priya's coursework — the same instrument family, a second operator",
    plain: "Priya ran the same analytical instrument family on Sample 384 and on bitter leaf: Dumas protein, ANKOM fat extraction, UPLC sugars, ICP-AES minerals. Two operators, one shared class dataset — useful for learning the kit, not for double-counting results.",
    analogy: "Like two drivers sharing one car on a road trip. Both can honestly say they drove it; neither can claim the whole journey alone.",
    chunks: [
      {
        heading: "Sample 384 — five instruments, one unknown",
        points: [
          "Moisture by oven drying at 105°C to constant weight, in triplicate. Protein by Dumas combustion, nitrogen × 5.7 cereal factor.",
          "Fat by ANKOM solvent extraction with petroleum ether (single replicate). Ash by muffle furnace at 550°C, one replicate Q-test rejected.",
          "Sucrose by UPLC with refractive-index detection against a calibration curve; sodium and potassium by ICP-AES.",
        ],
        why: "Each instrument answers one question about the food. Running all five on one unknown is the full proximate-analysis loop a QC lab performs.",
        source: "NATS7015_FoodAnalysisReport_Sample384_PriyaChand.pdf (methods)",
      },
      {
        heading: "Dumas on bitter leaf — raw instrument output",
        points: [
          "Frozen bitter leaf replicates: protein 28.76%, 29.45% and 28.22% (nitrogen × 6.25), sample weights about 202–221 mg.",
          "Aspartic acid calibration with nitrogen factor about 1.0045, blanks visible in the raw file.",
          "The corrected Store 3 mean is 28.81 ± 0.62 g/100 g wet weight — the report's 26.79 came from one mistyped digit.",
        ],
        why: "Reading raw instrument output — blanks, calibration, replicates — is how you catch the transcription error before it becomes a conclusion.",
        source: "Priya.22_05_2026.csv (Dumas results); calculations v2.md",
      },
      {
        heading: "Sensory and statistics setup",
        points: [
          "Yoghurt acceptance test analysed in SPSS: one-way ANOVA per attribute, Levene's test, Bonferroni post-hoc as significance letters, partial eta-squared effect size.",
          "Blind 3-digit codes, Williams-balanced serving order, water palate rinse between samples.",
        ],
        why: "Sensory kit is people plus statistics. The setup — blinding, balance, rinsing — is what makes the numbers believable.",
        source: "Priya ppt.pptx (strawberry yoghurt sensory, methods slides)",
      },
    ],
    sayIt: "\"I have run Dumas protein, ANKOM fat extraction, UPLC sugars and ICP-AES minerals on an unknown sample, and Dumas again on bitter leaf, where I can show the raw instrument file with blanks and calibration.\"",
    cannotClaim: "Cannot claim: Sample 384 was a shared class dataset and sample, so Priya's and Ankit's results are not independent replication of each other. Fat was a single replicate and fibre was assumed.",
  },

  day: {
    title: "Priya's coursework — a university lab day, honestly labelled",
    plain: "Priya's documents describe real university lab days: a walk-in protocol for bitter-leaf analysis and a preservation practicals day of bread, yoghurt and potato chips. Useful for describing how she works — never dressed up as a factory shift.",
    analogy: "A lab day is like a rehearsal before opening night. The skills are real, the audience is not — and saying so costs nothing.",
    chunks: [
      {
        heading: "The walk-in protocol — bench-ready before touching a sample",
        points: [
          "Priya's walk-in document turns her proposal into phased procedures: materials lists per phase, rationale and a reference for every step.",
          "General lab rules spelled out: 4-decimal weighing, balance calibration and levelling, desiccator cooling, triplicates, mean ± SD.",
          "Sample prep: clean, dry 60–70°C, mill, sieve 0.5 mm, store in a desiccator over silica gel.",
        ],
        why: "Walking into a lab with a written plan is a professional habit. It is also how a new starter earns trust in week one.",
        source: "Priya walk-in document (1).docx (MSc Research Project)",
      },
      {
        heading: "Preservation practicals day — bread, yoghurt, chips",
        points: [
          "Bread: five formulations mixed, fermented at 37°C, baked 205°C for 25 minutes with steam for the first 5.",
          "Yoghurt: milk heat-treated three ways, cooled to 44°C, inoculated with 2% starter, pH checked every 30 minutes to pH 4.5.",
          "Potato chips: slices steam-blanched 100°C for 3 minutes, half frozen overnight, fried at 180°C; peroxidase tested as the blanch check.",
        ],
        why: "Three product systems in one day teaches process control fast: every step has a temperature, a time and a measurement.",
        source: "Chand_22168072.pdf (Food Preservation and Packaging laboratory report)",
      },
      {
        heading: "Safety paperwork before bench work",
        points: [
          "Her lab risk assessment covers sample prep, chemical digestion and instrumental analysis, approved by her supervisor.",
          "Ethanol extraction and HPLC solvent prep rated High before controls; fume hood, PPE, SOPs and segregated waste brought the risk down.",
        ],
        why: "Factories start with safety paperwork too. Having completed a real risk assessment is a day-one asset.",
        source: "Risk assessment form_22168072_AK_Priya_v2.docx",
      },
    ],
    sayIt: "\"A typical lab day for me starts with a written protocol and risk assessment, then phased bench work in triplicate — for example bread, yoghurt and potato-chip practicals with temperature, time and pH recorded at every step. That is university lab experience, and I label it that way.\"",
    cannotClaim: "Cannot claim: none of this is factory shift experience for either of them. The walk-in document and risk form cover iron/selenium work that was proposed but never performed.",
  },

  industries: {
    title: "Priya's coursework — chilled curry, dairy sensory and supplements retail",
    plain: "Three industry windows from Priya's work: a chilled ready-to-eat curry operation on paper, a strawberry yoghurt acceptance test with a clear winner, and a supermarket shelf survey of omega-3 supplements. Each one teaches a different sector's logic.",
    analogy: "Like visiting three different shops on one street: the curry factory, the dairy cabinet and the supplements aisle each run on different rules, and a good technologist reads all three.",
    chunks: [
      {
        heading: "Chilled ready meals — the curry playbook",
        points: [
          "Product: chilled ready-to-eat curry. High-risk stages: cooking (the kill step) and cooling (where spores can wake up).",
          "System around it: PRPs, batch traceability, backup power for refrigeration, quarterly supplier evaluation, annual emergency exercise.",
          "Verification: microbiological testing, visual examination, process-data review.",
        ],
        why: "Chilled ready meals are one of the highest-risk, highest-growth sectors. Knowing where the risk sits — post-cook handling and cooling — is sector literacy.",
        source: "Priya- Quality Manual for Nice Chicken Pty Ltd..pdf",
      },
      {
        heading: "Dairy — yoghurt sensory with a launch winner",
        points: [
          "Four blind-coded strawberry yoghurt prototypes, 90 female light yoghurt users aged 18–55, 9-point hedonic scale.",
          "Sample 421 won overall liking at 6.68 ± 1.77 — the only prototype scoring 6 or more on every attribute, so the launch recommendation.",
          "Sample 573 was runner-up at 5.87, with a reformulation path: +0.5% sucrose or stronger strawberry flavour. After-taste did not differ (p = 0.362).",
        ],
        why: "Dairy NPD lives or dies on consumer liking. Turning ANOVA letters into a launch-or-reformulate decision is the technologist's core move.",
        source: "Priya ppt.pptx (strawberry yoghurt sensory results)",
      },
      {
        heading: "Supplements retail — omega-3 shelf survey",
        points: [
          "41 supplement products recorded across six Sydney stores: brand, price, pack size, EPA and DHA per dose, cost per dose.",
          "Best value by her score: Healthy Care Double Strength Fish Oil Mini at $0.10 per dose, 600 mg omega-3. Worst: vegan algae oil at $0.913 per dose, score 329 against 6000.",
          "Same product, different shelf: Blackmores Odourless 400-pack at $25.86, $35 and $38.49 in three stores.",
        ],
        why: "Cost per effective dose is the reusable idea — it applies to any fortified or functional product a technologist might develop.",
        source: "Omega 3 survey datasheet.pdf and .xlsx (MSc Research Project Extended)",
      },
    ],
    sayIt: "\"I have studied three sectors up close: chilled ready meals through a quality manual I co-wrote, dairy through a 90-person yoghurt acceptance test where one prototype cleared the launch benchmark, and supplements through a 41-product shelf survey comparing cost per dose.\"",
    cannotClaim: "Cannot claim: the curry company is fictional coursework; the yoghurt panel was female-only and one-way ANOVA was used on repeated tasting; the omega-3 statistics are invalid (wrong DHA formula, mislabelled correlations, zero-padded t-tests) — use the raw price and dose rows only, and note no beverages, fortified foods, Health Star or NOVA data were collected.",
  },

  audit: {
    title: "Priya's coursework — audit programme design and trending statistics",
    plain: "Priya's manual designs the audit programme — internal audit, annual management review, corrective action — and her statistics quizzes supply the trending tools: chi-square, bootstrap intervals, permutation tests and regression, including one reversed conclusion to learn from.",
    analogy: "An audit programme is like a car's service schedule: checks at set intervals, records kept, faults fixed and re-checked. Statistics are the dashboard gauges that tell you if the engine is drifting.",
    chunks: [
      {
        heading: "Internal audit and management review (Nice Chicken manual)",
        points: [
          "Performance evaluation covers monitoring, internal audit and an annual management review.",
          "Improvement covers corrective action, continual improvement and updating the FSMS when things change.",
          "Nonconformity control sits in operation, so problems are contained first and fixed second.",
        ],
        why: "Auditors test whether the system checks itself. A designed audit-and-review cycle is the evidence that it does.",
        source: "Priya- Quality Manual for Nice Chicken Pty Ltd..pdf (performance evaluation and improvement sections)",
      },
      {
        heading: "Trending statistics from the Nature of Data quizzes",
        points: [
          "Chi-squared goodness-of-fit: packaging preferences (n = 453) against historical proportions — X² = 101.6, df = 2, preferences had clearly shifted to recyclable.",
          "Bootstrap interval for a defect rate: 5 over-baked cookies in 51 gives 9.8%, 95% interval about 2.0% to 17.6% — the same logic as out-of-spec units on a line.",
          "Permutation test and regression: before/after weights, r = 0.67, After = 16.07 + 0.65 × Before, predicted 61.57 kg at 70 kg before.",
        ],
        why: "CAPA needs evidence, and evidence needs intervals, not just averages. These three tools cover most trending questions a QA role asks.",
        source: "Quiz1.Rmd / Quiz1.docx; Priya.Rmd (Quiz 3); Untitled.Rmd (Quiz 4) — Nature of Data",
      },
      {
        heading: "The reversed conclusion — a checking lesson",
        points: [
          "Quiz 3 paired t-test: ratings before 64.46, after 54.00, difference −10.46, p = 0.015 — ratings fell significantly.",
          "The written conclusion said the promotion \"significantly increased\" ratings. The sign was never checked against the means.",
          "Rule for both of you: before writing any conclusion, say the two means out loud and check the direction matches the test statistic.",
        ],
        why: "A reversed conclusion in a CAPA report sends the factory fixing the wrong thing. Direction-checking is a thirty-second habit that prevents it.",
        source: "Priya.Rmd and Priya.docx (Nature of Data Quiz 3, Modules 5 & 6)",
      },
      {
        tag: "Co-authored",
        heading: "Joint assignment — five techniques, shared credit",
        points: [
          "Priya and Ankit's joint MATH7016 assignment: chi-squared independence with simulated p-value, bootstrap versus t interval, multi-group randomisation test, regression with residual diagnostics, and a health-headline critique.",
          "The file is headed \"Version: Ankit Pareek's questions\" and no answer is signed, so Priya's individual contribution cannot be separated.",
          "One sign slip to learn from: the interval said Mosman trips were shorter while the text said Parramatta.",
        ],
        why: "Joint work is normal in industry too. Crediting it as joint — and knowing its limits — is the professional way to present it.",
        source: "MATH7016-PriyaChand-AnkitPareek-Assignment.Rmd and .pdf (Group 28)",
      },
    ],
    sayIt: "\"I have designed an internal audit and management review cycle inside an ISO 22000 manual, and I use chi-square tests, bootstrap intervals and regression for trending — including checking the direction of every result against the raw means before I write a conclusion.\"",
    cannotClaim: "Cannot claim: the Quiz 3 conclusion as written (it is reversed — ratings fell), or any single answer in the joint assignment as Priya's alone. There is no Priya Quiz 5 in Nature of Data; that folder is empty.",
  },

  npd: {
    title: "Priya's coursework — GF wrap workbook and the yoghurt launch decision",
    plain: "Two NPD stories from Priya's work: a six-workshop gluten-free wrap development in a group of six, and a strawberry yoghurt acceptance test that ended in a clear launch recommendation. One shows the development loop, the other shows the consumer verdict.",
    analogy: "NPD is like teaching a recipe to survive outside your kitchen: first make it work, then make strangers love it, then prove it on paper.",
    chunks: [
      {
        heading: "Gluten-free wrap — six workshops, Group 10",
        points: [
          "Workshop 1: market-research survey design — Priya pushed for consumer-friendly questionnaire wording.",
          "Workshops 2–3: recipe screening, then 8 variants varying xanthan gum and chia seeds; she suggested chia for moisture retention.",
          "Workshop 4: final variant with almond and chickpea flours, oat-milk level tuned for a rollable dough. Workshop 5: sensory test with 25 participants; she directed portioning and compiled feedback. Workshop 6: protein analysis and seminar preparation.",
        ],
        why: "Without gluten, structure and moisture must come from hydrocolloids and seeds. That substitution logic is the technical heart of gluten-free NPD.",
        source: "priya food design workbook.pdf (Food Product Design, workshops 1–6)",
      },
      {
        heading: "Strawberry yoghurt — hedonic test to launch decision",
        points: [
          "90 tasters, four blind prototypes, 9-point hedonic scale, launch-ready benchmark of 6 or more overall.",
          "Sample 421: overall 6.68 ± 1.77, flavour 6.8, texture 6.7 — top group on every attribute. ANOVA overall F = 7.15, p < 0.001.",
          "Runner-up 573 at 5.87 got a reformulation path (+0.5% sucrose or stronger strawberry volatiles); next steps proposed a triangle test and quarterly benchmarking.",
        ],
        why: "A benchmark set before tasting turns opinions into a decision. Launch, reformulate or drop — the numbers say which.",
        source: "Priya ppt.pptx (strawberry yoghurt sensory)",
      },
      {
        heading: "Reformulation thinking — ultra-processed foods program",
        points: [
          "Priya's public-health report designs a program to cut ultra-processed food energy share in young adults from about 50% to 35% or less within 24 months.",
          "Objectives include \"Fresh Choice\" minimally processed options in 50 or more canteens by month 12 and a 15% relative cut in UPF purchases by month 24.",
          "For a technologist, that is the reformulation brief written from the public-health side: same convenience, better profile.",
        ],
        why: "Understanding why retailers and governments push reformulation makes a technologist's briefs sharper and more realistic.",
        source: "Chand_NP_Report.pdf (Public Health and Nutrition, HLTH7003)",
      },
    ],
    sayIt: "\"I helped develop a gluten-free wrap over six workshops — consumer survey, eight reformulation variants with xanthan and chia, then a 25-person sensory test — and I ran a 90-person yoghurt acceptance test that produced a clear launch recommendation against a pre-set benchmark.\"",
    cannotClaim: "Cannot claim: the wrap workbook records no formulation quantities, sensory scores or final protein value, and it was a group project. The yoghurt panel was female-only, one-way ANOVA was used on repeated tasting, and slide 15 of the deck is leftover template text to ignore. The UPF targets are program goals, not measured outcomes.",
  },

  interview: {
    title: "Priya's coursework — Priya's STAR bank, tagged and honest",
    plain: "Priya's verified numbers, ready to tell as STAR stories in her interviews — each tagged Priya's, each with the line that keeps it honest. Ankit studies these for method only; he never tells them as his own.",
    analogy: "A STAR bank is like a set of rehearsed songs. Each singer performs their own set list — borrowing someone else's song and claiming you wrote it ends the audition.",
    chunks: [
      {
        tag: "Priya's",
        heading: "STAR — identifying Sample 384",
        points: [
          "Situation: an unknown food to identify from analysis alone. Task: full proximate profile per 100 g.",
          "Action: oven moisture, Dumas protein, ANKOM fat, muffle-furnace ash with a Q-test rejection, UPLC sucrose, ICP-AES sodium and potassium.",
          "Result: a dry, high-carbohydrate sweet cereal type product — sucrose 37.41 g, protein 6.93 g, energy 1,713.7 kJ — with sodium far below the reference, read as reduced-salt.",
        ],
        why: "It proves end-to-end lab judgement: methods, outlier handling and interpretation in one story.",
        source: "NATS7015_FoodAnalysisReport_Sample384_PriyaChand.pdf",
        cannot: "Keep it honest: fat was a single replicate, fibre was assumed at 2.0 g, and only sucrose was detected by UPLC.",
      },
      {
        tag: "Priya's",
        heading: "STAR — the yoghurt launch winner",
        points: [
          "Situation: four strawberry yoghurt prototypes, one launch slot. Task: find which, if any, consumers would buy.",
          "Action: 90-person blind hedonic test, Williams-balanced order, ANOVA with Bonferroni letters against a benchmark of 6.",
          "Result: Sample 421 at 6.68 ± 1.77 overall, top on every attribute — launch it; reformulate runner-up 573 with more sucrose or strawberry flavour.",
        ],
        why: "It shows consumer evidence converted into a business decision, with a next step for the runner-up.",
        source: "Priya ppt.pptx (strawberry yoghurt sensory)",
        cannot: "Keep it honest: female-only panel, and a repeated-measures model would fit the design better than one-way ANOVA.",
      },
      {
        tag: "Priya's",
        heading: "STAR — bitter-leaf proximate, and the digit that flipped it",
        points: [
          "Situation: no published composition for bitter leaf sold in Sydney. Task: proximate profile across three outlets.",
          "Action: moisture, ash, ANKOM fat and Dumas protein in triplicate, Q-tests, ANOVA, dry-weight conversion. Volunteer team work, co-authored with Ankit per his account.",
          "Result: protein 24.12 to 28.81 g/100 g wet weight once a transcription error (22.76 for 28.76) is corrected — and the corrected ANOVA is significant, reversing the report's \"no difference\" conclusion.",
        ],
        why: "Catching your own transcription error and correcting the conclusion is exactly the integrity QA roles are hired for.",
        source: "NATS7033-Prita Chand-Proximate Composition of Commercially Dried Vernonia amygdalina.docx; Priya.22_05_2026.csv",
        cannot: "Keep it honest: iron and selenium were proposed, never done — proximate only. Store 3's identity (frozen retail versus lab-grown) is unresolved, and fat rested on two replicates with one indicative sample.",
      },
      {
        tag: "Priya's",
        heading: "STAR — omega-3 shelf survey",
        points: [
          "Situation: shoppers cannot tell which omega-3 supplement is good value. Task: survey Sydney shelves and compare cost per dose.",
          "Action: 41 products across six stores, price, pack size, EPA and DHA per dose recorded; value score as omega-3 per dollar per dose.",
          "Result: best value a mini fish-oil capsule at $0.10 per dose; vegan algae oil worst at $0.913 per dose; identical products varied by over $12 between stores.",
        ],
        why: "Cost per effective dose is a transferable commercial skill, and the dataset is real shelf data she collected.",
        source: "Omega 3 survey datasheet.pdf and .xlsx",
        cannot: "Keep it honest: the DHA mean formula, correlations and t-tests in the workbook are invalid — tell the raw rows only. No beverages, fortified foods, Health Star or NOVA data were collected.",
      },
      {
        tag: "Priya's",
        heading: "STAR — FFQ critical review",
        points: [
          "Situation: food frequency questionnaires are cheap, but do they tell the truth? Task: validate one against recorded vegetable intake.",
          "Action: n = 103 adults, paired t-test for bias, Pearson correlation for ranking, distribution plot for outliers.",
          "Result: FFQ overestimated by about 0.8 serves a day (2.61 versus 1.81, p < 0.001) yet ranked people well (r = 0.703) — fit for screening, not for individual counselling.",
        ],
        why: "Bias plus ranking plus distribution is the complete validation trio, explained in one minute.",
        source: "Chand__CriticalRev.docx (Nutritional Assessment, Assessment 2)",
        cannot: "Keep it honest: ranking agreement is not accuracy — never present FFQ serves as a person's true intake.",
      },
    ],
    sayIt: "\"My strongest stories are identifying an unknown sample from its proximate profile, picking a yoghurt launch winner from a 90-person acceptance test, and a bitter-leaf composition study where I caught a transcription error that changed the statistical conclusion — and corrected it.\"",
    cannotClaim: "Cannot claim: every story in this bank is Priya's. Ankit must never tell them as his own experience; he can only learn the method. The bitter-leaf protein \"no significant difference\" conclusion is reversed on correction, and the omega-3 inferential statistics must not be quoted.",
  },

  juicefactory: {
    title: "Priya's coursework — preservation hurdles for produce and juice",
    plain: "Priya's natural-preservatives proposal is the preservation science behind fresh produce and juice shelf life: four natural hurdles against a benzoate control, designed as a proper challenge study. It is a proposal — the design is hers, the results do not exist yet.",
    analogy: "Preservative hurdles are like a series of low fences across a field. One fence stops nobody; four fences in a row stop almost everybody.",
    chunks: [
      {
        heading: "The four treatments and the control",
        points: [
          "T1 rosemary essential oil 2% in 0.5% Tween 80. T2 citric acid 1.5%. T3 nisin 0.5%. T4 chitosan 1% low molecular weight.",
          "Control: sodium benzoate 0.1% — the synthetic benchmark the natural options must match.",
          "Product: fresh-cut Fuji apple, 1 cm pieces, 2-minute dip, 1-minute drain, 50 g packs at 4°C for 14 days.",
        ],
        why: "Clean-label preservation is a live industry brief. Knowing the candidate hurdles and their doses is directly usable knowledge.",
        source: "NATS7016_22168072_chand_Use of natural preservatives in food preservation.pdf",
      },
      {
        heading: "How each hurdle attacks microbes",
        points: [
          "Rosemary oil phenolics (carnosic and rosmarinic acid, carvacrol, thymol) disrupt microbial membranes.",
          "Citric acid lowers pH and chelates metals microbes need. Nisin punches pores in Gram-positive membranes, including Listeria.",
          "Chitosan acts by electrostatic contact and forms a film barrier — protection you can almost see.",
        ],
        why: "Mechanism knowledge lets you predict which hurdle fits which organism, instead of trialling blindly.",
        source: "NATS7016_22168072_chand_Use of natural preservatives in food preservation.pdf (mechanisms review)",
      },
      {
        heading: "The measurement plan around the hurdles",
        points: [
          "Micro: total aerobic counts plus selective media per organism, sampled days 0, 3, 7 and 14 for log-reduction curves.",
          "Quality: colour L*a*b*, texture-analyser firmness, water activity, pH, HPLC phenolics, trained sensory panel of 10.",
          "Statistics and cost: ANOVA with Tukey HSD, PCA, cost per batch — total budget AUD 1,150 over 14 weeks, nisin the dearest item.",
        ],
        why: "Efficacy, sensory impact and cost must be judged together. A preservative that works but tastes awful or costs too much never ships.",
        source: "NATS7016_22168072_chand_Use of natural preservatives in food preservation.pdf (methods and budget)",
      },
    ],
    sayIt: "\"I designed a challenge study comparing rosemary oil, citric acid, nisin and chitosan against a benzoate control on fresh-cut apple, with E. coli, Listeria and mould inoculated at 10⁴ CFU/g and sampled over 14 days at 4 degrees, alongside colour, texture, water activity and sensory measurement.\"",
    cannotClaim: "Cannot claim: this is a proposal only — no experiments were run, so none of its literature numbers (shelf-life extensions, market sizes, consumer percentages) are Priya's findings. Quote them as literature, verified, or not at all.",
  },

  sajilo: {
    title: "Priya's coursework — dry-product composition and label surveys",
    plain: "Dry mixes live on composition and labels. Priya's bitter-leaf proximate study is a complete dry-product profile — moisture, ash, fat, protein across three samples — and her omega-3 survey is a label-and-shelf method you can reuse on any dry or packaged range.",
    analogy: "A dry product is like a sealed letter: what matters is what is inside, how dry it stays, and whether the label on the envelope tells the truth.",
    chunks: [
      {
        heading: "Bitter-leaf proximate — three samples, corrected numbers",
        points: [
          "Moisture: Store 1 dried 9.77%, Store 2 dried 11.59%, Store 3 frozen 4.97% — drying and product form drive the difference (p < 0.0001).",
          "Protein: 24.12, 25.11 and a corrected 28.81 g/100 g wet weight (30.32 dry weight for Store 3). The report's 26.79 came from typing 22.76 for the instrument's 28.76.",
          "Ash 7.97–11.48 g/100 g with no significant difference; fat 1.19–6.67 g/100 g, significant but on two replicates per store.",
        ],
        why: "Moisture control is shelf life for dry goods, and protein density is the label claim. This study measures both, with the statistics to defend them.",
        source: "NATS7033-Prita Chand-Proximate Composition of Commercially Dried Vernonia amygdalina.docx; Priya.22_05_2026.csv",
      },
      {
        heading: "Method discipline behind the numbers",
        points: [
          "Moisture by loss-on-drying at 100°C (AOAC 925.10), ash at 550°C (AOAC 923.03), fat by ANKOM petroleum ether (AOCS Am 5-04), protein by Dumas nitrogen × 6.25 (AOAC 990.03).",
          "Dixon Q-test before averaging; one-way ANOVA; dry-weight conversion so samples with different moisture compare fairly.",
          "Volunteer team work, co-authored with Ankit per his account; the submitted report carries Priya's name.",
        ],
        why: "Standard method codes plus outlier checks are what make composition numbers audit-proof.",
        source: "Final- Priya Proximate calculations.xlsx; calculations v2.md",
      },
      {
        heading: "Omega-3 label survey — the shelf method",
        points: [
          "41 products, six stores: brand, pack size, price, EPA and DHA per dose, cost per dose, value score.",
          "Reusable for any packaged range: record the label, normalise per dose or per 100 g, then compare like with like.",
          "Raw rows only — the workbook's DHA mean, correlations and t-tests are invalid and must not be reused.",
        ],
        why: "Label surveys are how technologists benchmark competitors honestly. The method transfers; the broken statistics do not.",
        source: "Omega 3 survey datasheet.pdf and .xlsx",
      },
    ],
    sayIt: "\"I profiled a dried leaf product from three outlets — moisture, ash, fat and Dumas protein with Q-tests and ANOVA — and I caught a transcription error that reversed the protein conclusion when corrected. I have also run a 41-product label survey comparing cost per dose.\"",
    cannotClaim: "Cannot claim: iron and selenium results (proposed, never done — proximate only), the report's protein \"no difference\" conclusion (reversed on correction), or a settled identity for Store 3 (frozen retail in the report, lab-grown mother plant in the calculations file).",
  },

  mkhills: {
    title: "Priya's coursework — bakery and dairy practical science, second dataset",
    plain: "Priya's preservation practicals give a second dataset for the bakery and dairy science in this module: bread improvers with a full formula up 48% in volume, yoghurt heat treatment with skim milk powder, and potato blanching checked by peroxidase. Table values only — the workbook version conflicts and is never merged.",
    analogy: "Two bakers following the same recipe in different kitchens. Where their loaves agree, the science is solid; where they differ, you check the notebook, not the memory.",
    chunks: [
      {
        heading: "Bread improvers — synergy you can measure",
        points: [
          "Control loaf 485 mL. Alpha-amylase alone 627 mL (+29%), ascorbic acid 598 mL (+23%), shortening 542 mL (+12%).",
          "Full formula with all three: 718 mL, +48% against control, density down from 0.52 to 0.38 g/mL, top sensory scores.",
          "Mechanisms: amylase feeds the yeast, ascorbic acid strengthens gluten through disulfide bonds, fat softens crumb and slows staling.",
        ],
        why: "Improver synergy is bakery QA in miniature: each additive has a job, and the combination outperforms every single one.",
        source: "Chand_22168072.pdf (bread experiment tables)",
      },
      {
        heading: "Yoghurt — heat treatment and milk solids",
        points: [
          "Final pH: 4.72 at 72°C, 4.51 at 85°C, 4.48 at 85°C plus 5% skim milk powder. Protein rose to 4.8% with the powder.",
          "Sensory firmness climbed 3.2 to 6.7 to 10.4 out of 15; acceptability 5.8 to 7.2 to 9.1.",
          "Why: 85°C denatures beta-lactoglobulin so whey protein joins the casein gel; extra milk solids add casein and buffering.",
        ],
        why: "Heat treatment is a texture decision, not just a safety step. This is the dairy science behind every yoghurt spec.",
        source: "Chand_22168072.pdf (yoghurt experiment tables)",
      },
      {
        heading: "Potato blanching — peroxidase as the check",
        points: [
          "Steam blanch 100°C for 3 minutes left 8.2% residual peroxidase activity — 91.8% inactivation.",
          "Raw potato specific gravity 1.084 (high starch, low oil uptake expected); glucose fell 2.1 to 1.8 mmol/L on blanching.",
          "Blanched-only chips were crisper and less oily; blanched-plus-frozen were oilier with stronger flavour — ice-crystal damage lets oil in.",
        ],
        why: "Peroxidase is the classic blanch-adequacy indicator because it is among the most heat-stable enzymes. If it is dead, the rest are too.",
        source: "Chand_22168072.pdf (potato experiment tables)",
      },
    ],
    sayIt: "\"In preservation practicals I measured bread improver synergy — the full formula reached 718 mL, 48% above control — yoghurt firmness tripling with 85-degree heat treatment plus skim milk powder, and blanching verified by 91.8% peroxidase inactivation.\"",
    cannotClaim: "Cannot claim: numbers merged from both report versions. Chand_22168072.pdf and PRiya Report.pdf are the same report; Priya workbook.pdf is an alternate conflicting version (different sensory means, implausible specific gravity 0.880, missing bread volume and peroxidase) — never merge them. Some discussion percentages in the report do not match its tables; quote the tables.",
  },
};

// ─── Priya's reference panels (nutrition / public health / methods) ─────────
// Cross-module literacy for both of them, shown in the Reference tab.
export const PRIYA_REFERENCE: { id: string; panel: CourseModule }[] = [
  {
    id: "priya-ref-nutrition",
    panel: {
      title: "Priya's coursework — nutritional assessment methods",
      plain: "Priya's nutritional assessment work covers the full toolkit: a 7-day weighed diary analysed in FoodWorks, FFQ validation, energy-expenditure equations, emergency malnutrition cut-offs and the new assessment technologies. Reference literacy for nutrition-adjacent roles.",
      analogy: "Measuring what people eat is like measuring rainfall with different gauges: each tool catches a different part of the truth, and knowing each gauge's bias is the skill.",
      chunks: [
        {
          heading: "Simulation — 7-day diary to SMART plan",
          points: [
            "Priya assessed Ankit's diet over 7 days against Nutrient Reference Values: mean energy about 5,950 kJ/day, only 46% of his 12,924 kJ/day estimated requirement — read as under-reporting or deficit.",
            "Protein 131% of RDI, but calcium 52%, zinc 45% and fibre 74% of targets; sodium 2,940 mg/day against a 2,300 mg ceiling.",
            "Recommendations were SMART: a daily shake, low-fat milk plus Greek yoghurt for calcium, sodium reduction, zinc foods — each with a target and a deadline.",
          ],
          why: "Diary to software to reference values to counselling plan is the complete dietary-assessment loop, reusable as a template.",
          source: "chand_simulation.pdf (Nutritional Assessment, HLTH7011)",
        },
        {
          heading: "FFQ validity — bias versus ranking",
          points: [
            "n = 103: FFQ mean 2.61 versus actual 1.81 vegetable serves a day — overestimation of about 0.8 serves, p < 0.001.",
            "Ranking agreement was strong at r = 0.703, so the FFQ suits population screening, not individual counselling.",
            "Method choice by burden and cost: FFQs capture 6–12 months of usual diet with lower dropout in low-SES groups than recalls or weighed records.",
          ],
          why: "Every nutrition claim rests on an assessment method. Knowing which method over-reports, and by how much, is professional scepticism.",
          source: "Chand__CriticalRev.docx; Chand_Quiz_4.pdf (Nutritional Assessment)",
        },
        {
          heading: "Energy equations, MUAC and assessment technology",
          points: [
            "Schofield chosen over Harris–Benedict for Australian public-health use: over 7,000 participants, basis of the AU/NZ reference values. Her own BMR: 6,800 versus 7,100 kJ/day by the two equations.",
            "Emergency malnutrition, children 6–59 months: MUAC below 115 mm is severe acute malnutrition, 115–125 mm moderate; weight-for-height z-scores need accurate weight and height.",
            "New tools named with citations: ASA24 and INDDEX24 mobile recalls, TADA and GoCARB image-based assessment, Bite Counter and AIM wearables.",
          ],
          why: "Cut-offs and equation choices are the specifics interviewers probe. Named tools with honest caveats beat vague \"technology\" talk.",
          source: "Chand_Quiz3.pdf; 22168072_Quiz6.pdf; 22168072_Quiz5.docx).pdf (Nutritional Assessment)",
        },
      ],
      sayIt: "\"I have run a 7-day weighed diary through FoodWorks against the Nutrient Reference Values, validated an FFQ showing it overestimates vegetable intake by about 0.8 serves a day while ranking people well, and I can explain Schofield versus Harris–Benedict and the MUAC cut-offs for acute malnutrition.\"",
      cannotClaim: "Cannot claim: the simulation assessed Ankit's diet — it is Priya's analysis of his data, and its discussion contains errors (a zinc figure contradicting its own table, a beef recommendation that does not fit the client). Quote the results table, not the discussion.",
    },
  },
  {
    id: "priya-ref-public-health",
    panel: {
      title: "Priya's coursework — public health and health policy",
      plain: "Priya's public-health work designs programs rather than products: an ultra-processed food reduction program, a food-security assessment, and a three-assignment case on Medicare Urgent Care Clinics. Useful literacy for roles touching policy, claims and community nutrition.",
      analogy: "Public health is gardening at city scale: you cannot hand-water every plant, so you design the irrigation — prices, labels, canteens, clinics — and measure whether the garden changes.",
      chunks: [
        {
          heading: "Ultra-processed foods program design",
          points: [
            "Problem: ultra-processed foods supply about 50% of energy for urban 18–30-year-olds. Goal: 35% or less within 24 months across five capital cities.",
            "Objectives with dates: 80% awareness by month 6, \"Fresh Choice\" options in 50 or more canteens by month 12, 15% relative cut in UPF purchases by month 24.",
            "Framework: NOVA definition, drivers (marketing, price, availability, time), international lessons such as Chile's warning labels, evaluation indicators across five domains.",
          ],
          why: "Program scaffolds — problem, objectives, strategies, indicators — transfer to any health-promotion or reformulation brief.",
          source: "Chand_NP_Report.pdf (Public Health and Nutrition, HLTH7003)",
        },
        {
          heading: "Food security assessment — Wollongong",
          points: [
            "Tool: Household Food Security Survey Module, Australian-adapted, with random sampling plus provider and household interviews.",
            "Framed by the FAO four dimensions — availability, access, utilisation, stability — and targeted at hidden at-risk groups: single parents, renters, refugees, shared housing.",
            "Position: food banks and pantries are not systemic solutions.",
          ],
          why: "Matching the measurement tool to the equity question is the same discipline as matching a lab method to an analyte.",
          source: "Copy of Public health Quiz 3 Priya.docx (Public Health and Nutrition)",
        },
        {
          heading: "Medicare Urgent Care Clinics — one case, three assignments",
          points: [
            "Evidence base as cited: 137 clinics, 1.82 million presentations by June 2025, about 334,000 ED presentations diverted a year, median wait 14.5 minutes versus 31 in ED.",
            "Three extreme risks: GP workforce shortage, geographic inequity, and fragmented care — electronic discharge summaries at only 65%.",
            "Same case written three ways: risk analysis, advocacy statement, and a six-slide pitch asking for 100% e-discharge summaries and a 30% rural allocation target.",
          ],
          why: "Writing one evidence base for three audiences is a transferable professional skill, from board papers to audit responses.",
          source: "PUBH7031 assignment 1- Priya Chand.docx; PUBH7031Assessment 2 Priya Chand.docx; Assessment 3- PUBH7031 Priya Chand.docx",
        },
      ],
      sayIt: "\"I have designed a public-health nutrition program with dated objectives and evaluation indicators, planned a food-security assessment using the Household Food Security Survey Module, and built a policy case on Medicare Urgent Care Clinics from risk analysis through to an advocacy pitch.\"",
      cannotClaim: "Cannot claim: program targets as measured outcomes, or the pitch case study \"Melissa\" as a documented patient — she is illustrative. The UPF report cover prints a mistyped student ID, and the risk table contains a copy-paste error in one treatment row.",
    },
  },
  {
    id: "priya-ref-methods",
    panel: {
      title: "Priya's coursework — experimental design and statistics methods",
      plain: "Priya's methods footprint: R-based applied statistics with food-flavoured data, a factorial kale experiment designed and costed, and a joint assignment with Ankit. The toolkit behind every number in the other panels.",
      analogy: "Statistics is the referee, not a player. It does not make the result; it decides whether the result you saw could just be luck.",
      chunks: [
        {
          heading: "Factorial design — fertiliser by temperature kale trial",
          points: [
            "Two-factor completely randomised design: 4 fertilisers × 2 temperatures (23°C and 28°C rooms), n = 5 per treatment, 40 pots, randomised positions.",
            "Confounds designed out: basic potting mix to avoid slow-release fertiliser, town water only, kale because it was the available leafy green.",
            "Planned analysis: two-way ANOVA with interaction, Tukey HSD, Levene and Shapiro–Wilk checks. Costed at $233.40. Weakness: one room per temperature confounds temperature with room.",
          ],
          why: "Factorial thinking — testing two factors and their interaction together — is how process variables are optimised in factories too.",
          source: "Experimental Design Assignment 1 Studnet Answer Sheet.docx (NATS7055)",
        },
        {
          heading: "R statistics with food data",
          points: [
            "Chi-squared goodness-of-fit on packaging preferences; bootstrap interval for an over-baked cookie rate; paired t-test on customer ratings; permutation test and regression on diet weights.",
            "Two interpretation slips to learn from: Quiz 3's reversed conclusion (ratings fell, written as increased) and reporting p = 0 instead of p < 0.0002.",
            "Nature of Data Quiz 5 does not exist for Priya — the folder is empty, correcting an earlier inventory.",
          ],
          why: "Worked examples with real food data stick better than textbook ones, and the errors teach checking habits no textbook can.",
          source: "Quiz1.Rmd; Priya.Rmd (Quiz 3); Untitled.Rmd (Quiz 4) — Nature of Data",
        },
        {
          tag: "Co-authored",
          heading: "Joint assignment with Ankit — five techniques",
          points: [
            "Chi-squared independence with simulated p-value, bootstrap versus Welch t interval, multi-group randomisation test, regression with residual diagnostics, health-headline critique.",
            "Headed \"Version: Ankit Pareek's questions\" with no signed answers — Priya's individual contribution is not identifiable, so credit stays joint.",
            "The headline critique — absence of evidence is not evidence of absence — is directly relevant to food health-claim literacy.",
          ],
          why: "Shared methods work, honestly credited, is exactly how industry teams operate.",
          source: "MATH7016-PriyaChand-AnkitPareek-Assignment.Rmd and .pdf (Group 28)",
        },
      ],
      sayIt: "\"I design factorial experiments with confounds controlled and costs itemised, and I analyse in R — chi-square tests, bootstrap intervals, permutation tests and regression — checking the direction of every result against the raw means.\"",
      cannotClaim: "Cannot claim: any single joint-assignment answer as Priya's alone, the Quiz 3 conclusion as written, or a Nature of Data Quiz 5 that does not exist. The kale trial is a design answer, not executed results.",
    },
  },
];
