package com.chessmed.twa;

import android.app.Activity;
import android.view.WindowManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Keeps the screen on while a Learn lesson / story film (or the streak celebration) is open
 * (used by src/native/keepAwake.ts when the web Screen Wake Lock API is not available).
 *  - keepOn(): adds FLAG_KEEP_SCREEN_ON to the activity window.
 *  - allowSleep(): clears it again (normal screen timeout).
 * Android itself ignores the flag while the app is in the background.
 */
@CapacitorPlugin(name = "KeepAwake")
public class KeepAwakePlugin extends Plugin {

    @PluginMethod
    public void keepOn(PluginCall call) {
        setFlag(true);
        call.resolve();
    }

    @PluginMethod
    public void allowSleep(PluginCall call) {
        setFlag(false);
        call.resolve();
    }

    private void setFlag(final boolean on) {
        final Activity activity = getActivity();
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            try {
                if (on) activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } catch (Exception ignored) {
                // window gone: nothing to keep awake
            }
        });
    }
}
