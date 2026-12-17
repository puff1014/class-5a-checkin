export const JG82_ROUTINE_YEAR = '115';

const routineKeys = ['帶學用品', '複習+預習', '訂正功課'];
const startDate = '2026-11-01';

const taipeiDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei' });

export function todayRoutineDate(now = new Date()) {
  return taipeiDate.format(now);
}

export function isRoutineEffectiveDate(date, earliest = todayRoutineDate()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < earliest) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function parseRoutineNames(names) {
  if (!Array.isArray(names) || names.length !== routineKeys.length) return null;
  if (names.some(name => typeof name !== 'string')) return null;
  const trimmed = names.map(name => name.trim());
  return trimmed.every(name => name && name.length <= 40) && new Set(trimmed).size === trimmed.length
    ? trimmed : null;
}

export function routineNamesOn(history, date) {
  const version = Object.keys(history)
    .filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day) && day <= date)
    .sort().reverse()
    .find(day => parseRoutineNames(history[day]));
  return version ? parseRoutineNames(history[version]) : [...routineKeys];
}

export function routineTasksOn(history, date) {
  if (date < startDate) return [];
  return routineNamesOn(history, date).map((text, index) => ({
    text,
    id: routineKeys[index],
    isRoutine: true,
  }));
}

export function hasRoutineDayRecords(record) {
  return Boolean(record && (
    record.checkinTime || record.status || record.manualAtt ||
    Object.keys(record.completedTasks ?? {}).length ||
    Object.values(record.manualTasks ?? {}).some(Boolean)
  ));
}

export function sameRoutineNames(first, second) {
  return first.length === second.length && first.every((name, index) => name === second[index]);
}
