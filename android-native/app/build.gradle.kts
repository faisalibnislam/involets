plugins {
  id("com.android.application")
  id("org.jetbrains.kotlin.plugin.compose")
  /* Compose Preview Screenshot Testing: the @PreviewTest previews in
     src/screenshotTest, drawn by layoutlib at four form factors and checked
     against the committed references (updateDebugScreenshotTest records
     them, validateDebugScreenshotTest compares). */
  id("com.android.compose.screenshot")
}

/* Every Play upload needs a version code above the last one: build.sh passes
   the hour of the build (-PversionCode=yyMMddHH). A Gradle property, not
   computed here, because the configuration cache would keep the first
   build's hour. */
val versionCodeGiven: Int = providers.gradleProperty("versionCode").orNull?.toIntOrNull() ?: 1

/* The one version every platform shares (version.json at the root, written by
   scripts/version.mjs). Read, never typed here. */
val sharedVersion: String = run {
  val f = rootProject.layout.projectDirectory.file("../version.json").asFile
  Regex("\"version\"\\s*:\\s*\"([^\"]+)\"").find(f.takeIf { it.exists() }?.readText() ?: "")?.groupValues?.get(1) ?: "0.0.00"
}

/* The upload key lives outside the repository and its password in the
   environment (build.sh reads the login Keychain). Without it there is no
   release signing; a debug build is unaffected. */
val uploadStore = file(System.getenv("INVOLETS_UPLOAD_STORE") ?: "${System.getProperty("user.home")}/.android-keys/involets-upload.jks")
val uploadPassword: String? = System.getenv("INVOLETS_UPLOAD_PASSWORD")

/* Continue with Google through Credential Manager asks for the WEB client's
   id (Google signs the ID token for it). Empty: the app uses the browser
   flow, which needs nothing on the phone. See README, "Google". */
val googleWebClient: String = providers.gradleProperty("googleWebClientId").orNull
  ?: System.getenv("INVOLETS_GOOGLE_WEB_CLIENT_ID") ?: ""

android {
  namespace = "com.airlystudio.involets"
  compileSdk = 37

  defaultConfig {
    applicationId = "com.airlystudio.involets"
    minSdk = 29
    targetSdk = 36
    versionCode = versionCodeGiven
    versionName = sharedVersion
    buildConfigField("String", "GOOGLE_WEB_CLIENT_ID", "\"$googleWebClient\"")
    testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
  }

  signingConfigs {
    if (uploadPassword != null && uploadStore.exists()) {
      create("upload") {
        storeFile = uploadStore
        storePassword = uploadPassword
        keyAlias = "involets-upload"
        keyPassword = uploadPassword
      }
    }
  }

  buildTypes {
    debug {
      /* the dev server on this Mac, reached through `adb reverse` (build.sh) */
      buildConfigField("String", "INVOLETS_SITE", "\"http://localhost:4321\"")
    }
    release {
      buildConfigField("String", "INVOLETS_SITE", "\"https://www.involets.com\"")
      isMinifyEnabled = true
      isShrinkResources = true
      proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
      signingConfigs.findByName("upload")?.let { signingConfig = it }
    }
  }

  buildFeatures {
    compose = true
    buildConfig = true
  }

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }

  lint {
    abortOnError = true
    warningsAsErrors = false
    checkReleaseBuilds = false
    /* the libraries move faster than this app is released */
    disable += setOf("GradleDependency", "NewerVersionAvailable", "AndroidGradlePluginVersion", "OldTargetApi")
  }

  testOptions {
    unitTests.isReturnDefaultValues = true
  }

  /* the screenshot plugin asks for this here as well as in gradle.properties */
  experimentalProperties["android.experimental.enableScreenshotTest"] = true
}

/* The site's own pictures, carried in at build time and never copied into this
   tree: the sixteen avatars (public/app/avatars) and the five wallpapers' 4K
   cuts (public/app/wallpapers, about 5 MB together). */
