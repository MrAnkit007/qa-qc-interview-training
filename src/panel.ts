// ─── MOCK INTERVIEW PANEL ─────────────────────────────────────────────────
// Fictional interview panel: two invented interviewers, six fictional
// candidates from Modules 13–15. Every answer is adapted and shortened from
// that character's own STAR stories (CHAR_STARS) and 12-month story already
// in this space — no new backstory is invented for any character.
// Food Technologists Tara and Ishita are NOT in this round.
// Scoring: 5 criteria x 10 = 50 per candidate. Totals are checked by hand
// in the comments next to each candidate's scores.

export type PanelAnswer = { q: number; text: string[]; judge: string };
export type PanelScore = { criterion: string; score: number; why: string };
export type PanelCandidate = {
  id: string; name: string; company: string; moduleLabel: string; intro: string;
  answers: PanelAnswer[]; scores: PanelScore[]; suggestions: string[];
};
export type PanelRole = {
  id: "qa" | "qc"; title: string;
  interviewer: { name: string; role: string; intro: string };
  candidates: PanelCandidate[];
  winnerId: string; winnerReason: string[]; steal: { title: string; text: string }[];
};

export const PANEL_QUESTIONS: { short: string; full: string }[] = [
  { short: "A problem you found and fixed", full: "Tell me about a problem you found and fixed." },
  { short: "Checking a batch before it leaves", full: "How do you check a batch before it leaves?" },
  { short: "When production disagrees with you", full: "What do you do when production disagrees with you?" },
  { short: "Working under time pressure", full: "How do you handle time pressure?" },
  { short: "A mistake and what you learned", full: "Tell me about a mistake and what you learned." },
  { short: "Keeping records", full: "How do you keep records?" },
];

export const PANEL_CRITERIA: { name: string; plain: string }[] = [
  { name: "Clear answer", plain: "Did they answer directly, in order, so a stranger could follow it?" },
  { name: "Real evidence", plain: "Numbers, checks and measurements — not just 'it was off'." },
  { name: "Right method", plain: "The correct QA/QC steps, in the right order." },
  { name: "Safety thinking", plain: "Stopped, held or escalated when the product or the customer was at risk." },
  { name: "Records and follow-up", plain: "Wrote it down, and checked the fix actually worked." },
];

