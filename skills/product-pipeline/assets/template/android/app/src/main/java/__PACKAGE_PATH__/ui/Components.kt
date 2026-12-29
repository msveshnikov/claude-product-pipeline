package __PACKAGE__.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** The coloured top of every screen: the gradient with two lights that slowly move. */
@Composable
fun Hero(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    val drift by rememberInfiniteTransition().animateFloat(0f, 1f, infiniteRepeatable(tween(9000, easing = LinearEasing), RepeatMode.Reverse))
    val light = LocalTokens.current.accent
    Column(
        modifier.fillMaxWidth().clip(RoundedCornerShape(bottomStart = 36.dp, bottomEnd = 36.dp)).background(heroBrush()).drawBehind {
            fun spot(x: Float, y: Float, r: Float, color: Color) =
                drawCircle(Brush.radialGradient(listOf(color, Color.Transparent), Offset(x, y), r), r, Offset(x, y))
            spot(size.width * (0.75f + 0.2f * drift), size.height * 0.1f, size.width * 0.5f, Color.White.copy(alpha = 0.16f))
            spot(size.width * (0.3f - 0.25f * drift), size.height, size.width * 0.45f, light.copy(alpha = 0.35f))
        }.statusBarsPadding().padding(horizontal = 24.dp, vertical = 22.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp), content = content,
    )
}

@Composable
fun TopLine(title: String, back: () -> Unit) = Row(Modifier.offset(x = (-12).dp), verticalAlignment = Alignment.CenterVertically) {
    IconButton(back) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, LocalStrings.current.home, tint = OnHero) }
    Text(title, color = OnHero, style = MaterialTheme.typography.headlineMedium)
}

@Composable
fun Panel(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) = Surface(
    modifier.fillMaxWidth(), MaterialTheme.shapes.large, LocalTokens.current.card, LocalTokens.current.text, shadowElevation = 1.dp,
) { Column(Modifier.padding(20.dp), Arrangement.spacedBy(12.dp), content = content) }

@Composable
fun BigButton(text: String, modifier: Modifier = Modifier, enabled: Boolean = true, onClick: () -> Unit) = Button(
    onClick, modifier.fillMaxWidth().heightIn(min = 56.dp), enabled, CircleShape,
) { Text(text, style = MaterialTheme.typography.labelLarge, textAlign = TextAlign.Center) }

@Composable
fun TextLink(text: String, modifier: Modifier = Modifier, color: Color = MaterialTheme.colorScheme.primary, onClick: () -> Unit) = TextButton(
    onClick, modifier.heightIn(min = 48.dp),
) { Text(text, color = color, style = MaterialTheme.typography.labelLarge, textAlign = TextAlign.Center) }

@Composable
fun Field(
    value: String, change: (String) -> Unit, label: String, modifier: Modifier = Modifier,
    keyboard: KeyboardType = KeyboardType.Text, lines: Int = 1, done: (() -> Unit)? = null,
) = OutlinedTextField(
    value, change, modifier.fillMaxWidth(), label = { Text(label) }, shape = MaterialTheme.shapes.medium, minLines = lines, singleLine = lines == 1,
    visualTransformation = if (keyboard == KeyboardType.Password) PasswordVisualTransformation() else VisualTransformation.None,
    keyboardOptions = KeyboardOptions(keyboardType = keyboard, imeAction = if (done != null) ImeAction.Done else if (lines == 1) ImeAction.Next else ImeAction.Default),
    keyboardActions = KeyboardActions(onDone = { done?.invoke() }),
    colors = OutlinedTextFieldDefaults.colors(unfocusedBorderColor = LocalTokens.current.line),
)

@Composable
fun Emoji(emoji: String, size: Int = 48, modifier: Modifier = Modifier, color: Color = LocalTokens.current.sunken) = Box(
    modifier.size(size.dp).clip(RoundedCornerShape((size / 3).dp)).background(color), Alignment.Center,
) { Text(emoji, fontSize = (size * 0.5).sp, lineHeight = (size * 0.6).sp) }
