import { diffDays, isValidISO, type ISODate } from './dates'
import { isActivated, openBlockers } from './rules'
import type {
  Account,
  ActivityKey,
  Blocker,
  BlockerSide,
  MilestoneStatus,
} from './types'

export type Errors = Record<string, string>
export type Result =
  | { ok: true; account: Account; message: string }
  | { ok: false; errors: Errors }

const fail = (errors: Errors): Result => ({ ok: false, errors })
const clean = (s: string) => s.trim()

function withLog(a: Account, today: ISODate, text: string, simulated = false): Account {
  return { ...a, log: [{ on: today, text, simulated }, ...a.log] }
}

// ---------- activity milestones ----------

export function setActivity(
  a: Account,
  key: ActivityKey,
  status: MilestoneStatus,
  today: ISODate,
): Result {
  if (a.activities[key] === status)
    return fail({ status: 'That milestone already has this status.' })
  const next: Account = { ...a, activities: { ...a.activities, [key]: status } }
  return {
    ok: true,
    account: withLog(next, today, `${key} marked ${status.replace('_', ' ')}.`),
    message: `Updated ${key}. This is activity only; it does not count as first value.`,
  }
}

// ---------- next action ----------

export interface NextActionInput {
  text: string
  owner: string
  followUp: string
}

export function planNextAction(a: Account, input: NextActionInput, today: ISODate): Result {
  const errors: Errors = {}
  const text = clean(input.text)
  const owner = clean(input.owner)
  if (!text) errors.text = 'Describe the next action.'
  if (!owner) errors.owner = 'Every action needs a named owner.'
  if (!input.followUp) errors.followUp = 'Choose a follow-up date.'
  else if (!isValidISO(input.followUp)) errors.followUp = 'Enter a valid date.'
  else if (input.followUp < today) errors.followUp = 'Follow-up cannot be in the past.'
  if (Object.keys(errors).length) return fail(errors)

  let next: Account = { ...a, nextAction: { text, owner, followUp: input.followUp } }
  let note = ''
  if (!a.owner) {
    next = { ...next, owner }
    note = ` Account owner was unknown and is now ${owner}.`
  }
  return {
    ok: true,
    account: withLog(next, today, `Next action set: "${text}" (owner ${owner}, follow-up ${input.followUp}).${note}`),
    message: `Next action saved for ${a.name}.${note}`,
  }
}

// ---------- blockers ----------

export interface BlockerInput {
  description: string
  side: BlockerSide | ''
  ownerName: string
}

export function addBlocker(a: Account, input: BlockerInput, today: ISODate): Result {
  const errors: Errors = {}
  const description = clean(input.description)
  const ownerName = clean(input.ownerName)
  if (!description) errors.description = 'Describe what is blocking the account.'
  if (!input.side) errors.side = 'Say who can resolve it.'
  if (!ownerName) errors.ownerName = 'Name who owns this blocker.'
  if (Object.keys(errors).length) return fail(errors)

  const blocker: Blocker = {
    id: `${a.id}-b${a.blockers.length + 1}-${today}`,
    description,
    side: input.side as BlockerSide,
    ownerName,
    openedOn: today,
  }
  return {
    ok: true,
    account: withLog({ ...a, blockers: [...a.blockers, blocker] }, today, `Blocker recorded (${blocker.side}): ${description}`),
    message: 'Blocker recorded.',
  }
}

export function resolveBlocker(
  a: Account,
  blockerId: string,
  resolution: string,
  today: ISODate,
  simulated = false,
): Result {
  const note = clean(resolution)
  if (!note) return fail({ resolution: 'Say how it was resolved.' })
  const b = a.blockers.find((x) => x.id === blockerId)
  if (!b || b.resolvedOn) return fail({ resolution: 'That blocker is not open.' })
  const blockers = a.blockers.map((x) =>
    x.id === blockerId ? { ...x, resolvedOn: today, resolution: note } : x,
  )
  return {
    ok: true,
    account: withLog({ ...a, blockers }, today, `Blocker resolved: ${b.description} Resolution: ${note}`, simulated),
    message: 'Blocker resolved. First value is still not confirmed until evidence is recorded.',
  }
}

// ---------- first value ----------

export interface FirstValueInput {
  invoiceRef: string
  approvedBy: string
  approvedOn: string
  note: string
}

export function confirmFirstValue(a: Account, input: FirstValueInput, today: ISODate): Result {
  if (isActivated(a)) return fail({ form: 'First value is already confirmed.' })
  const errors: Errors = {}
  const invoiceRef = clean(input.invoiceRef)
  const approvedBy = clean(input.approvedBy)
  const note = clean(input.note)
  if (!invoiceRef) errors.invoiceRef = 'Evidence needs the approved invoice reference.'
  if (!approvedBy) errors.approvedBy = 'Name the finance owner who approved it.'
  if (!note) errors.note = 'Describe what was approved and how.'
  if (!input.approvedOn) errors.approvedOn = 'Enter the approval date.'
  else if (!isValidISO(input.approvedOn)) errors.approvedOn = 'Enter a valid date.'
  else if (input.approvedOn > today) errors.approvedOn = 'Approval date cannot be in the future.'
  else if (diffDays(input.approvedOn, a.kickoff) < 0) errors.approvedOn = 'Approval cannot predate kickoff.'
  if (Object.keys(errors).length) return fail(errors)

  const remaining = openBlockers(a).length
  const next: Account = {
    ...a,
    firstValue: {
      status: 'verified',
      evidence: { invoiceRef, approvedBy, approvedOn: input.approvedOn, note, recordedOn: today },
    },
  }
  return {
    ok: true,
    account: withLog(next, today, `First value verified: ${invoiceRef} approved by ${approvedBy} on ${input.approvedOn}.`),
    message:
      remaining > 0
        ? `${a.name} is activated. ${remaining} dependenc${remaining === 1 ? 'y remains' : 'ies remain'} open for follow-up.`
        : `${a.name} is activated.`,
  }
}
