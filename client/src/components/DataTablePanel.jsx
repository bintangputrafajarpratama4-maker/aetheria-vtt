import React, { useMemo, useState } from 'react';

/**
 * Reusable Scrollable Data Table / Compact List — prevents pages from growing infinitely!
 * Features:
 * - Fixed maxHeight with smooth vertical scrolling (stays locked in place even with 100+ items!)
 * - Instant search input & optional category filter chips
 * - Responsive & touch-friendly for both Desktop and Mobile HP
 */
export default function DataTablePanel({
  title,
  actions,
  headerExtra = null,
  style = undefined,
  items = [],
  columns = [],
  searchPlaceholder = 'Cari…',
  searchText = (item) => String(item?.name || item?.nama || ''),
  filters = null, // [{ key: 'all', label: 'Semua', test: (it) => true }, ...]
  emptyText = 'Belum ada data.',
  maxHeight = 250,
  rowKey = (item, i) => item?.id || item?.key || i
}) {
  const [q, setQ] = useState('');
  const [flt, setFlt] = useState(filters?.[0]?.key || 'all');

  const filtered = useMemo(() => {
    const clean = q.trim().toLowerCase();
    const activeF = filters ? filters.find(f => f.key === flt) : null;
    return (items || []).filter(it => {
      if (activeF && activeF.test && !activeF.test(it)) return false;
      if (clean && !String(searchText(it) || '').toLowerCase().includes(clean)) return false;
      return true;
    });
  }, [items, q, flt, filters]);

  return (
    <div className="card col" style={{ gap: 8, ...style }}>
      <div className="card-head" style={{ marginBottom: 0 }}>
        <div className="row" style={{ gap: 6 }}>
          <span>{title}</span>
          <span className="pill" style={{ fontSize: 11 }}>{filtered.length}{filtered.length !== items.length ? `/${items.length}` : ''}</span>
        </div>
        {actions && <div className="row" style={{ gap: 5 }}>{actions}</div>}
      </div>
      {headerExtra}

      {(items.length > 3 || filters) && (
        <div className="row-wrap" style={{ gap: 6 }}>
          <input
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder={`🔍 ${searchPlaceholder}`}
            style={{ flex: 1, minWidth: 130, padding: '5px 9px', fontSize: 12.5 }}
          />
          {filters && (
            <div className="row-wrap" style={{ gap: 4 }}>
              {filters.map(f => (
                <button key={f.key} className={`chip ${flt === f.key ? 'active' : ''}`}
                  style={{ fontSize: 11, padding: '3px 8px' }}
                  onClick={() => setFlt(f.key)}>
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="dt-scroll" style={{ maxHeight }}>
        {filtered.length === 0 ? (
          <p className="hint" style={{ padding: '14px 8px', textAlign: 'center' }}>{emptyText}</p>
        ) : (
          <table className="dt-table">
            <thead>
              <tr>
                {columns.map((c, ci) => (
                  <th key={ci} style={{ width: c.width, textAlign: c.align || 'left' }}>{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((item, idx) => (
                <tr key={rowKey(item, idx)}>
                  {columns.map((c, ci) => (
                    <td key={ci} style={{ textAlign: c.align || 'left' }}>{c.render(item, idx)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
