// US-3.3 and US-3.4: the Browse filter panel.
// Type (segmented), categories (several allowed), locations (several allowed, in a dropdown),
// date range with quick presets, and status. It never fetches anything: it only reports changes
// to the page through onChange(patch), and the page puts them in the address.
import { STATUS_OPTIONS, presetRange } from '../utils/browseParams.js';
import { toDateInputValue } from '../utils/time.js';

const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export default function FilterPanel({ filters, categories, locations, isAdmin, onChange, onClear, hasFilters }) {
  const today = toDateInputValue(new Date());
  const statusOptions = isAdmin ? [...STATUS_OPTIONS, 'Recovered'] : STATUS_OPTIONS;

  // Keep the range sensible: the "to" date can never be before the "from" date.
  const setFrom = (value) => onChange(value && filters.dateTo && value > filters.dateTo ? { dateFrom: value, dateTo: value } : { dateFrom: value });
  const setTo = (value) => onChange(value && filters.dateFrom && value < filters.dateFrom ? { dateFrom: value, dateTo: value } : { dateTo: value });

  return (
    <div className="filter-panel">
      <div className="filter-group">
        <span className="filter-title" id="filter-type">Type</span>
        <div className="segmented segmented-small" role="radiogroup" aria-labelledby="filter-type">
          {[['', 'All'], ['Lost', 'Lost'], ['Found', 'Found']].map(([value, label]) => (
            <button
              key={label} type="button" role="radio" aria-checked={filters.type === value}
              className={`seg-btn${filters.type === value ? ' active' : ''}${value ? ` seg-${value.toLowerCase()}` : ' seg-all'}`}
              onClick={() => onChange({ type: value })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <fieldset className="filter-group">
        <legend className="filter-title">Category</legend>
        {categories.map((c) => (
          <label key={c.categoryId} className="check">
            <input
              type="checkbox" checked={filters.categories.includes(c.categoryId)}
              onChange={() => onChange({ categories: toggle(filters.categories, c.categoryId) })}
            />
            {c.name}
          </label>
        ))}
      </fieldset>

      <div className="filter-group">
        <span className="filter-title">Location</span>
        <details className="multi-select">
          <summary>{filters.locations.length ? `${filters.locations.length} selected` : 'Any location'}</summary>
          <div className="multi-select-list">
            {locations.map((l) => (
              <label key={l.locationId} className="check">
                <input
                  type="checkbox" checked={filters.locations.includes(l.locationId)}
                  onChange={() => onChange({ locations: toggle(filters.locations, l.locationId) })}
                />
                {l.name}
              </label>
            ))}
          </div>
        </details>
      </div>

      <div className="filter-group">
        <span className="filter-title">Date lost or found</span>
        <div className="date-pair">
          <label htmlFor="dateFrom">From
            <input id="dateFrom" type="date" max={today} value={filters.dateFrom} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label htmlFor="dateTo">To
            <input id="dateTo" type="date" max={today} value={filters.dateTo} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
        <div className="preset-row">
          {[['today', 'Today'], ['week', 'This Week'], ['month', 'This Month']].map(([key, label]) => (
            <button key={key} type="button" className="chip chip-small" onClick={() => onChange(presetRange(key))}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-group">
        <label className="filter-title" htmlFor="status">Status</label>
        <select id="status" value={filters.status} onChange={(e) => onChange({ status: e.target.value })}>
          {statusOptions.map((s) => <option key={s} value={s}>{s === 'All' ? 'All statuses' : s}</option>)}
        </select>
        <p className="field-hint">Active listings are shown by default. Pick another status to check older ones.</p>
      </div>

      {hasFilters && (
        <button type="button" className="btn btn-ghost btn-block" onClick={onClear}>Clear all filters</button>
      )}
    </div>
  );
}
