package com.kokonadahealth.mail

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** MB-804: the module opens the phone's inbox and hands the mail app nothing: no address, no text, no file. */
class MailModuleSourceTest {
  private val main = File("src/main/java/com/kokonadahealth")
  private fun code(f: File) = f.readText().replace(Regex("""/\*[\s\S]*?\*/"""), "").replace(Regex("""//.*"""), "")

  @Test fun itOpensTheInbox_andNothingGoesWithIt() {
    val src = code(File(main, "mail/MailModule.kt"))
    assertTrue(src.contains("Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_EMAIL)"))
    assertEquals(emptyList<String>(), listOf("putExtra", "setData", "Uri", "mailto", "ACTION_SEND", "getInstalled", "queryIntent").filter { src.contains(it) })
  }

  @Test fun thePackageServesIt() {
    val pkg = code(File(main, "background/KokonadaNativePackage.kt"))
    assertEquals(3, Regex("""MailModule\.NAME|MailModule\(reactContext\)""").findAll(pkg).count())
  }
}
