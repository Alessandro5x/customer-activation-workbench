import type { ISODate } from './dates'

/** unknown = we have no information. It is never silently treated as "not done". */
export type MilestoneStatus = 'unknown' | 'not_started' | 'in_progress' | 'done'

/** Activity milestones record work done. They never establish first value. */
export type ActivityKey = 'setup' | 'training' | 'import'

export interface Evidence {
  invoiceRef: string
  approvedBy: string // the customer's finance owner
  approvedOn: ISODate
  note: string
  recordedOn: ISODate
}

export interface FirstValue {
  status: 'not_reached' | 'verified'
  evidence?: Evidence
}

export type BlockerSide = 'internal' | 'customer' | 'shared'

export interface Blocker {
  id: string
  description: string
  /** internal: our team can fix it. customer: only the customer can.
   *  shared: we can convene/prepare, but the customer must confirm. */
  side: BlockerSide
  ownerName: string
  openedOn: ISODate
  resolvedOn?: ISODate
  resolution?: string
}

export interface NextAction {
  text: string
  owner: string
  followUp: ISODate
}

export interface LogEntry {
  on: ISODate
  text: string
  simulated?: boolean
}

export interface Account {
  id: string
  name: string
  desiredOutcome: string
  kickoff: ISODate
  target: ISODate
  /** null = nobody is known to own this account. */
  owner: string | null
  activities: Record<ActivityKey, MilestoneStatus>
  firstValue: FirstValue
  blockers: Blocker[]
  nextAction: NextAction | null
  log: LogEntry[]
}

export interface AppState {
  version: 1
  today: ISODate
  accounts: Account[]
}
