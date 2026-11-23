package com.chessmed.twa;

import android.content.pm.ApplicationInfo;
import android.os.Bundle;
import android.util.Log;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        forceRecaptchaForDebugBuilds();
    }

    /**
     * DEBUG builds only: a debug APK installed by hand cannot pass Play Integrity
     * ("Invalid app info in play_integrity_token"), so phone SMS verification uses Firebase's
     * reCAPTCHA check in a browser tab instead. Release builds from Google Play are untouched.
     * Uses reflection because firebase-auth is a dependency of the plugin, not of this module.
     */
    private void forceRecaptchaForDebugBuilds() {
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) == 0) return;
        try {
            Class<?> authClass = Class.forName("com.google.firebase.auth.FirebaseAuth");
            Object auth = authClass.getMethod("getInstance").invoke(null);
            Object settings = authClass.getMethod("getFirebaseAuthSettings").invoke(auth);
            settings.getClass().getMethod("forceRecaptchaFlowForTesting", boolean.class).invoke(settings, true);
        } catch (Exception e) {
            Log.w("ChessMed", "Could not enable reCAPTCHA flow for phone auth", e);
        }
    }
}
