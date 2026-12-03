package uz.salut.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Mahalliy eslatmalar (ushlab qolish, egasi buyrug'i 2026-12-03): sayt jadvalni beradi
 * ([{id, at, title, body}]), ilova AlarmManager bilan qo'yadi. Jadval saqlanadi — telefon qayta yonganda tiklanadi.
 */
final class Reminders {
    static final String CHANNEL = "reminders";
    private static final String PREFS = "gt_reminders";
    private static final int MAX = 24;

    private Reminders() {}

    static void replace(Context ctx, String json) {
        try {
            JSONArray items = new JSONArray(json == null ? "[]" : json);
            cancelAll(ctx);
            JSONArray kept = new JSONArray();
            long now = System.currentTimeMillis();
            for (int i = 0; i < items.length() && kept.length() < MAX; i++) {
                JSONObject o = items.optJSONObject(i);
                if (o == null || o.optLong("at") <= now) continue;
                kept.put(new JSONObject().put("id", o.optInt("id", i)).put("at", o.optLong("at"))
                        .put("title", clip(o.optString("title"), 80)).put("body", clip(o.optString("body"), 200)));
            }
            prefs(ctx).edit().putString("items", kept.toString()).apply();
            arm(ctx, kept);
        } catch (Exception ignored) {
            // noto'g'ri jadval — e'tiborsiz
        }
    }

    static void restore(Context ctx) {
        try {
            arm(ctx, new JSONArray(prefs(ctx).getString("items", "[]")));
        } catch (Exception ignored) {
        }
    }

    private static void arm(Context ctx, JSONArray items) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        long now = System.currentTimeMillis();
        for (int i = 0; i < items.length(); i++) {
            JSONObject o = items.optJSONObject(i);
            if (o == null || o.optLong("at") <= now) continue;
            PendingIntent pi = pending(ctx, o.optInt("id"), o.optString("title"), o.optString("body"));
            if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, o.optLong("at"), pi);
            else am.set(AlarmManager.RTC_WAKEUP, o.optLong("at"), pi);
        }
    }

    private static void cancelAll(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        try {
            JSONArray old = new JSONArray(prefs(ctx).getString("items", "[]"));
            for (int i = 0; i < old.length(); i++) {
                JSONObject o = old.optJSONObject(i);
                if (o != null && am != null) am.cancel(pending(ctx, o.optInt("id"), "", ""));
            }
        } catch (Exception ignored) {
        }
    }

    private static PendingIntent pending(Context ctx, int id, String title, String body) {
        Intent i = new Intent(ctx, ReminderReceiver.class).setAction("uz.gotopic.REMIND")
                .putExtra("id", id).putExtra("title", title).putExtra("body", body);
        return PendingIntent.getBroadcast(ctx, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void ensureChannel(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm != null && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Dars eslatmalari", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Seriya va kunlik dars eslatmalari");
            nm.createNotificationChannel(ch);
        }
    }

    private static SharedPreferences prefs(Context ctx) { return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    private static String clip(String s, int n) { return s == null ? "" : s.length() > n ? s.substring(0, n) : s; }
}
