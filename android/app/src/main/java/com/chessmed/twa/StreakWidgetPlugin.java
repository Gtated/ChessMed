package com.chessmed.twa;

import android.content.Context;
import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Bridge between the web app and the home-screen streak widget.
 *  - update({ streak, lastQuizMs, signedIn }): saves the player's streak on the phone and redraws the widgets.
 *  - takeLaunchRoute(): the screen to open when the app was started by tapping the widget (then forgets it).
 *  - "route" event: the widget was tapped while the app was already running.
 */
@CapacitorPlugin(name = "StreakWidget")
public class StreakWidgetPlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        Context ctx = getContext();
        Integer streak = call.getInt("streak", 0);
        Double last = call.getDouble("lastQuizMs", 0d);
        boolean signedIn = Boolean.TRUE.equals(call.getBoolean("signedIn", false));
        ctx.getSharedPreferences(StreakWidgetRenderer.PREFS, Context.MODE_PRIVATE).edit()
            .putInt("streak", streak == null ? 0 : Math.max(0, streak))
            .putLong("lastQuizMs", last == null ? 0L : last.longValue())
            .putBoolean("signedIn", signedIn)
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
