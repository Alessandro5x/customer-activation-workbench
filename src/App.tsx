import { useEffect, useMemo, useRef, useState } from 'react'
import type { Result } from './actions'
import { AccountCard } from './components/AccountCard'
import { DetailPanel } from './components/DetailPanel'
import { InterventionPanel } from './components/InterventionPanel'
import { formatDate } from './dates'
import { buildTriage, health, medianOf, timeToFirstValueDays, type Health } from './rules'
import { makeSeed } from './seed'
import { loadState, saveState } from './store'
import type { Account } from './types'

type Filter = 'all' | Health
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'activated', label: 'Activated' },
  { id: 'stalled', label: 'Stalled' },
  { id: 'on_track', label: 'On track' },
]

export default function App() {
  const [state, setState] = useState(loadState)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState('')
  const detailRef = useRef<HTMLDivElement>(null)

  useEffect(() => saveState(state), [state])

  const { accounts, today } = state
  const triage = useMemo(() => buildTriage(accounts, today), [accounts, today])
  const selected = accounts.find((a) => a.id === selectedId) ?? null

  const visible = accounts.filter(
    (a) =>
      (filter === 'all' || health(a, today) === filter) &&
      a.name.toLowerCase().includes(query.trim().toLowerCase()),
  )
  const counts = {
    activated: accounts.filter((a) => health(a, today) === 'activated').length,
    stalled: accounts.filter((a) => health(a, today) === 'stalled').length,
  }
  const times = accounts.map(timeToFirstValueDays).filter((n): n is number => n !== null)
  const median = medianOf(times)

  function open(id: string) {
    setSelectedId(id)
    setTimeout(() => {
      detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      detailRef.current?.querySelector<HTMLElement>('#detail-h')?.focus()
    }, 0)
  }

  function applyTo(id: string, fn: (a: Account, today: string) => Result): Result {
    const account = accounts.find((a) => a.id === id)
    if (!account) return { ok: false, errors: { form: 'Account not found.' } }
    const r = fn(account, today)
    if (r.ok) {
      setState((s) => ({ ...s, accounts: s.accounts.map((a) => (a.id === id ? r.account : a)) }))
      setMessage(r.message)
    } else {
      setMessage('')
    }
    return r
  }

  function reset() {
    if (window.confirm('Reset all demo data to the six seeded accounts? Your changes will be lost.')) {
      setState(makeSeed())
      setSelectedId(null)
      setFilter('all')
      setQuery('')
      setMessage('Demo data reset to the seeded accounts.')
    }
  }

  return (
    <>
      <a className="skip" href="#board">
        Skip to accounts
      </a>
      <header className="top">
        <div>
          <h1>Customer activation workbench</h1>
          <p className="muted">
            For the onboarding manager. Sample day: <strong>{formatDate(today)}</strong>. All data is synthetic and
            saved in this browser only.
          </p>
        </div>
        <button type="button" onClick={reset}>
          Reset demo data
        </button>
      </header>

      <div role="status" aria-live="polite" className={message ? 'toast' : 'toast empty'}>
        {message}
      </div>

      <main>
        <section aria-labelledby="metrics-h" className="metrics">
          <h2 id="metrics-h" className="sr-only">
            Summary
          </h2>
          <div>
            <span className="big">
              {counts.activated} of {accounts.length}
            </span>
            <span>accounts activated (first value verified with evidence)</span>
          </div>
          <div>
            <span className="big">{counts.stalled}</span>
            <span>stalled (blocked, past target, or no owner or action)</span>
          </div>
          <div>
            <span className="big">{median === null ? '–' : `${median} days`}</span>
            <span>
              median time to verified first value
              {median === null ? ' (no activated accounts yet)' : ` (${times.length} account${times.length === 1 ? '' : 's'})`}
            </span>
          </div>
        </section>
        <details className="how metric-def">
          <summary>Metric definition: time to verified first value</summary>
          <p>
            Start: the account’s kickoff date. End: the date the customer’s finance owner approved a representative
            invoice, backed by recorded evidence. Setup, training or import can all be “complete” while this is still
            unreached, so a count of completed tasks cannot tell you whether customers got value.
          </p>
        </details>

        <InterventionPanel accounts={accounts} triage={triage} today={today} onOpen={open} />

        <section aria-labelledby="board-h" id="board" className="panel">
          <h2 id="board-h">Accounts</h2>
          <div className="filters">
            <div role="group" aria-label="Filter by state">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  className={filter === f.id ? 'chip on' : 'chip'}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="field inline">
              <label htmlFor="search">Search by name</label>
              <input id="search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
          </div>
          <p className="muted" aria-live="polite">
            Showing {visible.length} of {accounts.length} accounts.
          </p>

          {visible.length === 0 ? (
            <div className="empty">
              <p>
                No accounts match
                {filter !== 'all' && <> “{FILTERS.find((f) => f.id === filter)?.label}”</>}
                {query.trim() && <> and “{query.trim()}”</>}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilter('all')
                  setQuery('')
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="grid">
              {visible.map((a) => (
                <AccountCard
                  key={a.id}
                  account={a}
                  triage={triage[a.id]}
                  today={today}
                  selected={a.id === selectedId}
                  onOpen={open}
                />
              ))}
            </div>
          )}
        </section>

        <div ref={detailRef}>
          {selected && (
            <DetailPanel
              key={selected.id}
              account={selected}
              triage={triage[selected.id]}
              today={today}
              apply={(fn) => applyTo(selected.id, fn)}
              onClose={() => setSelectedId(null)}
            />
          )}
        </div>
      </main>
    </>
  )
}
