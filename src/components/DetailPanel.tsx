import { useState, type FormEvent } from 'react'
import {
  addBlocker,
  confirmFirstValue,
  planNextAction,
  resolveBlocker,
  setActivity,
  type Errors,
  type Result,
} from '../actions'
import { formatDate } from '../dates'
import {
  ACTIVITY_LABEL,
  customerResponsibilities,
  daysToTarget,
  describeTarget,
  isActivated,
  openBlockers,
  type Triage,
} from '../rules'
import type { Account, ActivityKey, BlockerSide, MilestoneStatus } from '../types'
import { Field } from './Field'
import { LANE_LABEL, SIDE_LABEL, STATUS_LABEL } from './labels'

type Apply = (fn: (a: Account, today: string) => Result) => Result

interface Props {
  account: Account
  triage: Triage
  today: string
  apply: Apply
  onClose: () => void
}

export function DetailPanel({ account: a, triage, today, apply, onClose }: Props) {
  const open = openBlockers(a)
  const customerOwes = customerResponsibilities(a)
  const activated = isActivated(a)
  const ev = a.firstValue.evidence

  return (
    <section className="panel detail" aria-labelledby="detail-h">
      <div className="detail-head">
        <h2 id="detail-h" tabIndex={-1}>
          {a.name}
        </h2>
        <button type="button" onClick={onClose}>
          Close details
        </button>
      </div>
      <p className="meta">
        <span className={`badge lane-${triage.lane}`}>{LANE_LABEL[triage.lane]}</span> {formatDate(a.target)} (
        {describeTarget(daysToTarget(a, today))}) · Owner: {a.owner ?? <strong>unknown</strong>} · Kickoff{' '}
        {formatDate(a.kickoff)}
      </p>
      <details className="how" open>
        <summary>Why this lane</summary>
        <ul>
          {triage.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </details>

      <h3>Desired outcome and first value</h3>
      <p>{a.desiredOutcome}</p>
      {activated && ev ? (
        <div className="value-row ok" role="group" aria-label="First value evidence">
          <strong>First value verified</strong>
          <dl>
            <dt>Invoice</dt>
            <dd>{ev.invoiceRef}</dd>
            <dt>Approved by (finance owner)</dt>
            <dd>{ev.approvedBy}</dd>
            <dt>Approved on</dt>
            <dd>{formatDate(ev.approvedOn)}</dd>
            <dt>Note</dt>
            <dd>{ev.note}</dd>
          </dl>
        </div>
      ) : (
        <>
          <div className="value-row no">
            <strong>First value not reached.</strong> No evidence recorded. Finishing setup, training or import does not
            count.
          </div>
          <FirstValueForm account={a} apply={apply} />
        </>
      )}

      {activated && open.length > 0 && (
        <p className="notice">
          Activated, but {open.length} dependenc{open.length === 1 ? 'y is' : 'ies are'} still open. Resolve or
          follow up below.
        </p>
      )}

      <h3>Activity milestones</h3>
      <p className="muted">Work done on the way to value. These never confirm first value on their own.</p>
      <ul className="milestones">
        {(Object.keys(ACTIVITY_LABEL) as ActivityKey[]).map((k) => (
          <li key={k}>
            <label htmlFor={`ms-${a.id}-${k}`}>{ACTIVITY_LABEL[k]}</label>
            <select
              id={`ms-${a.id}-${k}`}
              value={a.activities[k]}
              onChange={(e) => apply((acc, t) => setActivity(acc, k, e.target.value as MilestoneStatus, t))}
            >
              {(Object.keys(STATUS_LABEL) as MilestoneStatus[]).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>

      <h3>Dependencies and blockers</h3>
      {customerOwes.length > 0 && (
        <div className="notice">
          <strong>Customer responsibilities still open:</strong>
          <ul>
            {customerOwes.map((b) => (
              <li key={b.id}>
                {b.ownerName}: {b.description}
              </li>
            ))}
          </ul>
        </div>
      )}
      {open.length === 0 ? (
        <p className="muted">No open blockers recorded.</p>
      ) : (
        <ul className="blockers">
          {open.map((b) => (
            <BlockerItem key={b.id} blockerId={b.id} account={a} apply={apply} />
          ))}
        </ul>
      )}
      {a.blockers.some((b) => b.resolvedOn) && (
        <details>
          <summary>Resolved blockers ({a.blockers.filter((b) => b.resolvedOn).length})</summary>
          <ul>
            {a.blockers
              .filter((b) => b.resolvedOn)
              .map((b) => (
                <li key={b.id}>
                  {b.description} Resolved {formatDate(b.resolvedOn!)}: {b.resolution}
                </li>
              ))}
          </ul>
        </details>
      )}
      <BlockerForm account={a} apply={apply} />

      <h3>Next action</h3>
      {a.nextAction ? (
        <p>
          <strong>{a.nextAction.text}</strong>
          <br />
          Owner: {a.nextAction.owner} · Follow up: {formatDate(a.nextAction.followUp)}
        </p>
      ) : activated ? (
        <p className="muted">No onboarding action needed. First value is verified.</p>
      ) : (
        <p className="notice">No next action recorded.</p>
      )}
      <NextActionForm account={a} apply={apply} today={today} />

      <h3>Activity log</h3>
      <ol className="log">
        {a.log.map((l, i) => (
          <li key={i}>
            <span className="muted">{formatDate(l.on)}</span> {l.simulated && <span className="badge sim">Simulated</span>}{' '}
            {l.text}
          </li>
        ))}
      </ol>
    </section>
  )
}

// ---------- forms ----------

function useForm<T extends Record<string, string>>(initial: T) {
  const [values, setValues] = useState<T>(initial)
  const [errors, setErrors] = useState<Errors>({})
  const set = (k: keyof T) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [k]: e.target.value }))
  const finish = (r: Result) => {
    if (r.ok) {
      setValues(initial)
      setErrors({})
    } else setErrors(r.errors)
  }
  return { values, errors, set, finish }
}

function ErrorSummary({ errors }: { errors: Errors }) {
  const n = Object.keys(errors).length
  if (!n) return null
  return (
    <p className="error" role="alert">
      <span aria-hidden="true">⚠ </span>
      {errors.form ?? `Please fix ${n} field${n === 1 ? '' : 's'} below.`}
    </p>
  )
}

function FirstValueForm({ account: a, apply }: { account: Account; apply: Apply }) {
  const f = useForm({ invoiceRef: '', approvedBy: '', approvedOn: '', note: '' })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    f.finish(apply((acc, t) => confirmFirstValue(acc, f.values, t)))
  }
  const id = (k: string) => `fv-${a.id}-${k}`
  return (
    <form onSubmit={submit} noValidate aria-label={`Confirm first value for ${a.name}`}>
      <h4>Confirm first value with evidence</h4>
      <p className="muted">Only record this once the customer’s finance owner has approved a representative invoice.</p>
      <ErrorSummary errors={f.errors} />
      <Field id={id('ref')} label="Approved invoice reference" error={f.errors.invoiceRef}>
        {(p) => <input {...p} value={f.values.invoiceRef} onChange={f.set('invoiceRef')} />}
      </Field>
      <Field id={id('by')} label="Approved by (customer finance owner)" error={f.errors.approvedBy}>
        {(p) => <input {...p} value={f.values.approvedBy} onChange={f.set('approvedBy')} />}
      </Field>
      <Field id={id('on')} label="Approval date" error={f.errors.approvedOn}>
        {(p) => <input {...p} type="date" value={f.values.approvedOn} onChange={f.set('approvedOn')} />}
      </Field>
      <Field id={id('note')} label="What was approved, and how" error={f.errors.note}>
        {(p) => <textarea {...p} rows={2} value={f.values.note} onChange={f.set('note')} />}
      </Field>
      <button type="submit" className="primary">
        Confirm first value
      </button>
    </form>
  )
}

function NextActionForm({ account: a, apply, today }: { account: Account; apply: Apply; today: string }) {
  const f = useForm({ text: '', owner: '', followUp: '' })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    f.finish(apply((acc, t) => planNextAction(acc, f.values, t)))
  }
  const id = (k: string) => `na-${a.id}-${k}`
  return (
    <form onSubmit={submit} noValidate aria-label={`Set next action for ${a.name}`}>
      <h4>{a.nextAction ? 'Replace next action' : 'Record next action'}</h4>
      <ErrorSummary errors={f.errors} />
      <Field id={id('text')} label="Action" error={f.errors.text}>
        {(p) => <input {...p} value={f.values.text} onChange={f.set('text')} />}
      </Field>
      <Field
        id={id('owner')}
        label="Action owner"
        error={f.errors.owner}
        hint={a.owner ? undefined : 'This account has no owner yet; the action owner will become the account owner.'}
      >
        {(p) => <input {...p} value={f.values.owner} onChange={f.set('owner')} />}
      </Field>
      <Field id={id('due')} label="Follow-up date" error={f.errors.followUp}>
        {(p) => <input {...p} type="date" min={today} value={f.values.followUp} onChange={f.set('followUp')} />}
      </Field>
      <button type="submit" className="primary">
        Save next action
      </button>
    </form>
  )
}

