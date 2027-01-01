package expo.modules.quickaddwidget

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

// Antrean catatan dari popup, disimpan di SharedPreferences (mirip localStorage di browser)
// sebagai teks JSON: [{ "id": "...", "text": "kopi 25rb bca", "createdAt": 1767225600000 }]
//
// Sengaja TIDAK menulis ke SQLite: parser, kategori, dan cek saldo ada di TypeScript.
// @Synchronized (mirip lock di C#): popup dan JS bisa memanggil dari thread berbeda.
internal object QuickAddQueue {
  private const val FILE_NAME = "dompetku_quick_add"
  private const val KEY = "queue"

  private fun prefs(context: Context) =
    context.getSharedPreferences(FILE_NAME, Context.MODE_PRIVATE)

  private fun read(context: Context): List<JSONObject> {
    val array = JSONArray(prefs(context).getString(KEY, null) ?: "[]")
    return List(array.length()) { index -> array.getJSONObject(index) }
  }

  // commit() menunggu sampai benar-benar tertulis dan memberi tahu berhasil/tidak
  // (apply() lebih cepat tapi diam saja kalau gagal).
  private fun write(context: Context, items: List<JSONObject>): Boolean =
    prefs(context).edit().putString(KEY, JSONArray(items).toString()).commit()

  @Synchronized
  fun add(context: Context, text: String): Boolean {
    val item = JSONObject()
      .put("id", UUID.randomUUID().toString())
      .put("text", text)
      .put("createdAt", System.currentTimeMillis())
    return write(context, read(context) + item)
  }

  @Synchronized
  fun getAll(context: Context): List<Map<String, Any>> = read(context).map { item ->
    mapOf(
      "id" to item.getString("id"),
      "text" to item.getString("text"),
      // Double = tipe number di JavaScript.
      "createdAt" to item.getLong("createdAt").toDouble(),
    )
  }

  @Synchronized
  fun remove(context: Context, id: String): Boolean =
    write(context, read(context).filter { it.getString("id") != id })
}
