package com.packwise.app.ui.theme

import android.app.Activity
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat

private val NiyamakColorScheme = lightColorScheme(
    primary = NavyPrimary,
    onPrimary = White,
    primaryContainer = NavyContainer,
    onPrimaryContainer = OnNavyContainer,
    secondary = Saffron,
    onSecondary = White,
    secondaryContainer = SaffronContainer,
    onSecondaryContainer = SaffronDark,
    tertiary = IndiaGreen,
    onTertiary = White,
    tertiaryContainer = IndiaGreenContainer,
    onTertiaryContainer = IndiaGreenDark,
    background = Background,
    onBackground = TextPrimary,
    surface = White,
    onSurface = TextPrimary,
    surfaceVariant = SurfaceVariant,
    onSurfaceVariant = TextSecondary,
    outline = Border,
    outlineVariant = BorderLight,
    error = StatusFail,
    onError = White,
    errorContainer = StatusFailBg,
    onErrorContainer = StatusFailText,
)

@Composable
fun NiyamakTheme(content: @Composable () -> Unit) {
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as Activity).window
            window.statusBarColor = NavyDark.toArgb()
            window.navigationBarColor = White.toArgb()
            WindowCompat.getInsetsController(window, view).apply {
                isAppearanceLightStatusBars = false   // white icons on dark header
                isAppearanceLightNavigationBars = true
            }
        }
    }

    MaterialTheme(
        colorScheme = NiyamakColorScheme,
        typography = NiyamakTypography,
        shapes = NiyamakShapes,
        content = content,
    )
}

@Composable
fun PackWiseTheme(content: @Composable () -> Unit) {
    NiyamakTheme(content = content)
}
