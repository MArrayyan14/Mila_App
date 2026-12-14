// Numbered pagination: Previous, 1 ... 4 5 6 ... 20, Next.
export default function Pagination({ page, totalPages, onChange }) {
  if (!totalPages || totalPages <= 1) return null;

  // Always show the first page, the last page and the pages around the current one.
  const wanted = new Set([1, totalPages, page - 1, page, page + 1]);
  const numbers = [...wanted].filter((n) => n >= 1 && n <= totalPages).sort((a, b) => a - b);

  const items = [];
  numbers.forEach((n, index) => {
    if (index > 0 && n - numbers[index - 1] > 1) items.push({ gap: true, key: `gap-${n}` });
    items.push({ number: n, key: n });
  });

  return (
    <nav className="pagination" aria-label="Pages">
      <button type="button" className="page-btn" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      {items.map((item) =>
        item.gap ? (
          <span key={item.key} className="page-gap" aria-hidden="true">…</span>
        ) : (
          <button
            key={item.key} type="button"
            className={`page-btn${item.number === page ? ' current' : ''}`}
            aria-current={item.number === page ? 'page' : undefined}
            aria-label={`Page ${item.number}`}
            onClick={() => onChange(item.number)}
          >
            {item.number}
          </button>
        )
      )}
      <button type="button" className="page-btn" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </nav>
  );
}
