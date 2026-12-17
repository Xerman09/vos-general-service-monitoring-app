import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight, Clock, Minus, Plus } from 'lucide-react-native';

import { useTheme } from '../context/ThemeContext';
import { cardElevation, radius, spacing, type ThemeColors } from '../theme/tokens';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const QUICK_TIMES = [
  { label: '8:00 AM', hour: 8, minute: 0 },
  { label: '9:00 AM', hour: 9, minute: 0 },
  { label: '1:00 PM', hour: 13, minute: 0 },
  { label: '3:00 PM', hour: 15, minute: 0 },
  { label: '5:00 PM', hour: 17, minute: 0 },
];

interface ParsedSchedule {
  year: number;
  month: number; // 0-indexed
  day: number;
  hour: number;
  minute: number;
}

function parseSchedule(value: string): ParsedSchedule {
  const now = new Date();
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{2}):(\d{2}))?/);
  if (match) {
    return {
      year: Number(match[1]),
      month: Math.max(0, Math.min(11, Number(match[2]) - 1)),
      day: Math.max(1, Math.min(31, Number(match[3]))),
      hour: match[4] !== undefined ? Math.max(0, Math.min(23, Number(match[4]))) : 9,
      minute: match[5] !== undefined ? Math.max(0, Math.min(59, Number(match[5]))) : 0,
    };
  }
  return {
    year: now.getFullYear(),
    month: now.getMonth(),
    day: now.getDate(),
    hour: Math.min(23, now.getHours() + 1),
    minute: 0,
  };
}

