package expo.modules.receiptocr

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Tahap 13C: membaca teks di foto struk dengan ML Kit (di HP, tanpa internet).
// Hasilnya daftar BARIS teks + posisinya di foto. Posisi dibutuhkan parser untuk menyatukan
// kolom nama (kiri) dan kolom harga (kanan) yang dibaca ML Kit sebagai blok terpisah.
class ReceiptOcrModule : Module() {
  override fun definition() = ModuleDefinition {
    // Nama yang dipakai di JS: requireNativeModule("ReceiptOcr").
    Name("ReceiptOcr")

    // uri = alamat file foto (file://...). Hasil ke JS: [{ text, corners: [x0,y0,...,x3,y3], left, top, width, height }]
    AsyncFunction("recognizeAsync") { uri: String, promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.reject("ERR_NO_CONTEXT", "The app isn't ready yet.", null)
        return@AsyncFunction
      }

      val image = try {
        InputImage.fromFilePath(context, Uri.parse(uri))
      } catch (e: Exception) {
        promise.reject("ERR_IMAGE", "Couldn't open the photo.", e)
        return@AsyncFunction
      }

      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      recognizer.process(image)
        .addOnSuccessListener { result ->
          val lines = mutableListOf<Map<String, Any?>>()
          for (block in result.textBlocks) {
            for (line in block.lines) {
              val box = line.boundingBox
              // Urutan sudut dari ML Kit: kiri-atas, kanan-atas, kanan-bawah, kiri-bawah.
              val corners = line.cornerPoints?.flatMap { listOf(it.x, it.y) }
              lines.add(
                mapOf(
                  "text" to line.text,
                  "corners" to corners,
                  "left" to (box?.left ?: 0),
                  "top" to (box?.top ?: 0),
                  "width" to (box?.width() ?: 0),
                  "height" to (box?.height() ?: 0),
                )
              )
            }
          }
          recognizer.close()
          promise.resolve(lines)
        }
        .addOnFailureListener { e ->
          recognizer.close()
          promise.reject("ERR_OCR", e.message ?: "Text recognition failed.", e)
        }
    }
  }
}
