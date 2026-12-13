import { useEffect, useState } from 'react';
import { PlusCircle, Save, X } from 'lucide-react';
import { getTodayDateString } from '../utils/dates.js';
import { SLOTS, validateReadingForm } from '../utils/validation.js';

export function ReadingForm({
  selectedDate,
  editingReading,
  onCancelEdit,
  onSave,
}) {
  const [date, setDate] = useState(selectedDate);
  const [slot, setSlot] = useState(SLOTS[0]);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editingReading) {
      setDate(editingReading.date);
      setSlot(editingReading.slot);
      setValue(String(editingReading.value));
      setError('');
    } else {
      setDate(selectedDate);
      setValue('');
      setError('');
    }
  }, [editingReading, selectedDate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const validationError = validateReadingForm({ date, slot, value });
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        id: editingReading?.id,
        date,
        slot,
        value: Number(String(value).trim()),
      });
      if (!editingReading) {
        setValue('');
      }
    } catch (err) {
      setError(err.message || 'Could not save reading.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card">
      <h2 className="card-title">
        {editingReading ? 'Edit Reading' : 'Log Glucose Reading'}
      </h2>
      <p className="card-subtitle">
        Record up to 4 readings per day (40–600 mg/dl).
      </p>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label htmlFor="reading-date">Date</label>
          <input
            id="reading-date"
            type="date"
            className="input"
            max={getTodayDateString()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="reading-slot">Time Slot</label>
          <select
            id="reading-slot"
            className="input"
            value={slot}
            onChange={(e) => setSlot(e.target.value)}
          >
            {SLOTS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="reading-value">Glucose Value (mg/dl)</label>
          <input
            id="reading-value"
            type="number"
            inputMode="numeric"
            placeholder="e.g. 115"
            className="input"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </div>

        <div className="form-actions">
          <button
            type="submit"
            className="btn btn-primary"
            style={{ flex: 1 }}
            disabled={submitting}
          >
            {editingReading ? <Save size={16} /> : <PlusCircle size={16} />}
            {submitting
              ? 'Saving...'
              : editingReading
                ? 'Save changes'
                : 'Add reading'}
          </button>

          {editingReading && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onCancelEdit}
            >
              <X size={16} />
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
