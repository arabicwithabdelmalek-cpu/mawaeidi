package com.abdelmalek.mawaeidi;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

final class AlarmStore {
    private static final String PREFS = "mawaeidi_native_alarms";
    private static final String KEY_ALARMS = "alarms";
    private static final String KEY_ENABLED = "enabled";
    private static final String KEY_USER = "user_id";
    private static final String KEY_LAST_ALARM_ID = "last_alarm_id";
    private static final String KEY_LAST_ALARM_AT = "last_alarm_at";
    private static final String KEY_LAST_ALARM_STATUS = "last_alarm_status";

    private AlarmStore() {}

    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static synchronized JSONArray getAlarms(Context context) {
        String raw = preferences(context).getString(KEY_ALARMS, "[]");
        try {
            return new JSONArray(raw == null ? "[]" : raw);
        } catch (JSONException ignored) {
            return new JSONArray();
        }
    }

    static synchronized void replaceAlarms(Context context, JSONArray alarms) {
        replaceAlarms(context, alarms, "");
    }

    static synchronized void replaceAlarms(Context context, JSONArray alarms, String userId) {
        SharedPreferences prefs = preferences(context);
        SharedPreferences.Editor editor = prefs.edit().putString(KEY_ALARMS, alarms.toString());
        if (!userId.isEmpty()) updateOwner(prefs, editor, userId);
        editor.apply();
    }

    static synchronized void addAlarm(Context context, JSONObject alarm) {
        JSONArray current = getAlarms(context);
        JSONArray next = new JSONArray();
        String id = alarm.optString("id", "");
        for (int index = 0; index < current.length(); index++) {
            JSONObject item = current.optJSONObject(index);
            if (item != null && !id.equals(item.optString("id", ""))) next.put(item);
        }
        next.put(alarm);
        replaceAlarms(context, next);
    }

    static synchronized void removeAlarm(Context context, String id) {
        JSONArray current = getAlarms(context);
        JSONArray next = new JSONArray();
        for (int index = 0; index < current.length(); index++) {
            JSONObject item = current.optJSONObject(index);
            if (item != null && !id.equals(item.optString("id", ""))) next.put(item);
        }
        replaceAlarms(context, next);
    }

    static boolean isEnabled(Context context) {
        return preferences(context).getBoolean(KEY_ENABLED, false);
    }

    static boolean isOwnedBy(Context context, String userId) {
        return userId.equals(preferences(context).getString(KEY_USER, ""));
    }

    static synchronized void setEnabled(Context context, boolean enabled, String userId) {
        SharedPreferences prefs = preferences(context);
        SharedPreferences.Editor editor = prefs.edit().putBoolean(KEY_ENABLED, enabled);
        if (!enabled) clearDelivery(editor);
        if (userId != null) updateOwner(prefs, editor, userId);
        editor.apply();
    }

    private static void updateOwner(SharedPreferences prefs, SharedPreferences.Editor editor, String userId) {
        if (!userId.equals(prefs.getString(KEY_USER, ""))) {
            clearDelivery(editor);
            editor.putString(KEY_USER, userId);
        }
    }

    private static void clearDelivery(SharedPreferences.Editor editor) {
        editor.remove(KEY_LAST_ALARM_ID).remove(KEY_LAST_ALARM_AT).remove(KEY_LAST_ALARM_STATUS);
    }

    static synchronized void recordDelivery(Context context, JSONObject alarm) {
        String id = alarm.optString("id");
        if (id.isEmpty() || id.startsWith("native-test|") || !isEnabled(context)) return;
        preferences(context).edit()
            .putString(KEY_LAST_ALARM_ID, id)
            .putLong(KEY_LAST_ALARM_AT, System.currentTimeMillis())
            .putString(KEY_LAST_ALARM_STATUS, "received")
            .apply();
    }

    static synchronized void recordDeliveryResult(Context context, JSONObject alarm, String status) {
        if (alarm == null) return;
        SharedPreferences prefs = preferences(context);
        if (alarm.optString("id").equals(prefs.getString(KEY_LAST_ALARM_ID, null))) {
            prefs.edit().putString(KEY_LAST_ALARM_STATUS, status).apply();
        }
    }

    static synchronized void appendDiagnostics(Context context, JSObject state, String userId) {
        SharedPreferences prefs = preferences(context);
        boolean showActivity = !userId.isEmpty() && userId.equals(prefs.getString(KEY_USER, ""));
        JSONArray alarms = getAlarms(context);
        long now = System.currentTimeMillis();
        int count = 0;
        JSONObject nextLessonAlarm = null;
        long nextFireAt = Long.MAX_VALUE;
        for (int index = 0; index < alarms.length(); index++) {
            JSONObject item = alarms.optJSONObject(index);
            if (item == null) continue;
            long fireAt = item.optLong("fireAt", 0L);
            if (fireAt <= now) continue;
            count++;
            if (showActivity && fireAt < nextFireAt && !item.optString("id").startsWith("native-test|")) {
                nextLessonAlarm = item;
                nextFireAt = fireAt;
            }
        }
        state.put("pendingCount", count);
        if (isEnabled(context) && nextLessonAlarm != null) {
            JSObject next = new JSObject();
            next.put("fireAt", nextFireAt);
            next.put("lessonName", nextLessonAlarm.optString("lessonName"));
            state.put("nextLessonAlarm", next);
        }

        if (!showActivity) return;
        long receivedAt = prefs.getLong(KEY_LAST_ALARM_AT, 0L);
        if (receivedAt > 0L) {
            JSObject last = new JSObject();
            last.put("receivedAt", receivedAt);
            last.put("status", prefs.getString(KEY_LAST_ALARM_STATUS, "received"));
            state.put("lastLessonAlarm", last);
        }
    }
}
