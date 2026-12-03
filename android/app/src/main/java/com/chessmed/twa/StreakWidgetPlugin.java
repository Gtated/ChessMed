package com.chessmed.twa;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Bridge between the web app and the home-screen streak widget.
 *  - update({ streak, lastQuizMs, signedIn, frozenDays }): saves the player's streak on the phone and redraws the widgets.
 *  - takeLaunchRoute(): the screen to open when the app was started by tapping the widget (then forgets it).
 *  - "route" event: the widget was tapped while the app was already running.
 *  - isPinned(): { pinned } - is either streak widget on the home screen?
 *  - requestPin({ size: 'large' | 'small' }): asks Android to show its own "Add to home screen" dialog for that
 *    widget (Android 8+ and a launcher that supports it). Resolves { supported }. When the player really adds it,
 *    a "pinned" event is sent to JS.
 */
@CapacitorPlugin(name = "StreakWidget")
public class StreakWidgetPlugin extends Plugin {

    private static final String ACTION_PINNED = "com.chessmed.twa.STREAK_WIDGET_PINNED";
    private BroadcastReceiver pinnedReceiver;

    @Override
    public void load() {
        // Android sends our success PendingIntent here once the widget is really on the home screen.
        pinnedReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                notifyListeners("pinned", new JSObject(), true);
            }
        };
        ContextCompat.registerReceiver(getContext(), pinnedReceiver, new IntentFilter(ACTION_PINNED),
            ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    protected void handleOnDestroy() {
        if (pinnedReceiver != null) {
            try { getContext().unregisterReceiver(pinnedReceiver); } catch (Exception ignored) { }
            pinnedReceiver = null;
        }
        super.handleOnDestroy();
    }

    private static boolean anyPinned(Context ctx) {
        AppWidgetManager m = AppWidgetManager.getInstance(ctx);
        return m.getAppWidgetIds(new ComponentName(ctx, StreakWidgetProvider.class)).length > 0
            || m.getAppWidgetIds(new ComponentName(ctx, StreakWidgetSmallProvider.class)).length > 0;
    }

    @PluginMethod
    public void isPinned(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("pinned", anyPinned(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void requestPin(PluginCall call) {
        Context ctx = getContext();
        JSObject ret = new JSObject();
        boolean ok = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            AppWidgetManager m = AppWidgetManager.getInstance(ctx);
            if (m.isRequestPinAppWidgetSupported()) {
                boolean small = "small".equals(call.getString("size", "large"));
                ComponentName provider = new ComponentName(ctx,
                    small ? StreakWidgetSmallProvider.class : StreakWidgetProvider.class);
                Intent done = new Intent(ACTION_PINNED).setPackage(ctx.getPackageName());
                PendingIntent success = PendingIntent.getBroadcast(ctx, 0, done,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                try {
                    ok = m.requestPinAppWidget(provider, null, success);
                } catch (Exception e) {
                    ok = false;
                }
            }
        }
        ret.put("supported", ok);
        call.resolve(ret);
    }

    @PluginMethod
    public void update(PluginCall call) {
        Context ctx = getContext();
        Integer streak = call.getInt("streak", 0);
        // optLong, not getDouble: a millisecond time arrives as a Long, and Capacitor's getDouble returns the
        // default (0) for Longs, which made the widget think the player never played (always "0 days").
        long last = call.getData().optLong("lastQuizMs", 0L);
        boolean signedIn = Boolean.TRUE.equals(call.getBoolean("signedIn", false));
        String frozenDays = call.getString("frozenDays", "");
        ctx.getSharedPreferences(StreakWidgetRenderer.PREFS, Context.MODE_PRIVATE).edit()
            .putInt("streak", streak == null ? 0 : Math.max(0, streak))
            .putLong("lastQuizMs", Math.max(0L, last))
            .putBoolean("signedIn", signedIn)
            .putString("frozenDays", frozenDays == null ? "" : frozenDays)
            .apply();
        StreakWidgetRenderer.updateAll(ctx);
        call.resolve();
    }

    @PluginMethod
    public void takeLaunchRoute(PluginCall call) {
        JSObject ret = new JSObject();
        Intent intent = getActivity() != null ? getActivity().getIntent() : null;
        if (intent != null) {
            String route = intent.getStringExtra(StreakWidgetRenderer.EXTRA_ROUTE);
            if (route != null) {
                ret.put("route", route);
                intent.removeExtra(StreakWidgetRenderer.EXTRA_ROUTE);
            }
        }
        call.resolve(ret);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (intent == null) return;
        String route = intent.getStringExtra(StreakWidgetRenderer.EXTRA_ROUTE);
        if (route == null) return;
        intent.removeExtra(StreakWidgetRenderer.EXTRA_ROUTE);
        JSObject data = new JSObject();
        data.put("route", route);
        notifyListeners("route", data, true);
    }
}
