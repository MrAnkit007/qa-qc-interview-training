// ─── From your coursework ────────────────────────────────────────────────────
// Every module gets one panel grounded in real WSU coursework, mapped in
// ~/workspace/wsu-uni-content/REPORT.md (section 4) from the subject extracts
// in that folder. Each chunk names its source file so a claim can always be
// traced back to the document it came from. Honesty rules (REPORT.md
// section 6) are carried in each module's cannotClaim line: two 3-month QA
// internships (Geksons Feb–Apr 2024, MK Hills Sep–Nov 2024), never 1 year;
// simulated-year stories in Modules 13–15 stay labelled fictional; labelling
// / NIP / claims / Health Star are new learning, not coursework; TPC/TFC
// were never run and GC-MS was data analysis only; the GF wrap has no micro
// pass and no sensory scores and its 28-day life was a target; bread
// workbook volumes mismatch class data and are not quoted; Primo was
// placement briefs only; BRCGS/SQF/FSSC/retailer codes are literacy to
// build; another student's work is never attributed here.
//
// These panels sit beside the lessons: lesson keys, order and quizzes are
// untouched, so progress and bookmarks keep matching. The one lesson whose
// written content was replaced at the learner's request (Module 3, Lesson 3:
// generic example out, eggless custard-muffin plan in) keeps its key and its
// recording, and states in the lesson that the recording needs a re-record.

export type CourseChunk = {
  heading: string;
  // Short points only — one idea per line, readable in a tired moment.
  points: string[];
  // Why it is done, in plain words.
  why: string;
  // The coursework file this chunk comes from, named in the content.
  source: string;
  // STAR bank only: "Mine" = tell it as your own; "Invented" = a fictional
  // learning model, never told as your own. Priya's panels (priya.ts) add
  // "Priya's" = her story to tell, never Ankit's; "Co-authored" = joint
  // Priya + Ankit work whose individual split is not identifiable.
  tag?: "Mine" | "Invented" | "Priya's" | "Co-authored";
  // STAR bank only: the line that keeps the story honest.
  cannot?: string;
};

export type CourseModule = {
  title: string;
  plain: string;
  analogy: string;
  chunks: CourseChunk[];
  sayIt: string;
  cannotClaim: string;
};

