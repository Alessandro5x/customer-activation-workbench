import { formatDate } from '../dates'
import {
  ACTIVITY_LABEL,
  daysToTarget,
  describeTarget,
  health,
  isActivated,
  openBlockers,
  type Triage,
} from '../rules'
import type { Account, ActivityKey } from '../types'
import { LANE_LABEL, SIDE_LABEL, STATUS_ICON, STATUS_LABEL } from './labels'

interface Props {
  account: Account
  triage: Triage
  today: string
  selected: boolean
  onOpen: (id: string) => void
}

export function AccountCard({ account: a, triage, today, selected, onOpen }: Props) {
  const h = health(a, today)
  const open = openBlockers(a)
  const days = daysToTarget(a, today)
  const ev = a.firstValue.evidence
  return (
    <article className={`card ${h}${selected ? ' selected' : ''}`} aria-labelledby={`card-${a.id}`}>
      <header>
        <h3 id={`card-${a.id}`}>{a.name}</h3>
        <span className={`badge lane-${triage.lane}`}>{LANE_LABEL[triage.lane]}</span>
      </header>
      <p className="meta">
        {formatDate(a.target)} · {describeTarget(days)} · Owner: {a.owner ?? <strong>unknown</strong>}
      </p>

      <div className={`value-row ${isActivated(a) ? 'ok' : 'no'}`}>
        <strong>First value:</strong>{' '}
        {isActivated(a) && ev
          ? `Verified. ${ev.invoiceRef} approved by ${ev.approvedBy} on ${formatDate(ev.approvedOn)}.`
          : 'Not reached. No evidence recorded.'}
      </div>

      <ul className="activities" aria-label={`${a.name} activity milestones`}>
        {(Object.keys(ACTIVITY_LABEL) as ActivityKey[]).map((k) => (
          <li key={k}>
            <span aria-hidden="true">{STATUS_ICON[a.activities[k]]}</span> {ACTIVITY_LABEL[k]}:{' '}
            {STATUS_LABEL[a.activities[k]]}
          </li>
        ))}
      </ul>
      <p className="activity-note">Activity milestones do not establish first value.</p>

      {open.length > 0 && (
        <p className="blocker-line">
          <strong>{open.length} open dependenc{open.length === 1 ? 'y' : 'ies'}:</strong>{' '}
          {open.map((b) => SIDE_LABEL[b.side]).join('; ')}
        </p>
      )}
      <p className="next-line">
        {isActivated(a) && !a.nextAction ? (
          'No onboarding action needed.'
        ) : (
          <>
        Next action:{' '}
        {a.nextAction ? (
          <>
            {a.nextAction.text} ({a.nextAction.owner}, by {formatDate(a.nextAction.followUp)})
          </>
        ) : (
          <strong>none recorded</strong>
        )}
          </>
        )}
      </p>

      <button type="button" onClick={() => onOpen(a.id)} aria-label={`Open ${a.name} details`}>
        {selected ? 'Viewing details' : 'Open details'}
      </button>
    </article>
  )
}
