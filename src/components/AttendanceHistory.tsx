import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, ChevronUp, Paperclip } from 'lucide-react-native';

import { useTheme } from '../context/ThemeContext';
import { cardElevation, radius, spacing, type ThemeColors } from '../theme/tokens';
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

function getStatusColor(status: string, colors: ThemeColors): string {
  const normalized = status.toLowerCase();
  if (normalized === 'on time') return colors.success;
  if (normalized === 'late' || normalized === 'half day' || normalized === 'incomplete') {
    return colors.warning;
  }
  if (normalized === 'absent') return colors.danger;
  return colors.inkSecondary;
}

export function AttendanceHistory({ logs, activities }: AttendanceHistoryProps) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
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
        <Text style={styles.title}>Attendance log</Text>
        {logs.length > 5 && (
          <Pressable onPress={() => setShowAll((prev) => !prev)} hitSlop={8}>
            <Text style={styles.toggleText}>
              {showAll ? 'Show less' : `View all (${logs.length})`}
            </Text>
          </Pressable>
        )}
      </View>

      <View style={styles.listCard}>
        {visibleLogs.map((item, idx) => {
          const statusColor = getStatusColor(item.status || 'On Time', colors);
          const duration = computeDuration(item.time_in, item.time_out);
          const approvalLabel = (item.approve_status || 'pending').toLowerCase();
          const dayActivities = activitiesByDate[item.log_date] ?? [];
          const isExpanded = Boolean(expandedDates[item.log_date]);

          return (
            <View
              key={`${item.log_date}-${item.log_id}`}
              style={[styles.row, idx < visibleLogs.length - 1 && styles.rowBorder]}
            >
              <View style={styles.rowTop}>
                <Text style={styles.dateText}>{formatReadableDate(item.log_date)}</Text>
                <Text style={[styles.statusText, { color: statusColor }]}>
                  {item.status || 'On Time'}
                </Text>
              </View>

              <View style={styles.rowBottom}>
                <Text style={styles.timeText}>
                  {formatTimeDisplay(item.time_in)}
                  {' – '}
                  {item.time_out ? formatTimeDisplay(item.time_out) : 'Active'}
                  {duration ? `  ·  ${duration}` : ''}
                </Text>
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

              {dayActivities.length > 0 && (
                <View style={styles.dayActivitiesWrap}>
                  <Pressable
                    onPress={() => toggleDate(item.log_date)}
                    hitSlop={4}
                    style={({ pressed }) => [
                      styles.dayActivitiesToggle,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text style={styles.dayActivitiesCount}>
                      {dayActivities.length}{' '}
                      {dayActivities.length === 1 ? 'task' : 'tasks'} logged
                    </Text>
                    {isExpanded ? (
                      <ChevronUp size={15} color={colors.inkMuted} strokeWidth={1.9} />
                    ) : (
                      <ChevronDown size={15} color={colors.inkMuted} strokeWidth={1.9} />
                    )}
                  </Pressable>

                  {isExpanded && (
                    <View style={styles.dayActivitiesList}>
                      {dayActivities.map((act) => {
                        const photoCount = act.attachments?.length ?? (act.attachment_name ? 1 : 0);
                        return (
                          <View key={String(act.activity_id)} style={styles.dayActItem}>
                            <View style={styles.dayActTop}>
                              <Text style={styles.dayActName} numberOfLines={1}>
                                {act.name}
                              </Text>
                              {photoCount > 0 && (
                                <View style={styles.dayActPhotoInline}>
                                  <Paperclip size={11} color={colors.inkMuted} strokeWidth={1.9} />
                                  <Text style={styles.dayActPhotoText}>{photoCount}</Text>
                                </View>
                              )}
                            </View>
                            <Text style={styles.dayActReq} numberOfLines={1}>
                              {act.requested_by}
                            </Text>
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

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    section: {
      gap: 12,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: {
      fontSize: 16,
      fontWeight: '600',
      letterSpacing: -0.2,
      color: colors.ink,
    },
    toggleText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.accent,
    },
    listCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      overflow: 'hidden',
      ...cardElevation(isDark),
    },
    row: {
      padding: 16,
      gap: 6,
    },
    rowBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderStrong,
    },
    rowTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    dateText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.ink,
    },
    statusText: {
      fontSize: 12,
      fontWeight: '600',
    },
    rowBottom: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    timeText: {
      fontSize: 13,
      color: colors.inkSecondary,
      fontVariant: ['tabular-nums'],
    },
    approvalText: {
      fontSize: 12,
      color: colors.inkMuted,
    },
    dayActivitiesWrap: {
      marginTop: 6,
      paddingTop: 8,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.borderStrong,
      gap: 6,
    },
    dayActivitiesToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    dayActivitiesCount: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.accent,
    },
    dayActivitiesList: {
      gap: 8,
      paddingTop: 4,
    },
    dayActItem: {
      gap: 1,
    },
    dayActTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    dayActName: {
      flex: 1,
      fontSize: 13,
      fontWeight: '500',
      color: colors.ink,
    },
    dayActPhotoInline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
    },
    dayActPhotoText: {
      fontSize: 11,
      color: colors.inkMuted,
      fontVariant: ['tabular-nums'],
    },
    dayActReq: {
      fontSize: 12,
      color: colors.inkMuted,
    },
  });
