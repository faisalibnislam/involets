plugins {
  id("com.android.application")
  id("org.jetbrains.kotlin.plugin.compose")
}

/* Every upload to Play needs a version code above the last one. build.sh
   passes the hour of the build (-PversionCode=yyMMddHH, well under Play's
   ceiling until 2099). It is a Gradle property, not computed here, because the
   configuration cache would keep the first build's hour for every build after
   it: the second Play upload was refused for repeating 26102207. */
val versionCodeGiven: Int = providers.gradleProperty("versionCode").orNull?.toIntOrNull() ?: 1

/* The upload key lives outside the repository (~/.android-keys) and its
   password in the macOS login Keychain; android/build.sh reads it from there
   and hands it over in the environment. Without it there is no release
   signing, and a debug build is unaffected. */
val uploadStore = file(System.getenv("INVOLETS_UPLOAD_STORE") ?: "${System.getProperty("user.home")}/.android-keys/involets-upload.jks")
val uploadPassword: String? = System.getenv("INVOLETS_UPLOAD_PASSWORD")

android {
  namespace = "com.airlystudio.involets"
  compileSdk = 37

  defaultConfig {
    applicationId = "com.airlystudio.involets"
    minSdk = 26
    targetSdk = 36
    versionCode = versionCodeGiven
    versionName = "1.14.01"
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
      /* the dev server on this Mac, reached from the emulator through
         `adb reverse tcp:4321 tcp:4321` (android/build.sh does it) */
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
}

/* The sixteen avatars, from the site (public/app/avatars), so the head wears
   the picture the desk does; carried in at build time, never copied into this
   tree. Android names may not hold a hyphen: av-01 becomes avatar_01. */
abstract class SiteAvatars : DefaultTask() {
  @get:InputDirectory abstract val source: DirectoryProperty
  @get:OutputDirectory abstract val outputDir: DirectoryProperty

  @TaskAction
  fun copy() {
    val out = outputDir.get().asFile.resolve("drawable-nodpi")
    out.deleteRecursively()
    out.mkdirs()
    source.get().asFile.listFiles { f -> f.name.matches(Regex("av-\\d+\\.png")) }?.forEach {
      it.copyTo(out.resolve("avatar_" + it.name.removePrefix("av-")), overwrite = true)
    }
  }
}

val siteAvatars = tasks.register<SiteAvatars>("siteAvatars") {
  source.set(rootProject.layout.projectDirectory.dir("../public/app/avatars"))
}

androidComponents {
  onVariants { variant -> variant.sources.res?.addGeneratedSourceDirectory(siteAvatars, SiteAvatars::outputDir) }
}

dependencies {
  val composeBom = platform("androidx.compose:compose-bom:2026.09.00")
  implementation(composeBom)
  implementation("androidx.compose.ui:ui")
  implementation("androidx.compose.foundation:foundation")
  implementation("androidx.compose.material3:material3")
  implementation("androidx.activity:activity-compose:1.13.0")
  implementation("androidx.core:core-ktx:1.19.1")
  implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.11.0")
  implementation("androidx.lifecycle:lifecycle-runtime-compose:2.11.0")
  implementation("androidx.browser:browser:1.10.0")
  implementation("androidx.work:work-runtime-ktx:2.12.0")
  implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.11.0")
  implementation("com.google.android.gms:play-services-code-scanner:16.1.0")
  debugImplementation("androidx.compose.ui:ui-tooling")
}