export const MOCK_PANEL: { roles: PanelRole[] } = {
  roles: [
    {
      id: "qa",
      title: "QA interview",
      interviewer: {
        name: "Rachel Hart",
        role: "QA Manager (fictional interviewer)",
        intro: "Rachel has run quality systems in juice and bakery plants for twelve years. She hires people who hold product calmly, show their numbers, and fix the system — not just the batch. She asks every candidate the same six questions, and scores them openly against the same five criteria.",
      },
      candidates: [
        {
          id: "maya",
          name: "Maya",
          company: "Geksons-style juice plant · Module 13",
          moduleLabel: "Module 13",
          intro: "Maya is the QA in the juice-plant story. She builds and guards the system — releases, holds, trends, audits. Fictional.",
          answers: [
            {
              q: 0,
              text: [
                "One Tuesday morning the pasteuriser chart showed the temperature dipping to 93°C for about four minutes, below the 95°C kill step. The filler had already filled 400 bottles from that run.",
                "I held the 400 bottles with a red hold tag and wrote the batch code, time and quantity on the hold log. I told the QA manager and the production supervisor straight away, with the chart in my hand. We checked the pasteuriser together: a steam valve was sticking. Maintenance freed the valve and we ran water through until the temperature held steady at 95°C for ten minutes. I re-checked the chart, then released the line to restart. The held bottles were re-pasteurised under a recorded rework instruction and re-tested before release.",
                "No under-processed juice left the plant. The hold lasted 55 minutes and the rest of the day ran at a steady 95°C. The valve went on the weekly check list so it is inspected before it sticks again.",
              ],
              judge: "Strong: exact numbers (93°C, 4 minutes, 400 bottles, 55-minute hold) and a prevention step at the end.",
            },
            {
              q: 1,
              text: [
                "A batch leaves only after three checks, in order. First I review the blend sheet against the recipe: Brix, pH and acidity by titration must all be inside spec. Second, I check the pasteurisation record for the whole run — the chart must sit flat at 95°C, with no dip. Third, I check the filling end: first-off fill level, cap and seal, and the label against the approved spec.",
                "I also spot-check QC's work instead of trusting paper: I ask QC to re-test one blend sample while I watch. And I read the inspection-light reject counts every hour — a rising count is a warning even when every bottle so far has passed.",
                "If anything is out of spec, the batch is held, the check is verified with a fresh sample, and QA decides what happens next. Nothing ships on a promise; it ships on a signed record.",
              ],
              judge: "Strong: a clear order (blend, kill step, filling end) and a spot-check habit. One gap: no single number quoted here — the method carries it.",
            },
            {
              q: 2,
              text: [
                "Production was behind on an order of 5,000 bottles and wanted to ship a blend that tested at pH 4.8 against a spec of pH 4.6 or below. The supervisor said it was only a little over and the customer was waiting.",
                "I showed the supervisor the result on the batch sheet and the spec side by side, and explained in plain words: above pH 4.6 the drink is no longer an acid food, so the safety rules change and the pasteurisation we validated may not cover it. I did not just say no — I offered the next step: hold the blend, ask the QA manager for a disposition, and test whether a small, approved acid adjustment under the recipe procedure could bring it back into spec.",
                "The manager agreed to hold and adjust under procedure, and we re-tested at pH 4.4 before release. The order shipped four hours late but in spec. The supervisor later told me he now checks the pH spec himself before promising a dispatch time.",
              ],
              judge: "Strongest disagreement answer in the panel: data shown side by side, the safety reason in plain words, and a workable next step instead of a flat no.",
            },
            {
              q: 3,
              text: [
                "A customer auditor was coming in two days and the QA manager asked me to get the last three months of CCP records, calibration records and the CAPA log ready. About 60 records were filed by date, but six pasteurisation charts were missing signatures and two thermometer calibration certificates had expired in the file.",
                "I made a simple list: what was ready, what was missing, who owned each gap. I chased the six unsigned charts to the shifts that wrote them and got them reviewed and signed honestly, with the review date written as the review date. For the expired certificates I booked the calibration, flagged the gap to the QA manager in writing, and wrote a short note explaining what happened and the new reminder system. I did not sign anything I had not checked.",
                "The auditor found the file complete, asked about the two calibration gaps, and accepted the written explanation and the fix. We passed with two minor findings, neither about records.",
              ],
              judge: "Strong: organised under pressure, honest about gaps, and never back-filled a record. The list-and-owner method is the whole answer.",
            },
            {
              q: 4,
              text: [
                "In my third month I signed a pre-op release too quickly. The line looked clean, the CIP record said the cycle had completed, and production was waiting. Later that morning QC found cleaning chemical residue in a rinse sample from the filler — the CIP cycle had finished, but a rinse step had been cut short.",
                "I told the QA manager myself before anyone else found it. We held the first 200 bottles filled that morning and re-ran the CIP properly, then re-tested the rinse until it was clear. I wrote the incident up, including my own part: I had trusted the CIP record instead of verifying the rinse result.",
                "From then on my pre-op rule became: record plus my own check — I look at the rinse result and walk the filler myself before I sign. No product left the plant, the 200 bottles were re-processed under instruction and released only after clean re-tests, and I have not signed a pre-op on a record alone since.",
              ],
              judge: "Strong: she owned it fast, contained the product, and the lesson changed her habit permanently. The only candidate who names a mistake she made herself.",
            },
            {
              q: 5,
              text: [
                "Inspection-light rejects were written on loose paper and the counts were lost most days, so nobody could see whether rejects were rising. One week we had three days of high low-fill rejects and nobody connected them.",
                "I made a one-page sheet: date, time, batch, reject type — low fill, foreign matter, bottle defect — count, and initials. I put it on a clipboard at the inspection light and asked QC to fill one line each hour. At the end of each week I plotted the counts on a simple line chart on the QA board.",
                "Within two weeks the chart showed low fills spiking every Monday morning — the filler needed a warm-up check after the weekend CIP. We added a Monday first-off check to the start-up sheet. Low-fill rejects fell from about 40 a week to under 10, and the chart is still on the board.",
              ],
              judge: "Strong: a record people will actually use, a trend that named the cause, and proof with numbers (40 a week down to under 10).",
            },
          ],
          // Total: 9 + 9 + 9 + 9 + 8 = 44 / 50
          scores: [
            { criterion: "Clear answer", score: 9, why: "Every answer runs Situation, Action, Result in order, with no rambling." },
            { criterion: "Real evidence", score: 9, why: "Numbers in nearly every answer: 93°C, 400 bottles, pH 4.8 vs 4.6, 40 down to under 10 a week." },
            { criterion: "Right method", score: 9, why: "Hold, verify, escalate, disposition, re-test — the correct sequence every time." },
            { criterion: "Safety thinking", score: 9, why: "Held 400 bottles on a temperature dip and a 5,000-bottle order on a pH result, without hesitating." },
            { criterion: "Records and follow-up", score: 8, why: "Excellent trending and follow-up — but her own pre-op mistake shows her record habit was once the weak point." },
          ],
          suggestions: [
            "Keep doing this: name the prevention at the end of every story — the weekly valve check, the Monday warm-up check, the bin photos. Interviewers remember the fix that stops it happening again.",
            "Your Q2 answer is the one place you gave method without a number. Add one: 'Brix 14.0 to 14.5, pH 4.6 or below, 95°C flat' — it takes five seconds and proves you know the spec, not just the steps.",
            "Your mistake story is your best answer — do not soften it. Say plainly 'I signed too quickly, I owned it, and here is the rule I follow now.' Owning a mistake fast is a QA strength, not a weakness.",
          ],
        },
        {
          id: "anaya",
          name: "Anaya",
          company: "Hamro Sajilo-style dry-mix startup · Module 14",
          moduleLabel: "Module 14",
          intro: "Anaya is the first QA help a two-person dry-mix startup ever had. She builds the small systems in the order a startup needs them. Fictional.",
          answers: [
            {
              q: 0,
              text: [
                "A routine allergen swab after a chilli oil run came back positive for wheat protein. The chilli oil has no wheat ingredient, so a positive meant cross-contact from shared production. Two hundred bottles of oil had been packed since the last clean.",
                "I held the 200 bottles and checked what ran before the oil: a wheat-based laphing dough batch, on the same benches, with the same scoops. I swabbed the benches, the scoops and the filler — the shared scoop tested positive. I had the oil batch contained while we did a full wash-down of benches and tools, brought in fresh scoops, and took a second swab that came back clear before the next oil run.",
                "I changed the production order so non-wheat products run after a full verified clean, never straight after a wheat batch, and I wrote that order on the weekly schedule. The held oil was checked and released with its traces statement verified on every pack. No wheat-positive swab has come back on an oil run since the new order started.",
              ],
              judge: "Strong: she traced the allergen to its path (the shared scoop), not just the positive swab, and fixed the schedule, not just the cleaning.",
            },
            {
              q: 1,
              text: [
                "Before a batch leaves, I work through the batch record I built for the startup: date, product, batch code, every ingredient with its lot number, weights as weighed, who weighed it, label check initials, and where the retained sample sits. It is half a page — short enough that a two-person team actually fills it in.",
                "Then the batch itself is checked: the blend is tasted against the retained standard, fill weights and seals are checked, and the first pack's label is read against the approved recipe sheet — ingredient list line by line, allergen summary checked against the recipe.",
                "The record is what makes the checks count. When a customer asked which flour lot went into a batch of chatamari mix, I answered from the record in under a minute. If the record cannot answer that question, the batch is not ready to leave.",
              ],
              judge: "Strong: the traceability test — 'can this record answer a customer in under a minute?' — is the right standard. Lighter on measured numbers than Maya's answer.",
            },
            {
              q: 2,
              text: [
                "The founder wanted to ship a batch of laphing dough mix that had been blended with a slightly short weighing of salt — about 15 grams short on a 25-kilo batch. He said the taste difference was tiny and the customer was a market stall waiting for the weekend.",
                "I showed him the batch record and the recipe side by side, and tasted the mix against the retained standard with him so he could taste the difference himself. I explained that the recipe is the product's promise — if this batch tastes different, the stall customer will notice, and the next batch will drift further.",
                "I offered the fix: re-blend the shortfall under the procedure, re-weigh, re-taste, and ship the same day. He agreed, we adjusted and re-tested, and the batch shipped that afternoon. The stall customer re-ordered the next week, and the founder now asks me to check any short weighing before he decides, instead of after.",
              ],
              judge: "Strong: she let the founder taste the evidence with her instead of arguing about 15 grams — and still offered a same-day fix.",
            },
            {
              q: 3,
              text: [
                "A grocery buyer asked for product samples, specifications and a simple food safety summary for all seven products — in three days — to decide whether to trial us in two stores. We had no written specifications at all, only recipes in the founder's notebook.",
                "I wrote one-page specifications from the real recipes: ingredients, allergens, pack size, shelf life as we actually observed it, and storage. For the food safety summary I wrote only what was true: our cleaning routine, label checks, batch codes and retained samples — and I wrote plainly where we had no certificate or test yet, instead of hiding it.",
                "I got the founder to read and sign each page so the documents were his word too. We sent the pack on day three. The buyer trialled us in both stores and asked for the same pack for the next two products. The one-page spec is now the template for every product.",
              ],
              judge: "Strong: honest documents with clear gaps beat impressive documents that fall apart on the first question. The founder's signature is the smart move.",
            },
            {
              q: 4,
              text: [
                "I approved a print run of labels for the pakoda mix and only noticed at the packing table that the allergen summary said 'contains wheat' in bold — correct — but the ingredient list named the wrong flour blend because I had copied the laphing dough text. Two hundred labels were already printed.",
                "I pulled the 200 labels straight away and put them in the reject bin so they could not drift back onto the line. I re-wrote the allergen and ingredient text from the approved recipe sheet, not from the last label, and had the founder read it with me before the reprint.",
                "Then I made a label checklist: recipe sheet open, ingredient list read line by line, allergen summary checked against the recipe, and a second pair of eyes on every first pack. No wrong label reached a customer. The reprint cost one afternoon, and the checklist has caught two more text errors since — before printing.",
              ],
              judge: "Strong: she stopped the error spreading first, then built a check that catches it earlier next time. The rule — check against the recipe, never the last label — is the lesson.",
            },
            {
              q: 5,
              text: [
                "Batch records were a few lines in a notebook: date, product, and a tick. When a customer asked which flour lot went into a batch of chatamari mix, we could not answer — the lot number was nowhere.",
                "I made a half-page form: date, product, batch code, each ingredient with its lot number, weights as weighed, who weighed it, label check initials, and retained sample location. I filled the first five myself to prove it took under five minutes, then trained the team on it.",
                "Two weeks later a customer asked about a flour lot and I answered from the record in under a minute. Every batch now has a traceable record, and the form is still half a page — short enough that nobody skips it.",
              ],
              judge: "Strongest records answer in the panel: she proved the form was quick enough to use, then proved it worked on a real customer question.",
            },
          ],
          // Total: 9 + 8 + 9 + 8 + 9 = 43 / 50
          scores: [
            { criterion: "Clear answer", score: 9, why: "Direct, ordered answers; the tasting-with-the-founder story is told in plain words anyone could follow." },
            { criterion: "Real evidence", score: 8, why: "Good numbers (200 bottles, 15 g short on 25 kg) but fewer measured values than Maya — the tasting evidence is sensory, not numeric." },
            { criterion: "Right method", score: 9, why: "Hold, trace to source, verified clean, schedule change — correct allergen practice throughout." },
            { criterion: "Safety thinking", score: 8, why: "Held the oil and traced the cross-contact well; the risk was allergen labelling, not a kill-step failure, so the stakes read slightly lower." },
            { criterion: "Records and follow-up", score: 9, why: "Best records in the panel: a half-page form that answers a traceability question in under a minute." },
          ],
          suggestions: [
            "Keep doing this: your half-page batch record is your signature — in an interview, say 'I can answer which flour lot went into any batch in under a minute.' That one line proves traceability.",
            "Add a measured number to your Q2 answer. Instead of 'tasted against the standard', say what the standard is and what you measured — even one number (a weight, a count) lifts the evidence score.",
            "Your disagreement story is excellent, but name who you told and what they agreed to. 'The founder agreed to the re-blend and now asks me first' is already there — lead with it, not the tasting.",
          ],
        },
        {
          id: "meera",
          name: "Meera",
          company: "MK Hills-style 2tymes bakery · Module 15",
          moduleLabel: "Module 15",
          intro: "Meera is the QA at a small packaged bakery with good product and thin systems. She builds them in the order a bakery needs them. Fictional.",
          answers: [
            {
              q: 0,
              text: [
                "Cookies from the morning bake were coming out soft instead of snapping. The batch was 300 packs of choco chip cookies, and packing was due to start at 10 am.",
                "I snap-tested pieces from six different trays against a retained good cookie — all six were soft right through, with pale centres, which points to under-baking rather than packing warm. I held the batch and checked the record: the oven had been loaded with two extra trays that morning, so the heat had not reached the middle trays properly.",
                "I had the batch re-baked under the supervisor's instruction until the snap test passed, and I changed the loading rule: no extra trays without a longer bake check, written on the bake sheet. The re-baked cookies snapped cleanly and shipped the same day. The loading rule has held since — no soft batch from overloading again.",
              ],
              judge: "Strong: she tested six trays before blaming one cause — the pattern across trays told her it was the oven, not the packing.",
            },
            {
              q: 1,
              text: [
                "A batch leaves only after the checks that match the product. For cookies: snap-test three cookies from three trays against the retained good cookie — a good cookie snaps cleanly with a sharp sound. Then pack weights, seal checks, and the first-pack label check against the approved spec with the allergen matrix open on the desk.",
                "Two gates that never move: the 30-minute cooling gate on racks with a timer — no warm packing, ever — and the date code check at the start of the run and halfway through. Retained samples are labelled from the batch sheet, never from memory.",
                "Every check has two initials on the card at the packing table, and the first pack of the run is taped to the card until the run ends. If a check has no name and no time on it, it is a hope, not a control.",
              ],
              judge: "Strong: a repeatable test with a reference sample, plus named gates (cooling, date code). Slightly less numeric than the juice answers — no weights quoted.",
            },
            {
              q: 2,
              text: [
                "Production wanted to pack a batch of cookies straight from the oven because the van was waiting. The cookies were still warm and the packing film was already misting inside.",
                "I showed the supervisor a pack from the last warm-packed batch — soft cookies and condensation inside the film — and explained plainly: warm cookies release steam, the steam makes the cookies soft and the pack damp, and damp packs go stale fast.",
                "I offered the fix: a 30-minute cooling gate on racks with a timer, and the van loaded with the finished packs first while the new batch cooled. The supervisor agreed, the batch cooled, and the packs stayed crisp. The van left 30 minutes late with crisp cookies, and the cooling gate with a timer is now on the packing sheet.",
              ],
              judge: "Strong: she proved the point with a real damaged pack from their own line — evidence from the line beats a rule quoted from a book.",
            },
            {
              q: 3,
              text: [
                "A festival order for 2,000 packs of mixed cookies and cakes had to be ready in three days, and on day one we found the label stock for the butter cookies was the old design with the wrong best-before format.",
                "I counted exactly what was affected — 400 butter cookie packs — and told the supervisor the number, not just 'a problem'. We agreed the other products would pack first while I got the new labels printed and checked the first pack against the approved spec myself.",
                "I did the label check at the start of the butter run and again halfway through, and I logged the hold window so only the 400 packs were ever at risk. The full order shipped on day three with correct labels, and the new label format check is now part of the first-pack check for every product.",
              ],
              judge: "Strong: 'count the affected packs first — a number turns a panic into a plan.' The hold window stayed small because she sequenced the work.",
            },
            {
              q: 4,
              text: [
                "I approved a label change for the coconut cookies from memory, thinking I knew the allergen line. At the packing table Dev noticed the new label said 'may contain peanut' — but our coconut cookies are made on a line that also handles a peanut cookie, so the statement was actually correct — and I had nearly removed it because I 'remembered' the old label differently.",
                "I stopped the run, thanked Dev, and checked the label against the allergen matrix — the peanut statement was correct and stayed. I wrote up the near-miss honestly, including that I had approved from memory.",
                "I made a new rule for myself: no label is approved without the allergen matrix open on the desk and a second pair of eyes on the first pack. No wrong label was printed. The allergen matrix now lives at the packing table, not in a folder, and the second-person first-pack check has caught one more error since.",
              ],
              judge: "Strong: she credits the person who caught it and treats a near-miss as a lesson. One gap: the mistake was nearly deleting a true warning — say that plainly, it shows judgement.",
            },
            {
              q: 5,
              text: [
                "The first-pack label check was done by whoever was free, with no signature and no record, so when a wrong label was found nobody could say who had checked it or when.",
                "I made a small card that stays at the packing table: product, label version, allergen line checked, date code checked, two initials — the packer and a second person. The first pack of every run is taped to the card until the run ends.",
                "It takes under a minute, and the card is filed with the batch record. Wrong labels are now caught at the first pack instead of mid-run, and every check has two names on it. The cards have already prevented two mislabelled runs.",
              ],
              judge: "Strong: 'a check without a name and a time is a hope, not a control.' Proved with two prevented mislabelled runs.",
            },
          ],
          // Total: 8 + 8 + 8 + 9 + 8 = 41 / 50
          scores: [
            { criterion: "Clear answer", score: 8, why: "Clear and ordered, but the answers run a little longer to set up than Maya's or Anaya's." },
            { criterion: "Real evidence", score: 8, why: "Good counts (300 packs, 400 packs, 2,000 packs) but no measured values — no weights, temperatures or test readings quoted." },
            { criterion: "Right method", score: 8, why: "Correct bakery method throughout: snap test, cooling gate, allergen matrix, two-person check." },
            { criterion: "Safety thinking", score: 9, why: "Quarantined suspect flour, stopped warm packing, protected a true allergen warning — safety first every time." },
            { criterion: "Records and follow-up", score: 8, why: "The label card with two initials is excellent; the record habit was the gap she had to fix, not the strength she started with." },
          ],
          suggestions: [
            "Keep doing this: test broadly before you blame one cause — six trays, top shelf vs bottom shelf, a real pack from last time. Pattern-reading is your strongest habit.",
            "Add one measured number to every answer. 'Three packs 5 grams light' or 'oven 20°C low' is what lifts an 8 to a 9 on evidence — and Dev's stories show the numbers are there to borrow.",
            "Your near-miss story is strong, but lead with the stakes: 'I nearly deleted a true peanut warning.' Saying the worst outcome plainly shows the interviewer you understand it.",
          ],
        },
      ],
      winnerId: "maya",
      winnerReason: [
        "Maya scores 44 out of 50 — the highest in the QA round, one point ahead of Anaya (43) and three ahead of Meera (41).",
        "She is the only QA candidate who puts a hard number and a prevention step in nearly every answer: 93°C for four minutes, 400 bottles held, pH 4.8 against a 4.6 spec, low-fill rejects from 40 a week down to under 10.",
        "Her safety calls are the firmest: she held 400 bottles on a temperature dip and held a 5,000-bottle order on a pH result, and in both cases she offered production a next step instead of a flat no.",
        "Her one weak spot — signing a pre-op release too quickly in month three — is also evidence in her favour: she owned it herself, contained the product, and changed her own rule. That is exactly what a QA manager wants to hear.",
      ],
      steal: [
        {
          title: "Give the number, then the spec",
          text: "Maya never says 'it was off' — she says '93°C against a 95°C kill step' and 'pH 4.8 against a 4.6 spec'. Do the same with your real record: bitter-leaf phenolics fell about 577-fold from fresh to dried (p < 0.001); 250 Hz raised strawberry Sweetest weight by 53.6% (p = 0.0397). Number, then what it was measured against.",
        },
        {
          title: "Hold first, then offer the next step",
          text: "When production pushes back, show the result and the spec side by side, then name the fix: hold, re-test, adjust under procedure, escalate. From your internships: a blend held and re-tested before release beats 'I said no' — and it keeps the working relationship intact.",
        },
        {
          title: "End every story with the prevention",
          text: "Maya closes with what changed — a valve on the weekly list, a Monday warm-up check, bin photos. Close your stories the same way: your eggless muffin HACCP case study ends with the CCPs and the check that proves the fix stayed fixed, not just with the batch passing.",
        },
      ],
    },
    {
      id: "qc",
      title: "QC interview",
      interviewer: {
        name: "Tom Riley",
        role: "QC Manager / Lab Manager (fictional interviewer)",
        intro: "Tom has run QC labs in juice and bakery plants for fourteen years. He hires people who verify the instrument before they blame the product, trend the numbers instead of just ticking passes, and record each result the moment it is measured. He asks every candidate the same six questions, and scores them openly against the same five criteria.",
      },
      candidates: [
        {
          id: "rohan",
          name: "Rohan",
          company: "Geksons-style juice plant · Module 13",
          moduleLabel: "Module 13",
          intro: "Rohan is the QC in the juice-plant story. He tests the actual juice and bottles — Brix, pH, acidity by titration, water, fill and label checks. Fictional.",
          answers: [
            {
              q: 0,
              text: [
                "I was testing the morning syrup batch before blending. The Brix read 13.2 on the refractometer, but the recipe says 14.0 to 14.5. The syrup had already been made in a 500-litre tank.",
                "I zeroed the refractometer with distilled water and re-tested a fresh sample — still 13.2. I checked the syrup sheet: the sugar weight was correct, but the water addition was 40 litres over recipe because the flow meter had not been reset. I told QA, held the tank with a hold tag, and we added the missing sugar under the recipe procedure, mixed, and re-tested at 14.3 before release.",
                "The syrup went into blending in spec. The flow meter now gets a reset check written on the syrup sheet, and the same mistake has not repeated.",
              ],
              judge: "Strong: he verified the instrument before blaming the product, found the cause in the record, and escalated with data.",
            },
            {
              q: 1,
              text: [
                "A batch is checked in the order the product moves. First the morning RO water — TDS, pH and hardness — before production starts. Then the blend: Brix, pH and acidity by titration, and every acidity result is measured twice — the two titres must agree within 0.02% or the test is repeated.",
                "Then the filling end: first-off fill level, cap and seal, and label checks at start-up and at every changeover, plus inspection-light reject counts every hour. Each result goes on the batch sheet as I measure it, not from memory at the end of the day.",
                "On a truck day — 8,000 bottles due at 1 pm, me the only QC on shift — I worked the checks in that order and told the forklift driver the pallets would be released in two groups so loading could start on the first. The truck left at 1:05 pm with all checks recorded and in spec.",
              ],
              judge: "Strong: checks in product order, duplicate measurements, records written as he goes. The 8,000-bottle truck day proves it under pressure.",
            },
            {
              q: 2,
              text: [
                "A blend had tested at acidity 0.42% against a spec of 0.45 to 0.55%. Production wanted to use it anyway, saying the taste panel would not notice and the filler was already set up.",
                "I re-tested a fresh sample first so my number was solid, then showed production the batch sheet and the spec. I explained simply: acidity is part of the preservation of the drink, not just taste, and using an out-of-spec blend means the batch does not match its approved recipe.",
                "I offered the fix: hold the blend, add the small acid adjustment the procedure allows, and re-test. QA approved the adjustment, I re-tested at 0.49%, and the blend went to the filler 25 minutes later. Production now asks me to check a blend before they set up the filler, not after.",
              ],
              judge: "Strong: he proved his number first, stood on the spec, and handed production a way forward — the batch shipped the same day, in spec.",
            },
            {
              q: 3,
              text: [
                "A truck was due at 1 pm for 8,000 bottles and the last blend of the morning still needed Brix, pH, acidity and a sensory check, plus fill-level and label checks on the first pallets. It was 11:30 am and I was the only QC on shift.",
                "I worked the checks in the order the product moves: blend tests first, because nothing else matters if the blend fails; then first-off fill and label checks while the filler ran; then the pallet checks. I wrote each result on the batch sheet as I went instead of saving the paperwork for the end.",
                "I told the forklift driver the pallets would be released in two groups so loading could start on the first group. I did not skip the sensory check — I did it against the retained standard in two minutes. The truck left at 1:05 pm with all checks recorded and in spec. Nothing was skipped and nothing was written from memory afterwards.",
              ],
              judge: "Strong: prioritises by risk, records in real time, and keeps dispatch moving without cutting a single corner.",
            },
            {
              q: 4,
              text: [
                "One morning I grabbed the wrong buffer bottle and calibrated the pH meter with pH 4 buffer in both steps instead of pH 7 then pH 4. I only realised when the first blend read pH 4.9, which did not match the taste or the previous batch at all.",
                "I stopped testing, told QA, and re-calibrated properly with fresh pH 7 and pH 4 buffers. I re-tested the blend at pH 4.4, in spec. Then I checked the log: the wrong calibration had only affected that one blend, because it was the first test of the day.",
                "I labelled the buffer bottles with big coloured tape — green for 7, red for 4 — and added 'check both buffer values' to the start-of-day checklist. No wrong result left the lab, and the colour-coded buffers and the checklist step have prevented the same mistake since.",
              ],
              judge: "Strong: he caught his own error, checked how far it reached, and made the mistake hard to repeat — not just apologised for it.",
            },
            {
              q: 5,
              text: [
                "Titration results were written as a single number with no duplicate, so when two people disagreed about a result there was no way to know who was right. Acidity arguments happened about once a week.",
                "I changed the blend sheet so every acidity result has two boxes: first titre and duplicate titre, with a rule that they must agree within 0.02% or the test is repeated. I also added a line for the standardised titrant batch and the endpoint note. It added about 90 seconds per blend.",
                "I showed the first month of sheets to QA: disagreements dropped to zero and one real out-of-spec blend was caught because the duplicate did not agree and we re-tested instead of arguing. The duplicate rule is now on every blend sheet. It costs 90 seconds and saves a weekly argument plus the risk of releasing on a wrong number.",
              ],
              judge: "Strongest records answer in the QC round: he improved the record itself, and proved the change with a month of results.",
            },
          ],
          // Total: 9 + 9 + 9 + 8 + 9 = 44 / 50
          scores: [
            { criterion: "Clear answer", score: 9, why: "Ordered, plain, and paced like a checklist — every answer is easy to follow." },
            { criterion: "Real evidence", score: 9, why: "The strongest numbers in the panel: Brix 13.2 vs 14.0–14.5, hardness 45 then 58 then 74, acidity 0.42 to 0.49." },
            { criterion: "Right method", score: 9, why: "Verify the instrument, re-test a fresh sample, hold, escalate with data — correct every time." },
            { criterion: "Safety thinking", score: 8, why: "Held the tank and the blend correctly, but disposition always sat with QA — he escalates well and decides less." },
            { criterion: "Records and follow-up", score: 9, why: "Duplicate titration rule, records written as he goes, and a month of proof that the change worked." },
          ],
          suggestions: [
            "Keep doing this: verify the instrument before you blame the product. 'I zeroed the refractometer and re-tested a fresh sample' is the sentence that makes an interviewer trust every number after it.",
            "Your one growth point is decision ownership. In the disagreement answer, say what YOU decided — 'I held the blend and I would not release it' — before you say QA approved the fix. Escalation is right; owning the hold is stronger.",
            "Your trending answer is unique in this panel — nobody else caught a drift while it was still passing. Lead with it in interviews: 'hardness 45, then 58, then 74 — still passing, and I raised it anyway.'",
          ],
        },
        {
          id: "kabir",
          name: "Kabir",
          company: "Hamro Sajilo-style dry-mix startup · Module 14",
          moduleLabel: "Module 14",
          intro: "Kabir is the QC at the tiny dry-mix startup. He checks every real batch — weighing, sieving, blend and chilli-oil sensory, fill weights, seals, labels, retained samples. Fictional.",
          answers: [
            {
              q: 0,
              text: [
                "A batch of thukpa soup base tasted too salty in the QC tasting. The recipe is weighed in a 20-kilo batch, and salt is only 400 grams of it — a small weighing error makes a big taste difference.",
                "I tasted again against the retained standard with a second taster, and we both agreed it was saltier. I checked the batch record: the salt had been weighed as 460 grams, not 400 — the scale had been tared with the scoop still on it. I held the batch, told Anaya, and we checked the scale with the standard weights: it read 60 grams high with the scoop on.",
                "The batch was reworked under Anaya's instruction by blending it back with an unsalted base to bring it into spec, then re-tasted. The batch shipped in spec the same day, and the scale check now includes a 'scoop off before tare' step on the sheet.",
              ],
              judge: "Strong: sensory found the problem, the record found the cause — and a scale error is a system error, not a person to blame.",
            },
            {
              q: 1,
              text: [
                "A batch is checked in the order it is made. First the scale: the morning check with the standard 500-gram weight must read 500, and the reading goes on a small chart on the wall so a drift shows up as a line going up, not as three separate numbers.",
                "Then the blend: sieve check, then taste against the retained standard. Then packing: fill weights — five packs at the start, five in the middle, five at the end, with the target weight written on the sheet in big numbers — seals checked at the start, middle and end, and the first-pack label check against the recipe.",
                "Retained samples go on the shelf with the batch code read off the batch sheet. If any check fails, the batch is held and Anaya decides — I never pack around a failed check to save time.",
              ],
              judge: "Strong: checks during the run, not just at the end — and the wall chart turns three boring numbers into a warning. Sensory-led, so fewer instrument numbers than Rohan.",
            },
            {
              q: 2,
              text: [
                "Production wanted to pack a run of chilli oil where the fill weights were running 4 grams light on a 250-gram bottle. They said the bottles looked full and the customer would not notice.",
                "I showed them the fill-weight sheet: 12 bottles checked, 9 under weight, and the legal net weight rule means the average must meet the declared weight — a short average is not a small thing, it is a legal failure.",
                "I offered the fix: stop the filler, check the fill head that was under-dosing, re-run the first-off check, and re-weigh the packed bottles to find the short ones. The filler head had a worn seal; once it was changed, the weights came back to 250 grams. The run shipped on weight, 45 minutes late, and production now runs a fill-weight check at the start of every oil run before I even ask.",
              ],
              judge: "Strong: he proved the problem with counted data, cited the rule plainly, and found the machine cause — a worn seal, a ten-minute fix.",
            },
            {
              q: 3,
              text: [
                "A market stall order for 300 packs across four products had to be ready by 7 am Saturday, and on Friday afternoon we found the laphing batter mix was short by 40 packs because a blend had been held for a label check.",
                "I worked out what was actually short — only the batter mix, the other three products were done — and told the founder exactly that, with the numbers. We agreed I would blend and pack the 40 batter packs first thing Saturday at 6 am, with the label check done before packing, while the founder loaded the van with the finished products.",
                "I came in an hour early, weighed and blended the batch, ran the sieve and taste check, packed, and did the first-pack label check myself. The van left at 7:15 am with the full order, every pack checked. The stall sold out by midday.",
              ],
              judge: "Strong: precise about the gap — 'only the batter mix, 40 packs' — and he planned the fix around the checks instead of skipping them.",
            },
            {
              q: 4,
              text: [
                "I packed 60 bags of seasoning mix and only noticed at the end that the seal on the first 20 bags felt weak — they opened with a light pull. I had checked the sealer at the start of the run but not again after the first hour.",
                "I held all 60 bags, squeeze-tested each one, and found 18 with weak seals. I told Anaya, we re-sealed the 18 and re-tested them, and the rest were released. I checked the sealer and found spice dust in the seal jaws — the dust had built up during the run.",
                "I cleaned the jaws and added a mid-run seal check to my sheet: start, middle, and end of every run. No leaking bag left the packing table, and the mid-run check has caught dust build-up twice since, before it became a weak seal.",
              ],
              judge: "Strong: he contained the whole run, found the cause in the equipment, and added the missing check. The lesson — a start check only proves the start — is the point.",
            },
            {
              q: 5,
              text: [
                "Fill weights were checked by weighing five packs at the end of a run, so if the weights were wrong we only found out after packing 200 bags — and the hold window was the whole run.",
                "I changed the sheet to weigh five packs at the start, five in the middle and five at the end, and wrote the target weight on the sheet in big numbers. It takes two extra minutes.",
                "In the first month it caught a filler drifting light in the middle of a run — we stopped, fixed the fill head, and only 40 packs were held instead of 200. The three-point check is now the standard for every packing run, and the average hold window is a quarter of what it was.",
              ],
              judge: "Strong: 'the hold window is only as small as your last good check.' Proved with numbers — 40 packs held instead of 200.",
            },
          ],
          // Total: 8 + 9 + 8 + 8 + 9 = 42 / 50
          scores: [
            { criterion: "Clear answer", score: 8, why: "Clear and well ordered, but the sensory-led answers take longer to reach the number than Rohan's." },
            { criterion: "Real evidence", score: 9, why: "Excellent counted evidence: 460 g vs 400 g salt, scale 512 vs 500, 12 bottles with 9 under weight, 18 weak seals of 60." },
            { criterion: "Right method", score: 8, why: "Correct checks and good fixes; the method leans on tasting and re-weighing more than on instrument verification." },
            { criterion: "Safety thinking", score: 8, why: "Held the salty batch and the weak-seal run without hesitating; the risks were quality and legal weight, not food safety." },
            { criterion: "Records and follow-up", score: 9, why: "Three-point fill-weight check and the wall chart for scale drift — both proved with smaller hold windows." },
          ],
          suggestions: [
            "Keep doing this: check during the run, not just at the end. 'Five packs at the start, five in the middle, five at the end' is a line an interviewer can picture — and it shrank your hold window from 200 packs to 40.",
            "Your answers are sensory-first: tasting found the salty batch. Add the instrument sentence right after the tasting one — 'then I checked the scale with the standard weights' is already there, so lead with the pair, not the taste alone.",
            "In the disagreement answer, you cited the legal net weight rule perfectly. Use that move more: name the rule in one plain sentence, then show the counted data. It is your strongest combination.",
          ],
        },
        {
          id: "dev",
          name: "Dev",
          company: "MK Hills-style 2tymes bakery · Module 15",
          moduleLabel: "Module 15",
          intro: "Dev is the QC at the small packaged bakery. He checks every real batch — weighing, snap and taste, pack weights, seals, labels, retained samples, proven scales and timers. Fictional.",
          answers: [
            {
              q: 0,
              text: [
                "Cakes were sinking in the middle — not every cake, just the ones on the bottom shelf of the oven. The batch was 120 slice cakes and the sinking was obvious once they cooled.",
                "I checked the pattern first: top shelf fine, bottom shelf sunk. That pointed at the oven, not the batter. I checked the record: the batter weights and mixing time were correct. I put an oven thermometer on the bottom shelf during the next bake — it read 20°C lower than the dial.",
                "I told Meera, we held the batch, and maintenance found a blocked burner on the bottom. After the repair I ran a test bake with the thermometer on every shelf before the next full batch. The next batches baked evenly and the sunk cakes were downgraded under instruction, not sold as first quality. The oven thermometer check is now weekly.",
              ],
              judge: "Strong: the pattern across shelves is the diagnosis — when only one shelf fails, test the oven, not the recipe. He measured instead of guessing.",
            },
            {
              q: 1,
              text: [
                "A batch is checked with proven tools and a written standard. First the scale with standard weights and the timer — a scale or timer nobody has checked is not a check. Then the product: snap-test three cookies from three trays against the retained good cookie — a good cookie snaps cleanly with a sharp sound; a soft one bends or crumbles.",
                "Then packing: pack weights weighed in sequence, twenty in a row, so a pattern shows itself instead of hiding in an average. Seals, labels and the date code against the spec, and retained samples labelled with the batch code read off the batch sheet — I say it out loud as I write it.",
                "If a check fails, the batch is held and Meera decides. A retain sample with the wrong code is worse than no sample — it points at the wrong batch in a real investigation.",
              ],
              judge: "Strong: a repeatable snap-test standard with a reference sample, and weighing in sequence so patterns cannot hide. One gap: no pack-weight numbers quoted here.",
            },
            {
              q: 2,
              text: [
                "The baker wanted to open the oven door halfway through a cake bake to check the rise. I knew opening the door drops the temperature and can make cakes sink, and this was the batch for a customer order.",
                "I explained it simply: the oven loses about 20°C when the door opens and the cakes lose their lift before the structure sets — that is why the last batch sank. I offered the alternative: look through the oven window and check the timer, and I would do a skewer test the moment the timer finished.",
                "He agreed, we waited, and the cakes came out risen and even. The batch shipped on time and the baker now uses the window and the timer instead of opening the door. He even told the new baker the same rule.",
              ],
              judge: "Strong: he explained the mechanism, not just the rule — when people understand why, they follow it willingly. And he won the baker over, not just the argument.",
            },
            {
              q: 3,
              text: [
                "A morning dispatch of 500 packs was due at 8 am and at 7:15 I found the date coder had printed the wrong month on the first 80 packs — 'Jan' instead of 'Dec'.",
                "I held the 80 packs, told Meera with the exact count, and checked the coder setting — the month roll had not been changed at the month-end. I fixed the setting, printed a test strip, verified it against the spec, and re-coded the 80 packs with a second-person check.",
                "The other 420 packs were already correct, so the van loaded those first while I re-coded. The van left at 8:10 am with every pack correctly coded, and the month-end coder check is now on the first-of-month list so the roll is changed before the first run.",
              ],
              judge: "Strong: count first, fix the setting, verify with a test strip — and load the good packs while you fix the bad ones.",
            },
            {
              q: 4,
              text: [
                "I labelled a set of retain samples with the wrong batch code — I wrote the code from the batch before, because the two batches ran back to back and the codes differed by one digit. I only noticed when Meera asked for the sample for a customer query.",
                "I told Meera straight away, we pulled every retain sample from that day and checked each one against the batch record, and found two more with the same one-digit error. I re-labelled all three correctly with a single line through the old code, my initials and the date.",
                "I changed my own habit: I now read the batch code off the batch sheet, not from memory, and I say it out loud as I write it. All samples were corrected the same day and the customer query was answered from the right sample. The read-it-aloud rule has prevented a repeat since.",
              ],
              judge: "Strong: he owned the error, checked the whole day's samples — not just the one he noticed — and changed the habit that caused it.",
            },
            {
              q: 5,
              text: [
                "The snap test for cookies was 'break it and see', with no written standard — so one person called a cookie good and another called the same cookie soft, and arguments followed.",
                "I wrote a short standard with Meera: take three cookies from three trays, break each across the middle with both hands, a good cookie snaps cleanly with a sharp sound, a soft cookie bends or crumbles. I kept a retained good cookie at the bench as the comparison, and I added the three results to the batch sheet.",
                "We trained the packers on it in ten minutes. Arguments about soft cookies stopped. The snap test now takes two minutes and the batch sheet shows three results, not one person's opinion.",
              ],
              judge: "Strong: 'a test without a standard is an opinion.' He turned a judgement call into a repeatable test with a reference sample.",
            },
          ],
          // Total: 8 + 8 + 9 + 8 + 8 = 41 / 50
          scores: [
            { criterion: "Clear answer", score: 8, why: "Clear and plain, but the answers are a touch shorter on context than Rohan's or Kabir's." },
            { criterion: "Real evidence", score: 8, why: "Good measurements (20°C low, 80 packs, 500 packs) but no pack-weight numbers — the Q2 answer quotes the method, not a reading." },
            { criterion: "Right method", score: 9, why: "Best pattern diagnosis in the panel: shelf pattern, pause pattern, and a test bake to prove the fix." },
            { criterion: "Safety thinking", score: 8, why: "Held the batch and protected the customer order; the risks were quality, not a safety failure." },
            { criterion: "Records and follow-up", score: 8, why: "The snap-test standard is excellent — but his own retain-sample labelling error shows his record habit was the gap." },
          ],
          suggestions: [
            "Keep doing this: read the pattern before you blame the recipe — top shelf fine, bottom shelf sunk means test the oven. Pattern-reading is your signature, and interviewers love it.",
            "Add one weighed number to your Q2 answer. You weighed 20 packs in a row to find the pause pattern — say the numbers: 'three packs 5 grams light, then five fine.' That is the evidence that lifts the score.",
            "Your mistake story is honest and complete, but say the stakes first: 'a retain sample with the wrong code points at the wrong batch in a real investigation.' You already know it — lead with it.",
          ],
        },
      ],
      winnerId: "rohan",
      winnerReason: [
        "Rohan scores 44 out of 50 — the highest in the QC round, two points ahead of Kabir (42) and three ahead of Dev (41).",
        "He has the strongest evidence in the whole panel: Brix 13.2 against a 14.0 to 14.5 recipe, hardness drifting 45, then 58, then 74 against an 80 limit, acidity 0.42 re-tested to 0.49. Every answer carries a number and the spec it was measured against.",
        "He is the only candidate who caught a problem while it was still passing — the rising hardness trend — and raised it before it became a failure. That is what QC is for: catching the drift, not just the fail.",
        "His record change is the most proven: the duplicate-titration rule cost 90 seconds a blend, ended the weekly arguments, and caught a real out-of-spec blend in its first month. The one point he drops is decision ownership — disposition always sat with QA — and that is a fair gap, not a flaw.",
      ],
      steal: [
        {
          title: "Verify the instrument before you blame the product",
          text: "Rohan's first move is always the same: zero the refractometer, re-calibrate the pH meter, check the scale with standard weights, re-test a fresh sample. Use your real lab record the same way: ICP-MS, ICP-OES and FAAS under Dr Kalu, two-point pH calibration every day — say the check before you say the result.",
        },
        {
          title: "Trend the passing numbers",
          text: "A drift inside spec is still a warning — hardness 45, 58, 74 is a story, not three passes. Your MSc habit already does this: replicates, controls, statistics. In interviews, say how you spotted a trend, not just a fail — the bitter-leaf phenolics work and the strawberry trial are both trend stories.",
        },
        {
          title: "Record as you go, in order",
          text: "Rohan works the checks in the order the product moves — blend first, then first-off, then pallets — and writes each result the moment it is measured, never from memory at 4 pm. Your trial sheets did the same. Say so: 'I record as I go, in product order, so nothing is written from memory.'",
        },
      ],
    },
  ],
};

export function panelTotal(c: PanelCandidate): number {
  return c.scores.reduce((s, x) => s + x.score, 0);
}
