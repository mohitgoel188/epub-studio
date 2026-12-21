import com.github.gradle.node.npm.task.NpmTask
import org.jetbrains.changelog.Changelog
import org.jetbrains.changelog.markdownToHTML
import org.jetbrains.intellij.platform.gradle.TestFrameworkType

plugins {
    id("java")
    alias(libs.plugins.kotlin)
    alias(libs.plugins.intelliJPlatform)
    alias(libs.plugins.changelog)
    alias(libs.plugins.kover)
    alias(libs.plugins.node) // npm build for the reader webview
}

group = providers.gradleProperty("pluginGroup").get()
// -PlocalChannel=true appends the git commit count (0.1.0 -> 0.1.0.12) so every commit is a newer
// version to the IDE's updater; releases keep the plain pluginVersion. See publishLocal below.
val localChannel = providers.gradleProperty("localChannel").map { it.toBoolean() }.getOrElse(false)
version = providers.gradleProperty("pluginVersion").get().let { base ->
    if (!localChannel) {
        base
    } else {
        val commits = providers.exec { commandLine("git", "rev-list", "--count", "HEAD") }
            .standardOutput.asText.get().trim()
        "$base.$commits"
    }
}

kotlin {
    jvmToolchain(25)
}

// ---- Reader webview (webview/) -------------------------------------------------------------
node {
    download.set(false) // Node from PATH
    nodeProjectDir.set(file("webview"))
    npmInstallCommand.set("ci")
}

val buildWebview = tasks.register<NpmTask>("buildWebview") {
    group = "build"
    description = "Builds the reader webview (webview/dist)."
    dependsOn(tasks.named("npmInstall"))
    args.set(listOf("run", "build"))
    inputs.dir(file("webview/src"))
    inputs.file(file("webview/package.json"))
    inputs.file(file("webview/vite.config.ts"))
    inputs.file(file("webview/index.html"))
    outputs.dir(file("webview/dist"))
}

// The bundle goes to build/, never into src/: it is served from the plugin jar under /webview/.
val webviewResources = layout.buildDirectory.dir("webview-resources")
val bundleWebview = tasks.register<Copy>("bundleWebview") {
    group = "build"
    description = "Copies the built webview into the plugin's resources."
    dependsOn(buildWebview)
    from(file("webview/dist"))
    into(webviewResources.map { it.dir("webview") })
}

sourceSets {
    main {
        resources.srcDir(webviewResources)
    }
}

tasks.named<ProcessResources>("processResources") {
    dependsOn(bundleWebview)
}

val testWebview = tasks.register<NpmTask>("testWebview") {
    group = "verification"
    description = "Runs the webview Vitest suite."
    dependsOn(tasks.named("npmInstall"))
    args.set(listOf("run", "test"))
}

tasks.named("check") {
    dependsOn(testWebview)
}

// ---- Dependencies --------------------------------------------------------------------------
repositories {
    mavenCentral()
    intellijPlatform {
        defaultRepositories()
    }
}

dependencies {
    compileOnly(libs.gson) // provided by the IntelliJ Platform at runtime; not bundled
    testImplementation(libs.gson)
    testImplementation(libs.junit)
    testImplementation(libs.opentest4j)

    intellijPlatform {
        intellijIdea(providers.gradleProperty("platformVersion"))
        bundledPlugins(providers.gradleProperty("platformBundledPlugins").map { it.split(',') })
        plugins(providers.gradleProperty("platformPlugins").map { it.split(',') })
        bundledModules(providers.gradleProperty("platformBundledModules").map { it.split(',') })
        testFramework(TestFrameworkType.Platform)
    }
}

