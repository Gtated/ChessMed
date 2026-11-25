package com.chessmed.twa;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

/** Small (2x2) streak widget: flame, "N days" and a short message. */
public class StreakWidgetSmallProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, StreakWidgetRenderer.build(ctx, false));
    }
}
