import { describe, expect, it } from 'vitest'
import {
  confirmFirstValue,
  planNextAction,
  resolveBlocker,
  setActivity,
} from './actions'
import { addDays } from './dates'
import {
  buildTriage,
  health,
  isActivated,
  medianOf,
  timeToFirstValueDays,
  unblockability,
  urgencyTier,
} from './rules'
import { SAMPLE_TODAY, makeSeed } from './seed'
import type { Account } from './types'

const today = SAMPLE_TODAY
const seed = () => makeSeed().accounts
const byId = (id: string): Account => seed().find((a) => a.id === id)!

describe('urgency boundaries', () => {
  it.each([
    [-5, 4],
    [0, 4],
    [1, 3],
    [2, 2],
    [3, 2],
    [4, 1],
    [7, 1],
    [8, 0],
  ])('%i days to target -> tier %i', (days, tier) => {
    expect(urgencyTier(days)).toBe(tier)
  })
})

describe('seeded triage', () => {
  const triage = buildTriage(seed(), today)

  it('recommends Zeta and Alpha for the two intervention slots', () => {
    const ids = Object.entries(triage)
      .filter(([, t]) => t.lane === 'intervene')
      .sort((a, b) => a[1].rank! - b[1].rank!)
      .map(([id]) => id)
    expect(ids).toEqual(['zeta', 'alpha'])
  })

  it('Alpha is internally actionable; Beta is customer-owned and uses no capacity', () => {
    expect(unblockability(byId('alpha'))).toBe('internal')
    expect(unblockability(byId('beta'))).toBe('customer')
    expect(triage.beta.lane).toBe('chase_customer')
    expect(triage.beta.rank).toBeUndefined()
  })

  it('Gamma is activated and never shows as unfinished onboarding', () => {
    expect(isActivated(byId('gamma'))).toBe(true)
    expect(triage.gamma.lane).toBe('activated')
    expect(health(byId('gamma'), today)).toBe('activated')
  })

  it('Epsilon (missed, owner unknown) is triaged, not ranked or guessed', () => {
    expect(unblockability(byId('epsilon'))).toBe('unknown')
    expect(triage.epsilon.lane).toBe('triage')
    expect(byId('epsilon').owner).toBeNull()
  })

  it('Delta is moving and on track', () => {
    expect(triage.delta.lane).toBe('moving')
    expect(health(byId('delta'), today)).toBe('on_track')
  })

  it('never puts more than the capacity into intervene', () => {
    const many = buildTriage(seed(), today, 1)
    expect(Object.values(many).filter((t) => t.lane === 'intervene')).toHaveLength(1)
    expect(many.alpha.lane).toBe('waiting')
  })

  it('stalled vs activated health', () => {
    for (const id of ['alpha', 'beta', 'epsilon', 'zeta'])
      expect(health(byId(id), today)).toBe('stalled')
  })
})

describe('Beta external dependency is not "fixed" by internal work', () => {
  it('finishing training does not change the customer blocker or lane', () => {
    const beta = byId('beta')
    const r = setActivity(beta, 'training', 'done', today)
    if (!r.ok) throw new Error('expected ok')
    expect(unblockability(r.account)).toBe('customer')
    expect(r.account.firstValue.status).toBe('not_reached')
    expect(buildTriage([r.account], today)[beta.id].lane).toBe('chase_customer')
  })
})

describe('next action validation', () => {
  it('rejects a missing owner', () => {
    const r = planNextAction(byId('alpha'), { text: 'Fix mapping', owner: '  ', followUp: today }, today)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors.owner).toBeTruthy()
  })
  it('rejects a past follow-up and accepts today (boundary)', () => {
    const past = planNextAction(byId('alpha'), { text: 'x', owner: 'Sam', followUp: addDays(today, -1) }, today)
    expect(past.ok).toBe(false)
    const ok = planNextAction(byId('alpha'), { text: 'x', owner: 'Sam', followUp: today }, today)
    expect(ok.ok).toBe(true)
  })
  it('assigning an action on an ownerless account sets the owner and logs it', () => {
    const r = planNextAction(byId('epsilon'), { text: 'Triage call', owner: 'Priya', followUp: today }, today)
    if (!r.ok) throw new Error('expected ok')
    expect(r.account.owner).toBe('Priya')
    expect(unblockability(r.account)).toBe('moving')
  })
})

describe('first value needs evidence', () => {
  const valid = { invoiceRef: 'INV-1', approvedBy: 'Finance owner', approvedOn: today, note: 'Approved end to end' }

  it('rejects an activation claim without evidence', () => {
    const r = confirmFirstValue(byId('zeta'), { invoiceRef: '', approvedBy: '', approvedOn: '', note: '' }, today)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['approvedBy', 'approvedOn', 'invoiceRef', 'note'])
  })
  it('rejects future and pre-kickoff approval dates', () => {
    const zeta = byId('zeta')
    expect(confirmFirstValue(zeta, { ...valid, approvedOn: addDays(today, 1) }, today).ok).toBe(false)
    expect(confirmFirstValue(zeta, { ...valid, approvedOn: addDays(zeta.kickoff, -1) }, today).ok).toBe(false)
  })
  it('an account becomes activated, leaves the intervention list, and keeps open dependencies visible', () => {
    const accounts = seed()
    const zeta = accounts.find((a) => a.id === 'zeta')!
    const r = confirmFirstValue(zeta, valid, today)
    if (!r.ok) throw new Error('expected ok')
    expect(isActivated(r.account)).toBe(true)
    expect(r.message).toMatch(/1 dependency remains/)
    const next = accounts.map((a) => (a.id === 'zeta' ? r.account : a))
    const t = buildTriage(next, today)
    expect(t.zeta.lane).toBe('activated')
    expect(t.alpha.lane).toBe('intervene')
    expect(health(r.account, today)).toBe('activated')
  })
  it('cannot confirm twice', () => {
    expect(confirmFirstValue(byId('gamma'), valid, today).ok).toBe(false)
  })
  it('a verified status without evidence does not count as activated', () => {
    const forged: Account = { ...byId('zeta'), firstValue: { status: 'verified' } }
    expect(isActivated(forged)).toBe(false)
  })
})

describe('resolving blockers', () => {
  it('requires a resolution note and does not activate the account', () => {
    const alpha = byId('alpha')
    expect(resolveBlocker(alpha, 'alpha-b1', '  ', today).ok).toBe(false)
    const r = resolveBlocker(alpha, 'alpha-b1', 'Specialist fixed the mapping', today)
    if (!r.ok) throw new Error('expected ok')
    expect(isActivated(r.account)).toBe(false)
    expect(resolveBlocker(r.account, 'alpha-b1', 'again', today).ok).toBe(false)
  })
})

describe('time to verified first value', () => {
  it('is kickoff -> finance approval date, null when not activated', () => {
    expect(timeToFirstValueDays(byId('gamma'))).toBe(13)
    expect(timeToFirstValueDays(byId('alpha'))).toBeNull()
  })
  it('median', () => {
    expect(medianOf([])).toBeNull()
    expect(medianOf([3, 1, 2])).toBe(2)
    expect(medianOf([1, 2, 3, 4])).toBe(2.5)
  })
})
