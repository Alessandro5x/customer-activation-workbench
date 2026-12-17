# Customer activation workbench

A small workbench for an onboarding team at a fictional company that sells invoice-approval software to business finance teams. It answers one question the shared checklist cannot: **has this customer actually reached a useful outcome, and if not, where should I spend my limited time?**

- **Public prototype:** https://alessandro5x.github.io/customer-activation-workbench/
- **Repository:** https://github.com/Alessandro5x/customer-activation-workbench

All data is synthetic. There is no login, backend or external service.

## Product framing

| | |
|---|---|
| **Buyer** | Head of customer success |
| **Primary user** | Onboarding manager with six new accounts and capacity to actively unblock two this week |
| **Business outcome** | More new customers reach first value by their target date, and the ones that will not are noticed early |
| **Workflow replaced** | A shared checklist that says tasks are complete but not whether customers got value |
| **Important trade-off** | Only a customer-verified outcome counts as success, so the board looks *less* green than a checklist would. Activity (setup, training, import) is shown but never counted as value. |

### Definition of first value

The customer's **finance owner approved a representative invoice through the agreed workflow**, and **evidence is recorded** (invoice reference, who approved, approval date, a note). Without evidence the account is not activated, however many tasks are done. I kept the starting definition from the brief.

### Proposed success metric: time to verified first value

- **Start:** account kickoff date.
- **End:** the date the customer's finance owner approved the representative invoice (the evidence date), not the date someone updated the tool.
- **Why not completed task count:** Alpha and Zeta have setup and training done and have not reached value. A task count would rate them nearly finished.
- **How I would measure it:** read both dates from the evidence and kickoff fields for every account in a cohort, then report the median and the share of accounts verified by their target date. The prototype computes the median over activated accounts in the sample; with six synthetic accounts that number demonstrates the calculation and says nothing about real performance. No revenue, savings or customer research is claimed.

## How decisions are made (rules)

The ranking is a transparent rule set, **not a prediction or model**. The UI shows the reasons for each account.

1. **Activated accounts are removed.** Verified first value with evidence means done, not unfinished onboarding.
2. **Who can unblock it.**
   - *Internal blocker:* our team can fix it, so it competes for intervention capacity.
   - *Shared blocker:* we can prepare and run the session, but the customer must confirm. It competes for capacity.
   - *Customer-owned blocker:* only the customer's finance lead can resolve it. It goes to **Waiting on customer** and does not use capacity. Completing internal tasks never clears it.
   - *No blocker, owner and next action known:* **Moving**, nothing to unblock.
   - *No blocker recorded but no owner or next action:* **Needs triage**. We do not guess what is wrong.
3. **Urgency tiers** by days to target: today or missed = 4, tomorrow = 3, 2 to 3 days = 2, 4 to 7 days = 1, later = 0.
4. **Ranking among capacity-eligible accounts:** urgency tier, then internal before shared, then more activity milestones done, then earlier target. The top **2** get the intervention slots (the capacity from the brief).
5. **Health filter:** *Activated*; *Stalled* (not activated and has an open blocker, or target passed, or no owner or next action); *On track* (not activated, nothing blocking, owner and next action known, target not passed).

### Seeded outcomes and why

| Account | Lane | Reason |
|---|---|---|
| Zeta | Intervene #1 | Target tomorrow. The workflow dispute needs a session we can run; the customer must confirm. Flagged as a judgement call. |
| Alpha | Intervene #2 | Target in 3 days. Internal specialist can fix the mapping. |
| Beta | Waiting on customer | Policy is only the customer's to provide. Cheap to follow up, so it does not use a slot. |
| Epsilon | Needs triage | Target missed 5 days ago but no owner, next action or blocker is known. It is the first thing to fix, but it cannot be ranked honestly. Assigning an owner takes one action. |
| Delta | Moving | Work scheduled tomorrow, no blocker. |
| Gamma | Activated | Evidence recorded. Not shown as unfinished. |

### Deliberate product judgements to check

- Epsilon is the most overdue account but is not in the two slots. This is intentional: ranking an account whose blocker is unknown would turn missing information into a fabricated fact. The panel says so and puts it first among the non-ranked items.
- Zeta outranks Alpha on urgency (tomorrow vs 3 days) even though its blocker is only partly ours to resolve.
- Resolving a blocker never activates an account. Only recorded evidence does.
- If an account is activated while a dependency is open (for example Zeta), it is shown as activated *and* keeps the open dependency visible.

## Assumptions (not stated in the brief)

- The "sample day" is fixed at Thu 17 Dec 2026 so seeded dates are deterministic.
- Kickoff dates, owner names and the Alpha import status (`in progress`, because of the mapping issue) are my assumptions. Statuses the brief does not state are seeded as **Unknown**, not guessed (for example Epsilon's milestones, Beta's training).
- Zeta's and Beta's setup/import statuses are assumed `done` where the brief implies progress.
- Beta's existing next action ("ask again") is invented as an example of a recorded follow-up.

