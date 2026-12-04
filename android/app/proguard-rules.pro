# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Uncomment this to preserve the line number information for
# debugging stack traces.
#-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
#-renamesourcefileattribute SourceFile

# ---- ChessMed release (minifyEnabled + shrinkResources) ----
# Keep line numbers so Play Console crash reports stay readable.
-keepattributes SourceFile,LineNumberTable,*Annotation*,Signature,InnerClasses,EnclosingMethod,Exceptions

# Capacitor bridge + every plugin. Plugins are found by class name (capacitor.plugins.json) and call each other
# through reflection, so their packages are kept whole. (Capacitor's own consumer rules are added on top.)
-keep class com.getcapacitor.** { *; }
-keep class com.capacitorjs.plugins.** { *; }
-keep class io.capawesome.capacitorjs.plugins.** { *; }
-keep class com.getcapacitor.community.** { *; }
-keep class org.apache.cordova.** { *; }
-keep public class * extends com.getcapacitor.Plugin { *; }

# Our own code: MainActivity, the StreakWidget plugin, the widget providers / renderer (named in the manifest).
-keep class com.chessmed.twa.** { *; }
-keep public class * extends android.appwidget.AppWidgetProvider

# WebView: methods called from JavaScript.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Firebase Messaging (push) + Google sign-in: their libraries ship their own rules; keep the services named
# in the manifest and silence warnings for optional classes.
-keep class * extends com.google.firebase.messaging.FirebaseMessagingService { *; }
-keep class com.google.firebase.** { *; }
-keep class com.google.android.gms.** { *; }
-dontwarn com.google.firebase.**
-dontwarn com.google.android.gms.**
-dontwarn org.slf4j.**

# @capacitor-firebase/authentication can sign in with Facebook too; the app doesn't include the Facebook SDK
# (Google / email / guest only), so R8 must not stop on those optional classes.
-dontwarn com.facebook.**
