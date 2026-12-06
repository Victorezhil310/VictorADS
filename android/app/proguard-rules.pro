# ProGuard / R8 Rules for VictorADS v1.0.1
-keepattributes SourceFile,LineNumberTable
-keep class com.victorezhil.victorads.** { *; }
-keepclassmembers class com.victorezhil.victorads.** {
    @com.getcapacitor.PluginMethod <methods>;
}
-keep class com.getcapacitor.** { *; }
-keep class com.google.android.gms.ads.** { *; }
-keep class com.android.billingclient.api.** { *; }
