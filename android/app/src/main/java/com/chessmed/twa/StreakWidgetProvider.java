package com.chessmed.twa;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

/** Wide (4x2) streak widget: flame, "N days", a message and the last 5 days. */
public class StreakWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, StreakWidgetRenderer.build(ctx, true));
    }
}
