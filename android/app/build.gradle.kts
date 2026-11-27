plugins {
    id("com.android.application")
}

android {
    namespace = "com.academiamorse.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.academiamorse.app"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    // WebView nativo usa apenas APIs do Android SDK para APK leve e rápido
}
