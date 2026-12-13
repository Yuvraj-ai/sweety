export function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayDateString() {
  return formatLocalDate(new Date());
}

export function isValidDateString(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

export function isFutureDate(dateStr, todayStr = getTodayDateString()) {
  return dateStr > todayStr;
}

export function getReportDateRanges(selectedDateStr) {
  const [year, month] = selectedDateStr.split('-').map(Number);
  const monthPadded = String(month).padStart(2, '0');

  const daily = {
    start: selectedDateStr,
    end: selectedDateStr,
  };

  const monthToDate = {
    start: `${year}-${monthPadded}-01`,
    end: selectedDateStr,
  };

  // Whole previous month
  const prevMonthLastDay = new Date(year, month - 1, 0);
  const prevYear = prevMonthLastDay.getFullYear();
  const prevMonth = String(prevMonthLastDay.getMonth() + 1).padStart(2, '0');
  const prevLastDay = String(prevMonthLastDay.getDate()).padStart(2, '0');

  const monthly = {
    start: `${prevYear}-${prevMonth}-01`,
    end: `${prevYear}-${prevMonth}-${prevLastDay}`,
  };

  return { daily, monthToDate, monthly };
}
