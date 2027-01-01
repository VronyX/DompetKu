package expo.modules.quickaddwidget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

// Widget di home screen. Yang menggambar widget adalah aplikasi launcher, bukan Dompetku:
// kita hanya mengirim "resep" tampilannya (RemoteViews) + apa yang terjadi saat diketuk.
class QuickAddWidgetProvider : AppWidgetProvider() {
  // Dipanggil Android saat widget dipasang, HP dinyalakan ulang, atau aplikasi diperbarui.
  override fun onUpdate(context: Context, manager: AppWidgetManager, widgetIds: IntArray) {
    val intent = Intent(context, QuickAddActivity::class.java)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    // PendingIntent = izin untuk launcher membuka popup kita nanti, atas nama Dompetku.
    val openPopup = PendingIntent.getActivity(
      context,
      0,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    val views = RemoteViews(context.packageName, R.layout.quick_add_widget)
    views.setOnClickPendingIntent(R.id.quick_add_widget_root, openPopup)
    manager.updateAppWidget(widgetIds, views)
  }
}
