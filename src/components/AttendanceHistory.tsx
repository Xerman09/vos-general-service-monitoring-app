import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Briefcase,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Paperclip,
} from 'lucide-react-native';

import { useTheme } from '../context/ThemeContext';
import { radius, spacing, type ThemeColors } from '../theme/tokens';
import type { ServiceActivity } from '../types/activity';
import { formatTimeDisplay, getLocalDateString, type AttendanceLog } from '../types/attendance';

interface AttendanceHistoryProps {
  logs: AttendanceLog[];
  activities: ServiceActivity[];
}

function formatReadableDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return dateStr;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function computeDuration(timeIn: string | null, timeOut: string | null): string | null {
  if (!timeIn || !timeOut) return null;
  const start = new Date(timeIn.replace(' ', 'T')).getTime();
  const end = new Date(timeOut.replace(' ', 'T')).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return null;
  const totalMins = Math.floor((end - start) / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}

function getStatusColor(
  status: string,
  colors: ThemeColors
): { bg: string; border: string; text: string } {
  const normalized = status.toLowerCase();
  if (normalized === 'on time') {
    return {
      bg: colors.successTint,
      border: 'rgba(52, 211, 153, 0.28)',
      text: colors.success,
    };
  }
  if (normalized === 'late' || normalized === 'half day' || normalized === 'incomplete') {
    return {
      bg: colors.accentTint,
      border: colors.accentBorder,
      text: colors.accent,
    };
  }
  if (normalized === 'absent') {
    return {
      bg: colors.dangerTint,
      border: colors.dangerBorder,
      text: colors.danger,
    };
  }
  return {
    bg: colors.surfaceElevated,
    border: colors.border,
    text: colors.inkSecondary,
  };
}

export function AttendanceHistory({ logs, activities }: AttendanceHistoryProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const today = getLocalDateString();
  const [showAll, setShowAll] = useState(false);
  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({
    [today]: true,
  });

  const activitiesByDate = useMemo(() => {
    const map: Record<string, ServiceActivity[]> = {};
    for (const act of activities) {
      const dateKey = (act.activity_time || '').slice(0, 10);
      if (!dateKey) continue;
      if (!map[dateKey]) map[dateKey] = [];
      map[dateKey].push(act);
    }
    return map;
  }, [activities]);

  if (logs.length === 0) return null;

  const visibleLogs = showAll ? logs : logs.slice(0, 5);

  function toggleDate(dateStr: string) {
    setExpandedDates((prev) => ({ ...prev, [dateStr]: !prev[dateStr] }));
  }

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>Attendance Log</Text>
          <View style={styles.countPill}>
            <Text style={styles.countText}>{logs.length}</Text>
          </View>
        </View>

        {logs.length > 5 && (
          <Pressable
            onPress={() => setShowAll((prev) => !prev)}
            hitSlop={8}
            style={styles.toggleBtn}
          >
            <Text style={styles.toggleText}>
              {showAll ? 'Show less' : `View all (${logs.length})`}
            </Text>
          </Pressable>
        )}
      </View>

      <View style={styles.listCard}>
        {visibleLogs.map((item, idx) => {
          const statusStyle = getStatusColor(item.status || 'On Time', colors);
          const duration = computeDuration(item.time_in, item.time_out);
          const approvalLabel = (item.approve_status || 'pending').toLowerCase();
          const dayActivities = activitiesByDate[item.log_date] ?? [];
          const isExpanded = Boolean(expandedDates[item.log_date]);

          return (
            <View
              key={`${item.log_date}-${item.log_id}`}
              style={[styles.row, idx < visibleLogs.length - 1 && styles.rowBorder]}
            >
              {/* Top Date + Status Pill */}
              <View style={styles.rowTop}>
                <View style={styles.dateRow}>
                  <Calendar size={13} color={colors.inkMuted} strokeWidth={2} />
                  <Text style={styles.dateText}>{formatReadableDate(item.log_date)}</Text>
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: statusStyle.bg, borderColor: statusStyle.border },
                  ]}
                >
                  <Text style={[styles.statusText, { color: statusStyle.text }]}>
                    {item.status || 'On Time'}
                  </Text>
                </View>
              </View>

              {/* Time In -> Time Out + Duration + Approval */}
              <View style={styles.rowBottom}>
                <View style={styles.timeRow}>
                  <Clock size={13} color={colors.accent} strokeWidth={2} />
                  <Text style={styles.timeText}>
                    {formatTimeDisplay(item.time_in)}
                    {'  →  '}
                    {item.time_out ? formatTimeDisplay(item.time_out) : 'Active'}
                  </Text>
                  {duration && <Text style={styles.durationText}>({duration})</Text>}
                </View>

                <Text
                  style={[
                    styles.approvalText,
                    approvalLabel === 'approved' && { color: colors.success },
                    approvalLabel === 'rejected' && { color: colors.danger },
                  ]}
                >
                  {approvalLabel.charAt(0).toUpperCase() + approvalLabel.slice(1)}
                </Text>
              </View>

              {/* Per-Day Activities Accordion */}
              {dayActivities.length > 0 && (
                <View style={styles.dayActivitiesWrap}>
                  <Pressable
                    onPress={() => toggleDate(item.log_date)}
                    style={({ pressed }) => [
                      styles.dayActivitiesToggle,
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <View style={styles.dayActivitiesLeft}>
                      <Briefcase size={12} color={colors.accent} strokeWidth={2} />
                      <Text style={styles.dayActivitiesCount}>
                        {dayActivities.length}{' '}
                        {dayActivities.length === 1 ? 'activity' : 'activities'} on this day
                      </Text>
                    </View>
                    {isExpanded ? (
                      <ChevronUp size={14} color={colors.inkMuted} strokeWidth={2} />
                    ) : (
                      <ChevronDown size={14} color={colors.inkMuted} strokeWidth={2} />
                    )}
                  </Pressable>

                  {isExpanded && (
                    <View style={styles.dayActivitiesList}>
                      {dayActivities.map((act, aIdx) => {
                        const photoCount = act.attachments?.length ?? (act.attachment_name ? 1 : 0);
                        return (
                          <View
                            key={String(act.activity_id)}
                            style={[
                              styles.dayActItem,
                              aIdx < dayActivities.length - 1 && styles.dayActItemBorder,
                            ]}
                          >
                            <View style={styles.dayActTop}>
                              <Text style={styles.dayActName} numberOfLines={1}>
                                {act.name}
                              </Text>
                              {photoCount > 0 && (
                                <View style={styles.dayActPhotoPill}>
                                  <Paperclip size={10} color={colors.inkMuted} strokeWidth={2} />
                                  <Text style={styles.dayActPhotoText}>{photoCount}</Text>
                                </View>
                              )}
                            </View>
                            <Text style={styles.dayActReq} numberOfLines={1}>
                              Requested by {act.requested_by}
                            </Text>
                            {Boolean(act.description) && (
                              <Text style={styles.dayActDesc} numberOfLines={2}>
                                {act.description}
                              </Text>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: colors.ink,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  countText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  toggleBtn: {
    paddingVertical: 2,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.accent,
  },
  listCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    padding: spacing.md,
    gap: 8,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  rowBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  timeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  durationText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  approvalText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.inkMuted,
  },
  dayActivitiesWrap: {
    marginTop: 4,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  dayActivitiesToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  dayActivitiesLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dayActivitiesCount: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.ink,
  },
  dayActivitiesList: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  dayActItem: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  dayActItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  dayActTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dayActName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
  },
  dayActPhotoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceElevated,
  },
  dayActPhotoText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  dayActReq: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.accent,
  },
  dayActDesc: {
    fontSize: 11,
    lineHeight: 16,
    color: colors.inkSecondary,
    marginTop: 1,
  },
});