intellijPlatform {
    pluginConfiguration {
        name = providers.gradleProperty("pluginName")
        version = project.version.toString()

        // The plugin description is the <!-- Plugin description --> section of README.md.
        description = providers.fileContents(layout.projectDirectory.file("README.md")).asText.map {
            val start = "<!-- Plugin description -->"
            val end = "<!-- Plugin description end -->"
            with(it.lines()) {
                if (!containsAll(listOf(start, end))) {
                    throw GradleException("Plugin description section not found in README.md:\n$start ... $end")
                }
                subList(indexOf(start) + 1, indexOf(end)).joinToString("\n").let(::markdownToHTML)
            }
        }

        val changelog = project.changelog // local for configuration cache compatibility
        changeNotes = providers.gradleProperty("pluginVersion").map { pluginVersion ->
            with(changelog) {
                renderItem(
                    (getOrNull(pluginVersion) ?: getUnreleased())
                        .withHeader(false)
                        .withEmptySections(false),
                    Changelog.OutputType.HTML,
                )
            }
        }

        ideaVersion {
            sinceBuild = providers.gradleProperty("pluginSinceBuild")
        }
    }

    signing {
        certificateChain = providers.environmentVariable("CERTIFICATE_CHAIN")
        privateKey = providers.environmentVariable("PRIVATE_KEY")
        password = providers.environmentVariable("PRIVATE_KEY_PASSWORD")
    }

    publishing {
        // Local: JET_BRAINS_TOKEN. CI: the PUBLISH_TOKEN secret.
        token = providers.environmentVariable("JET_BRAINS_TOKEN")
            .orElse(providers.environmentVariable("PUBLISH_TOKEN"))
        // A pre-release label (1.2.0-beta.1) publishes to that channel; plain versions go to Stable.
        channels = providers.gradleProperty("pluginVersion")
            .map { listOf(it.substringAfter('-', "").substringBefore('.').ifEmpty { "default" }) }
    }

    pluginVerification {
        ides {
            // -PverifyIde=/Applications/PyCharm.app checks against an installed IDE.
            val localIde = providers.gradleProperty("verifyIde").orNull
            if (localIde != null) local(file(localIde)) else recommended()
        }
    }
}

changelog {
    groups.empty()
    repositoryUrl = providers.gradleProperty("pluginRepositoryUrl")
    versionPrefix = ""
}

kover {
    reports {
        total {
            xml {
                onCheck = true
            }
        }
    }
}

tasks {
    wrapper {
        gradleVersion = providers.gradleProperty("gradleVersion").get()
    }

    publishPlugin {
        dependsOn(verifyPluginProjectConfiguration)
    }

    // Version headings in CHANGELOG.md are written by hand; patching would add a duplicate.
    patchChangelog {
        onlyIf { System.getenv("CI") != null }
    }
}

// ---- Local auto-update channel -------------------------------------------------------------
// The IDE follows dist/updatePlugins.xml (Settings | Plugins | Manage Plugin Repositories).
// Run by .githooks/post-commit and post-merge with -PlocalChannel=true.
val pluginId = "io.github.mohitgoel188.epubstudio"

tasks.register("publishLocal") {
    description = "Copies the plugin zip into dist/ and writes dist/updatePlugins.xml for the IDE."
    val zip = tasks.buildPlugin.flatMap { it.archiveFile }
    val outDir = layout.projectDirectory.dir(providers.gradleProperty("localRepoDir").getOrElse("dist")).asFile
    val pluginVersion = project.version.toString()
    val sinceBuild = providers.gradleProperty("pluginSinceBuild").get()
    val id = pluginId // locals only: the configuration cache cannot serialize script objects
    inputs.file(zip)
    outputs.dir(outDir)
    doLast {
        outDir.mkdirs()
        outDir.listFiles { f -> f.name.endsWith(".zip") }?.forEach { it.delete() }
        val source = zip.get().asFile
        val target = source.copyTo(outDir.resolve(source.name), overwrite = true)
        outDir.resolve("updatePlugins.xml").writeText(
            """
            |<?xml version="1.0" encoding="UTF-8"?>
            |<plugins>
            |  <plugin id="$id" url="${target.toPath().toUri()}" version="$pluginVersion">
            |    <idea-version since-build="$sinceBuild"/>
            |    <name>EPUB Studio</name>
            |  </plugin>
            |</plugins>
            |""".trimMargin(),
        )
        println("published $pluginVersion -> ${outDir.resolve("updatePlugins.xml").toPath().toUri()}")
    }
}

// Dev only: ./gradlew runIde -PrunIdeArgs="<project dir> <file>" opens a project and a file.
tasks.named<org.jetbrains.intellij.platform.gradle.tasks.RunIdeTask>("runIde") {
    providers.gradleProperty("runIdeArgs").orNull?.let { argsLine -> args(argsLine.split(' ')) }
    jvmArgumentProviders += CommandLineArgumentProvider {
        listOf("-Djb.privacy.policy.text=<!--999.999-->", "-Djb.consents.confirmation.enabled=false")
    }
}
