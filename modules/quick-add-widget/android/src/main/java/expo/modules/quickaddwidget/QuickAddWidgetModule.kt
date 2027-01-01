package expo.modules.quickaddwidget

import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Jembatan antrean ke JavaScript. Widget dan popup sendiri tidak butuh modul ini.
class QuickAddWidgetModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("QuickAddWidget")

    Function("getPending") {
      QuickAddQueue.getAll(context)
    }

    Function("remove") { id: String ->
      if (!QuickAddQueue.remove(context, id)) {
        throw CodedException("ERR_QUEUE_WRITE", "Couldn't update the quick add queue.", null)
      }
    }
  }
}
