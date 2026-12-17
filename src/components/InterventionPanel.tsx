import { describeTarget, daysToTarget, CAPACITY, type Lane, type Triage } from '../rules'
import type { Account } from '../types'

interface Props {
  accounts: Account[]
  triage: Record<string, Triage>
  today: string
  onOpen: (id: string) => void
}

const OTHER_LANES: { lane: Lane; title: string; blurb: string }[] = [
  { lane: 'chase_customer', title: 'Waiting on customer', blurb: 'Customer-owned dependency. A follow-up, not an internal fix.' },
  { lane: 'triage', title: 'Needs triage', blurb: 'Information missing. Fix the record first; not ranked.' },
  { lane: 'waiting', title: 'Actionable, no capacity left', blurb: 'We could unblock these, but the slots are used.' },
  { lane: 'moving', title: 'Moving, no blocker', blurb: 'Nothing to unblock right now.' },
  { lane: 'activated', title: 'Activated', blurb: 'First value verified. Done, not stalled.' },
]

export function InterventionPanel({ accounts, triage, today, onOpen }: Props) {
  const chosen = accounts
    .filter((a) => triage[a.id].lane === 'intervene')
    .sort((x, y) => triage[x.id].rank! - triage[y.id].rank!)

  return (
    <section aria-labelledby="intervene-h" className="panel">
      <h2 id="intervene-h">
        Intervene this week ({chosen.length} of {CAPACITY} slots used)
      </h2>
      <p className="muted">
        A recommendation from simple rules, not a prediction. You decide; record the action on the account.
      </p>

      {chosen.length === 0 ? (
        <p className="empty">No account is currently both urgent and internally unblockable.</p>
      ) : (
        <ol className="recs">
          {chosen.map((a) => (
            <li key={a.id}>
              <div className="rec-head">
                <h3>
                  #{triage[a.id].rank} {a.name}
                </h3>
                <span className="muted">{describeTarget(daysToTarget(a, today))}</span>
              </div>
              <ul>
                {triage[a.id].reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              <button type="button" onClick={() => onOpen(a.id)}>
                Plan action for {a.name}
              </button>
            </li>
          ))}
        </ol>
      )}

      <h3 className="sub">Everything else</h3>
      <div className="lanes">
        {OTHER_LANES.map(({ lane, title, blurb }) => {
          const list = accounts.filter((a) => triage[a.id].lane === lane)
          return (
            <div key={lane} className="lane">
              <h4>
                {title} ({list.length})
              </h4>
              <p className="muted">{blurb}</p>
              {list.length > 0 && (
                <ul>
                  {list.map((a) => (
                    <li key={a.id}>
                      <button type="button" className="link" onClick={() => onOpen(a.id)}>
                        {a.name}
                      </button>
                      <span className="muted"> {triage[a.id].reasons[1] ?? ''}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </div>

      <details className="how">
        <summary>How this ranking works</summary>
        <ol>
          <li>Activated accounts are removed: they are done, not unfinished.</li>
          <li>
            Only accounts our team can actually unblock compete for the {CAPACITY} slots: an internal blocker, or a
            shared one where we run the session and the customer confirms.
          </li>
          <li>
            Customer-owned blockers (such as a missing approval policy) go to “Waiting on customer”. Checking off an
            internal task does not make them go away.
          </li>
          <li>Accounts with no owner and no next action are “Needs triage”: we will not guess what blocks them.</li>
          <li>
            Ranking: urgency tier first (target today or missed, then tomorrow, 2–3 days, 4–7 days), then internal
            before shared, then more activity milestones done, then earlier target.
          </li>
        </ol>
      </details>
    </section>
  )
}
