package com.dangme.keyboard;

import android.content.Context;
import android.content.SharedPreferences;

import java.io.File;

/** Shared preference keys and small helpers for the keyboard appearance settings. */
public final class KeyboardSettings {

    public static final String PREFS = "dangme_keyboard_settings";

    public static final String KEY_THEME = "theme";
    public static final String KEY_BG_MODE = "background_mode";
    public static final String KEY_BG_OPACITY = "background_opacity";
    public static final String KEY_CUSTOM_BG = "custom_bg";
    public static final String KEY_CUSTOM_KEY = "custom_key";
    public static final String KEY_CUSTOM_ACTION = "custom_action";
    public static final String KEY_CUSTOM_TEXT = "custom_text";
    public static final String KEY_CUSTOM_ACCENT = "custom_accent";

    public static final String THEME_SYSTEM = "system";
    public static final String THEME_LIGHT = "light";
    public static final String THEME_DARK = "dark";
    public static final String THEME_KENTE = "kente";
    public static final String THEME_OCEAN = "ocean";
    public static final String THEME_ROSE = "rose";
    public static final String THEME_CUSTOM = "custom";

    public static final String BG_THEME = "theme";
    public static final String BG_IMAGE = "image";
    public static final String BG_TRANSPARENT = "transparent";

    public static final String IMAGE_NAME = "keyboard_background.jpg";

    public static final String[] THEME_IDS = {
            THEME_SYSTEM, THEME_LIGHT, THEME_DARK, THEME_KENTE,
            THEME_OCEAN, THEME_ROSE, THEME_CUSTOM
    };

    public static final String[] THEME_LABELS = {
            "System (automatic)", "Light", "Dark", "Kente",
            "Ocean", "Rose", "Custom colours"
    };

    private KeyboardSettings() {
    }

    public static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static String themeId(Context context) {
        return prefs(context).getString(KEY_THEME, THEME_SYSTEM);
    }

    public static void setThemeId(Context context, String themeId) {
        prefs(context).edit().putString(KEY_THEME, themeId).apply();
    }

    public static String backgroundMode(Context context) {
        return prefs(context).getString(KEY_BG_MODE, BG_THEME);
    }

    public static void setBackgroundMode(Context context, String mode) {
        prefs(context).edit().putString(KEY_BG_MODE, mode).apply();
    }

    public static int backgroundOpacity(Context context) {
        return clamp(prefs(context).getInt(KEY_BG_OPACITY, 100), 0, 100);
    }

    public static void setBackgroundOpacity(Context context, int opacity) {
        prefs(context).edit().putInt(KEY_BG_OPACITY, clamp(opacity, 0, 100)).apply();
    }

    public static int customColor(Context context, String key, int fallback) {
        return prefs(context).getInt(key, fallback);
    }

    public static void setCustomColor(Context context, String key, int color) {
        prefs(context).edit().putInt(key, color).apply();
    }

    public static File imageFile(Context context) {
        return new File(context.getFilesDir(), IMAGE_NAME);
    }

    public static boolean hasImage(Context context) {
        File file = imageFile(context);
        return file.isFile() && file.length() > 0L;
    }

    public static void deleteImage(Context context) {
        File file = imageFile(context);
        if (file.exists()) {
            //noinspection ResultOfMethodCallIgnored
            file.delete();
        }
    }

    public static int clamp(int value, int min, int max) {
        if (value < min) return min;
        if (value > max) return max;
        return value;
    }
}