function formatScheduleValue(p: ParsedSchedule): string {
  const y = String(p.year);
  const m = String(p.month + 1).padStart(2, '0');
  const d = String(p.day).padStart(2, '0');
  const hh = String(p.hour).padStart(2, '0');
  const mm = String(p.minute).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

function formatReadableTime(hour: number, minute: number): string {
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

export function formatScheduleSummary(value: string): string {
  const p = parseSchedule(value);
  const d = new Date(p.year, p.month, p.day);
  const datePart = d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  return `${datePart} · ${formatReadableTime(p.hour, p.minute)}`;
}

interface ScheduleCalendarPickerProps {
  value: string;
  onChange: (nextValue: string) => void;
}

export function ScheduleCalendarPicker({ value, onChange }: ScheduleCalendarPickerProps) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const parsed = useMemo(() => parseSchedule(value), [value]);
  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.month);

  const today = useMemo(() => {
    const t = new Date();
    return { year: t.getFullYear(), month: t.getMonth(), day: t.getDate() };
  }, []);

  const cells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const grid: (number | null)[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) grid.push(null);
    for (let d = 1; d <= daysInMonth; d++) grid.push(d);
    while (grid.length % 7 !== 0) grid.push(null);
    return grid;
  }, [viewYear, viewMonth]);

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function selectDay(day: number) {
    onChange(
      formatScheduleValue({
        ...parsed,
        year: viewYear,
        month: viewMonth,
        day,
      })
    );
  }

  function setTime(hour: number, minute: number) {
    onChange(formatScheduleValue({ ...parsed, hour, minute }));
  }

  function adjustMinutes(delta: number) {
    const total = (parsed.hour * 60 + parsed.minute + delta + 1440) % 1440;
    setTime(Math.floor(total / 60), total % 60);
  }

  return (
    <View style={styles.sheet}>
      {/* Month Header */}
      <View style={styles.monthBar}>
        <Text style={styles.monthTitle}>
          {MONTHS[viewMonth]} {viewYear}
        </Text>
        <View style={styles.monthNav}>
          <Pressable
            onPress={prevMonth}
            hitSlop={10}
            style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
            accessibilityLabel="Previous month"
          >
            <ChevronLeft size={18} color={colors.ink} strokeWidth={1.9} />
          </Pressable>
          <Pressable
            onPress={nextMonth}
            hitSlop={10}
            style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
            accessibilityLabel="Next month"
          >
            <ChevronRight size={18} color={colors.ink} strokeWidth={1.9} />
          </Pressable>
        </View>
      </View>

      {/* Weekday Labels */}
      <View style={styles.weekRow}>
        {WEEKDAYS.map((wd) => (
          <Text key={wd} style={styles.weekText}>
            {wd}
          </Text>
        ))}
      </View>

      {/* Day Grid */}
      <View style={styles.grid}>
        {cells.map((day, idx) => {
          if (day === null) {
            return <View key={`empty-${idx}`} style={styles.daySlot} />;
          }

          const isSelected =
            parsed.year === viewYear && parsed.month === viewMonth && parsed.day === day;
          const isToday =
            today.year === viewYear && today.month === viewMonth && today.day === day;
          const isPast =
            new Date(viewYear, viewMonth, day) < new Date(today.year, today.month, today.day);

          return (
            <Pressable
              key={`day-${day}`}
              onPress={() => selectDay(day)}
              style={styles.daySlot}
              accessibilityRole="button"
              accessibilityLabel={`${MONTHS[viewMonth]} ${day}, ${viewYear}`}
              accessibilityState={{ selected: isSelected }}
            >
              <View
                style={[
                  styles.dayCircle,
                  isSelected && styles.dayCircleSelected,
                  !isSelected && isToday && styles.dayCircleToday,
                ]}
              >
                <Text
                  style={[
                    styles.dayText,
                    isPast && !isSelected && styles.dayTextPast,
                    isToday && !isSelected && styles.dayTextToday,
                    isSelected && styles.dayTextSelected,
                  ]}
                >
                  {day}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.divider} />

      {/* Time Picker Row */}
      <View style={styles.timeSection}>
        <View style={styles.timeHeader}>
          <View style={styles.timeLabelRow}>
            <Clock size={14} color={colors.inkMuted} strokeWidth={1.9} />
            <Text style={styles.timeLabel}>Time</Text>
          </View>

          <View style={styles.stepper}>
            <Pressable
              onPress={() => adjustMinutes(-30)}
              hitSlop={8}
              style={({ pressed }) => [styles.stepBtn, pressed && styles.navBtnPressed]}
              accessibilityLabel="Decrease time by 30 minutes"
            >
              <Minus size={14} color={colors.ink} strokeWidth={2} />
            </Pressable>
            <Text style={styles.timeValue}>
              {formatReadableTime(parsed.hour, parsed.minute)}
            </Text>
            <Pressable
              onPress={() => adjustMinutes(30)}
              hitSlop={8}
              style={({ pressed }) => [styles.stepBtn, pressed && styles.navBtnPressed]}
              accessibilityLabel="Increase time by 30 minutes"
            >
              <Plus size={14} color={colors.ink} strokeWidth={2} />
            </Pressable>
          </View>
        </View>

        <View style={styles.quickRow}>
          {QUICK_TIMES.map((qt) => {
            const active = parsed.hour === qt.hour && parsed.minute === qt.minute;
            return (
              <Pressable
                key={qt.label}
                onPress={() => setTime(qt.hour, qt.minute)}
                style={[styles.quickChip, active && styles.quickChipActive]}
              >
                <Text style={[styles.quickChipText, active && styles.quickChipTextActive]}>
                  {qt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    sheet: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      padding: 16,
      gap: 12,
      ...cardElevation(isDark),
    },
    monthBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    monthTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.ink,
    },
    monthNav: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    navBtn: {
      width: 30,
      height: 30,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    navBtnPressed: {
      backgroundColor: colors.surfaceSubtle,
    },
    weekRow: {
      flexDirection: 'row',
    },
    weekText: {
      flex: 1,
      textAlign: 'center',
      fontSize: 12,
      fontWeight: '500',
      color: colors.inkMuted,
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    daySlot: {
      width: '14.2857%',
      height: 38,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayCircle: {
      width: 34,
      height: 34,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayCircleToday: {
      backgroundColor: colors.accentTint,
    },
    dayCircleSelected: {
      backgroundColor: isDark ? colors.brandMuted : colors.brand,
    },
    dayText: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.ink,
      fontVariant: ['tabular-nums'],
    },
    dayTextPast: {
      color: colors.inkMuted,
      opacity: 0.6,
    },
    dayTextToday: {
      color: colors.accent,
      fontWeight: '600',
    },
    dayTextSelected: {
      color: colors.inkOnBrand,
      fontWeight: '600',
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.borderStrong,
    },
    timeSection: {
      gap: 10,
    },
    timeHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    timeLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    timeLabel: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.inkSecondary,
    },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    stepBtn: {
      width: 28,
      height: 28,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    timeValue: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.ink,
      minWidth: 74,
      textAlign: 'center',
      fontVariant: ['tabular-nums'],
    },
    quickRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    quickChip: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceSubtle,
    },
    quickChipActive: {
      backgroundColor: colors.accentTint,
    },
    quickChipText: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.inkSecondary,
      fontVariant: ['tabular-nums'],
    },
    quickChipTextActive: {
      color: colors.accent,
      fontWeight: '600',
    },
  });
