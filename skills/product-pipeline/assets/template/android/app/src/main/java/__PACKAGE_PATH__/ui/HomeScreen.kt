package __PACKAGE__.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.PhotoCamera
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(state: UiState, actions: Actions) = Box(Modifier.fillMaxSize()) {
    val s = LocalStrings.current
    val items = state.items.orEmpty()
    val list = rememberLazyListState()
    var editing by remember { mutableStateOf<Item?>(null) }
    LaunchedEffect(state.fresh, state.working) { if (state.fresh != null || state.working) list.animateScrollToItem(0) }

    LazyColumn(Modifier.fillMaxSize(), list, PaddingValues(bottom = 150.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item("top") {
            Hero {
                Row(verticalAlignment = Alignment.Top) {
                    Text(
                        state.user?.name?.takeIf { it.isNotBlank() }?.let { s.hello.fill("name" to it.substringBefore(' ')) } ?: s.helloAll,
                        Modifier.weight(1f).padding(top = 6.dp), OnHero, style = MaterialTheme.typography.displaySmall,
                    )
                    FilledIconButton({ actions.open(Screen.ACCOUNT) }, Modifier.size(48.dp), colors = IconButtonDefaults.filledIconButtonColors(OnHero.copy(alpha = 0.2f), OnHero)) {
                        Icon(Icons.Rounded.Person, s.account)
                    }
                }
                val access = state.user?.access
                if (state.config.ai && access != null) Surface({ actions.open(Screen.PREMIUM) }, shape = CircleShape, color = OnHero.copy(alpha = 0.18f), contentColor = OnHero) {
                    Text(s.left.fill("n" to access.left), Modifier.padding(14.dp, 8.dp), style = MaterialTheme.typography.labelMedium)
                }
            }
        }
        if (state.working) item("working") { Working(Modifier.padding(horizontal = 16.dp).animateItem()) }
        if (state.items != null && items.isEmpty() && !state.working) item("empty") { Empty(Modifier.padding(16.dp).animateItem()) }
        items(items, { it.id }) { item ->
            ItemCard(item, item.id == state.fresh, { actions.toggle(item) }, { editing = item }, Modifier.padding(horizontal = 16.dp).animateItem())
        }
    }
    Composer(state, actions, Modifier.align(Alignment.BottomCenter))
    editing?.let { item ->
        ModalBottomSheet({ editing = null }, containerColor = LocalTokens.current.card) {
            ItemEditor(item, { actions.save(it); editing = null }, { actions.delete(item); editing = null })
        }
    }
}

@Composable
private fun ItemCard(item: Item, fresh: Boolean, toggle: () -> Unit, open: () -> Unit, modifier: Modifier) {
    val t = LocalTokens.current
    val haptic = LocalHapticFeedback.current
    val party = remember { Animatable(if (fresh) 0f else 1f) }
    LaunchedEffect(fresh) { if (fresh) party.animateTo(1f, tween(900, easing = FastOutSlowInEasing)) }
    val grow = remember { Animatable(if (fresh) 0.6f else 1f) }
    LaunchedEffect(fresh) { if (fresh) grow.animateTo(1f, spring(0.45f, 320f)) }
    val titleColor by animateColorAsState(if (item.done) t.muted else t.text)
    Surface(open, modifier.fillMaxWidth().graphicsLayer { scaleX = grow.value; scaleY = grow.value }, shape = MaterialTheme.shapes.large, color = t.card, contentColor = t.text, shadowElevation = 1.dp) {
        Row(Modifier.padding(14.dp), Arrangement.spacedBy(14.dp)) {
            // The emoji throws confetti when the entry has just been made.
            Surface({ haptic.performHapticFeedback(HapticFeedbackType.LongPress); toggle() }, shape = MaterialTheme.shapes.medium, color = t.card, modifier = Modifier.drawWithContent {
                drawContent()
                val p = party.value
                if (p < 1f) repeat(12) { i ->
                    val angle = i * PI / 6
                    val far = size.width * (0.4f + 0.9f * p)
                    drawCircle(listOf(t.primary, t.accent, t.heroBottom)[i % 3], 5.dp.toPx() * (1 - p), center + Offset((cos(angle) * far).toFloat(), (sin(angle) * far).toFloat()))
                }
            }) { Emoji(if (item.done) "✅" else item.emoji, 52) }
            Column(Modifier.weight(1f).heightIn(min = 52.dp), Arrangement.spacedBy(4.dp, Alignment.CenterVertically)) {
                Text(item.title, color = titleColor, style = MaterialTheme.typography.titleMedium, textDecoration = if (item.done) TextDecoration.LineThrough else null)
                if (item.note.isNotBlank()) Text(item.note, color = t.muted, style = MaterialTheme.typography.bodyMedium, maxLines = 4, overflow = TextOverflow.Ellipsis)
                if (item.tags.isNotEmpty()) Text(item.tags.joinToString("  ") { "#$it" }, color = t.primary, style = MaterialTheme.typography.labelMedium)
            }
        }
    }
}

@Composable
private fun Working(modifier: Modifier) {
    val pulse by rememberInfiniteTransition().animateFloat(0.85f, 1.12f, infiniteRepeatable(tween(600), RepeatMode.Reverse))
    Panel(modifier) {
        Row(Modifier, Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
            Emoji("✨", 52, Modifier.graphicsLayer { scaleX = pulse; scaleY = pulse })
            Column(Modifier.weight(1f), Arrangement.spacedBy(10.dp)) {
                Text(LocalStrings.current.thinking, style = MaterialTheme.typography.titleMedium)
                LinearProgressIndicator(Modifier.fillMaxWidth(), trackColor = LocalTokens.current.sunken)
            }
        }
    }
}

@Composable
private fun Empty(modifier: Modifier) = Column(modifier.fillMaxWidth().padding(vertical = 40.dp), Arrangement.spacedBy(12.dp), Alignment.CenterHorizontally) {
    Emoji("🌱", 104, color = LocalTokens.current.primarySoft)
    Text(LocalStrings.current.empty, style = MaterialTheme.typography.titleLarge)
    Text(LocalStrings.current.emptyText, Modifier.padding(horizontal = 24.dp), LocalTokens.current.muted, style = MaterialTheme.typography.bodyLarge, textAlign = TextAlign.Center)
}

/** Text, voice, camera, gallery: one bar at the thumb. */
@Composable
private fun Composer(state: UiState, actions: Actions, modifier: Modifier) {
    val s = LocalStrings.current
    val t = LocalTokens.current
    var text by rememberSaveable { mutableStateOf("") }
    LaunchedEffect(state.draft) { state.draft?.let { text = it; actions.draftTaken() } }
    val send = { if (text.isNotBlank() && !state.working) { actions.add(text.trim()); text = "" } }
    Surface(
        modifier.imePadding().navigationBarsPadding().padding(12.dp).fillMaxWidth(), MaterialTheme.shapes.large, t.card, t.text,
        shadowElevation = 14.dp, border = BorderStroke(1.dp, t.line),
    ) {
        Column(Modifier.padding(8.dp)) {
            Box(Modifier.fillMaxWidth().padding(14.dp, 12.dp)) {
                if (text.isEmpty()) Text(s.smartHint, color = t.muted, style = MaterialTheme.typography.bodyLarge)
                BasicTextField(
                    text, { text = it }, Modifier.fillMaxWidth(), textStyle = MaterialTheme.typography.bodyLarge.copy(color = t.text), cursorBrush = SolidColor(t.primary), maxLines = 5,
                    keyboardOptions = KeyboardOptions(KeyboardCapitalization.Sentences, imeAction = ImeAction.Send), keyboardActions = KeyboardActions(onSend = { send() }),
                )
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                @Composable
                fun tool(icon: ImageVector, label: String, click: () -> Unit) = IconButton(click, Modifier.size(48.dp), !state.working) { Icon(icon, label, tint = t.primary) }
                tool(Icons.Rounded.Mic, s.speak, actions::speak)
                if (state.config.ai) {
                    tool(Icons.Rounded.PhotoCamera, s.photo, actions::takePhoto)
                    tool(Icons.Rounded.Image, s.photo, actions::pickPhoto)
                }
                Spacer(Modifier.weight(1f))
                FilledIconButton(send, Modifier.size(48.dp), text.isNotBlank() && !state.working) { Icon(Icons.Rounded.ArrowUpward, s.add) }
            }
        }
    }
}

@Composable
fun ItemEditor(item: Item, save: (Item) -> Unit, delete: () -> Unit) = Column(
    Modifier.fillMaxWidth().background(LocalTokens.current.card).padding(20.dp).navigationBarsPadding().imePadding(), Arrangement.spacedBy(12.dp),
) {
    val s = LocalStrings.current
    var title by remember { mutableStateOf(item.title) }
    var note by remember { mutableStateOf(item.note) }
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Emoji(item.emoji, 60)
        Text(s.edit, style = MaterialTheme.typography.headlineMedium)
    }
    Field(title, { title = it }, s.title)
    Field(note, { note = it }, s.note, lines = 4)
    BigButton(s.save, enabled = title.isNotBlank()) { save(item.copy(title = title.trim(), note = note.trim())) }
    TextLink(s.delete, Modifier.align(Alignment.CenterHorizontally), MaterialTheme.colorScheme.error, delete)
}
