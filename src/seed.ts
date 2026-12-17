import { addDays } from './dates'
import type { Account, AppState } from './types'

/** Fixed "sample day" so seeded cases are deterministic. Everything is relative to it. */
export const SAMPLE_TODAY = '2026-12-17'
const t = SAMPLE_TODAY
const OUTCOME =
  'Customer finance owner approves a representative invoice through the agreed workflow.'

/**
 * Seed accounts. Targets and the facts listed in the brief are as given.
 * Kickoff dates, owner names and fields the brief doesn't state are
 * assumptions; where a fact is genuinely unknown it is seeded as 'unknown'
 * rather than invented.
 */
export function makeSeed(): AppState {
  const accounts: Account[] = [
    {
      id: 'alpha',
      name: 'Alpha',
      desiredOutcome: OUTCOME,
      kickoff: addDays(t, -21),
      target: addDays(t, 3),
      owner: 'Maya (onboarding)',
      activities: { setup: 'done', training: 'done', import: 'in_progress' },
      firstValue: { status: 'not_reached' },
      blockers: [
        {
          id: 'alpha-b1',
          description:
            'Sample-data mapping issue: invoices import with wrong approver fields. Needs an internal specialist.',
          side: 'internal',
          ownerName: 'Data specialist (unassigned)',
          openedOn: addDays(t, -4),
        },
      ],
      nextAction: null,
      log: [{ on: addDays(t, -4), text: 'Setup and training completed. Mapping issue found in sample data.' }],
    },
    {
      id: 'beta',
      name: 'Beta',
      desiredOutcome: OUTCOME,
      kickoff: addDays(t, -25),
      target: addDays(t, 2),
      owner: 'Jon (onboarding)',
      activities: { setup: 'done', training: 'unknown', import: 'done' },
      firstValue: { status: 'not_reached' },
      blockers: [
        {
          id: 'beta-b1',
          description:
            'Customer finance lead has not provided the required approval policy. Our team cannot resolve this alone.',
          side: 'customer',
          ownerName: 'Beta finance lead',
          openedOn: addDays(t, -6),
        },
      ],
      nextAction: {
        text: 'Ask the finance lead for the approval policy again',
        owner: 'Jon (onboarding)',
        followUp: addDays(t, 1),
      },
      log: [{ on: addDays(t, -6), text: 'Import completed. Waiting on approval policy from customer.' }],
    },
    {
      id: 'gamma',
      name: 'Gamma',
      desiredOutcome: OUTCOME,
      kickoff: addDays(t, -14),
      target: t,
      owner: 'Maya (onboarding)',
      activities: { setup: 'done', training: 'done', import: 'done' },
      firstValue: {
        status: 'verified',
        evidence: {
          invoiceRef: 'INV-3021 (sample)',
          approvedBy: 'Gamma finance owner',
          approvedOn: addDays(t, -1),
          note: 'Finance owner approved a representative invoice end to end through the agreed workflow.',
          recordedOn: addDays(t, -1),
        },
      },
      blockers: [],
      nextAction: null,
      log: [{ on: addDays(t, -1), text: 'First value verified: representative invoice approved by finance owner.' }],
    },
    {
      id: 'delta',
      name: 'Delta',
      desiredOutcome: OUTCOME,
      kickoff: addDays(t, -7),
      target: addDays(t, 7),
      owner: 'Priya (onboarding)',
      activities: { setup: 'in_progress', training: 'not_started', import: 'not_started' },
      firstValue: { status: 'not_reached' },
      blockers: [],
      nextAction: {
        text: 'Finish account setup (work scheduled)',
        owner: 'Priya (onboarding)',
        followUp: addDays(t, 1),
      },
      log: [{ on: addDays(t, -2), text: 'Setup scheduled for tomorrow. No current blocker.' }],
    },
    {
      id: 'epsilon',
      name: 'Epsilon',
      desiredOutcome: OUTCOME,
      kickoff: addDays(t, -35),
      target: addDays(t, -5),
      owner: null,
      activities: { setup: 'unknown', training: 'unknown', import: 'unknown' },
      firstValue: { status: 'not_reached' },
      blockers: [],
      nextAction: null,
      log: [{ on: addDays(t, -5), text: 'Target date passed without first value. No owner or next action on record.' }],
    },
    {
      id: 'zeta',
      name: 'Zeta',
      desiredOutcome: OUTCOME,
      kickoff: addDays(t, -18),
      target: addDays(t, 1),
      owner: 'Jon (onboarding)',
      activities: { setup: 'done', training: 'done', import: 'done' },
      firstValue: { status: 'not_reached' },
      blockers: [
        {
          id: 'zeta-b1',
          description:
            'Customer disputes whether the sample workflow matches their real approval process. Activation not verified.',
          side: 'shared',
          ownerName: 'Jon (onboarding) with Zeta finance lead',
          openedOn: addDays(t, -2),
        },
      ],
      nextAction: null,
      log: [{ on: addDays(t, -2), text: 'Training done. Customer raised a workflow mismatch.' }],
    },
  ]
  return { version: 1, today: SAMPLE_TODAY, accounts }
}
