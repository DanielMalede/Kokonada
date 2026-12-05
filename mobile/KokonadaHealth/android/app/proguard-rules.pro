# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Add any project specific keep options here:

# UI-601 (RA-10): UnderlineSpanNormalizer matches RN's internal underline span by its class name, so R8 must not
# rename it, or every wrapped right-to-left link would silently lose its underline again.
-keepnames class com.facebook.react.views.text.internal.span.ReactUnderlineSpan