## Using it

1. **Inspect:** the board shows each account's first-value status (separate from activity milestones), owner, target, blockers and next action.
2. **Decide:** the "Intervene this week" panel recommends two accounts with reasons. Open one and record a **next action** with owner and follow-up date.
3. **Update:** change an activity milestone, record or resolve a blocker, or **confirm first value with evidence**. The result and remaining dependencies show on the account.
4. **Customer-owned dependencies** are simulated: the "Simulate customer reply" button stands in for a recorded update from the customer's finance lead. It is labeled *Simulation* in the UI and in the log.
5. **Filter** by Activated, Stalled or On track, and search by name. When nothing matches, an empty state offers "Clear filters".
6. **Reset demo data** restores the six seeded accounts.

### Reviewer walkthrough (about 3 minutes)

1. Read the intervention panel: Zeta and Alpha. Open "How this ranking works".
2. Compare **Alpha** (internal blocker, in a slot) with **Beta** (customer-owned, not in a slot). On Beta, set Training to Done: it stays *Waiting on customer*. Then press *Simulate customer reply*: only now does it become *Moving*.
3. Check **Gamma**: lane *Activated*, evidence shown, no unfinished-onboarding styling.
4. Open **Epsilon**, try Save next action with an empty owner (validation error), then give it an owner.
5. Open **Zeta**, press *Confirm first value* with empty fields (four errors), then fill valid evidence. It becomes activated, leaves the panel, the dependency stays listed, and the summary and median update.
6. Reload the page: changes persist. Choose *Activated* and search "Beta" to see the no-match state.

## Local setup

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # unit tests for the rules and validations
npm run build   # type-check and production build into dist/
```

Pinned to Vite 6 and Vitest 3 so it runs on Node 18.18+ / 20.x. CI uses Node 22.

## Key engineering choices

- **Vite + React + TypeScript, no backend.** Smallest thing that can be deployed publicly and reviewed without setup.
- **Pure rules module** (`src/rules.ts`, `src/actions.ts`): ranking, validation and the metric take the sample day as an argument, so they are deterministic and unit tested. The UI only calls them.
- **Persistence:** `localStorage` under a versioned key (`customer-activation-workbench.state.v1`). Data is per browser and per device; there is no sync. A corrupt or unknown-version payload falls back to the seed.
- **Evidence is enforced in the domain**, not just the form: `isActivated` needs both `verified` and evidence present.
- **Accessibility:** labelled controls, inline errors linked with `aria-describedby`, `role="alert"` for form errors, a polite live region for confirmations, status never conveyed by colour alone, visible focus, skip link.
- **Deploy:** GitHub Actions builds and publishes to GitHub Pages on push to `main`.

## What I tested

- **Automated (27 unit tests, `npm test`):** urgency boundaries; seeded ranking (Zeta then Alpha); Alpha internal vs Beta customer-owned; Gamma never in an intervention lane; Epsilon triaged not ranked; capacity limit; Beta stays customer-blocked after internal work; next action needs an owner and a non-past date (today is accepted); first value rejected without evidence, with future or pre-kickoff dates, or twice; a forged `verified` without evidence does not activate; an account becoming activated leaves the intervention list and keeps open dependencies; blocker resolution needs a note; metric (Gamma = 13 days) and median.
- **Manual, in a browser against the dev build:** empty first-value form shows four errors; valid evidence activates Zeta; reload preserves it and the panel recomputes; the empty filter state; Beta's training then simulated reply behaviour.

## Not tested / known limitations

- The deployed Pages URL is exercised by the checklist above only after the first deploy; I have not run an automated end-to-end suite (no Playwright/Cypress).
- Not tested on Safari or Firefox, on screen readers, or with real assistive-technology users; keyboard operation was checked by structure, not exhaustively.
- Browser-storage only: clearing site data or using another browser resets to the seed. No multi-user use.
- The sample day is fixed, so "target in N days" does not advance with the real calendar.
- Ranking weights are a judgement call, not validated against real outcomes. Capacity is fixed at 2.
- `npm audit` reports advisories in the dev-only test runner (Vitest); nothing from it is shipped to users.

## Deliberately left out

Real invoice engine, CRM or calendar integrations, messaging, authentication and permissions, and implementing the customer-owned dependency. The customer's side is only simulated.

## Next steps

- Let the sample day advance with the real date, and add per-account history of target changes.
- Collect real cohort data to check whether the urgency tiers predict missed targets, before any weighting changes.
- Add an end-to-end test of the walkthrough.
