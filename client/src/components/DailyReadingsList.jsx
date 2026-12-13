import { Pencil, Trash2 } from 'lucide-react';
import { formatDisplayDate } from '../utils/dates.js';

function getValueClass(value) {
  if (value < 70) return 'glucose-pill glucose-low';
  if (value > 140) return 'glucose-pill glucose-high';
  return 'glucose-pill glucose-normal';
}

export function DailyReadingsList({
  selectedDate,
  readings = [],
  onEdit,
  onDelete,
}) {
  return (
    <section className="card">
      <h2 className="card-title">Readings for {formatDisplayDate(selectedDate)}</h2>
      <p className="card-subtitle">
        {readings.length} of 4 daily slots recorded
      </p>

      {readings.length === 0 ? (
        <div className="empty-state">
          No readings logged for {formatDisplayDate(selectedDate)}. Use the form to add your first reading.
        </div>
      ) : (
        <div className="reading-list">
          {readings.map((reading) => (
            <div key={reading.id} className="reading-item">
              <div>
                <div className="reading-slot">{reading.slot}</div>
              </div>
              <div className="reading-meta">
                <span className={getValueClass(reading.value)}>
                  {reading.value} mg/dl
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  aria-label={`Edit ${reading.slot}`}
                  onClick={() => onEdit(reading)}
                >
                  <Pencil size={15} />
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-danger-ghost btn-sm"
                  aria-label={`Delete ${reading.slot}`}
                  onClick={() => onDelete(reading.id)}
                >
                  <Trash2 size={15} />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
