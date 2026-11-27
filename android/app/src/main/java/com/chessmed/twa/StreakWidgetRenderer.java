package com.chessmed.twa;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/**
 * Draws the streak widgets from the data the app saved (StreakWidgetPlugin). Same rules as the app's Home screen:
 * the streak is alive while the last activity (any game, puzzle or quiz) was at most 36 hours ago; days are India-time (IST) days.
 * Everything is worked out again on each redraw (hourly), so the widget stays right even if the app isn't opened.
 */
final class StreakWidgetRenderer {
    static final String PREFS = "chessmed_streak_widget";
    static final String EXTRA_ROUTE = "cm_route";

    private static final long IST_OFFSET_MS = 19_800_000L; // UTC+5:30
    private static final long DAY_MS = 86_400_000L;
    private static final long GRACE_MS = 36L * 3_600_000L;
    private static final String WEEKDAYS = "SMTWTFS";

    private static final int[] DAY_LABELS = { R.id.day_label_0, R.id.day_label_1, R.id.day_label_2, R.id.day_label_3, R.id.day_label_4 };
    private static final int[] DAY_BOXES = { R.id.day_box_0, R.id.day_box_1, R.id.day_box_2, R.id.day_box_3, R.id.day_box_4 };

    private StreakWidgetRenderer() {}

    private static long istDay(long ms) { return Math.floorDiv(ms + IST_OFFSET_MS, DAY_MS); }

    static void updateAll(Context ctx) {
        AppWidgetManager m = AppWidgetManager.getInstance(ctx);
        for (int id : m.getAppWidgetIds(new ComponentName(ctx, StreakWidgetProvider.class))) m.updateAppWidget(id, build(ctx, true));
        for (int id : m.getAppWidgetIds(new ComponentName(ctx, StreakWidgetSmallProvider.class))) m.updateAppWidget(id, build(ctx, false));
    }

    static RemoteViews build(Context ctx, boolean wide) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        boolean signedIn = p.getBoolean("signedIn", false);
        int streak = p.getInt("streak", 0);
        long last = p.getLong("lastQuizMs", 0L);
        long now = System.currentTimeMillis();

        boolean alive = signedIn && streak > 0 && last > 0 && now - last <= GRACE_MS;
        int shown = alive ? streak : 0;
        long today = istDay(now);
        long anchor = last > 0 ? istDay(last) : Long.MIN_VALUE;
        boolean doneToday = signedIn && last > 0 && anchor == today;

        String title = signedIn ? shown + (shown == 1 ? " day" : " days") : "Daily streak";
        String sub;
        if (!signedIn) sub = "Sign in to keep a daily streak";
        else if (alive && doneToday) sub = shown >= 7 && shown % 7 == 0
            ? "That's a " + (shown / 7) + "-week streak!" : "Streak safe for today!";
        else if (alive) {
            long hoursLeft = Math.max(0, (GRACE_MS - (now - last)) / 3_600_000L);
            sub = hoursLeft <= 12 ? "Only " + hoursLeft + "h left! Play to keep it" : "Keep your streak alive!";
        } else if (doneToday) sub = "A new streak starts tomorrow";
        else sub = "Play today to start a streak";

        RemoteViews v = new RemoteViews(ctx.getPackageName(), wide ? R.layout.widget_streak_wide : R.layout.widget_streak_small);
        v.setInt(R.id.streak_root, "setBackgroundResource", alive ? R.drawable.widget_bg_fire : R.drawable.widget_bg_cold);
        v.setTextViewText(R.id.streak_title, title);
        v.setTextViewText(R.id.streak_sub, sub);

        if (wide) {
            for (int i = 0; i < 5; i++) {
                long d = today - 4 + i;
                boolean lit = alive && d <= anchor && anchor - d < streak;
                // 1 Jan 1970 (day 0) was a Thursday.
                v.setTextViewText(DAY_LABELS[i], String.valueOf(WEEKDAYS.charAt((int) Math.floorMod(d + 4, 7L))));
                v.setInt(DAY_BOXES[i], "setBackgroundResource",
                    lit ? R.drawable.widget_day_done : (d == today ? R.drawable.widget_day_today : R.drawable.widget_day_empty));
                v.setImageViewResource(DAY_BOXES[i], lit ? R.drawable.ic_widget_check : android.R.color.transparent);
            }
        }

        // Tap: the Play hub when the streak still needs a game today (any game counts), otherwise the Home screen.
        String route = signedIn && !doneToday ? "/play-zone" : "/";
        Intent open = new Intent(ctx, MainActivity.class)
            .setAction("com.chessmed.twa.STREAK_WIDGET" + route)
            .putExtra(EXTRA_ROUTE, route)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, route.hashCode(), open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.streak_root, pi);
        return v;
    }
}
