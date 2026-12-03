package com.chessmed.twa;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import java.util.HashSet;
import java.util.Set;

/**
 * Draws the streak widgets from the data the app saved (StreakWidgetPlugin). Same rules as the app's Home screen:
 * play every India-time (IST) day: the streak is alive while the last activity (any game, puzzle or quiz) was today or
 * yesterday, and it breaks at 12 AM IST after a day with no play.
 * Everything is worked out again on each redraw (hourly), so the widget stays right even if the app isn't opened.
 */
final class StreakWidgetRenderer {
    static final String PREFS = "chessmed_streak_widget";
    static final String EXTRA_ROUTE = "cm_route";

    private static final long IST_OFFSET_MS = 19_800_000L; // UTC+5:30
    private static final long DAY_MS = 86_400_000L;
    private static final String WEEKDAYS = "MTWTFSS"; // the wide widget shows this week, Monday to Sunday

    private static final int[] DAY_LABELS = { R.id.day_label_0, R.id.day_label_1, R.id.day_label_2, R.id.day_label_3,
        R.id.day_label_4, R.id.day_label_5, R.id.day_label_6 };
    private static final int[] DAY_BOXES = { R.id.day_box_0, R.id.day_box_1, R.id.day_box_2, R.id.day_box_3,
        R.id.day_box_4, R.id.day_box_5, R.id.day_box_6 };

    private StreakWidgetRenderer() {}

    private static long istDay(long ms) { return Math.floorDiv(ms + IST_OFFSET_MS, DAY_MS); }

    private static final int NONE = 0, LIT = 1, FROZEN = 2;

    /** IST day numbers covered by a Streak Freeze (saved by StreakWidgetPlugin as "20425,20426"). */
    private static Set<Long> frozenDays(SharedPreferences p) {
        Set<Long> out = new HashSet<>();
        for (String part : p.getString("frozenDays", "").split(",")) {
            try { if (!part.trim().isEmpty()) out.add(Long.parseLong(part.trim())); } catch (NumberFormatException ignored) { }
        }
        return out;
    }

    /**
     * Marks for the 7 days from monday: same as streakDayMarks in src/native/streakFreeze.ts. Walks back from the
     * last activity day: freeze days are FROZEN (and don't use up a streak day), then `streak` days are LIT. The
     * latest run stays lit even after it broke, so days really played this week keep their tick.
     */
    private static int[] weekMarks(long monday, long anchor, int streak, Set<Long> frozen) {
        int[] marks = new int[7];
        if (anchor == Long.MIN_VALUE || streak <= 0) return marks;
        int real = 0;
        for (long day = anchor, i = 0; i < 60 && day >= monday; day--, i++) {
            boolean inWeek = day <= monday + 6;
            if (frozen.contains(day)) { if (inWeek) marks[(int) (day - monday)] = FROZEN; continue; }
            if (real >= streak) break;
            real++;
            if (inWeek) marks[(int) (day - monday)] = LIT;
        }
        return marks;
    }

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

        long today = istDay(now);
        boolean alive = signedIn && streak > 0 && last > 0 && today - istDay(last) <= 1;
        int shown = alive ? streak : 0;
        long anchor = last > 0 ? istDay(last) : Long.MIN_VALUE;
        boolean doneToday = signedIn && last > 0 && anchor == today;

        String title = signedIn ? shown + (shown == 1 ? " day" : " days") : "Daily streak";
        String sub;
        if (!signedIn) sub = "Sign in to keep a daily streak";
        else if (alive && doneToday) sub = shown >= 7 && shown % 7 == 0
            ? "That's a " + (shown / 7) + "-week streak!" : "Streak safe for today!";
        else if (alive) {
            long hoursLeft = Math.max(0, ((today + 1) * DAY_MS - IST_OFFSET_MS - now) / 3_600_000L); // to 12 AM IST
            sub = hoursLeft < 1 ? "Under 1h left! Play to keep it" : hoursLeft <= 12 ? "Only " + hoursLeft + "h left! Play to keep it" : "Keep your streak alive!";
        } else if (doneToday) sub = "A new streak starts tomorrow";
        else sub = "Play today to start a streak";

        RemoteViews v = new RemoteViews(ctx.getPackageName(), wide ? R.layout.widget_streak_wide : R.layout.widget_streak_small);
        v.setInt(R.id.streak_root, "setBackgroundResource", alive ? R.drawable.widget_bg_fire : R.drawable.widget_bg_cold);
        v.setTextViewText(R.id.streak_title, title);
        v.setTextViewText(R.id.streak_sub, sub);

        if (wide) {
            // 1 Jan 1970 (day 0) was a Thursday, so Monday of this week is:
            long monday = today - Math.floorMod(today + 3, 7L);
            int[] marks = weekMarks(monday, signedIn ? anchor : Long.MIN_VALUE, streak, frozenDays(p));
            for (int i = 0; i < 7; i++) {
                long d = monday + i;
                int bg, icon;
                if (marks[i] == LIT) { bg = R.drawable.widget_day_done; icon = R.drawable.ic_widget_check; }
                else if (marks[i] == FROZEN) { bg = R.drawable.widget_day_frozen; icon = R.drawable.ic_widget_snow; }
                else if (d == today) { bg = R.drawable.widget_day_today; icon = android.R.color.transparent; }
                else if (d < today && signedIn) { bg = R.drawable.widget_day_missed; icon = R.drawable.ic_widget_cross; }
                else { bg = R.drawable.widget_day_future; icon = android.R.color.transparent; }
                v.setTextViewText(DAY_LABELS[i], String.valueOf(WEEKDAYS.charAt(i)));
                v.setInt(DAY_BOXES[i], "setBackgroundResource", bg);
                v.setImageViewResource(DAY_BOXES[i], icon);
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
