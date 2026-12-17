import { diffDays, type ISODate } from './dates'
import type { Account, ActivityKey, Blocker } from './types'

/** How many accounts the onboarding manager can actively unblock this week. */
export const CAPACITY = 2

export const ACTIVITY_LABEL: Record<ActivityKey, string> = {
  setup: 'Setup',
  training: 'Training',
  import: 'Data import',
}

// ---------- basic facts ----------

/** First value counts only when verified AND backed by evidence. Activity never counts. */
export function isActivated(a: Account): boolean {
  return a.firstValue.status === 'verified' && !!a.firstValue.evidence
}

export function openBlockers(a: Account): Blocker[] {
  return a.blockers.filter((b) => !b.resolvedOn)
}

export function daysToTarget(a: Account, today: ISODate): number {
  return diffDays(a.target, today)
}

export function activitiesDone(a: Account): number {
  return Object.values(a.activities).filter((s) => s === 'done').length
}

export function describeTarget(days: number): string {
  if (days < 0) return `target missed ${-days} day${days === -1 ? '' : 's'} ago`
  if (days === 0) return 'target today'
  return `target in ${days} day${days === 1 ? '' : 's'}`
}

// ---------- health (for filtering) ----------

export type Health = 'activated' | 'stalled' | 'on_track'

/**
 * activated: first value verified with evidence.
 * stalled:   not activated AND (open blocker, or target already passed,
 *            or no owner / no next action on record).
 * on_track:  not activated, nothing blocking, owner and next action known,
 *            target not passed.
 */
export function health(a: Account, today: ISODate): Health {
  if (isActivated(a)) return 'activated'
  if (
    openBlockers(a).length > 0 ||
    daysToTarget(a, today) < 0 ||
    !a.owner ||
    !a.nextAction
  )
    return 'stalled'
  return 'on_track'
}

// ---------- who can unblock it ----------

/**
 * internal: an open blocker our team can fix.
 * shared:   we can convene/prepare, but the customer must confirm.
 * customer: only the customer's finance lead can resolve it.
 * moving:   no blocker, owner and next action known.
 * unknown:  no blocker recorded but no owner / next action: we cannot tell.
 * none:     already activated.
 */
export type Unblockability =
  | 'internal'
  | 'shared'
  | 'customer'
  | 'moving'
  | 'unknown'
  | 'none'

export function unblockability(a: Account): Unblockability {
  if (isActivated(a)) return 'none'
  const open = openBlockers(a)
  if (open.some((b) => b.side === 'internal')) return 'internal'
  if (open.some((b) => b.side === 'shared')) return 'shared'
  if (open.length > 0) return 'customer'
  if (!a.owner || !a.nextAction) return 'unknown'
  return 'moving'
}

export function customerResponsibilities(a: Account): Blocker[] {
  return openBlockers(a).filter((b) => b.side !== 'internal')
}

// ---------- urgency ----------

/** 4 = target today or missed, 3 = tomorrow, 2 = in 2-3 days, 1 = in 4-7 days, 0 = later. */
export function urgencyTier(days: number): 0 | 1 | 2 | 3 | 4 {
  if (days <= 0) return 4
  if (days === 1) return 3
  if (days <= 3) return 2
  if (days <= 7) return 1
  return 0
}

// ---------- triage plan ----------

export type Lane =
  | 'activated' // done: not unfinished onboarding
  | 'intervene' // one of the CAPACITY accounts to actively unblock now
  | 'waiting' // internally actionable but no capacity left this week
  | 'chase_customer' // customer-owned dependency: nudge, do not spend capacity
  | 'triage' // information missing: fix the record first
  | 'moving' // already progressing, nothing to unblock

export interface Triage {
  lane: Lane
  /** 1-based position among capacity-eligible accounts, when eligible. */
  rank?: number
  urgency: number
  reasons: string[]
}

export function buildTriage(
  accounts: Account[],
  today: ISODate,
  capacity = CAPACITY,
): Record<string, Triage> {
  const out: Record<string, Triage> = {}
  const eligible: Account[] = []

  for (const a of accounts) {
    const days = daysToTarget(a, today)
    const urgency = urgencyTier(days)
    const u = unblockability(a)
    const when = describeTarget(days)

    if (u === 'none') {
      out[a.id] = {
        lane: 'activated',
        urgency: 0,
        reasons: ['First value verified with evidence. Not unfinished onboarding.'],
      }
    } else if (u === 'customer') {
      out[a.id] = {
        lane: 'chase_customer',
        urgency,
        reasons: [
          `${cap(when)}.`,
          'Blocked by something only the customer can provide. Internal tasks cannot close it, so it does not use intervention capacity.',
          'Best move: a follow-up or escalation to the customer, with a dated next action.',
        ],
      }
    } else if (u === 'unknown') {
      out[a.id] = {
        lane: 'triage',
        urgency,
        reasons: [
          `${cap(when)}.`,
          'No owner or next action on record, and no blocker recorded. We cannot tell what is stopping it, so it is not ranked.',
          'First step: assign an owner and a next action.',
        ],
      }
    } else if (u === 'moving') {
      out[a.id] = {
        lane: 'moving',
        urgency,
        reasons: [`${cap(when)}.`, 'No current blocker; owner and next action are in place.'],
      }
    } else {
      eligible.push(a)
    }
  }

  eligible.sort((x, y) => {
    const ux = urgencyTier(daysToTarget(x, today))
    const uy = urgencyTier(daysToTarget(y, today))
    if (ux !== uy) return uy - ux
    const ix = unblockability(x) === 'internal' ? 0 : 1
    const iy = unblockability(y) === 'internal' ? 0 : 1
    if (ix !== iy) return ix - iy
    if (activitiesDone(x) !== activitiesDone(y)) return activitiesDone(y) - activitiesDone(x)
    if (x.target !== y.target) return x.target < y.target ? -1 : 1
    return x.name.localeCompare(y.name)
  })

  eligible.forEach((a, i) => {
    const days = daysToTarget(a, today)
    const u = unblockability(a)
    const inside = i < capacity
    const reasons = [`${cap(describeTarget(days))}.`]
    if (u === 'internal')
      reasons.push('Blocker is internal: our team can fix it this week.')
    else
      reasons.push(
        'Shared dependency: we can run the working session, but the customer must confirm the outcome.',
      )
    const waitingOnCustomer = customerResponsibilities(a).filter((b) => b.side === 'customer')
    if (waitingOnCustomer.length)
      reasons.push('A customer-owned dependency also remains open after our part.')
    reasons.push(
      inside
        ? `Ranks #${i + 1} of ${eligible.length} on urgency, then how directly we can unblock it.`
        : `Ranks #${i + 1} of ${eligible.length}; capacity of ${capacity} is used by higher-ranked accounts.`,
    )
    out[a.id] = {
      lane: inside ? 'intervene' : 'waiting',
      rank: i + 1,
      urgency: urgencyTier(days),
      reasons,
    }
  })

  return out
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

// ---------- metric: time to verified first value ----------

/** Days from kickoff to the date the finance owner approved the invoice. Null if not activated. */
export function timeToFirstValueDays(a: Account): number | null {
  if (!isActivated(a) || !a.firstValue.evidence) return null
  return diffDays(a.firstValue.evidence.approvedOn, a.kickoff)
}

export function medianOf(nums: number[]): number | null {
  if (nums.length === 0) return null
  const s = [...nums].sort((x, y) => x - y)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