abstract class SitePictures : DefaultTask() {
  @get:InputDirectory abstract val avatars: DirectoryProperty
  @get:InputDirectory abstract val wallpapers: DirectoryProperty
  @get:OutputDirectory abstract val outputDir: DirectoryProperty

  @TaskAction
  fun copy() {
    val out = outputDir.get().asFile
    out.deleteRecursively()
    val av = out.resolve("avatars").apply { mkdirs() }
    avatars.get().asFile.listFiles { f -> f.name.matches(Regex("av-\\d+\\.png")) }?.forEach { it.copyTo(av.resolve(it.name), overwrite = true) }
    val wp = out.resolve("wallpapers").apply { mkdirs() }
    wallpapers.get().asFile.listFiles { f -> f.name.endsWith("-4k.jpg") || f.name.endsWith("-4k.webp") || f.name.endsWith("-thumb.jpg") }
      ?.forEach { it.copyTo(wp.resolve(it.name), overwrite = true) }
  }
}

val sitePictures = tasks.register<SitePictures>("sitePictures") {
  avatars.set(rootProject.layout.projectDirectory.dir("../public/app/avatars"))
  wallpapers.set(rootProject.layout.projectDirectory.dir("../public/app/wallpapers"))
}

androidComponents {
  onVariants { variant -> variant.sources.assets?.addGeneratedSourceDirectory(sitePictures, SitePictures::outputDir) }
}

dependencies {
  val composeBom = platform("androidx.compose:compose-bom:2026.09.00")
  /* crash and error reports (CrashReports.kt), off until its DSN is filled in */
  implementation("io.sentry:sentry-android:8.66.0")
  implementation(composeBom)
  implementation("androidx.compose.ui:ui")
  implementation("androidx.compose.foundation:foundation")
  implementation("androidx.compose.animation:animation")
  implementation("androidx.compose.material3:material3")
  implementation("androidx.compose.material3:material3-window-size-class")
  implementation("androidx.compose.material3:material3-adaptive-navigation-suite")
  implementation("androidx.compose.material3.adaptive:adaptive:1.3.0")
  implementation("androidx.compose.material3.adaptive:adaptive-layout:1.3.0")
  implementation("androidx.compose.material3.adaptive:adaptive-navigation:1.3.0")
  implementation("androidx.compose.material3.adaptive:adaptive-navigation3:1.3.0")
  implementation("androidx.navigation3:navigation3-runtime:1.2.2")
  implementation("androidx.navigation3:navigation3-ui:1.2.2")
  implementation("androidx.activity:activity-compose:1.13.0")
  implementation("androidx.core:core-ktx:1.19.1")
  implementation("androidx.core:core-splashscreen:1.2.0")
  implementation("androidx.window:window:1.5.1")
  implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.11.1")
  implementation("androidx.lifecycle:lifecycle-runtime-compose:2.11.1")
  implementation("androidx.lifecycle:lifecycle-process:2.11.1")
  implementation("androidx.browser:browser:1.10.0")
  implementation("androidx.work:work-runtime-ktx:2.12.0")
  implementation("androidx.glance:glance-appwidget:1.2.0")
  implementation("androidx.glance:glance-material3:1.2.0")
  implementation("androidx.credentials:credentials:1.6.0")
  implementation("androidx.credentials:credentials-play-services-auth:1.6.0")
  implementation("com.google.android.libraries.identity.googleid:googleid:1.2.1")
  implementation("com.google.android.gms:play-services-code-scanner:16.1.0")
  implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.11.0")
  implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.13.0")
  debugImplementation("androidx.compose.ui:ui-tooling")
  implementation("androidx.compose.ui:ui-tooling-preview")

  screenshotTestImplementation(composeBom)
  screenshotTestImplementation("com.android.tools.screenshot:screenshot-validation-api:0.0.1-alpha16")
  screenshotTestImplementation("androidx.compose.ui:ui-tooling")

  testImplementation("junit:junit:4.13.2")
  testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.11.0")
}
