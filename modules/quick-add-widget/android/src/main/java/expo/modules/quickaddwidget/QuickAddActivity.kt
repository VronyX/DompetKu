package expo.modules.quickaddwidget

import android.app.Activity
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowInsets
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import android.widget.Toast

// Popup quick add. Activity = satu "layar" Android; yang ini latarnya transparan, jadi
// home screen tetap terlihat di belakangnya. Murni native (tanpa React), jadi tidak perlu
// menunggu JavaScript dimuat.
class QuickAddActivity : Activity() {
  private lateinit var input: EditText

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContentView(R.layout.quick_add_popup)

    val root = findViewById<View>(R.id.quick_add_root)
    input = findViewById(R.id.quick_add_input)

    keepAboveKeyboard(root)

    root.setOnClickListener { finish() } // ketuk di luar kartu = batal
    // Ketukan di kartu "ditelan" di sini supaya tidak tembus ke root dan menutup popup.
    findViewById<View>(R.id.quick_add_card).setOnClickListener { }
    findViewById<View>(R.id.quick_add_close).setOnClickListener { finish() }
    findViewById<View>(R.id.quick_add_save).setOnClickListener { save() }
    input.setOnEditorActionListener { _, actionId, _ ->
      // IME_NULL = tombol Enter di keyboard fisik.
      if (actionId == EditorInfo.IME_ACTION_SEND || actionId == EditorInfo.IME_NULL) {
        save()
        true
      } else {
        false
      }
    }
    input.requestFocus()
  }

  private fun save() {
    if (isFinishing) return // Save ditekan dua kali cepat: jangan tersimpan dobel
    val text = input.text.toString().trim()
    if (text.isEmpty()) return

    if (QuickAddQueue.add(applicationContext, text)) {
      Toast.makeText(applicationContext, R.string.quick_add_saved, Toast.LENGTH_LONG).show()
      finish()
    } else {
      // Popup tetap terbuka supaya teksnya tidak hilang.
      Toast.makeText(applicationContext, R.string.quick_add_failed, Toast.LENGTH_LONG).show()
    }
  }

  // Android baru menggambar aplikasi sampai ke balik keyboard (edge-to-edge) dan mengabaikan
  // adjustResize, jadi jaraknya kita atur sendiri. Di Android 10 ke bawah adjustResize masih cukup.
  private fun keepAboveKeyboard(root: View) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return
    window.setDecorFitsSystemWindows(false)
    root.setOnApplyWindowInsetsListener { view, insets ->
      val space = insets.getInsets(
        WindowInsets.Type.systemBars() or
          WindowInsets.Type.displayCutout() or
          WindowInsets.Type.ime(),
      )
      view.setPadding(space.left, space.top, space.right, space.bottom)
      WindowInsets.CONSUMED
    }
  }
}
