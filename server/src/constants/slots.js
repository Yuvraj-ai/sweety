export const SLOTS = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];

export const MAX_READINGS_PER_DAY = 4;
export const MIN_GLUCOSE_VALUE = 40;
export const MAX_GLUCOSE_VALUE = 600;

export function formatSlotDuplicateMessage(slot) {
  const article = /^[aeiou]/i.test(slot) ? 'an' : 'a';
  return `You already have ${article} ${slot} reading for this date.`;
}
