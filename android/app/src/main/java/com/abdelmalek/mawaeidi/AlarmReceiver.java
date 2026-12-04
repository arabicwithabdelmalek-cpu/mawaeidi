package com.abdelmalek.mawaeidi;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;
import androidx.core.content.ContextCompat;
import org.json.JSONObject;

public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String raw = intent == null ? null : intent.getStringExtra(AlarmScheduler.EXTRA_ALARM_JSON);
        if (raw == null || raw.isEmpty()) return;
        JSONObject alarm = null;
        try {
            alarm = new JSONObject(raw);
            AlarmStore.recordDelivery(context, alarm);
            AlarmStore.removeAlarm(context, alarm.optString("id", ""));
            ContextCompat.startForegroundService(context, AlarmRingService.startIntent(context, raw));
        } catch (Exception error) {
            AlarmStore.recordDeliveryResult(context, alarm, "service_failed");
            Log.e("MawaeidiAlarm", "Could not start the alarm service", error);
        }
    }
}
