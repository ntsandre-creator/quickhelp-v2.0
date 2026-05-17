# React Native
-keep class com.facebook.react.** { *; }
-keep class com.facebook.jni.** { *; }

# Realm
-keep class io.realm.** { *; }
-keep class io.realm.annotations.** { *; }

# Libsodium
-keep class com.goterl.** { *; }

# Keep all native methods
-keepclasseswithmembernames class * {
    native <methods>;
}
