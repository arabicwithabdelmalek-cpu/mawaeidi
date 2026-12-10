package com.abdelmalek.mawaeidi;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.util.Log;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

final class AlarmScheduler {
    static final String ACTION_FIRE = "com.abdelmalek.mawaeidi.ALARM_FIRE";
    static final String EXTRA_ALARM_JSON = "alarm_json";

    private AlarmScheduler() {}

    static boolean canScheduleExact(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        return manager != null && manager.canScheduleExactAlarms();
    }

    static boolean schedule(Context context, JSONObject alarm) {
        long triggerAt = alarm.optLong("fireAt", 0L);
        String id = alarm.optString("id", "");
        if (id.isEmpty() || triggerAt <= System.currentTimeMillis()) return false;
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) return false;

        PendingIntent fireIntent = firePendingIntent(context, alarm, PendingIntent.FLAG_UPDATE_CURRENT);
        if (canScheduleExact(context)) {
            Intent openApp = new Intent(context, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent showIntent = PendingIntent.getActivity(
                context,
                requestCode(id + "|show"),
                openApp,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            try {
                manager.setAlarmClock(new AlarmManager.AlarmClockInfo(triggerAt, showIntent), fireIntent);
                return true;
            } catch (SecurityException error) {
                Log.w("MawaeidiAlarm", "Exact alarm access changed during scheduling", error);
            } catch (RuntimeException error) {
                Log.e("MawaeidiAlarm", "Android rejected the exact alarm schedule", error);
                return false;
            }
        }
        try {
            manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, fireIntent);
            return true;
        } catch (RuntimeException error) {
            Log.e("MawaeidiAlarm", "Android rejected the alarm schedule", error);
            return false;
        }
    }

    static void cancel(Context context, JSONObject alarm) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) return;
        PendingIntent pendingIntent = firePendingIntent(context, alarm, PendingIntent.FLAG_NO_CREATE);
        if (pendingIntent != null) {
            manager.cancel(pendingIntent);
            pendingIntent.cancel();
        }
    }

    static void cancelStored(Context context) {
        JSONArray current = AlarmStore.getAlarms(context);
        for (int index = 0; index < current.length(); index++) {
            JSONObject alarm = current.optJSONObject(index);
            if (alarm != null) cancel(context, alarm);
        }
    }

    static int scheduleAll(Context context, JSONArray alarms) {
        int scheduled = 0;
        for (int index = 0; index < alarms.length(); index++) {
            JSONObject alarm = alarms.optJSONObject(index);
            if (alarm != null && schedule(context, alarm)) scheduled++;
        }
        return scheduled;
    }

    private static boolean retainExtraAlarm(String id, boolean eventsReady, JSONObject eventVersions) {
        if (!id.startsWith("event|")) return id.startsWith("native-test|") || id.contains("|snooze|");
        if (!eventsReady) return true;
        if (!id.contains("|snooze|")) return false;
        String[] parts = id.split("\\|", 5);
        return parts.length == 5 && parts[2].equals(eventVersions.optString(parts[1]));
    }

    static int replaceLessonAlarms(
        Context context, JSONArray lessons, String userId, boolean eventsReady, JSONObject eventVersions
    ) {
        synchronized (AlarmStore.class) {
            if (!AlarmStore.isEnabled(context)) return 0;
            Set<String> incomingIds = new HashSet<>();
            JSONArray next = new JSONArray();
            for (int index = 0; index < lessons.length(); index++) {
                JSONObject lesson = lessons.optJSONObject(index);
                if (lesson != null) {
                    incomingIds.add(lesson.optString("id"));
                    next.put(lesson);
                }
            }

            JSONArray previous = AlarmStore.getAlarms(context);
            boolean sameOwner = AlarmStore.isOwnedBy(context, userId);
            long now = System.currentTimeMillis();
            for (int index = 0; index < previous.length(); index++) {
                JSONObject alarm = previous.optJSONObject(index);
                if (alarm == null) continue;
                String id = alarm.optString("id");
                if (sameOwner && incomingIds.contains(id)) continue;
                if (sameOwner && retainExtraAlarm(id, eventsReady, eventVersions)) {
                    if (alarm.optLong("fireAt") > now) next.put(alarm);
                    continue;
                }
                // An already-due alarm may have been handed off to its receiver.
                if (!sameOwner || alarm.optLong("fireAt") > now) cancel(context, alarm);
            }
            AlarmStore.replaceAlarms(context, next, userId);
            return scheduleAll(context, lessons);
        }
    }

    static void rescheduleStored(Context context) {
        synchronized (AlarmStore.class) {
            JSONArray current = AlarmStore.getAlarms(context);
            JSONArray future = new JSONArray();
            long now = System.currentTimeMillis();
            for (int index = 0; index < current.length(); index++) {
                JSONObject alarm = current.optJSONObject(index);
                if (alarm != null && alarm.optLong("fireAt", 0L) > now) future.put(alarm);
            }
            AlarmStore.replaceAlarms(context, future);
            if (AlarmStore.isEnabled(context)) scheduleAll(context, future);
        }
    }

    private static final long REFRESH_INTERVAL_MILLIS = 15 * 60 * 1000L;
    private static long lastRefreshAt = 0L;

    /**
     * Re-registers every stored future alarm with AlarmManager. Registrations can be
     * dropped by the system (vendor battery managers, app updates, clock changes);
     * the stored list is the source of truth, and setAlarmClock with the same
     * PendingIntent simply replaces an existing registration, so this is idempotent.
     * Throttled so frequent app resumes do not re-register hundreds of alarms each time.
     */
    static void rescheduleStoredIfDue(Context context, boolean force) {
        synchronized (AlarmScheduler.class) {
            long now = System.currentTimeMillis();
            if (!force && now - lastRefreshAt < REFRESH_INTERVAL_MILLIS) return;
            lastRefreshAt = now;
        }
        rescheduleStored(context);
    }

    private static PendingIntent firePendingIntent(Context context, JSONObject alarm, int baseFlag) {
        String id = alarm.optString("id", "alarm");
        Intent intent = new Intent(context, AlarmReceiver.class)
            .setAction(ACTION_FIRE)
            .setData(Uri.parse("mawaeidi://alarm/" + Uri.encode(id)))
            .putExtra(EXTRA_ALARM_JSON, alarm.toString());
        return PendingIntent.getBroadcast(
            context,
            requestCode(id),
            intent,
            baseFlag | PendingIntent.FLAG_IMMUTABLE
        );
    }

    static int requestCode(String value) {
        return value == null ? 0 : value.hashCode() & 0x7fffffff;
    }
}
