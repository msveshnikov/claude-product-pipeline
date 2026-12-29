import __PACKAGE__.ui.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.ImageComposeScene
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toComposeImageBitmap
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.platform.Font
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import org.jetbrains.skia.EncodedImageFormat
import java.io.File
import org.jetbrains.skia.Image as SkiaImage

@OptIn(ExperimentalTextApi::class)
private fun family(name: String, vararg weights: Int) = FontFamily(weights.map {
    Font(File("../app/src/main/res/font/$name.ttf"), FontWeight(it), variationSettings = FontVariation.Settings(FontVariation.weight(it)))
})

// What the pictures show: believable content of one person, in every language of the app.
private val SAMPLES = mapOf(
    "en" to listOf(
        Item("1", "Dentist, Friday 15:00", "Bring the X-ray. Ask about the lower left tooth.", "🦷", listOf("health")),
        Item("2", "Birthday gift for Mum", "Ceramic mug set, she liked the blue one.", "🎁", listOf("family", "ideas")),
        Item("3", "Receipt: hardware store", "Paint, two brushes, tape. 42.80 in total.", "🧾", listOf("home", "money")),
        Item("4", "Book: Thinking in Systems", "Recommended by Mark.", "📚", listOf("reading"), done = true),
        Item("5", "Lemon pasta", "Garlic, zest of one lemon, a spoon of cream at the end.", "🍋", listOf("recipes")),
    ),
    "es" to listOf(
        Item("1", "Dentista, viernes 15:00", "Llevar la radiografía. Preguntar por la muela de abajo.", "🦷", listOf("salud")),
        Item("2", "Regalo de cumpleaños para mamá", "Juego de tazas de cerámica, le gustó la azul.", "🎁", listOf("familia", "ideas")),
        Item("3", "Recibo: ferretería", "Pintura, dos brochas, cinta. 42,80 en total.", "🧾", listOf("casa", "dinero")),
        Item("4", "Libro: Pensar en sistemas", "Lo recomienda Marcos.", "📚", listOf("lectura"), done = true),
    ),
    "ru" to listOf(
        Item("1", "Стоматолог, пятница 15:00", "Взять снимок. Спросить про нижний левый зуб.", "🦷", listOf("здоровье")),
        Item("2", "Подарок маме на день рождения", "Набор керамических кружек, ей понравилась синяя.", "🎁", listOf("семья", "идеи")),
        Item("3", "Чек: строительный магазин", "Краска, две кисти, скотч. Всего 42,80.", "🧾", listOf("дом", "деньги")),
        Item("4", "Книга «Азбука системного мышления»", "Посоветовал Марк.", "📚", listOf("чтение"), done = true),
    ),
)

fun main(args: Array<String>) {
    val out = File(args[0]).apply { mkdirs() }
    val only = args.drop(1)
    val fonts = Fonts(family("unbounded", 600, 700), family("onest", 400, 600, 700))
    val logo = SkiaImage.makeFromEncoded(File("../app/src/main/res/drawable-nodpi/logo.png").readBytes()).toComposeImageBitmap()

    fun state(language: String = "en", access: Access = Access("trial", 27, 30, 5)) = UiState(
        language, signedIn = true, config = Config("id", ai = true, mail = true, fullLimit = 30, freeLimit = 3),
        user = User("u", "anna@example.com", if (language == "ru") "Анна" else "Anna", access), items = SAMPLES.getValue(language),
        offers = listOf(Offer("monthly", "$4.99"), Offer("yearly", "$39.99", "$3.33")),
    )

    // "until": how long the scene lives before the picture, so animations have finished (or are in the middle of it).
    fun shot(name: String, language: String = "en", dark: Boolean = false, height: Int = 1920, until: Int = 2500, content: @Composable () -> Unit) {
        if (only.isNotEmpty() && name !in only) return
        val scene = ImageComposeScene(1080, height, Density(2.6f)) { AppTheme(language, fonts, dark) { Surface(Modifier.fillMaxSize()) { content() } } }
        for (ms in 0 until until step 20) scene.render(ms * 1_000_000L).close() // Frames live in native memory
        scene.render(until * 1_000_000L).use { File(out, "$name.png").writeBytes(it.encodeToData(EncodedImageFormat.PNG)!!.bytes) }
        scene.close()
        println("written $name.png")
    }

    @Composable
    fun app(state: UiState) = ProductApp(state, object : Actions {}) { Image(logo, null, it) }

    for (language in LANGUAGES.keys) {
        val suffix = if (language == "en") "" else "-$language"
        shot("home$suffix", language) { app(state(language)) }
        shot("premium$suffix", language) { app(state(language).copy(screen = Screen.PREMIUM)) }
        shot("account$suffix", language, height = 2600) { app(state(language).copy(screen = Screen.ACCOUNT)) }
        shot("auth$suffix", language, height = 2200) { app(state(language).copy(signedIn = false)) }
        shot("dark$suffix", language, dark = true) { app(state(language)) }
        shot("working$suffix", language) { app(state(language).copy(working = true)) }
        shot("editor$suffix", language) {
            Box(Modifier.fillMaxSize()) {
                app(state(language))
                Box(Modifier.fillMaxSize().background(Color(0x66000000)))
                Box(Modifier.align(Alignment.BottomCenter).clip(RoundedCornerShape(28.dp, 28.dp))) { ItemEditor(SAMPLES.getValue(language)[0], {}, {}) }
            }
        }
    }
    shot("fresh", until = 260) { app(state().copy(fresh = "1")) }
    shot("empty") { app(state().copy(items = emptyList())) }
    shot("message") { app(state().copy(message = Strings("en").errFreeLimit.fill("full" to 30))) }
}
