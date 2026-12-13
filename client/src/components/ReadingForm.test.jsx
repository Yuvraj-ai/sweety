import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { ReadingForm } from './ReadingForm.jsx';
import { getTodayDateString } from '../utils/dates.js';

describe('ReadingForm', () => {
  const today = getTodayDateString();

  it('shows validation error when glucose value is empty', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();

    render(
      <ReadingForm
        selectedDate={today}
        editingReading={null}
        onCancelEdit={vi.fn()}
        onSave={onSave}
      />
    );

    await user.click(screen.getByRole('button', { name: /add reading/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a glucose value.');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows validation error when glucose value is outside 40-600', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();

    render(
      <ReadingForm
        selectedDate={today}
        editingReading={null}
        onCancelEdit={vi.fn()}
        onSave={onSave}
      />
    );

    await user.type(screen.getByLabelText(/glucose value/i), '750');
    await user.click(screen.getByRole('button', { name: /add reading/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Value must be between 40 and 600 mg/dl.'
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows validation error when date is in the future', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const futureStr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;

    render(
      <ReadingForm
        selectedDate={today}
        editingReading={null}
        onCancelEdit={vi.fn()}
        onSave={onSave}
      />
    );

    const dateInput = screen.getByLabelText(/^date$/i);
    await user.clear(dateInput);
    await user.type(dateInput, futureStr);
    await user.type(screen.getByLabelText(/glucose value/i), '120');
    await user.click(screen.getByRole('button', { name: /add reading/i }));

    expect(screen.getByRole('alert')).toHaveTextContent('Date cannot be in the future.');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('submits valid reading and displays server error if rejected', async () => {
    const user = userEvent.setup();
    const onSave = vi
      .fn()
      .mockRejectedValueOnce(
        new Error('You already have an After lunch reading for this date.')
      )
      .mockResolvedValueOnce({});

    render(
      <ReadingForm
        selectedDate={today}
        editingReading={null}
        onCancelEdit={vi.fn()}
        onSave={onSave}
      />
    );

    await user.selectOptions(screen.getByLabelText(/time slot/i), 'After lunch');
    await user.type(screen.getByLabelText(/glucose value/i), '142');
    await user.click(screen.getByRole('button', { name: /add reading/i }));

    expect(onSave).toHaveBeenCalledWith({
      id: undefined,
      date: today,
      slot: 'After lunch',
      value: 142,
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You already have an After lunch reading for this date.'
    );

    await user.click(screen.getByRole('button', { name: /add reading/i }));
    expect(onSave).toHaveBeenCalledTimes(2);
  });

  it('populates fields in edit mode and submits updated reading', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue({});

    render(
      <ReadingForm
        selectedDate={today}
        editingReading={{
          id: 42,
          date: today,
          slot: 'Morning (fasting)',
          value: 98,
        }}
        onCancelEdit={vi.fn()}
        onSave={onSave}
      />
    );

    const valueInput = screen.getByLabelText(/glucose value/i);
    expect(valueInput).toHaveValue(98);

    await user.clear(valueInput);
    await user.type(valueInput, '104');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    expect(onSave).toHaveBeenCalledWith({
      id: 42,
      date: today,
      slot: 'Morning (fasting)',
      value: 104,
    });
  });
});
