package com.abdelmalek.mawaeidi;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MawaeidiAlarmPlugin.class);
        registerPlugin(MawaeidiMobilePlugin.class);
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.parseColor("#F8FAFB"));
        getWindow().setNavigationBarColor(Color.parseColor("#F8FAFB"));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getWindow().getDecorView().setSystemUiVisibility(
                getWindow().getDecorView().getSystemUiVisibility() | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
            );
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        // Restore alarm registrations from the device's stored list on every return to
        // the app, even offline, before the web app has signed in and synchronized.
        final android.content.Context appContext = getApplicationContext();
        new Thread(() -> {
            try {
                AlarmScheduler.rescheduleStoredIfDue(appContext, false);
            } catch (RuntimeException error) {
                Log.w("MawaeidiAlarm", "Could not refresh stored alarms on resume", error);
            }
        }, "MawaeidiAlarmResume").start();
    }
}
