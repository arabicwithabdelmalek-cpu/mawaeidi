package com.abdelmalek.mawaeidi;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import org.json.JSONObject;

public class AlarmReceiver extends BroadcastReceiver {
    private static final String FALLBACK_CHANNEL_ID = "mawaeidi_lesson_alarm_fallback_v1";
    private static final int FALLBACK_NOTIFICATION_ID = 7125;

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
            // Android can refuse to start the ringing service from the background
            // (e.g. the alarm fired late as an inexact alarm, or a vendor battery
            // restriction). Never fail silently: post a loud alarm notification instead.
            Log.e("MawaeidiAlarm", "Could not start the alarm service; showing a fallback notification", error);
            boolean shown = alarm != null && showFallbackNotification(context, alarm, raw);
            AlarmStore.recordDeliveryResult(context, alarm, shown ? "notification_fallback" : "service_failed");
        }
        // Each delivery also re-registers the remaining stored alarms, so registrations
        // the system dropped are restored without waiting for the app to be opened.
        PendingResult pending = goAsync();
        new Thread(() -> {
            try {
                AlarmScheduler.rescheduleStoredIfDue(context, true);
            } catch (RuntimeException error) {
                Log.w("MawaeidiAlarm", "Could not refresh stored alarms after delivery", error);
            } finally {
                pending.finish();
            }
        }, "MawaeidiAlarmRefresh").start();
    }

    private static boolean showFallbackNotification(Context context, JSONObject alarm, String raw) {
        try {
            if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return false;
            createFallbackChannel(context);
            String id = alarm.optString("id", "alarm");
            Intent open = new Intent(context, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent openIntent = PendingIntent.getActivity(
                context,
                AlarmScheduler.requestCode(id + "|fallback"),
                open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            String lessonName = alarm.optString("lessonName", "حصة");
            Notification notification = new NotificationCompat.Builder(context, FALLBACK_CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_alarm_notification)
                .setColor(Color.parseColor("#2F6F8F"))
                .setContentTitle(alarm.optString("title", "حان موعد الحصة"))
                .setContentText(lessonName)
                .setStyle(new NotificationCompat.BigTextStyle()
                    .bigText(lessonName + "\n" + alarm.optString("body", "افتح مواعيدي لمعرفة التفاصيل.")))
                .setSubText("مواعيدي")
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setSound(alarmSound(context), android.media.AudioManager.STREAM_ALARM)
                .setVibrate(new long[] { 0, 700, 350, 700, 900, 700, 350, 700 })
                .setAutoCancel(true)
                .setContentIntent(openIntent)
                .setFullScreenIntent(openIntent, true)
                .build();
            NotificationManagerCompat.from(context).notify(FALLBACK_NOTIFICATION_ID, notification);
            return true;
        } catch (RuntimeException error) {
            Log.e("MawaeidiAlarm", "Could not show the fallback alarm notification", error);
            return false;
        }
    }

    private static Uri alarmSound(Context context) {
        Uri selected = AlarmTone.selectedUri(context);
        return selected != null ? selected : AlarmTone.defaultUri();
    }

    private static void createFallbackChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null || manager.getNotificationChannel(FALLBACK_CHANNEL_ID) != null) return;
        NotificationChannel channel = new NotificationChannel(
            FALLBACK_CHANNEL_ID, "منبّهات الحصص (احتياطي)", NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription("يُستخدم فقط إذا منع النظام تشغيل رنين المنبّه المعتاد");
        AudioAttributes attributes = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        channel.setSound(alarmSound(context), attributes);
        channel.enableVibration(true);
        channel.setVibrationPattern(new long[] { 0, 700, 350, 700, 900, 700, 350, 700 });
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        manager.createNotificationChannel(channel);
    }
}
