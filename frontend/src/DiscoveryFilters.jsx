import { useEffect, useRef, useState } from 'react'
import { ErrorNotice, money } from './shared'

const dayMs = 86_400_000
const dateFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
})

function datePresets(now) {
  const today = new Date(now)
  today.setUTCHours(0, 0, 0, 0)
  const offset = today.getUTCDay() === 0 ? -1 : 6 - today.getUTCDay()
  const dateAt = (days) => new Date(today.getTime() + days * dayMs).toISOString().slice(0, 10)
  return [
    { label: 'Any date', range: ['', ''] },
    { label: 'Today', range: [dateAt(0), dateAt(0)] },
    { label: 'This weekend', range: [dateAt(offset), dateAt(offset + 1)] },
    { label: 'Next 7 days', range: [dateAt(0), dateAt(6)] },
    { label: 'Custom dates' },
  ]
}

function rangeLabel(from, to, format, fallback) {
  if (from && to) return from === to ? format(from) : `${format(from)} – ${format(to)}`
  if (from) return `From ${format(from)}`
  if (to) return `Up to ${format(to)}`
  return fallback
}

function formatUtcDate(value) {
  const timestamp = Date.parse(value)
  return Number.isNaN(timestamp) ? value : dateFormat.format(timestamp)
}

const dateFields = { date_from: '', date_to: '' }
const priceFields = { price_min: '', price_max: '' }

export function DiscoveryFilters({ params, now, onApply, onClear }) {
  const [open, setOpen] = useState(null)
  const [choice, setChoice] = useState('Any date')
  const [draft, setDraft] = useState({})
  const [error, setError] = useState('')
  const toolbar = useRef(null)
  const panel = useRef(null)
  const dateTrigger = useRef(null)
  const priceTrigger = useRef(null)
  const presets = datePresets(now)
  const dates = [params.get('date_from') || '', params.get('date_to') || '']
  const prices = [params.get('price_min') || '', params.get('price_max') || '']
  const activePreset = presets.find(({ range }) => range?.[0] === dates[0] && range[1] === dates[1])
  const dateLabel = activePreset?.label || rangeLabel(...dates, formatUtcDate, 'Any date')
  const priceLabel = rangeLabel(...prices, (value) => Number.isFinite(Number(value)) ? money(value) : value, 'Any price')

  useEffect(() => {
    if (!open) return
    const input = panel.current.querySelector('input:checked') || panel.current.querySelector('input')
    input?.focus()
    function outside(event) {
      if (!toolbar.current?.contains(event.target)) setOpen(null)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  function close() {
    setOpen(null)
    const trigger = open === 'date' ? dateTrigger : priceTrigger
    trigger.current?.focus()
  }

  function toggle(filter) {
    if (open === filter) {
      close()
      return
    }
    setError('')
    if (filter === 'date') {
      setChoice(activePreset?.label || 'Custom dates')
      setDraft({ date_from: dates[0], date_to: dates[1] })
    } else {
      setDraft({ price_min: prices[0], price_max: prices[1] })
    }
    setOpen(filter)
  }

  function apply(fields) {
    onApply(fields)
    close()
  }

  function submitDates(event) {
    event.preventDefault()
    const range = presets.find(({ label }) => label === choice)?.range
    const [from, to] = range || [draft.date_from, draft.date_to]
    if (from && to && from > to) {
      setError('The end date must be on or after the start date.')
      return
    }
    apply({ date_from: from, date_to: to })
  }

  function submitPrice(event) {
    event.preventDefault()
    const { price_min, price_max } = draft
    if (price_min && price_max && Number(price_min) > Number(price_max)) {
      setError('The maximum price must be at least the minimum price.')
      return
    }
    apply({ price_min, price_max })
  }

  function field(name) {
    return {
      value: draft[name] || '',
      onChange: (event) => setDraft({ ...draft, [name]: event.target.value }),
    }
  }

  return <div className="filter-toolbar wrap" role="group" aria-label="Event filters" ref={toolbar}
    onKeyDown={(event) => {
      if (open && event.key === 'Escape') {
        event.preventDefault()
        close()
      }
    }}
    onBlur={(event) => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(null)
    }}>
    <div className="filter-group">
      <button className="filter-trigger" type="button" ref={dateTrigger}
        aria-expanded={open === 'date'} aria-haspopup="dialog"
        aria-controls={open === 'date' ? 'date-filter' : undefined} onClick={() => toggle('date')}>
        <span className="filter-calendar" aria-hidden="true" />{dateLabel}
      </button>
      {open === 'date' && <form className="filter-popover" id="date-filter" role="dialog"
        aria-label="Filter by date" ref={panel} onSubmit={submitDates}>
        <fieldset className="date-presets">
          <legend className="sr-only">Date range</legend>
          {presets.map(({ label }) => <label key={label}>
            <input type="radio" name="date-preset" checked={choice === label}
              onChange={() => { setChoice(label); setError('') }} />{label}
          </label>)}
        </fieldset>
        {choice === 'Custom dates' && <div className="filter-range">
          <label>From date<input type="date" {...field('date_from')} /></label>
          <label>To date<input type="date" {...field('date_to')} /></label>
        </div>}
        <p className="filter-timezone">Dates use UTC.</p>
        <ErrorNotice error={error} />
        <div className="filter-actions">
          <button type="button" className="text-button" onClick={() => apply(dateFields)}>Clear dates</button>
          <button className="button primary">Apply dates</button>
        </div>
      </form>}
    </div>
    <div className="filter-group">
      <button className="filter-trigger" type="button" ref={priceTrigger}
        aria-expanded={open === 'price'} aria-haspopup="dialog"
        aria-controls={open === 'price' ? 'price-filter' : undefined} onClick={() => toggle('price')}>
        {priceLabel}<span className="filter-chevron" aria-hidden="true" />
      </button>
      {open === 'price' && <form className="filter-popover" id="price-filter" role="dialog"
        aria-label="Filter by price" ref={panel} onSubmit={submitPrice}>
        <div className="filter-range">
          <label>Minimum price<input type="number" min="0" step="0.01" {...field('price_min')} /></label>
          <label>Maximum price<input type="number" min="0" step="0.01" {...field('price_max')} /></label>
        </div>
        <ErrorNotice error={error} />
        <div className="filter-actions">
          <button type="button" className="text-button" onClick={() => apply(priceFields)}>Clear price</button>
          <button className="button primary">Apply price</button>
        </div>
      </form>}
    </div>
    {params.size > 0 && <button type="button" className="text-button" onClick={() => {
      setOpen(null)
      onClear()
      dateTrigger.current?.focus()
    }}>Clear filters</button>}
  </div>
}
