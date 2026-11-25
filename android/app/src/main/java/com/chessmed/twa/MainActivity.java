package com.chessmed.twa;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // App-only plugin that feeds the home-screen streak widget (see StreakWidgetPlugin).
        registerPlugin(StreakWidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
