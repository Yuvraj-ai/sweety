import { getTodayDateString } from './dates.js';

export const SLOTS = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];

export function formatSlotDuplicateMessage(slot) {
  const article = /^[aeiou]/i.test(slot) ? 'an' : 'a';
  return `You already have ${article} ${slot} reading for this date.`;
}

export function validateReadingForm({ date, slot, value }) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return 'Please enter a glucose value.';
  }

  const raw = String(value).trim();
  if (!/^-?\d+$/.test(raw)) {
    return 'Value must be between 40 and 600 mg/dl.';
  }

  const num = Number(raw);
  if (!Number.isInteger(num) || num < 40 || num > 600) {
    return 'Value must be between 40 and 600 mg/dl.';
  }

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return 'Please select a valid date.';
  }

  if (date > getTodayDateString()) {
    return 'Date cannot be in the future.';
  }

  if (!SLOTS.includes(slot)) {
    return 'Please select a valid time slot.';
  }

  return null;
}
