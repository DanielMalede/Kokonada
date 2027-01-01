package com.kokonadahealth.share

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.provider.DocumentsContract
import android.system.ErrnoException
import android.system.Os
import android.system.OsConstants
import java.io.IOException

/** [SaveFolder] over the folder of the system's picker (ACTION_OPEN_DOCUMENT_TREE). */
internal class PickedFolder(context: Context, private val tree: Uri) : SaveFolder {
  private val resolver = context.contentResolver

  override fun hold() { runCatching { resolver.takePersistableUriPermission(tree, RIGHTS) } }

  override fun release() { runCatching { resolver.releasePersistableUriPermission(tree, RIGHTS) } }

  override fun list(): List<SaveFolder.Doc> {
    val children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree))
    val columns = arrayOf(DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME)
    val found = ArrayList<SaveFolder.Doc>()
    resolver.query(children, columns, null, null, null)?.use {
      while (it.moveToNext()) found += SaveFolder.Doc(it.getString(0), it.getString(1) ?: "")
    } ?: throw IOException("the folder does not answer")
    return found
  }

  override fun create(name: String, mime: String): String? {
    val folder = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree))
    return DocumentsContract.createDocument(resolver, folder, mime, name)?.let { DocumentsContract.getDocumentId(it) }
  }

  override fun write(id: String, bytes: ByteArray, needed: Long) {
    try {
      val opened = resolver.openFileDescriptor(uri(id), "w") ?: throw IOException("the file cannot be written")
      ParcelFileDescriptor.AutoCloseOutputStream(opened).use {
        if (freeAt(opened) < needed) throw SaveFolder.NoRoom()
        it.write(bytes)
      }
    } catch (e: IOException) {
      throw if (noRoom(e)) SaveFolder.NoRoom() else e
    }
  }

  override fun delete(id: String): Boolean = runCatching { DocumentsContract.deleteDocument(resolver, uri(id)) }.getOrDefault(false)

  override fun empty(id: String) { runCatching { resolver.openOutputStream(uri(id), "wt")?.close() } }

  private fun uri(id: String): Uri = DocumentsContract.buildDocumentUriUsingTree(tree, id)

  /** The room where the file lies. A folder that is not on a disk of this phone does not say, and then the write finds out. */
  private fun freeAt(opened: ParcelFileDescriptor): Long = try {
    Os.fstatvfs(opened.fileDescriptor).let { if (it.f_blocks > 0) it.f_bavail * it.f_frsize else Long.MAX_VALUE }
  } catch (e: ErrnoException) {
    Long.MAX_VALUE
  }

  companion object {
    private const val RIGHTS = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION

    fun saving(context: Context) = ExportSaving(context.noBackupFilesDir) { PickedFolder(context, Uri.parse(it)) }

    fun noRoom(e: Throwable): Boolean = generateSequence(e) { it.cause }.take(8)
      .any { it is SaveFolder.NoRoom || (it is ErrnoException && (it.errno == OsConstants.ENOSPC || it.errno == OsConstants.EDQUOT)) }
  }
}
