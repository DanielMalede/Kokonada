package com.kokonadahealth.glass

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * MB-886: the glass's copy of the screen can hold health data, so it is our own window only, kept in memory, released once
 * read, and never written, encoded or logged. The Gradle unit-test working directory is the app module.
 */
class FrostModuleSourceTest {
  private val main = File("src/main/java/com/kokonadahealth")
  private fun code(f: File) = f.readText().replace(Regex("""/\*[\s\S]*?\*/"""), "").replace(Regex("""//.*"""), "")
  private val src by lazy { code(File(main, "glass/FrostModule.kt")) }

  // RA-A34: the window and its size are read on the main thread; PixelCopy.request waits for its readback on the thread that calls
  // it (API 26 to 33 copy in the call), so it is called on the module's own thread, never the main one.
  @Test fun itReadsOnTheMainThread_andCopiesOurOwnActivitysWindowOnItsOwnThread() {
    assertTrue(src.contains("ctx.currentActivity?.window"))
    val onMain = src.substringAfter("UiThreadUtil.runOnUiThread {").substringBefore("handler.post {")
    assertTrue(onMain.contains("peekDecorView()"))
    assertTrue("PixelCopy is not called on the main thread", !onMain.contains("PixelCopy.request"))
    assertTrue(Regex("""handler\.post \{[\s\S]*PixelCopy\.request\(window, Rect\(""").containsMatchIn(src))
    assertTrue(src.contains("}, handler)"))
  }

  // RA-A35: measureInWindow already counts from the window's corner; nothing adds the root's place again.
  @Test fun theBoxIsNotMovedByTheRootsPlace() {
    assertTrue(!src.contains("getLocationInWindow"))
    assertTrue(!src.contains("android.R.id.content"))
  }

  @Test fun theBitmapIsAlwaysReleased() {
    assertTrue(Regex("""finally \{\s*bitmap\.recycle\(\)""").containsMatchIn(src))
    assertEquals(2, Regex("""bitmap\.recycle\(\)""").findAll(src).count())
    assertTrue(src.contains("if (!handler.post {"))
  }

  @Test fun nothingIsWrittenEncodedOrKept() {
    for (b in listOf("java.io", "File", "Base64", "compress(", "MediaStore", "openFileOutput", "cacheDir", "Log.", "println(")) {
      assertTrue("FrostModule.kt contains '$b'", !src.contains(b))
    }
    assertTrue("no field may hold a picture", !Regex("""(private )?va[rl] \w+\s*(:\s*)?(Bitmap|IntArray)""").containsMatchIn(src.substringBefore("fun copyWindow")))
  }

  @Test fun thePackageServesIt() {
    val pkg = code(File(main, "background/KokonadaNativePackage.kt"))
    assertEquals(3, Regex("""FrostModule\.NAME|FrostModule\(reactContext\)""").findAll(pkg).count())
  }
}