export const COURSEWORK: Record<string, CourseModule> = {
  roles: {
    title: "From your coursework — which hat did you actually wear?",
    plain: "You do not have to guess which role fits you. Your coursework already put you in each hat once: you built a quality system on paper, checked food in a lab, developed a product, and assessed a food-safety risk. This panel maps each hat to the document that proves it.",
    analogy: "Think of it like a toolbox you already own. In an interview you do not say \"I could use a spanner\" — you open the box and show the spanner, with the job you used it on.",
    chunks: [
      {
        heading: "QA-system builder — the manual and the HACCP plan",
        points: [
          "You wrote an ISO 22000:2018 quality manual (sections 1–7) for a small manufacturer: scope, leadership, risk matrix, training, document control.",
          "You built a full HACCP plan for a chilled eggless custard muffin: flow chart, hazard worksheet, audit table, 5 CCPs.",
          "That is QA work: designing the system that makes safe food every time, not checking one batch.",
        ],
        why: "QA interviews test whether you can build and run a system. A manual and a HACCP plan you wrote yourself are direct evidence, not theory.",
        source: "Ankit - River's Fish Meatballs - Quality Manual Sections 1-7.pdf; HACCP_Report_Final_v2.pdf",
      },
      {
        heading: "QC / lab checker — Sample 384 and the wrap analyses",
        points: [
          "You analysed an unknown food (Sample 384) end to end: moisture, protein, fat, ash, sugars, sodium, potassium, energy.",
          "For the gluten-free wrap you measured protein, sugars, sodium and potassium and rejected results that did not belong.",
          "That is QC work: measure this batch, compare it with the spec, decide what the number means.",
        ],
        why: "QC interviews test measurement discipline. Replicates, outlier checks and honest limits are exactly what a lab checker does all day.",
        source: "NATS7015_FoodAnalysisReport_Sample384_Ankit Pareek.pdf; Dumas Protein results 13-10-2025.xlsx",
      },
      {
        heading: "Food Technologist — the gluten-free wrap loop",
        points: [
          "Market questionnaire first, then 4 recipes, then 8 variants, then ingredient changes to fix flexibility and texture.",
          "75 g portions, a 24-person sensory session, then lab analysis of the product you actually made.",
          "That is technologist work: turn a brief into a product that survives real testing.",
        ],
        why: "Technologist interviews test iteration. Showing what failed, what you changed and what you measured beats describing a perfect first try.",
        source: "Ankit Food product Design Workbook.pdf",
      },
      {
        heading: "Food Safety Officer-adjacent — the Listeria risk assessment",
        points: [
          "You assessed Listeria risk across the ready-to-eat supply chain: where it grows, where it hides, which limits apply.",
          "Your conclusion: contamination after the kill step, at slicing and packaging, drives the risk — not kill-step failure.",
          "That is the safety-officer lens: find where the system can still hurt someone after cooking.",
        ],
        why: "Safety roles test risk thinking. Naming the post-lethality step as the battleground is the answer experienced officers give.",
        source: "draft3_Assessment 1 - Risk Assessment - Listeria (HD version).docx",
      },
      {
        heading: "The honest record underneath all four hats",
        points: [
          "Industry record: two 3-month QA internships — Geksons (Feb–Apr 2024) and MK Hills (Sep–Nov 2024). Six months total, under FSSAI in India.",
          "Your MSc Food Science specialisation makes you eligible for AIFST professional membership.",
          "Coursework hats plus internship hats: say which is which, every time.",
        ],
        why: "Interviewers trust a candidate who labels their own evidence correctly. Mixing coursework into factory experience is how trust is lost.",
        source: "Master of Science.pdf (program 3749, 160 cp, Food Science specialisation)",
      },
    ],
    sayIt: "\"I have worn each hat in training: I wrote an ISO 22000 quality manual and a five-CCP HACCP plan, I ran proximate analysis on an unknown sample, I developed a gluten-free wrap through eight variants, and I assessed Listeria risk in ready-to-eat foods. On top of that sit two three-month QA internships. I know which parts are coursework and which are factory time, and I will tell you which is which.\"",
    cannotClaim: "Cannot claim: one year of industry experience, Australian factory employment, or that the coursework products were commercial products. The fish-meatball manual was a university exercise for a fictional manufacturer — present it as documentation skill, not as a job, and not as a product preference.",
  },

  gmp: {
    title: "From your coursework — PRPs from your own documents",
    plain: "Prerequisite programs are the everyday hygiene foundations under HACCP: zoning, cleaning, training, pest control, personal hygiene. Your coursework documents already specify them in concrete numbers, so you can talk about PRPs like someone who has written them.",
    analogy: "PRPs are like the foundations and plumbing of a house. HACCP is the alarm system. An alarm on a house with no foundations protects nothing.",
    chunks: [
      {
        heading: "High-hygiene zoning and protected cooling (muffin plan)",
        points: [
          "After baking, muffins cool protected — not open to the room — because there is no kill step after that point.",
          "Transfer into the high-hygiene area is a controlled step, and custard goes in through a sanitised closed injector.",
          "Filling is held at or below 5°C before injection, so a warm filling never warms the finished product.",
        ],
        why: "Zoning exists because contamination after cooking cannot be cooked away. Every protected step is a door you close on Listeria and Staph.",
        source: "HAW_Eggless_Custard_Filled_Muffin_v9.docx; FPC_Eggless_Custard_Filled_Muffin_v7a.pdf",
      },
      {
        heading: "Room temperature, training matrix, 30-day re-check (quality manual)",
        points: [
          "Processing room held at or below 12°C to slow microbial growth while food is exposed.",
          "A training matrix records who is competent for which task — not just who attended.",
          "Competence is re-checked after 30 days, because day-one training fades.",
        ],
        why: "Auditors ask two questions: is the room controlled, and can this person prove they were trained? A matrix plus a re-check answers both.",
        source: "Ankit - River's Fish Meatballs - Quality Manual Sections 1-7.pdf",
      },
      {
        heading: "Personal hygiene you were actually taught",
        points: [
          "Separate clean lab coat for food work — not the coat from biology or chemistry labs.",
          "Enclosed shoes, hair tied back, long pants and sleeves in the food lab.",
          "Small rules, same logic as a factory: keep what is on you out of the food.",
        ],
        why: "Personal hygiene is the PRP every auditor sees first. Knowing the reason behind each rule sounds very different from reciting the rule.",
        source: "1 Introduction to food preservation and packaging.pdf",
      },
      {
        heading: "WHS and the hierarchy of controls",
        points: [
          "You completed a formal risk assessment for glasshouse and PC2 laboratory work, with residual-risk scoring.",
          "Controls were chosen by hierarchy: eliminate or substitute first, PPE last.",
          "PC2 induction and PPE rules were part of the assessment, not an afterthought.",
        ],
        why: "Food safety and worker safety use the same risk language. Showing you assess before you start is a habit supervisors look for.",
        source: "Ankit-WHS_Risk_Assessment_Form L9-CC.docx",
      },
    ],
    sayIt: "\"In my HACCP design the PRPs did the heavy lifting after baking: protected cooling, a controlled high-hygiene transfer and a sanitised closed injector, because there is no kill step after that point. In my quality manual I set a processing room at or below 12 degrees and a training matrix with a 30-day competence re-check. PRPs are not paperwork to me — they are the controls that make the CCPs possible.\"",
    cannotClaim: "Cannot claim: operating CIP, pest control or factory zoning in a commercial plant. Your PRP evidence is design and laboratory practice; commercial line operation is literacy you are still building.",
  },

  haccp: {
    title: "From your coursework — your real HACCP plan (use this worked example)",
    plain: "Forget memorising a generic example. You designed a complete HACCP plan for a chilled eggless vanilla muffin with custard injected after baking: 100 g unit, kept at or below 5°C, 5-day use-by. Use this plan as your worked example in interviews. Lesson 3 of this module now teaches this muffin plan itself, replacing the generic example it used before; that one lesson's Listen recording still reads the previous example and needs a re-record, which the lesson states openly.",
    analogy: "A HACCP plan is like a flight plan with five checkpoints where the plane must be at a set altitude. Miss a checkpoint and you do not argue — you follow the written recovery, every time.",
    chunks: [
      {
        heading: "Why this product is unforgiving",
        points: [
          "Baked crumb water activity about 0.928 and custard pH about 6.35–7.11: near-neutral and moist.",
          "That fails the FSANZ Standard 1.6.1 Listeria no-growth criteria, so the food itself does not stop Listeria growing.",
          "Safety rests on temperature and time only: cold storage plus a short 5-day life.",
          "Custard is injected after baking, so contamination after the oven has no kill step to rescue it.",
        ],
        why: "Naming why a product is high-risk is the first HACCP skill. If the food cannot protect itself, the process must.",
        source: "HACCP_Report_Final_v2.pdf",
      },
      {
        heading: "The 5 CCPs, with limits you can defend",
        points: [
          "CCP 1 Baking: core at or above 85°C.",
          "CCP 2 Filling cook: at or above 85°C for at least 1 minute at the coolest point, agitated.",
          "CCP 3 Filling cooling: 60 to 21°C within 2 hours, then 21 to 5°C within a further 4 hours.",
          "CCP 4 Metal detection: operating detector, test pieces below the 7 mm hazard size set at commissioning.",
          "CCP 5 Chilled storage and distribution: at or below 5°C, use-by 5 days from manufacture.",
        ],
        why: "A CCP is a step where control is essential and a limit can be measured. Five measurable checkpoints beat twenty vague ones.",
        source: "HAT_Eggless_Custard_Filled_Muffin_v8.docx; HACCP_Report_Final_v2.pdf",
      },
      {
        heading: "D and z values — the maths under the bake limit",
        points: [
          "D-value: time at one temperature to kill 90 percent (one log) of a microbe.",
          "For Salmonella in muffin-type products, D at 70°C is about 0.4–0.5 minutes in the literature you used.",
          "z-value: the temperature rise that cuts the D-value tenfold — about 10°C for resistant spores, 4–8°C for vegetative cells.",
          "So a core of 85°C gives a 5-log kill in well under a minute, with margin — but the eggless 75 g unit still needs pilot validation.",
        ],
        why: "Critical limits must come from evidence, not habit. D/z reasoning is how you show a limit is science, not a guess.",
        source: "HACCP_Report_Final_v2.pdf; 5 Thermal processing.pdf",
      },
      {
        heading: "Monitoring, verification, validation — three different jobs",
        points: [
          "Monitoring: the check at the CCP, in real time — probe the core, log the chiller, challenge the detector.",
          "Verification: checking the system works — supervisor record checks each shift, calibration, internal HACCP audit, micro testing.",
          "Validation: proving before you start that the limit actually controls the hazard — core temperature, cooling curve, 5-day life, detector sensitivity.",
          "Micro testing is verification, never CCP monitoring: results arrive days after the food is made.",
        ],
        why: "Mixing these three words up is a classic interview filter. Keeping them separate shows you understand how a plan stays honest.",
        source: "HACCP_Report_Final_v2.pdf; Codex HACCP guidelines for Final Report.xlsx",
      },
      {
        heading: "When a limit fails",
        points: [
          "Product held above 5°C is retained and discarded unless a validated tolerance is met — no judgement calls on the day.",
          "Cooling failure means discard: Bacillus cereus cereulide toxin is heat-stable, so reheating does not fix it.",
          "Continuous loggers with alarms watch the cold store and vehicle; probes check at dispatch and receipt.",
        ],
        why: "Corrective action written in advance protects the person on shift from pressure to ship. The plan decides, not the deadline.",
        source: "HAT_Eggless_Custard_Filled_Muffin_v8.docx",
      },
    ],
    sayIt: "\"My worked example is a chilled eggless custard muffin I designed a HACCP plan for. The crumb water activity is about 0.928 and the custard is near-neutral pH, so the product fails the Listeria no-growth criteria and safety rests on temperature and time. I set five CCPs: bake core at or above 85 degrees, filling cook 85 for a minute, two-stage cooling, metal detection with test pieces below the 7-millimetre hazard size, and storage at or below 5 degrees with a five-day life. Micro testing sits in verification, not monitoring, because results come back after dispatch.\"",
    cannotClaim: "Cannot claim: a commercial validated plan. This was a university design case — formulation, filling cook and shelf life were design decisions that still require pilot validation before anyone sells the product.",
  },

  fsms: {
    title: "From your coursework — the ISO 22000 manual you wrote",
    plain: "ISO 22000 is the management system that wraps around HACCP: leadership, planning, support, operation, checking, improving. You have written one, section by section, so clause numbers can come with a memory attached instead of floating free.",
    analogy: "HACCP is the engine. ISO 22000 is the whole car: steering, brakes, dashboard, service book. A great engine in a car with no brakes still crashes.",
    chunks: [
      {
        heading: "What your manual actually contained",
        points: [
          "Context and interested parties, leadership and food-safety policy, roles with a QA Manager independent of Production.",
          "Planning with a 3 by 3 risk matrix; scores of 6 or more treated as high risk.",
          "Support: people, infrastructure, work environment, competence, communication, documented-information control.",
          "Any staff member could stop the line — written into the manual, not left to courage.",
        ],
        why: "Clause structure is only useful if you can say what lives inside it. Independence of QA and stop-line authority are the details managers listen for.",
        source: "Ankit - River's Fish Meatballs - Quality Manual Sections 1-7.pdf",
      },
      {
        heading: "Document control, supplier control, mock recall",
        points: [
          "Controlled documents with revision identity (QM-01 Rev 01) so the floor never works from an old version.",
          "Supplier control and delivery checks: chilled deliveries at or below 5°C, target 4°C.",
          "Objectives with numbers: zero recalls per year, an annual mock recall every December.",
          "Hourly metal-detector test pieces written as a routine, not a hope.",
        ],
        why: "Audits are won on records that match reality. Version control, supplier checks and a rehearsed recall are the evidence trail.",
        source: "Ankit - River's Fish Meatballs - Quality Manual Sections 1-7.pdf",
      },
      {
        heading: "FSANZ standards you have actually cited",
        points: [
          "Standard 1.6.1 with Schedule 27: Listeria criteria — not detected in 25 g where growth can occur; 100 cfu/g where it cannot.",
          "Standards 3.2.2 and 3.2.2A: food safety practices, cooling and the 2-hour / 4-hour rule.",
          "Standard 1.2.6: storage directions on the label, such as keep refrigerated at or below 4°C.",
          "Standards 1.4.1 and 1.4.2: contaminant and natural-toxicant limits, including mycotoxins in flour.",
        ],
        why: "Citing a standard you have used in your own work lands differently from listing standards you have heard of.",
        source: "draft3_Assessment 1 - Risk Assessment - Listeria (HD version).docx; 12 Shelf life of food.pdf; HAW_Eggless_Custard_Filled_Muffin_v9.docx",
      },
      {
        heading: "Schemes you know as literacy, not operation",
        points: [
          "BRCGS, SQF, FSSC 22000 and retailer codes (Coles, Woolworths) were compared in your manual and lessons.",
          "You have not operated a site under any of them, and no coursework says otherwise.",
          "Safe line: ISO 22000 structure is hands-on for you; GFSI scheme operation is what you want to learn on site.",
        ],
        why: "Claiming scheme experience you do not have collapses under one follow-up question. Naming it as literacy to build keeps you credible.",
        source: "Ankit - River's Fish Meatballs - Quality Manual Sections 1-7.pdf (GFSI schemes named for comparison)",
      },
    ],
    sayIt: "\"I wrote an ISO 22000 quality manual for a small manufacturer as coursework — context, leadership, a three-by-three risk matrix, training and document control, supplier checks, and an annual mock recall as a numbered objective. The FSANZ standards I have used in my own documents are 1.6.1 Schedule 27 for Listeria, 3.2.2 and 3.2.2A for practices and cooling, 1.2.6 for storage labelling, and 1.4.1 and 1.4.2 for mycotoxins. BRCGS, SQF and retailer codes are literacy I am building, not schemes I have operated under.\"",
    cannotClaim: "Cannot claim: BRCGS, SQF, FSSC or retailer-code operation, certification audits, or that the fish-meatball manufacturer was real. It was a fictional company in a university exercise; the documentation skill is real, the factory was not.",
  },

  micro: {
    title: "From your coursework — bench microbiology you actually ran",
    plain: "You have inoculated food, plated it on selective media, counted colonies and worked out what the numbers mean. Mayonnaise at two pH values and pasta salad at three temperatures taught the hurdle lesson better than any slide: acid and cold decide whether microbes grow.",
    analogy: "Hurdles are like fences in a paddock. One fence slows the sheep; acid plus cold plus short time together stop them reaching the road.",
    chunks: [
      {
        heading: "The hurdle experiment, in numbers",
        points: [
          "Mayonnaise at pH 6.3: Salmonella and Staph grew about one log in 2 hours at 30°C.",
          "Mayonnaise at pH 4.0: more than a 2-log inhibition compared with the neutral jar.",
          "Pasta salad at 4°C: no growth. At 21°C and 30°C counts passed about 100,000 cfu/g — the enterotoxin-risk threshold.",
          "Proposed critical limits from your report: pH below 4.2 and storage at or below 5°C, as separate limits.",
        ],
        why: "This is hurdle technology with your own counts behind it: pH 4.6 is the boundary, and temperature abuse turns a safe salad into a toxin risk.",
        source: "Ankit Pareek- Microbial quality and food safety report (1).pdf",
      },
      {
        heading: "Selective media and counting rules",
        points: [
          "XLD agar for Salmonella; Baird-Parker with egg-yolk tellurite for Staphylococcus aureus.",
          "Countable range 25–250 colonies. Outside it, the plate does not give a trustworthy number.",
          "TNTC (too numerous to count) and TLTC (too low to count) are results too — they tell you the dilution was wrong, not that the food was clean.",
          "CFU per gram equals mean colonies divided by (dilution times volume plated).",
        ],
        why: "Reading a micro report means knowing when a number is real. TNTC at the lowest dilution is a warning, never a pass.",
        source: "Ankit Pareek- Microbial quality and food safety report (1).pdf",
      },
      {
        heading: "Toxin is not the same as the microbe",
        points: [
          "Staph enterotoxin forms at high counts, around 100,000 cfu/g and above, and survives heating.",
          "Killing the bacteria later does not remove toxin already made during warm storage.",
          "Same lesson as cereulide in the muffin plan: time and temperature abuse cannot be cooked away.",
        ],
        why: "Interviewers test whether you protect food before toxin forms. Cold chain discipline is prevention; reheating is not a rescue.",
        source: "Ankit Pareek- Microbial quality and food safety report (1).pdf; HACCP_Report_Final_v2.pdf",
      },
      {
        heading: "The plating plan you designed for product development",
        points: [
          "10 g sample plus 90 mL diluent, stomached 1 minute; dilutions designed to land in the 25–250 range, in duplicate.",
          "Total plate count: pour plate, 30°C for 48 hours. Coliforms on VRBA: 37°C for 24 hours. Yeasts and moulds on malt extract agar: 25°C for 72 hours.",
          "Cooked foods start at lower dilutions than raw foods, because expected counts differ by orders of magnitude.",
        ],
        why: "Designing dilutions before you plate is the difference between data and wasted agar. Expected count decides the dilution series.",
        source: "Micro methods for Food Product Design.docx",
      },
      {
        heading: "Listeria ecology — why environmental monitoring exists",
        points: [
          "Listeria grows down to about −1.5°C, across pH 4.0–9.6, at water activity 0.90 and above.",
          "It forms biofilms on stainless steel, conveyors and drains — protected homes that cleaning must break up.",
          "Your risk assessment concluded post-lethality contamination at slicing and packaging drives ready-to-eat risk.",
          "So monitoring hunts niches in drains and equipment before product ever tests positive.",
        ],
        why: "Environmental monitoring is early warning. Finding Listeria in a drain is the system working; finding it in finished product is the system failing.",
        source: "draft3_Assessment 1 - Risk Assessment - Listeria (HD version).docx",
      },
    ],
    sayIt: "\"In my microbiology practical I compared mayonnaise at pH 4.0 and 6.3 and pasta salad at 4, 21 and 30 degrees. Acid gave more than a two-log inhibition, refrigeration stopped growth, and the warm salads passed the hundred-thousand cfu per gram enterotoxin threshold. I plated on XLD and Baird-Parker, worked inside the 25 to 250 countable range, and learned to treat TNTC and TLTC as information, not passes.\"",
    cannotClaim: "Cannot claim: the pasta-salad counts were your independent replicates — the 21°C and 30°C counts were identical in a shared class dataset. Also cannot claim the gluten-free wrap passed microbiology: a plating plan exists, no counts file does.",
  },
  hazards: {
    title: "From your coursework — hazard specifics you analysed",
    plain: "Generic hazard lists are easy to recite. Your hazard worksheet went ingredient by ingredient: what survives baking, what arrives after baking, what no process step removes. That specificity is what separates a hazard analysis from a hazard list.",
    analogy: "Think of each ingredient as a traveller with luggage. Your job is to know what each one might be carrying, and whether any checkpoint on the journey actually opens that bag.",
    chunks: [
      {
        heading: "Flour is a raw agricultural product",
        points: [
          "Salmonella and STEC can survive in dry flour at water activity below 0.85 — no growth, but no death either.",
          "A flour STEC outbreak you cited: 56 cases, 24 states, 16 hospitalisations, one case of HUS.",
          "Baking is the kill step for the muffin — which is why raw dough and post-bake flour dust are both hazards.",
          "DON mycotoxin in wheat is only reduced about 16–33 percent by baking at 160–220°C, so supplier certificates against Standards 1.4.1 and 1.4.2 do the controlling.",
        ],
        why: "Some hazards are controlled by cooking, some only by buying well. Knowing which is which decides where you spend effort.",
        source: "HAW_Eggless_Custard_Filled_Muffin_v9.docx",
      },
      {
        heading: "Spores and heat-stable toxins",
        points: [
          "Bacillus cereus spores in pasteurised milk and maize starch survive the filling cook.",
          "Slow cooling lets spores germinate and grow; cereulide toxin then survives reheating.",
          "That is why cooling is a CCP with a two-stage limit, and why cooling failure means discard.",
          "No B. cereus isolates in the work you cited grew at 5°C — cold storage is a genuine control, not a comfort blanket.",
        ],
        why: "Spore-formers punish slow cooling. The hazard analysis must follow the food after the cook step, not stop at it.",
        source: "HAW_Eggless_Custard_Filled_Muffin_v9.docx; HACCP_Report_Final_v2.pdf",
      },
      {
        heading: "Post-bake contamination, with rates",
        points: [
          "After baking there is no kill step, so Listeria, Staph and B. cereus from hands, air and equipment matter most.",
          "Data you cited: refrigerated filled desserts tested at or below 0.10 percent positives in a large Canadian survey, while Egyptian cream pastries showed 32 percent B. cereus.",
          "Same product family, wildly different hygiene — the process environment is the variable.",
        ],
        why: "Rates turn a vague worry into a managed risk. Hygiene zoning earns its keep exactly where surveys show contamination happens.",
        source: "HAW_Eggless_Custard_Filled_Muffin_v9.docx",
      },
      {
        heading: "Allergens, acrylamide and physical hazards",
        points: [
          "Muffin allergens: wheat/gluten and milk, declared on the label; the wrap concept adds egg and almond.",
          "Acrylamide forms in browned starch — bake colour is a safety parameter, not only a quality one.",
          "Physical fragments of 7–25 mm are the main injury concern, which set your metal-detector test-piece size below 7 mm.",
        ],
        why: "Each hazard class needs its own control: declaration, process limit, detection. One control never covers all three.",
        source: "HAW_Eggless_Custard_Filled_Muffin_v9.docx; HAT_Eggless_Custard_Filled_Muffin_v8.docx",
      },
      {
        heading: "Food-contact microplastics — source apportionment",
        points: [
          "Your literature poster: polystyrene containers shed most particles (29 per container) versus PET least (3).",
          "Only about 30 percent of particles matched the container polymer; about 70 percent were atmospheric fallout fibres.",
          "Hot water did not significantly increase release in the study you presented.",
          "Lesson for foreign-matter work: prove the source before blaming the packaging.",
        ],
        why: "Investigations fail when the first suspect is assumed guilty. Splitting product-borne from environment-borne contamination is core QA logic.",
        source: "Ankit_Microplastics_TakeOut_Poster.pptx",
      },
    ],
    sayIt: "\"In my hazard analysis, flour carried Salmonella and STEC risk that baking controls, but DON mycotoxin only falls 16 to 33 percent in the oven, so supplier certificates control that one. Bacillus cereus spores survive the filling cook, which made cooling a CCP, and post-bake contamination was the main risk because there is no kill step after injection. I also presented a microplastics poster where only about 30 percent of particles matched the container — the rest was atmospheric fallout — so I check the source before blaming the pack.\"",
    cannotClaim: "Cannot claim: food-fraud (VACCP) or food-defence (TACCP) programme operation, or microplastics laboratory data of your own. The poster was a literature synthesis, and VACCP/TACCP remain literacy to build.",
  },

  equipment: {
    title: "From your coursework — instruments you actually ran",
    plain: "The Kit in Reference now includes the analytical instruments from your coursework, not only factory kit. Dumas, ANKOM, UPLC-RI, ICP-AES and HPLC-DAD are machines you have results from, with calibration, outliers and limits attached. Open Reference, then Kit, and search any of those names.",
    analogy: "A factory probe tells you today's temperature. An analytical instrument tells you what the food is made of. QC needs both kinds of truth.",
    chunks: [
      {
        heading: "Dumas protein analyser — burn it and count the nitrogen",
        points: [
          "Sample combusts in pure oxygen at about 1,030°C; nitrogen is measured and multiplied by a conversion factor.",
          "Wrap protein: 15.74 and 15.84 percent retained; a third replicate at 31.03 percent was rejected as an outlier.",
          "Sample 384 protein: 6.93 g per 100 g using the cereal factor 5.7.",
          "Limit: Dumas counts all nitrogen, so the factor assumption matters — say which factor you used.",
        ],
        why: "Protein claims live or die on this number. Rejecting a wild replicate openly is better science than averaging it in quietly.",
        source: "Dumas Protein results 13-10-2025.xlsx; NATS7015_FoodAnalysisReport_Sample384_Ankit Pareek.pdf",
      },
      {
        heading: "ANKOM XT15 fat extraction",
        points: [
          "Sealed filter bags, petroleum-ether extraction at about 90°C, batches of up to 15.",
          "Sample 384 fat: 5.59 g per 100 g — from a single replicate, stated plainly in your report.",
          "Pre-drying and post-drying weights decide accuracy; residual solvent inflates the result.",
        ],
        why: "Fat feeds energy calculations and label values. A single replicate is a stated limitation, not a hidden one.",
        source: "NATS7015_FoodAnalysisReport_Sample384_Ankit Pareek.pdf; Chemical Analysis of food for Nutrition Information panel - Laboratory Methods(3).docx",
      },
      {
        heading: "UPLC-RI sugars and ICP-AES minerals",
        points: [
          "UPLC with refractive-index detection separates fructose, glucose and sucrose in under 10 minutes.",
          "Wrap total sugars 4.80 g per 100 g, sucrose dominant; Sample 384 sucrose 37.41 g per 100 g, the only sugar detected.",
          "ICP-AES measured sodium and potassium from the same clarified extract: wrap sodium about 61 mg, potassium about 538–562 mg per 100 g.",
          "A negative sodium result at one dilution was rejected as below range; the in-range dilution was selected by the sheet rule.",
        ],
        why: "Sugar profile and sodium are label and reformulation numbers. Choosing the valid dilution is the analyst's judgement call.",
        source: "UPLC sugar results calculator 30-09-2025.xlsx; ICP Na K results calculator 14-10-2025.xlsx",
      },
      {
        heading: "RP-HPLC-DAD — calibration, LOD/LOQ, spectral match",
        points: [
          "C18 column, formic-acid gradient, quantification at 325 nm with 254 nm secondary.",
          "Eight-point external calibration, R-squared 0.99997–0.99999 for the main standards.",
          "A peak counted only with retention-time match plus UV spectral match of at least 850 out of 1000.",
          "That rule rejected catechin and quercetin peaks rather than reporting numbers you could not defend.",
        ],
        why: "Chromatography rewards scepticism. A peak is a hypothesis until spectrum, retention and calibration agree.",
        source: "Ankit_NATS7033_MSc_Final_Report_.pdf; Compiled calculations_BitterLeaf_HPLC_Results.xlsx",
      },
      {
        heading: "Bench kit from practicals",
        points: [
          "pH, Brix and titratable acidity tracked yoghurt fermentation to pH 4.3–4.5.",
          "Peroxidase guaiacol test verified blanching: brown in 5 minutes means the enzyme is still active.",
          "Mung-bean displacement measured loaf volume; brine float and a glucose monitor graded potatoes.",
          "Freeze-dryer ran 26 hours on bitter leaf; calibrated balance, caliper and sound meter ran the strawberry trial.",
        ],
        why: "Small bench tests answer big process questions fast: is it blanched, is it fermented, did it rise, is it dry.",
        source: "NATS7016 Food Preservation and Packaging Technologies Manual 2025.pdf; Activity_Report_Bitter_Leaf_Harvest_23-24Sept2026.docx; NATS7053- Ankit,Pareek- Final Report.pdf",
      },
    ],
    sayIt: "\"The analytical instruments I have results from are Dumas for protein, ANKOM for fat, UPLC-RI for sugars, ICP-AES for sodium and potassium, and HPLC-DAD for phenolics with eight-point calibration and a spectral-match rule. I have rejected an outlier protein replicate, a below-range sodium dilution and unconfirmed chromatogram peaks — I would rather report fewer numbers I can defend.\"",
    cannotClaim: "Cannot claim: TPC or TFC assays (Folin-Ciocalteu and aluminium chloride were planned, never run), running GC-MS (your role was data analysis), or commercial line equipment such as X-ray and vision systems. Those stay literacy to build.",
  },

  day: {
    title: "From your coursework — a real university lab day",
    plain: "Factory days in the lessons are models. This panel is a day you actually lived: harvest, wash, blanch, freeze-dry, grind and sieve, with batch records at every step. It is labelled honestly — a university laboratory day, not a factory shift — and it still shows the habits factories run on.",
    analogy: "A lab day and a factory day are the same song at different volumes: prepare, measure, record, clean, hand over. The record is what makes either one trustworthy.",
    chunks: [
      {
        heading: "Harvest to freeze-dryer, 23–24 September 2026",
        points: [
          "Harvested bitter leaf with a sanitised pruner, excluded visibly dried leaves, separated leaf from stem.",
          "Tare-corrected weighing gave 1,800 g net, bagged and labelled by batch.",
          "Washed three times, blanched at 100°C for 20 seconds, trayed, wrapped, labelled, frozen overnight.",
          "Next day the freeze-dryer ran 26 hours; grinding and sieving to 105 micrometres followed per tray.",
        ],
        why: "Batch identity from field to powder is traceability in miniature. Labels and tare weights are what let results mean anything later.",
        source: "Activity_Report_Bitter_Leaf_Harvest_23-24Sept2026.docx",
      },
      {
        heading: "The honest flag inside that day",
        points: [
          "The 20-second blanch was an adaptation, not validated for bitter leaf.",
          "Trade-off named in your report: microbial and enzyme reduction versus phenolic and volatile loss.",
          "Flagged for supervisor sign-off instead of quietly becoming standard practice.",
        ],
        why: "Noticing an unvalidated step and escalating it is QA behaviour. Silent improvisation is how processes drift.",
        source: "Activity_Report_Bitter_Leaf_Harvest_23-24Sept2026.docx",
      },
      {
        heading: "A practicals day: bread, yoghurt, chips",
        points: [
          "Bread: windowpane gluten test, proof at 37°C, bake at 205°C, cool, measure height, oven spring and mung-bean volume.",
          "Yoghurt: heat treatments compared, culture added at about 44°C, pH and acidity tracked to the set point.",
          "Chips: specific gravity and brine float graded potatoes, steam blanch timed, peroxidase test verified the blanch.",
        ],
        why: "One day, three processes, same rhythm: set the parameter, measure the outcome, write it down before memory edits it.",
        source: "NATS7016 Food Preservation and Packaging Technologies Manual 2025.pdf",
      },
    ],
    sayIt: "\"A real day I can describe is a university lab day, and I label it that way: harvest and tare-weigh 1,800 grams of leaf, wash, blanch, label every tray, freeze-dry for 26 hours, then grind and sieve. I flagged in my own report that the blanch time was an unvalidated adaptation needing supervisor sign-off. Those habits — batch identity, records, escalating deviations — are what I bring to a factory day.\"",
    cannotClaim: "Cannot claim: this was a factory shift or production experience. It was university laboratory work; factory rhythm comes from your two 3-month internships, described separately.",
  },

  industries: {
    title: "From your coursework — sector depth with numbers",
    plain: "Industry playbooks stick when they carry numbers you have used: flour protein by product, yoghurt heat treatment versus drinking milk, water-activity bands, packaging gas mixes. Your preservation and packaging subject supplied those numbers sector by sector.",
    analogy: "Each sector is a different kitchen with the same physics. Heat, acid, water and time behave identically; only the recipes and risks change.",
    chunks: [
      {
        heading: "Bakery — flour protein decides the product",
        points: [
          "Bread flour 10.5–13 percent protein; biscuit and cake flour 7.5–8.5 percent; pasta semolina 11–13 percent.",
          "Improvers you tested: shortening, alpha-amylase and ascorbic acid, each with a different mechanism.",
          "Proof at 37°C, bake at 205°C for 25 minutes in your practical.",
        ],
        why: "Protein percentage is gluten potential. Matching flour to product prevents half of bakery quality problems before mixing starts.",
        source: "2 Cereals.pdf; NATS7016 Food Preservation and Packaging Technologies Manual 2025.pdf",
      },
      {
        heading: "Dairy and yoghurt — two heat treatments, two purposes",
        points: [
          "Drinking milk pasteurisation: 72°C for 15 seconds, then cool to 4°C.",
          "Yoghurt milk: about 85°C held 15 minutes, because whey-protein coagulation helps a firm curd.",
          "Culture at 42–44°C, ferment to pH about 4.5, then chill.",
          "Same raw material, different heat: safety in one case, safety plus texture in the other.",
        ],
        why: "Heat treatment is chosen for the product, not copied between products. Explaining why yoghurt milk gets more heat shows process understanding.",
        source: "3 Dairy.pdf; NATS7016 Food Preservation and Packaging Technologies Manual 2025.pdf",
      },
      {
        heading: "Chilled ready meals — temperature and time only",
        points: [
          "Your muffin case: water activity about 0.928, near-neutral pH, so no intrinsic Listeria hurdle.",
          "Codex chilled ready-to-eat guidance you used: preferably 2–4°C, not above 5°C.",
          "Five-day use-by, protected cooling, high-hygiene injection, metal detection, cold-chain logging.",
        ],
        why: "Ready meals concentrate every risk: cooked, handled, chilled, eaten without reheating. Controls must stack because no single one suffices.",
        source: "HACCP_Report_Final_v2.pdf",
      },
      {
        heading: "Dry goods — water activity and gas",
        points: [
          "Below water activity 0.60, microbes do not grow — but viable pathogens can survive and regrow if moisture returns.",
          "Drying ends below 10 percent water; evaporation ends at 20–30 percent — different products, different stability.",
          "Modified-atmosphere packs for dry foods: about 20 percent carbon dioxide and below 1 percent oxygen in your lecture material.",
          "High oxygen barrier means oxygen transmission below 15.5 cc per square metre per 24 hours.",
        ],
        why: "Dry does not mean sterile. Moisture control and barrier packaging keep surviving microbes dormant for the whole shelf life.",
        source: "7 Concentration and drying.pdf; 11 Food packaging - MAP active  intelligent.pdf; 10 Food packaging fundamentals.pdf",
      },
      {
        heading: "Juice and beverages — hurdles in a bottle",
        points: [
          "Acidity is the first hurdle: below pH 4.6, Clostridium botulinum cannot normally grow.",
          "Thermal options scale from pasteurisation below 100°C to UHT at 135–150°C for 1–4 seconds.",
          "Weak acids such as citric and acetic cross cell membranes in their un-ionised form and disrupt metabolism.",
          "Packaging barrier (oxygen and water-vapour transmission) protects flavour and colour after filling.",
        ],
        why: "Beverage safety is a stack: acid, heat, hygiene, barrier, storage. Removing one hurdle loads the others.",
        source: "5 Thermal processing.pdf; 6 Acidity and chemical agents-Easter break.pdf; 10 Food packaging fundamentals.pdf",
      },
    ],
    sayIt: "\"Bakery starts with flour protein — 10.5 to 13 percent for bread, 7.5 to 8.5 for biscuits. Dairy taught me heat is product-specific: 72 degrees for 15 seconds for drinking milk, about 85 for 15 minutes for yoghurt texture. Dry goods live below water activity 0.60 with barrier packaging, and chilled ready meals rely on temperature and time when the food itself gives no hurdle.\"",
    cannotClaim: "Cannot claim: meat or smallgoods production experience, commercial MAP line operation, or retort and high-pressure processing operation. Lecture knowledge is labelled as lecture knowledge, and meat work conflicts with your vegetarian job rule.",
  },

  audit: {
    title: "From your coursework — audits, CAPA and trending evidence",
    plain: "Audits test whether records match reality; CAPA tests whether a problem stays fixed. Your systems coursework specified the checks, and your statistics core gave you the tools to prove a fix worked instead of hoping it did.",
    analogy: "A corrective action without trending is like mopping a floor without finding the leak. The floor looks dry today and floods again next week.",
    chunks: [
      {
        heading: "Checks written into your systems",
        points: [
          "Supervisor checks HACCP records every shift; internal HACCP audit reviews the whole plan.",
          "Calibration programme covers probes, loggers and the metal detector — the instruments behind every CCP record.",
          "Lot coding at the label step makes traceability possible; annual mock recall every December rehearses it.",
          "Corrective rule with no wiggle room: retain product above 5°C, discard unless a validated tolerance is met.",
        ],
        why: "Verification is scheduled, not spontaneous. Shift checks catch drift early; audits catch system drift late.",
        source: "HAT_Eggless_Custard_Filled_Muffin_v8.docx; Ankit - River's Fish Meatballs - Quality Manual Sections 1-7.pdf",
      },
      {
        heading: "Statistics for trending, from your own code",
        points: [
          "Bootstrap confidence interval for a defect proportion: cookie over-browning 14 of 52, resampled to get an honest interval.",
          "Chi-square for pass/fail by shift or line; simulated p-values when cell counts are small.",
          "ANOVA with Tukey post-hoc across formulations, in R, Prism and SPSS depending on the subject.",
          "Regression with residual checks before believing a process relationship.",
        ],
        why: "CAPA evidence needs numbers with uncertainty attached. A defect rate without an interval can hide a real change or invent a fake one.",
        source: "ankit.Rmd (Quiz 3); MATH7016-PriyaChand-AnkitPareek-Assignment.Rmd",
      },
      {
        heading: "Language that keeps conclusions honest",
        points: [
          "\"Fail to reject\" is not \"no effect\" — small samples cannot prove sameness.",
          "Normality checks and transformations come before parametric tests, not after a surprising p-value.",
          "Pseudoreplication — counting technical repeats as independent samples — inflates confidence; you have refused p-values on that basis.",
        ],
        why: "QA managers hear over-claimed statistics daily. Precise language about what data cannot show is a trust signal.",
        source: "MATH7016-PriyaChand-AnkitPareek-Assignment.Rmd; GCMS_data_explained.docx",
      },
      {
        heading: "Design of experiments for the fix",
        points: [
          "Two-factor fully factorial design with randomisation, blocking and confounder elimination, costed under constraints.",
          "Interaction matters: a fix that works at one temperature may fail at another — test both together.",
          "Controls first: an unfertilised control in your design maps to a control batch on a line.",
        ],
        why: "One-factor-at-a-time trials miss interactions and waste pilot time. Factorial thinking finds the real driver faster.",
        source: "Experimental Design Assignment 1 Studnet Answer Sheet.docx",
      },
    ],
    sayIt: "\"My quality manual set an annual mock recall, lot coding for traceability and a calibration programme behind every CCP record, with supervisor record checks each shift. For trending I use my statistics core: bootstrap intervals for defect proportions, chi-square for pass-fail by shift, ANOVA with Tukey across formulations. And I keep the language honest — fail to reject is not proof of no effect.\"",
    cannotClaim: "Cannot claim: running a commercial mock recall inside four hours, SPC control charts, Minitab or response-surface designs. None are in your coursework; trending tools you name are the ones in your own R, Prism and SPSS work. The factorial experiment was designed, not executed.",
  },
  npd: {
    title: "From your coursework — the gluten-free wrap NPD loop",
    plain: "New product development is a loop, not a leap: brief, recipes, trials, sensory, analysis, decision. Your gluten-free wrap ran that loop in one semester with measured numbers at the end — and honest gaps that are part of the story, not edited out of it.",
    analogy: "NPD is like tuning an instrument while the audience listens. Each trial changes one string, measures the note, and decides whether the song got better.",
    chunks: [
      {
        heading: "The loop, week by week",
        points: [
          "Market-analysis questionnaire and competitor scan first; brief settled on gluten-free, low-carb, high-protein wraps.",
          "Four recipes became eight variants; xanthan gum, chia and apple puree were varied for flexibility and texture.",
          "Chickpea flour rose 60 to 100 g, almond flour 50 to 100 g, oat milk fell 120 to 90 mL to fix dough quality and pliability.",
          "Final dough portioned at 75 g per wrap; 24 participants in the sensory session; seminar to close.",
        ],
        why: "Without a gluten network, structure must come from gums, seeds and flour ratios. Iteration targeted the failure mode: cracking when folded.",
        source: "Ankit Food product Design Workbook.pdf",
      },
      {
        heading: "Measured numbers you can defend",
        points: [
          "Protein about 15.8 g per 100 g by Dumas (15.74 and 15.84 retained; 31.03 rejected as outlier).",
          "Total sugars 4.80 g per 100 g by UPLC-RI, sucrose dominant.",
          "Sodium about 61 mg per 100 g and potassium about 538–562 mg per 100 g by ICP-AES.",
          "At a 75 g piece, protein works out near 11.8 g — arithmetic from measured values, labelled as such.",
        ],
        why: "A claim-ready product needs measured composition, not recipe arithmetic alone. These four numbers survived outlier and dilution checks.",
        source: "Dumas Protein results 13-10-2025.xlsx; UPLC sugar results calculator 30-09-2025.xlsx; ICP Na K results calculator 14-10-2025.xlsx",
      },
      {
        heading: "Two formulations — never merge them",
        points: [
          "Literature-review concept: egg, almond flour, chia and oat bran wrap with proposed MAP and 28-day chilled life.",
          "Workshop product actually trialled: chickpea flour, almond flour, oat milk, xanthan, chia, apple puree.",
          "No egg, oat bran, guar or glycerol evidence exists in the workbook.",
          "The 28-day life, MAP gas mix, beta-glucan and ALA contents and Health Star 4.0 were design targets, not measurements.",
        ],
        why: "Merging a concept paper into a trial story invents a product that never existed. Keeping them separate is basic research honesty.",
        source: "Ankit Pareek- Gluten Free wrap.pdf; Ankit Food product Design Workbook.pdf",
      },
      {
        heading: "Sensory scale, honestly sized",
        points: [
          "Your wrap panel: 24 participants, 1–10 scales for appearance, aroma, texture, flavour, fold-without-cracking.",
          "Consumer acceptance tests usually need 80–120 product users; trained descriptive panels use 6–10 screened panellists.",
          "Yoghurt coursework: four blind prototypes, 9-point hedonic, benchmark at or above 6 of 9, ANOVA with Bonferroni in SPSS.",
          "Sample 421 led overall, flavour and texture; sample 573 flavour at 5.8 sat just below benchmark, suggesting a small sweetness or aroma lift.",
        ],
        why: "Panel size decides what a score can prove. A 24-person student panel guides iteration; it does not launch a product.",
        source: "Sensory_Evaluation_Questionnaire_Gluten_Free_Wrap.pdf; Ankit Ppt.pptx; Laboratory Methods for Sensory Analysis 2025.pdf",
      },
      {
        heading: "Scale-up and specification thinking",
        points: [
          "Bench confirms a reproducible, costed recipe; pilot links bench to factory with the same equipment type at smaller scale.",
          "Provisional specification carries targets and limits, micro criteria, likely shelf life and costing including losses and overhead.",
          "Factory trials train staff, set cleaning schedules and finalise sensory accept/reject criteria.",
          "Risks named in your lectures: raw-material variability, launch-date pressure, equipment compromise, labour variation.",
        ],
        why: "Most NPD failures happen between bench and factory. Specification and costing discipline is what survives that crossing.",
        source: "WSU Lecture 4 - The Development Process(1).pptx",
      },
      {
        heading: "Labelling honesty flag — read before Lesson 3",
        points: [
          "PEAL allergen format, NIP construction, percentage labelling, nutrition and health claims and Health Star calculation were essentially absent from your subjects.",
          "Lesson 3 teaches labelling as new learning for the job — it is not coursework you can claim.",
          "Safe line: public-health subjects covered dietary assessment, nutrient reference values and food security; FSANZ labelling detail is what you are building now.",
          "Verify the current FSANZ position on oats and gluten-free claims before repeating any literature-review assertion.",
        ],
        why: "Labelling errors cause allergen recalls. Claiming competence you have not built yet is exactly the risk the lesson warns about.",
        source: "REPORT.md section 6 (labelling searched across nutrition and public-health extracts); Pareek_Simulation.pdf",
      },
    ],
    sayIt: "\"My NPD loop was a gluten-free wrap: market questionnaire, four recipes to eight variants, chickpea and almond flour up, oat milk down, to fix fold-cracking. Measured protein was about 15.8 grams per 100 grams, sugars 4.80, sodium about 61 milligrams. I keep the literature-review egg-wrap concept separate from the chickpea wrap we trialled, and I state the gaps: no micro pass on file, no sensory scores retained, and the 28-day life was a target. Labelling and claims are new learning for me, not coursework.\"",
    cannotClaim: "Cannot claim: a micro pass, sensory scores or means, a final percentage recipe, measured beta-glucan or ALA, a validated 28-day shelf life, MAP production, or labelling/NIP/claims/Health Star competence from coursework. The yoghurt n=90 dataset was a provided mock dataset — analysed class data, not a panel you recruited.",
  },

  interview: {
    title: "From your coursework — STAR bank from verified numbers",
    plain: "Every story below is tagged Mine: real coursework with numbers that trace to a named file, each with a cannot-claim line that keeps it honest. Invented stories elsewhere in this space stay labelled as fictional learning models and are never told as your own. Tell each story in about two minutes: situation briefly, action at length, result with numbers.",
    analogy: "A STAR story is like a lab report told out loud: what was the question, what did you do, what did the data say, what would you not claim. Interviewers listen for all four.",
    chunks: [
      {
        heading: "STAR — the 577-fold difference",
        tag: "Mine",
        points: [
          "Situation: commercial bitter-leaf products versus fresh-dried leaf, phenolics measured by HPLC-DAD.",
          "Action: eight-point calibration, spectral-match rule at 850 of 1000, rejected catechin and quercetin peaks that failed confirmation.",
          "Result: fresh-dried total identified phenolics about 16,791 mg/kg versus commercial about 29 mg/kg — a 577-fold difference, p below 0.001.",
          "Reflection: a surprising number triggers method checks before reporting, exactly the QC habit.",
        ],
        why: "It proves analytical rigour and scepticism in one story: calibration, confirmation rules and refusal to report unconfirmed peaks.",
        source: "Ankit_NATS7033_MSc_Final_Report_.pdf",
        cannot: "Cannot claim: TPC or TFC assays were run (planned, never completed), or that totals equal true polyphenols — the panel lacked dicaffeoylquinic acids and n was 2 per group.",
      },
      {
        heading: "STAR — 250 Hz and the strawberry result",
        tag: "Mine",
        points: [
          "Situation: two strawberry cultivars, six sound and vibration treatments, three plants each, glasshouse trial.",
          "Action: calibrated sound level, identical handling for controls, fruit weighed and measured, ANOVA with Tukey in Prism.",
          "Result: 250 Hz raised Sweetest fruit weight 53.6 percent (9.08 versus 5.91 g, Tukey p = 0.0397) — the only significant comparison.",
          "Reflection: report the one real effect and the many nulls with equal clarity.",
        ],
        why: "Trial design, calibrated measurement and honest null reporting are technologist evidence interviewers can probe safely.",
        source: "NATS7053- Ankit,Pareek- Final Report.pdf",
        cannot: "Cannot claim: a proven mechanism (no pollen or vibration measurement), Bravo effects (none significant), or fruit-level independence — fruit nested in plants carries pseudoreplication risk, and powdery mildew confounded the trial.",
      },
      {
        heading: "STAR — walking through five CCPs",
        tag: "Mine",
        points: [
          "Situation: chilled eggless custard muffin, custard injected after baking, no kill step afterwards.",
          "Action: hazard worksheet ingredient by ingredient, D/z reasoning for the bake limit, two-stage cooling CCP, detector test pieces below 7 mm.",
          "Result: a complete plan — five CCPs, monitoring, corrective actions, verification and validation kept separate.",
          "Reflection: micro testing verifies; it never monitors a CCP.",
        ],
        why: "This is the QA-officer story: hazard thinking, measurable limits and pre-written corrective action.",
        source: "HACCP_Report_Final_v2.pdf; HAT_Eggless_Custard_Filled_Muffin_v8.docx",
        cannot: "Cannot claim: commercial validation or production. It was a university design case needing pilot validation.",
      },
      {
        heading: "STAR — Sample 384 and outlier honesty",
        tag: "Mine",
        points: [
          "Situation: unknown food, full proximate analysis — moisture 5.80, protein 6.93, fat 5.59, ash 1.50, sucrose 37.41 g per 100 g.",
          "Action: Q-test rejected one ash replicate; fibre was stated as assumed at 2.0 g, not measured; fat and sugar single replicates declared.",
          "Result: identified as a shelf-stable sweet cereal-type product, likely reduced-sodium at 12.68 mg per 100 g versus a 580 mg comparator.",
          "Reflection: limitations written by the analyst beat limitations found by the auditor.",
        ],
        why: "It shows bench competence plus reporting honesty — the combination lab supervisors hire for.",
        source: "NATS7015_FoodAnalysisReport_Sample384_Ankit Pareek.pdf",
        cannot: "Cannot claim: fibre was measured, fat was replicated, or a clean sample identity — the cover said Sample 386 while the body said 384, an inconsistency to fix before citing.",
      },
      {
        heading: "STAR — wrap protein and the rejected replicate",
        tag: "Mine",
        points: [
          "Situation: gluten-free wrap needed a defensible protein number for the brief.",
          "Action: Dumas replicates 15.74 and 15.84 percent retained; 31.03 percent rejected as an outlier instead of averaged.",
          "Result: protein about 15.8 g per 100 g, with sugars 4.80 g and sodium about 61 mg from UPLC-RI and ICP-AES.",
          "Reflection: one wild replicate is a question, not a data point.",
        ],
        why: "Outlier handling under deadline pressure is exactly what QC judgement looks like.",
        source: "Dumas Protein results 13-10-2025.xlsx",
        cannot: "Cannot claim: sensory scores, a micro pass, a final percentage recipe or a validated 28-day life. Those files do not exist or were targets.",
      },
      {
        heading: "STAR — the pH hurdle, more than two logs",
        tag: "Mine",
        points: [
          "Situation: mayonnaise at pH 4.0 versus 6.3, pasta salad at 4, 21 and 30°C, Salmonella and Staph enumerated.",
          "Action: XLD and Baird-Parker plating, 25–250 countable range, TNTC and TLTC handled as information.",
          "Result: acid gave more than 2-log inhibition; warm salad passed the enterotoxin-risk threshold; refrigeration stopped growth.",
          "Reflection: hurdles are measured, not assumed.",
        ],
        why: "Bench microbiology with a clear safety message: acidify, refrigerate, respect time.",
        source: "Ankit Pareek- Microbial quality and food safety report (1).pdf",
        cannot: "Cannot claim: independent replication of the warm-salad counts — identical 21°C and 30°C values came from a shared class dataset.",
      },
      {
        heading: "STAR — refusing p-values on pseudoreplicated data",
        tag: "Mine",
        points: [
          "Situation: GC-MS aroma data, one infusion per condition split into three vials — technical replicates only.",
          "Action: recomputed percentage area per vial, curated 47 plausible features, class profiling, fold changes — descriptively.",
          "Result: freeze-dried profile aldehyde-dominated with (E)-2-hexenal at 62–63 percent of area; oven-dried shifted to benzenoids.",
          "Reflection: no p-values where independent n equals one, however tempting the chart looks.",
        ],
        why: "Statistical restraint is rare and memorable. It tells a QA manager your trending will not invent significance.",
        source: "GCMS_data_explained.docx; Bitter_Leaf_Master_Working_Document.pdf",
        cannot: "Cannot claim: running GC-MS or DPPH. Your documented role was GC-MS data analysis and interpretation; team members ran those arms. ABTS was planned and never run.",
      },
    ],
    sayIt: "\"My stories come with numbers and limits attached: a 577-fold phenolics difference with unconfirmed peaks rejected, a 53.6 percent strawberry effect at 250 hertz with the nulls reported too, five CCPs I can walk through, and a pH hurdle worth more than two logs. Each one is mine from coursework, and I will tell you what I cannot claim from it before you have to ask.\"",
    cannotClaim: "Cannot claim: any Invented story as your own, one year of industry experience, TPC/TFC results, GC-MS operation, or grades and instrument use that the research folders do not evidence. Internships stay two 3-month QA internships: Geksons Feb–Apr 2024 and MK Hills Sep–Nov 2024.",
  },

  juicefactory: {
    title: "From your coursework — preservation science behind the juice line",
    plain: "Your Geksons internship was real and short: three months, Feb–Apr 2024. The preservation science in this panel is coursework knowledge applied to that plant — pasteurisation, acidity, cooling, packaging barrier and shelf-life logic — so you can explain why the line is built the way it is. Simulated-year stories in this module stay labelled fictional.",
    analogy: "A juice line is a river with gates: acid, heat, cold and packaging each slow the microbes trying to swim downstream. Your coursework names every gate.",
    chunks: [
      {
        heading: "Thermal processing, from pasteurisation to UHT",
        points: [
          "Pasteurisation below 100°C; milk benchmark 72°C for 15 seconds, phosphatase test as indicator.",
          "UHT at 135–150°C for 1–4 seconds gives ambient-stable product until opened.",
          "D-value and z-value logic scales a process: hotter for shorter can equal cooler for longer, within quality limits.",
          "pH 4.6 boundary: below it, Clostridium botulinum cannot normally grow — acid foods play by different rules.",
        ],
        why: "Choosing a thermal process balances safety against flavour. Knowing the scale stops you treating every heat step as identical.",
        source: "5 Thermal processing.pdf",
      },
      {
        heading: "Acidity and chemical hurdles",
        points: [
          "Weak acids (citric, acetic) cross membranes un-ionised, then disrupt cell metabolism inside.",
          "Jam example from lectures: pH 2.8–3.5 with 65 percent sugar — acid plus water activity together.",
          "Preservative limits you were taught include sorbates at 1500 mg/kg and sulphite declaration at 10 mg/kg and above.",
          "Emerging options in lectures: high-pressure processing at 340–680 MPa, pulsed electric field, cold plasma.",
        ],
        why: "Juice safety rarely rests on heat alone. Acid, preservatives where permitted, and cold storage share the load.",
        source: "6 Acidity and chemical agents-Easter break.pdf; 9 Emerging food processing technologies.pdf",
      },
      {
        heading: "Cooling and cold chain rules",
        points: [
          "Cooling rule: 60 to 21°C within 2 hours, then 21 to 5°C within a further 4 hours.",
          "Chilled storage at or below 5°C for potentially hazardous food; freezing at −18°C stops growth.",
          "Q10 of 2: reaction rates roughly double per 10°C rise, so small temperature abuse costs real shelf life.",
        ],
        why: "The hours after heating decide whether surviving spores wake up. Cooling speed is a safety parameter, not a scheduling detail.",
        source: "4 Chilling and freezing.pdf",
      },
      {
        heading: "Packaging barrier and shelf-life proof",
        points: [
          "Oxygen transmission below 15.5 cc per square metre per 24 hours counts as high barrier in your lectures.",
          "Water-vapour transmission rate governs moisture gain or loss through the pack.",
          "Accelerated shelf-life logic with Q10 of 2 can compress a year into a month — as an estimate.",
          "Predictive models must be verified by challenge tests and real shelf-life trials before a date is printed.",
          "Best-before is quality; use-by is safety, especially for chilled ready-to-eat foods.",
        ],
        why: "A date mark is a promise. Barrier data, accelerated tests and challenge tests are how that promise is earned.",
        source: "10 Food packaging fundamentals.pdf; 12 Shelf life of food.pdf",
      },
    ],
    sayIt: "\"From my preservation subject I can explain the gates on a juice line: acidity below pH 4.6, pasteurisation or UHT scaled by D and z values, two-stage cooling, storage at or below 5 degrees, and packaging barrier measured as oxygen transmission. Shelf-life dates need challenge-test verification, not only Q10 arithmetic. That science sits beside my real three-month internship, and I keep the two labelled separately.\"",
    cannotClaim: "Cannot claim: plant experience beyond the 3-month Geksons internship (Feb–Apr 2024), commercial UHT or high-pressure operation, or any simulated-year story as memory. Stories in this module are fictional training material and stay labelled that way.",
  },

  sajilo: {
    title: "From your coursework — dry-mix science for a small operation",
    plain: "You have never worked at Sajilo, and this panel never pretends otherwise. What it adds is dry-goods coursework — water activity, drying, packaging and allergen basics — applied as method: how you would handle a small dry-mix operation, step by step. Fictional year stories in this module stay labelled fictional.",
    analogy: "A dry mix is a desert in a packet. Microbes cannot grow without water, so your whole job is keeping the desert dry and the wrong ingredients out.",
    chunks: [
      {
        heading: "Water activity and moisture control",
        points: [
          "Below water activity 0.60, no microbial growth — but survivors wait, and regrow if moisture returns.",
          "Most pathogens grow rapidly at water activity 0.98–0.99; every step down buys stability.",
          "Drying ends below 10 percent water; case hardening (surface drying faster than the centre) traps moisture inside.",
          "Syrup and salt examples: growth halted below water activity 0.70 in syrup, many microbes halted near 10 percent salt.",
        ],
        why: "Moisture is the shelf-life dial for dry goods. Measuring water activity predicts stability better than moisture percentage alone.",
        source: "7 Concentration and drying.pdf; 1 Introduction to food preservation and packaging.pdf",
      },
      {
        heading: "Spice preservatives — proposal, labelled as proposal",
        points: [
          "Your research proposal evaluated Australian and native spices as natural preservatives in vegetarian foods.",
          "Actives cited: allicin in garlic, gingerol in ginger, piperine in black pepper, cinnamaldehyde in cinnamon, citral in lemon myrtle, polygodial in pepperberry.",
          "Mechanisms: membrane disruption, enzyme inhibition, antioxidant radical scavenging and metal chelation.",
          "Ethanolic extracts generally outperformed aqueous ones in the literature you reviewed.",
        ],
        why: "Spices are flavour first and hurdles second. Knowing the mechanisms stops magical thinking about natural preservation.",
        source: "NATS7016_22169319_Pareek_Use of Spices as food preservatives.pdf",
      },
      {
        heading: "Allergen basics from your own cases",
        points: [
          "Wheat/gluten and milk declared in the muffin plan; egg and almond in the wrap concept.",
          "Allergen control is sequencing, cleaning verification and label accuracy together — never one alone.",
          "A wheat trace in a product that should not contain it is a hold, investigate and decide event, not a shrug.",
        ],
        why: "Small operations share equipment across products, so allergen changeover discipline carries more weight, not less.",
        source: "HAW_Eggless_Custard_Filled_Muffin_v9.docx; Ankit Pareek- Gluten Free wrap.pdf",
      },
      {
        heading: "Packaging selection for dry goods",
        points: [
          "Dry-food modified atmosphere in lectures: about 20 percent carbon dioxide, below 1 percent oxygen.",
          "Polyethylene and polypropylene: good water barrier, poor gas barrier — laminate choices follow from that.",
          "Microplastics poster lesson: smooth dense PP and PET shed less than porous foam polystyrene; prove source before blaming pack.",
          "Good pack test: legal, economical, protective, no unwanted interaction, not oversized, informative, sustainable.",
        ],
        why: "Packaging is part of the preservation system. Barrier, gas and material choice decide whether dry stays dry.",
        source: "11 Food packaging - MAP active  intelligent.pdf; 10 Food packaging fundamentals.pdf; Ankit_Microplastics_TakeOut_Poster.pptx",
      },
    ],
    sayIt: "\"For a dry-mix operation I would start with water activity: below 0.60 microbes do not grow, but survivors regrow if moisture returns, so barrier packaging and dry storage are the controls. My spice-preservative work was a research proposal on mechanisms like allicin and cinnamaldehyde, and I label it that way. I have never worked at this company — what I bring is method, plus allergen discipline from my HACCP and product-design cases.\"",
    cannotClaim: "Cannot claim: employment at Sajilo, spice-preservative experimental results (proposal only), or any fictional QA/QC/Technologist year story as memory. Those stories stay labelled fictional.",
  },

  mkhills: {
    title: "From your coursework — bakery science behind the internship",
    plain: "Your MK Hills internship was three months, Sep–Nov 2024, in a packaged bakery under FSSAI. This panel adds the bakery science from class — flour protein, improver mechanisms, proof and bake parameters, staling — using class data and the practical manual, not workbook figures that did not match. Simulated-year stories in this module stay labelled fictional.",
    analogy: "Bread is a balloon made of gluten, inflated by yeast gas and set by oven heat. Every improver you tested changed the balloon, the gas, or how long it stayed soft.",
    chunks: [
      {
        heading: "Flour protein by product",
        points: [
          "Bread flour 10.5–13 percent protein; biscuit and cake flour 7.5–8.5 percent; udon about 10.5 percent.",
          "Australian grades in lectures: prime hard above 13 percent, hard above 11.5, premium white above 10, soft below 9.5.",
          "More protein means stronger gluten, better gas retention and chewier crumb — wrong for tender biscuits.",
        ],
        why: "Flour specification is a quality decision made before mixing. Matching protein to product prevents texture failures downstream.",
        source: "2 Cereals.pdf",
      },
      {
        heading: "Improver mechanisms you tested",
        points: [
          "Ascorbic acid oxidises to dehydro-ascorbic acid, which converts gluten thiol groups to disulphide cross-links: stronger network, better volume.",
          "Alpha-amylase breaks starch into dextrins and glucose for yeast, lowers viscosity early in baking and slows staling.",
          "Shortening coats expanding gas bubbles at the interface, preventing rupture: higher volume, finer crumb; solid fat beats liquid oil.",
          "Windowpane test checked gluten development before proofing.",
        ],
        why: "Naming a mechanism beats naming an ingredient. It predicts what happens when dose, flour or temperature changes.",
        source: "NATS7016 Food Preservation and Packaging Technologies Manual 2025.pdf",
      },
      {
        heading: "Proof, bake and class data — quoted carefully",
        points: [
          "Practical process: proof at 37°C, mould, proof 50 minutes, bake 205°C for 25 minutes, cool 30 minutes.",
          "Class mung-bean volumes ranged 2.17–3.47 L across treatments; baked heights 12.5–15.6 cm.",
          "Oven-spring percentages mislead when raw heights differ before baking — your data sheet shows exactly that trap.",
          "Workbook bread volumes (485 mL control to 718 mL complete) do not match class volumes and are not quoted here.",
        ],
        why: "Measurement method decides the number. Displacement volume, height and spring each answer a different question.",
        source: "NATS7016 Food Preservation and Packaging Technologies Manual 2025.pdf; 1NATS7016 data 11Apr25 Final.xlsx",
      },
      {
        heading: "Staling and enzyme control",
        points: [
          "Staling is starch retrogradation plus moisture migration — bread firms even without drying out.",
          "Alpha-amylase anti-staling action keeps crumb softer for longer by modifying starch.",
          "Enzyme-control analogy from chips: peroxidase test verified blanching had switched the enzyme off.",
          "Same principle in bakery: heat must set structure and stop enzyme activity at the right point, not before.",
        ],
        why: "Shelf life in bakery is texture life. Controlling starch and enzymes buys days that packaging alone cannot.",
        source: "NATS7016 Food Preservation and Packaging Technologies Manual 2025.pdf",
      },
    ],
    sayIt: "\"Bakery science from class: bread flour at 10.5 to 13 percent protein against 7.5 to 8.5 for biscuits, ascorbic acid strengthening gluten through disulphide cross-links, amylase feeding yeast and slowing staling, shortening stabilising gas bubbles. We proofed at 37 degrees and baked at 205. I quote class displacement volumes, not workbook figures that did not match, and my factory record stays a three-month QA internship.\"",
    cannotClaim: "Cannot claim: workbook bread volumes or the claimed 48 percent improvement (they mismatch class data), inflated internship duties, or simulated-year stories as memory. Internship record: MK Hills, Sep–Nov 2024, three months, under FSSAI.",
  },
};