function BlockerForm({ account: a, apply }: { account: Account; apply: Apply }) {
  const f = useForm({ description: '', side: '', ownerName: '' })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    f.finish(apply((acc, t) => addBlocker(acc, { ...f.values, side: f.values.side as BlockerSide | '' }, t)))
  }
  const id = (k: string) => `bl-${a.id}-${k}`
  return (
    <details>
      <summary>Record a blocker</summary>
      <form onSubmit={submit} noValidate aria-label={`Record a blocker for ${a.name}`}>
        <ErrorSummary errors={f.errors} />
        <Field id={id('d')} label="What is blocking" error={f.errors.description}>
          {(p) => <input {...p} value={f.values.description} onChange={f.set('description')} />}
        </Field>
        <Field id={id('s')} label="Who can resolve it" error={f.errors.side}>
          {(p) => (
            <select {...p} value={f.values.side} onChange={f.set('side')}>
              <option value="">Choose…</option>
              {(Object.keys(SIDE_LABEL) as BlockerSide[]).map((s) => (
                <option key={s} value={s}>
                  {SIDE_LABEL[s]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field id={id('o')} label="Blocker owner" error={f.errors.ownerName}>
          {(p) => <input {...p} value={f.values.ownerName} onChange={f.set('ownerName')} />}
        </Field>
        <button type="submit">Record blocker</button>
      </form>
    </details>
  )
}

function BlockerItem({ account: a, blockerId, apply }: { account: Account; blockerId: string; apply: Apply }) {
  const b = a.blockers.find((x) => x.id === blockerId)!
  const f = useForm({ resolution: '' })
  const [openForm, setOpenForm] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const r = apply((acc, t) => resolveBlocker(acc, b.id, f.values.resolution, t))
    f.finish(r)
    if (r.ok) setOpenForm(false)
  }
  return (
    <li>
      <p>
        <span className={`badge side-${b.side}`}>{SIDE_LABEL[b.side]}</span> {b.description}
        <br />
        <span className="muted">
          Owner: {b.ownerName} · Opened {formatDate(b.openedOn)}
        </span>
      </p>
      {b.side !== 'internal' && (
        <p className="sim-box">
          <span className="badge sim">Simulation</span> The customer’s finance lead is not a user of this tool. This
          button stands in for a recorded update from them.{' '}
          <button
            type="button"
            onClick={() =>
              apply((acc, t) =>
                resolveBlocker(acc, b.id, 'Simulated reply: finance lead provided what was needed.', t, true),
              )
            }
          >
            Simulate customer reply for {a.name}
          </button>
        </p>
      )}
      {!openForm ? (
        <button type="button" onClick={() => setOpenForm(true)}>
          Resolve blocker…
        </button>
      ) : (
        <form onSubmit={submit} noValidate aria-label="Resolve blocker">
          <ErrorSummary errors={f.errors} />
          <Field id={`rs-${b.id}`} label="How was it resolved" error={f.errors.resolution}>
            {(p) => <input {...p} value={f.values.resolution} onChange={f.set('resolution')} />}
          </Field>
          <button type="submit" className="primary">
            Mark resolved
          </button>{' '}
          <button type="button" onClick={() => setOpenForm(false)}>
            Cancel
          </button>
        </form>
      )}
    </li>
  )
}
