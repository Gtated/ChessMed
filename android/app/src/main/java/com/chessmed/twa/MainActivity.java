package com.chessmed.twa;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // App-only plugin that feeds the home-screen streak widget (see StreakWidgetPlugin).
        registerPlugin(StreakWidgetPlugin.class);
        // App-only plugin that keeps the screen on during lessons / story films (see KeepAwakePlugin).
        registerPlugin(KeepAwakePlugin.class);
        super.onCreate(savedInstanceState);
        // Let the animal guide voices play when a screen opens (without waiting for a tap).
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
        }
    }
}
