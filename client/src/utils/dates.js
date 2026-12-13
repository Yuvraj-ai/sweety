const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDisplayDate(dateStr) {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  return `${day} ${MONTHS_SHORT[month - 1]} ${year}`;
}

export function formatDisplayRange(startStr, endStr) {
  if (!startStr || !endStr) return '';
  if (startStr === endStr) return formatDisplayDate(startStr);

  const [sYear, sMonth, sDay] = startStr.split('-').map(Number);
  const [eYear, eMonth, eDay] = endStr.split('-').map(Number);

  if (sYear === eYear) {
    return `${sDay} ${MONTHS_SHORT[sMonth - 1]} – ${eDay} ${MONTHS_SHORT[eMonth - 1]} ${eYear}`;
  }
  return `${sDay} ${MONTHS_SHORT[sMonth - 1]} ${sYear} – ${eDay} ${MONTHS_SHORT[eMonth - 1]} ${eYear}`;
}
