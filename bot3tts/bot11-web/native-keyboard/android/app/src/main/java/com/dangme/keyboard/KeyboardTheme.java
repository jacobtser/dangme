package com.dangme.keyboard;

import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;

/** Resolved colours for the keyboard chrome and keys. */
public final class KeyboardTheme {

    public final String id;
    public final int background;
    public final int surface;
    public final int key;
    public final int actionKey;
    public final int text;
    public final int subtext;
    public final int accent;
    public final int border;
    public final int candidateBackground;
    public final int candidateText;
    public final int candidateMeaning;

    private KeyboardTheme(String id, int background, int surface, int key, int actionKey,
                          int text, int subtext, int accent, int border,
                          int candidateBackground, int candidateText, int candidateMeaning) {
        this.id = id;
        this.background = background;
        this.surface = surface;
        this.key = key;
        this.actionKey = actionKey;
        this.text = text;
        this.subtext = subtext;
        this.accent = accent;
        this.border = border;
        this.candidateBackground = candidateBackground;
        this.candidateText = candidateText;
        this.candidateMeaning = candidateMeaning;
    }

    public static final KeyboardTheme LIGHT = new KeyboardTheme(
            KeyboardSettings.THEME_LIGHT,
            0xFFF9F4EB, 0xFFFFFFFF, 0xFFFFFFFF, 0xFFF1E8D9,
            0xFF251D15, 0xFF6D5F4E, 0xFFB4612F, 0xFFD8C6AB,
            0xFFFFFFFF, 0xFF251D15, 0xFF8A7A64);

    public static final KeyboardTheme DARK = new KeyboardTheme(
            KeyboardSettings.THEME_DARK,
            0xFF13100B, 0xFF1C1710, 0xFF241D14, 0xFF33291E,
            0xFFF7F1E6, 0xFFB8A996, 0xFFE4B75A, 0xFF463A2C,
            0xFF1C1710, 0xFFF7F1E6, 0xFFA89984);

    public static final KeyboardTheme KENTE = new KeyboardTheme(
            KeyboardSettings.THEME_KENTE,
            0xFF1A120B, 0xFF241A10, 0xFF332416, 0xFF4F3419,
            0xFFFFF2D2, 0xFFD8BC8E, 0xFFF0B43C, 0xFF5E4326,
            0xFF241A10, 0xFFFFF2D2, 0xFFD8BC8E);

    public static final KeyboardTheme OCEAN = new KeyboardTheme(
            KeyboardSettings.THEME_OCEAN,
            0xFF0B202C, 0xFF113041, 0xFF173E52, 0xFF1F546C,
            0xFFEAF8FF, 0xFFA7C8D8, 0xFF53D3C6, 0xFF2B5B70,
            0xFF113041, 0xFFEAF8FF, 0xFFA7C8D8);

    public static final KeyboardTheme ROSE = new KeyboardTheme(
            KeyboardSettings.THEME_ROSE,
            0xFF2A1118, 0xFF3A1A23, 0xFF4A222D, 0xFF5E2F3B,
            0xFFFFF1F3, 0xFFE4B9C2, 0xFFFF8FA3, 0xFF6E3A46,
            0xFF3A1A23, 0xFFFFF1F3, 0xFFE4B9C2);

    public static KeyboardTheme load(Context context) {
        String id = KeyboardSettings.themeId(context);
        if (KeyboardSettings.THEME_CUSTOM.equals(id)) {
            return custom(context);
        }
        if (KeyboardSettings.THEME_LIGHT.equals(id)) {
            return LIGHT;
        }
        if (KeyboardSettings.THEME_DARK.equals(id)) {
            return DARK;
        }
        if (KeyboardSettings.THEME_KENTE.equals(id)) {
            return KENTE;
        }
        if (KeyboardSettings.THEME_OCEAN.equals(id)) {
            return OCEAN;
        }
        if (KeyboardSettings.THEME_ROSE.equals(id)) {
            return ROSE;
        }
        int nightMode = context.getResources().getConfiguration().uiMode
                & Configuration.UI_MODE_NIGHT_MASK;
        return nightMode == Configuration.UI_MODE_NIGHT_YES ? DARK : LIGHT;
    }

    public static KeyboardTheme custom(Context context) {
        int bg = KeyboardSettings.customColor(context, KeyboardSettings.KEY_CUSTOM_BG, LIGHT.background);
        int key = KeyboardSettings.customColor(context, KeyboardSettings.KEY_CUSTOM_KEY, LIGHT.key);
        int action = KeyboardSettings.customColor(context, KeyboardSettings.KEY_CUSTOM_ACTION, LIGHT.actionKey);
        int text = KeyboardSettings.customColor(context, KeyboardSettings.KEY_CUSTOM_TEXT, LIGHT.text);
        int accent = KeyboardSettings.customColor(context, KeyboardSettings.KEY_CUSTOM_ACCENT, LIGHT.accent);
        int surface = blend(bg, key, 0.30f);
        int subtext = blend(text, bg, 0.42f);
        int border = blend(bg, text, 0.22f);
        return new KeyboardTheme(
                KeyboardSettings.THEME_CUSTOM,
                bg, surface, key, action, text, subtext, accent, border,
                surface, text, subtext);
    }

    public Drawable keyDrawable(Context context, boolean action) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setShape(GradientDrawable.RECTANGLE);
        drawable.setColor(action ? actionKey : key);
        drawable.setCornerRadius(dp(context, 10));
        drawable.setStroke(Math.max(1, dp(context, 1)), border);
        return drawable;
    }

    public Drawable variationCellDrawable(Context context, boolean selected) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setShape(GradientDrawable.RECTANGLE);
        drawable.setColor(selected ? actionKey : key);
        drawable.setCornerRadius(dp(context, 9));
        drawable.setStroke(Math.max(1, dp(context, 1)), selected ? accent : border);
        return drawable;
    }

    public static int withAlpha(int color, int opacityPercent) {
        int alpha = Math.round(255f * clamp(opacityPercent, 0, 100) / 100f);
        return Color.argb(alpha, Color.red(color), Color.green(color), Color.blue(color));
    }

    public static int blend(int from, int to, float amount) {
        float t = Math.max(0f, Math.min(1f, amount));
        int r = Math.round(Color.red(from) + (Color.red(to) - Color.red(from)) * t);
        int g = Math.round(Color.green(from) + (Color.green(to) - Color.green(from)) * t);
        int b = Math.round(Color.blue(from) + (Color.blue(to) - Color.blue(from)) * t);
        return Color.rgb(r, g, b);
    }

    public static String labelForId(String id) {
        for (int i = 0; i < KeyboardSettings.THEME_IDS.length; i++) {
            if (KeyboardSettings.THEME_IDS[i].equals(id)) {
                return KeyboardSettings.THEME_LABELS[i];
            }
        }
        return KeyboardSettings.THEME_LABELS[0];
    }

    private static int clamp(int value, int min, int max) {
        if (value < min) return min;
        if (value > max) return max;
        return value;
    }

    private static int dp(Context context, int value) {
        return Math.round(value * context.getResources().getDisplayMetrics().density);
    }
}
