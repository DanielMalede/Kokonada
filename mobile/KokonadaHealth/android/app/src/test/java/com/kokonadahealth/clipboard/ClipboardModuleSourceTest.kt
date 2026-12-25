package com.kokonadahealth.clipboard

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** MB-787: the app writes plain text to the clipboard and never looks at what is on it. */
class ClipboardModuleSourceTest {
  private val main = File("src/main/java/com/kokonadahealth")
  private fun code(f: File) = f.readText().replace(Regex("""/\*[\s\S]*?\*/"""), "").replace(Regex("""//.*"""), "")

  @Test fun itWritesPlainText_andSaysWhetherAndroidShowsIt() {
    val src = code(File(main, "clipboard/ClipboardModule.kt"))
    assertTrue(src.contains("setPrimaryClip(ClipData.newPlainText("))
    assertTrue(Regex("""SDK_INT\s*>=\s*Build\.VERSION_CODES\.TIRAMISU\)\s*"shown"\s*else\s*"copied"""").containsMatchIn(src))
  }

  @Test fun nothingInTheApp_readsOrWatchesTheClipboard() {
    val reads = Regex("""primaryClip\b|getPrimaryClip|hasPrimaryClip|hasText\(|PrimaryClipChanged|primaryClipDescription|\.text\b.*[cC]lipboard""")
    val files = main.walkTopDown().filter { it.extension == "kt" }.toList()
    assertTrue(files.size > 20)
    assertEquals(emptyList<String>(), files.filter { reads.containsMatchIn(code(it)) }.map { it.name })
  }

  @Test fun thePackageServesIt() {
    val pkg = code(File(main, "background/KokonadaNativePackage.kt"))
    assertEquals(3, Regex("""ClipboardModule\.NAME|ClipboardModule\(reactContext\)""").findAll(pkg).count())
  }
}
