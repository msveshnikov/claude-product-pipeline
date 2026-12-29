// Draws the app's screens as PNG on the computer, without a phone or an emulator: ./gradlew :preview:shots
plugins {
    kotlin("jvm")
    kotlin("plugin.compose")
    id("org.jetbrains.compose")
}

sourceSets.main {
    kotlin.srcDir("../app/src/main/java/__PACKAGE_PATH__/ui")
}

dependencies {
    implementation(compose.desktop.currentOs)
    implementation(compose.material3)
    implementation(compose.materialIconsExtended)
}

tasks.register<JavaExec>("shots") {
    mainClass = "ShotsKt"
    classpath = sourceSets.main.get().runtimeClasspath
    maxHeapSize = "1g"
    // Only some: -Ponly=home,dark
    args(listOf(rootProject.file("shots").path) + (findProperty("only")?.toString()?.split(",") ?: emptyList()))
}
