'use client';

import React from 'react';

export interface CalendarWorkout {
  id: string;
  name: string;
  workout_type: string;
}

export interface CalendarLog {
  status: 'completed' | 'skipped' | 'missed' | 'rescheduled';
  compliance_pct?: number | null;
}

export interface CalendarDayEntry {
  date: string; // YYYY-MM-DD
  workout: CalendarWorkout;
  log?: CalendarLog | null;
}

export interface CalendarGridProps {
  entries: CalendarDayEntry[];
  /** Highlighted date range for "this week" */
  highlightFrom?: string;
  highlightTo?: string;
  onDayClick?: (entry: CalendarDayEntry) => void;
}

const SPORT_COLORS: Record<string, string> = {
  run: '#10B981',
  ride: '#3B82F6',
  cycle: '#3B82F6',
  swim: '#06B6D4',
  walk: '#84CC16',
  strength: '#8B5CF6',
  yoga: '#F59E0B',
  triathlon: '#EF4444',
  other: '#6B7280',
};

const STATUS_CLASSES: Record<string, string> = {
  completed: 'bg-green-100 border-green-400',
  skipped: 'bg-yellow-100 border-yellow-400',
  missed: 'bg-red-100 border-red-300',
  rescheduled: 'bg-blue-100 border-blue-400',
};

function BadgeDot({ workout, log }: { workout: CalendarWorkout; log?: CalendarLog | null }) {
  const color = SPORT_COLORS[workout.workout_type] ?? SPORT_COLORS.other;
  const statusClass = log ? STATUS_CLASSES[log.status] : 'bg-white border-gray-200';
  const compliance = log?.compliance_pct;

  return (
    <div
      className={`relative flex flex-col items-start gap-0.5 rounded border px-2 py-1 text-xs cursor-pointer ${statusClass}`}
      title={`${workout.name}${log ? ` — ${log.status}${compliance != null ? ` (${compliance}%)` : ''}` : ''}`}
    >
      <span className="flex items-center gap-1 font-medium truncate max-w-full" style={{ color }}>
        <span
          className="inline-block w-2 h-2 rounded-full flex-shrink-0"
          style={{ backgroundColor: color }}
        />
        {workout.name}
      </span>
      {log && (
        <span className="text-gray-500 capitalize">
          {log.status}{compliance != null ? ` · ${compliance}%` : ''}
        </span>
      )}
    </div>
  );
}

export function CalendarGrid({ entries, highlightFrom, highlightTo, onDayClick }: CalendarGridProps) {
  if (entries.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-gray-400 text-sm">
        No workouts scheduled
      </div>
    );
  }

  // Group entries by week (Mon–Sun)
  const firstDate = new Date(entries[0].date + 'T00:00:00Z');
  const lastDate = new Date(entries[entries.length - 1].date + 'T00:00:00Z');

  // Build week grid
  const startMonday = new Date(firstDate);
  startMonday.setUTCDate(firstDate.getUTCDate() - ((firstDate.getUTCDay() + 6) % 7));

  const weeks: string[][] = [];
  const cursor = new Date(startMonday);
  while (cursor <= lastDate) {
    const week: string[] = [];
    for (let d = 0; d < 7; d++) {
      week.push(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push(week);
  }

  const entryMap = new Map<string, CalendarDayEntry[]>();
  for (const entry of entries) {
    const arr = entryMap.get(entry.date) ?? [];
    arr.push(entry);
    entryMap.set(entry.date, arr);
  }

  const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full border-separate border-spacing-1">
        <thead>
          <tr>
            {dayLabels.map((d) => (
              <th key={d} className="text-xs font-medium text-gray-500 text-center pb-1">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((date) => {
                const dayEntries = entryMap.get(date) ?? [];
                const isHighlighted =
                  highlightFrom && highlightTo ? date >= highlightFrom && date <= highlightTo : false;
                const dayNum = new Date(date + 'T00:00:00Z').getUTCDate();

                return (
                  <td
                    key={date}
                    className={`align-top rounded-lg p-1 min-w-[110px] min-h-[72px] transition-colors ${
                      isHighlighted ? 'bg-indigo-50' : 'bg-gray-50'
                    }`}
                  >
                    <div className="text-xs text-gray-400 font-medium mb-1">{dayNum}</div>
                    <div className="flex flex-col gap-0.5">
                      {dayEntries.map((e) => (
                        <div key={e.workout.id} onClick={() => onDayClick?.(e)}>
                          <BadgeDot workout={e.workout} log={e.log} />
                        </div>
                      ))}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
