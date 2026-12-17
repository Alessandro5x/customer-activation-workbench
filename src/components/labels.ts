import type { Lane } from '../rules'
import type { BlockerSide, MilestoneStatus } from '../types'

export const LANE_LABEL: Record<Lane, string> = {
  activated: 'Activated',
  intervene: 'Intervene this week',
  waiting: 'Actionable, no capacity left',
  chase_customer: 'Waiting on customer',
  triage: 'Needs triage',
  moving: 'Moving, no blocker',
}

export const STATUS_LABEL: Record<MilestoneStatus, string> = {
  unknown: 'Unknown',
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
}

export const STATUS_ICON: Record<MilestoneStatus, string> = {
  unknown: '?',
  not_started: '○',
  in_progress: '◐',
  done: '✓',
}

export const SIDE_LABEL: Record<BlockerSide, string> = {
  internal: 'Internal: our team can fix',
  customer: 'Customer-owned',
  shared: 'Shared: we prepare, customer confirms',
}
