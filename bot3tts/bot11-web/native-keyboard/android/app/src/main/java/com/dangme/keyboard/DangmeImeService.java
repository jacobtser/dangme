package com.dangme.keyboard;

import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.inputmethodservice.InputMethodService;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.LayoutInflater;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputConnection;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

public class DangmeImeService extends InputMethodService {

    static class Entry {
        String d; String e; String t; String dl; String el;
        Entry(String d, String e, String t) {
            this.d = d; this.e = e; this.t = t == null ? "w" : t;
            this.dl = d.toLowerCase(Locale.ROOT);
            this.el = e.toLowerCase(Locale.ROOT);
        }
    }

    static class Match {
        Entry e; boolean mainIsDangme; int score;
        Match(Entry e, boolean mainIsDangme, int score) { this.e = e; this.mainIsDangme = mainIsDangme; this.score = score; }
    }

    private final List<Entry> entries = new ArrayList<>();
    private volatile boolean entriesReady = false;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private LinearLayout candidatesContainer;
    private TextView currentMeaningView;
    private TextView suggestionsLabel;
    private LinearLayout keysContainer;
    private LinearLayout bottomRowContainer;
    private LinearLayout keyboardBody;
    private ScrollView keysScroll;
    private View suggestionsPanel;
    private FrameLayout inputRoot;
    private LinearLayout variationOverlay;

    private KeyboardTheme theme;
    private SharedPreferences appearancePrefs;
    private SharedPreferences.OnSharedPreferenceChangeListener appearanceListener;
    private boolean appearanceListenerRegistered = false;
    private Bitmap backgroundBitmap;
    private long backgroundStamp = -1L;
    private int maxKeysHeightPx = 0;

    private final StringBuilder composing = new StringBuilder();
    private boolean shift = false;
    private boolean caps = false;
    private boolean numericInput = false;
    private boolean decimalInput = false;
    private int editorAction = EditorInfo.IME_ACTION_NONE;
    private String returnKeyLabel = "↵";

    private static final int PAGE_LETTERS = 0;
    private static final int PAGE_SYMBOLS = 1;
    private static final int PAGE_EMOJI = 2;
    private int page = PAGE_LETTERS;
    private int emojiCategory = 0;

    private static final String[] ROW1 = {"q","w","e","r","t","y","u","i","o","p"};
    private static final String[] ROW2 = {"a","s","d","f","g","h","j","k","l"};
    private static final String[] ROW3 = {"z","x","c","v","b","n","m"};
    // Only the two Dangme special vowels. ŋ is intentionally not on the keyboard.
    private static final String[] SPECIAL_ROW = {"ɛ","ɔ"};

    private static final String[] NUMBER_ROW = {"1","2","3","4","5","6","7","8","9","0"};
    private static final String[] SYMBOL_ROW = {"@","#","~","%","&","*","-","+","(",")"};
    private static final String[] PUNCTUATION_ROW = {"?","!","'","\"",":",";","/","\\","_","="};
    // Standard Unicode currency symbols: Ghana cedi, Nigeria naira, CFA franc, rand, dollar, euro, pound, cent.
    private static final String[] CURRENCY_ROW = {"₵","₦","₣","R","$","€","£","¢"};

    // Index 0 is dynamic recents; the remaining indices map to EMOJI_CATEGORIES.
    private static final String[] EMOJI_CATEGORY_LABELS = {"🕘","😀","👤","🐻","🍎","🚗","⚽","💡","🏳️"};
    private static final String[][] EMOJI_CATEGORIES = {
            {"😀","😃","😄","😁","😆","😅","🤣","😂","🙂","🙃","😉","😊","😇","🥰","😍","🤩","😘","😗","😚","😙","😋","😛","😜","🤪","😝","🤗","🤭","🤫","🤔","🤨","😐","😑","😶","🙄","😏","😒","😞","😔","😟","😕","🙁","😣","😖","😫","😩","🥺","😢","😭","😤","😠","😡","🤬","🤯","😳","🥵","🥶","😱","😨","😰","😥","😓","😬","🧐","🤓","😎","🥳","😴","🤤","😪","😵","🤕","🤢","🤮","🤧","🥴","🤠","🤡"},
            {"👋","🤚","🖐","✋","🖖","👌","🤞","🤟","🤘","🤙","👈","👉","👆","👇","☝","👍","👎","✊","👊","🤛","🤜","👏","🙌","👐","🤲","🤝","🙏","💪","🦾","✍","💅","👀","👁","👂","👃","👄","👅","💋","💌","💕","💞","💓","💗","💖","💝","💘","💚","💙","💜","🖤","🤍","💔","❣","💥","💫","💦","💨","🎉","🎊","👨‍👩‍👧‍👦","👩‍👩‍👦","👨‍👨‍👧","👩‍👩‍👧‍👦","👨‍👨‍👦‍👦","👩‍❤️‍💋‍👨","👨‍❤️‍💋‍👨","👩‍❤️‍👨","👨‍❤️‍👨","💑","💏","👪"},
            {"🐶","🐱","🐭","🐹","🐰","🦊","🐻","🐼","🐨","🐯","🦁","🐮","🐷","🐸","🐵","🐔","🐧","🦆","🦅","🦉","🦇","🐺","🐗","🐴","🦄","🐝","🐛","🐜","🐞","🐢","🐙","🐠","🐟","🐬","🐳","🐋","🦈","🐊","🐆","🐘","🦏","🐫","🦒","🐎","🐖","🐑","🐐","🐓","🐕","🐈","🐁","🐀","🐃","🐂","🐄","🐅","🦌","🐇","🦔","🌱","🌿","🍀","🌳","🌲","🌴","🌵","🌷","🌸","🌺","🌻","🌹","🌼","🌾","🍁","🍂","🍃"},
            {"🍎","🍐","🍊","🍋","🍌","🍉","🍇","🍓","🫐","🍈","🍒","🍑","🥭","🍍","🥥","🥝","🍅","🥑","🍆","🥕","🌽","🥒","🧄","🧅","🥔","🍞","🧀","🥩","🍗","🍖","🍔","🌭","🍕","🥪","🌮","🌯","🥙","🍜","🍲","🍛","🍣","🍱","🍚","🍝","🍤","🍥","🍢","🍡","🍦","🍰","🧁","🍪","🍫","☕","🍵","🧋","🍺","🍻","🥂","🍷","🥃","🥤"},
            {"🚗","🚕","🚙","🚌","🚑","🚒","🚓","🚲","🛵","🏍","🚀","✈","🛫","🛬","🚢","⛵","🏝","🏖","🏔","⛰","🌋","🗻","🏙","🏘","🏠","🏡","🏢","🏥","🏦","🏫","🏰","⛪","🕌","🛕","⛩","🎡","🎢","🎪","🎭","🗺","🧭"},
            {"⚽","🏀","🏈","⚾","🎾","🏐","🏓","🏸","🥊","🥋","⛳","🎯","🎮","🎲","🎨","🎬","🎤","🎧","🎼","🎹","🥁","🎸","🎺","🎻","🧩","🧠","💡","🔮","🎁","🎈","🎊"},
            {"💻","🖥","📱","⌨","🖨","💾","💿","📀","📷","📸","🎥","📺","📻","⏰","⏳","⌛","🔋","🔌","🔦","🕯","🔑","🔒","🔓","🔨","🔧","⚙","🛠","🧰","📚","📖","📝","✏","🖊","📌","📎","📁","📂","✂","📅","📈","📉","💰","💳","💎","⚖","🚩","🏳","🏴","🏁"},
            {"🇬🇭","🇳🇬","🇺🇸","🇬🇧","🇫🇷","🇩🇪","🇨🇳","🇯🇵","🇰🇷","🇮🇳","🇧🇷","🇿🇦","🇰🇪","🇪🇬","🇲🇦","🇩🇿","🇪🇹","🇨🇮","🇸🇳","🇨🇲","🇺🇬","🇹🇿","🇿🇲","🇿🇼","🇦🇴","🇬🇲","🇸🇱","🇱🇷","🇷🇼","🇧🇯","🇹🇬"}
    };

    // Variations/intonations for all 7 Dangme vowels (each vowel keeps its own forms)
    private static final String[] V_A = {"a","à","á","ã","ã̀","ã́","ā","ã̄"};
    private static final String[] V_A_SHIFT = {"A","À","Á","Ã","Ã̀","Ã́","Ā","Ã̄"};
    private static final String[] V_E = {"e","è","é","ē"};
    private static final String[] V_E_SHIFT = {"E","È","É","Ē"};
    private static final String[] V_EPSILON = {"ɛ","ɛ̀","ɛ́","ɛ̃","ɛ̃̀","ɛ̃́","ɛ̄","ɛ̃̄"};
    private static final String[] V_EPSILON_SHIFT = {"Ɛ","Ɛ̀","Ɛ́","Ɛ̃","Ɛ̃̀","Ɛ̃́","Ɛ̄","Ɛ̃̄"};
    private static final String[] V_I = {"i","ì","í","ĩ","ĩ̀","ĩ́","ī","ĩ̄"};
    private static final String[] V_I_SHIFT = {"I","Ì","Í","Ĩ","Ĩ̀","Ĩ́","Ī","Ĩ̄"};
    private static final String[] V_O = {"o","ò","ó","ō"};
    private static final String[] V_O_SHIFT = {"O","Ò","Ó","Ō"};
    private static final String[] V_OPEN_O = {"ɔ","ɔ̀","ɔ́","ɔ̃","ɔ̃̀","ɔ̃́","ɔ̄","ɔ̃̄"};
    private static final String[] V_OPEN_O_SHIFT = {"Ɔ","Ɔ̀","Ɔ́","Ɔ̃","Ɔ̃̀","Ɔ̃́","Ɔ̄","Ɔ̃̄"};
    private static final String[] V_U = {"u","ù","ú","ũ","ũ̀","ṹ","ū","ũ̄"};
    private static final String[] V_U_SHIFT = {"U","Ù","Ú","Ũ","Ũ̀","Ṹ","Ū","Ũ̄"};

    private static final String[][] VOWEL_SETS = {
            V_A, V_E, V_EPSILON, V_I, V_O, V_OPEN_O, V_U
    };
    private static final String[][] VOWEL_SETS_SHIFT = {
            V_A_SHIFT, V_E_SHIFT, V_EPSILON_SHIFT, V_I_SHIFT, V_O_SHIFT, V_OPEN_O_SHIFT, V_U_SHIFT
    };

    private int searchGeneration = 0;
    private Runnable pendingSuggestionSearch = null;

    private static final String EMOJI_PREFS = "dangme_keyboard_emoji";
    private static final String EMOJI_RECENTS_KEY = "recent_emoji";
    private static final int MAX_RECENT_EMOJI = 24;
    private final List<String> recentEmojis = new ArrayList<>();

    @Override
    public View onCreateInputView() {
        View root = getLayoutInflater().inflate(R.layout.keyboard_view, null);
        inputRoot = root.findViewById(R.id.keyboard_root);
        keyboardBody = root.findViewById(R.id.keyboard_body);
        candidatesContainer = root.findViewById(R.id.candidates_container);
        currentMeaningView = root.findViewById(R.id.current_meaning);
        suggestionsLabel = root.findViewById(R.id.suggestions_label);
        suggestionsPanel = root.findViewById(R.id.suggestions_panel);
        keysContainer = root.findViewById(R.id.keys_container);
        bottomRowContainer = root.findViewById(R.id.bottom_row_container);
        keysScroll = root.findViewById(R.id.keys_scroll);
        variationOverlay = root.findViewById(R.id.variation_overlay);
        if (variationOverlay != null) {
            variationOverlay.setVisibility(View.GONE);
            variationOverlay.setClickable(false);
            variationOverlay.setFocusable(false);
        }
        applyWindowTransparency();
        constrainKeysHeight();
        loadRecentEmojis();
        if (suggestionsPanel != null) suggestionsPanel.setVisibility(View.VISIBLE);
        page = PAGE_LETTERS;
        registerAppearanceListener();
        reloadAppearance();
        buildKeys();
        renderCandidates(Collections.<Match>emptyList(), "");
        if (!entriesReady) loadEntriesAsync();
        return root;
    }

    @Override
    public void onStartInput(EditorInfo attribute, boolean restarting) {
        super.onStartInput(attribute, restarting);
        applyEditorInfo(attribute);
        composing.setLength(0);
    }

    @Override
    public void onStartInputView(EditorInfo info, boolean restarting) {
        super.onStartInputView(info, restarting);
        applyEditorInfo(info);
        reloadAppearance();
        page = numericInput ? PAGE_SYMBOLS : PAGE_LETTERS;
        buildKeys();
    }

    private void applyEditorInfo(EditorInfo info) {
        if (info == null) return;
        int inputClass = info.inputType & InputType.TYPE_MASK_CLASS;
        numericInput = inputClass == InputType.TYPE_CLASS_NUMBER
                || inputClass == InputType.TYPE_CLASS_PHONE
                || inputClass == InputType.TYPE_CLASS_DATETIME;
        decimalInput = (info.inputType & InputType.TYPE_NUMBER_FLAG_DECIMAL) != 0;
        int action = info.imeOptions & EditorInfo.IME_MASK_ACTION;
        editorAction = (action == EditorInfo.IME_ACTION_NONE || action == EditorInfo.IME_ACTION_UNSPECIFIED)
                ? EditorInfo.IME_ACTION_NONE : action;
        returnKeyLabel = makeReturnKeyLabel(info, editorAction);
    }

    private String makeReturnKeyLabel(EditorInfo info, int action) {
        if (!TextUtils.isEmpty(info.actionLabel) && info.actionLabel.length() <= 12) {
            return info.actionLabel.toString();
        }
        if ((info.imeOptions & EditorInfo.IME_FLAG_NO_ENTER_ACTION) != 0) return "↵";
        if (action == EditorInfo.IME_ACTION_SEARCH) return "Search";
        if (action == EditorInfo.IME_ACTION_SEND) return "Send";
        if (action == EditorInfo.IME_ACTION_GO) return "Go";
        if (action == EditorInfo.IME_ACTION_NEXT) return "Next";
        if (action == EditorInfo.IME_ACTION_PREVIOUS) return "Prev";
        if (action == EditorInfo.IME_ACTION_DONE) return "Done";
        return "↵";
    }

    private void constrainKeysHeight() {
        if (keysScroll == null) return;
        int screenDp = Math.round(getResources().getDisplayMetrics().heightPixels
                / getResources().getDisplayMetrics().density);
        int maxDp = Math.max(190, Math.min(270, Math.round(screenDp * 0.42f)));
        maxKeysHeightPx = dp(maxDp);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, maxKeysHeightPx);
        lp.topMargin = dp(2);
        lp.bottomMargin = dp(2);
        keysScroll.setLayoutParams(lp);
    }

    /**
     * Shrink the scrolling key area to its real content. The previous fixed
     * 260dp height left a blank band under the two Dangme vowels.
     */
    private void fitKeysHeight() {
        if (keysScroll == null || keysContainer == null || maxKeysHeightPx <= 0) return;
        keysScroll.post(new Runnable() {
            @Override public void run() {
                int width = keysScroll.getWidth() - keysScroll.getPaddingLeft()
                        - keysScroll.getPaddingRight();
                if (width <= 0) {
                    width = getResources().getDisplayMetrics().widthPixels - dp(12);
                }
                keysContainer.measure(
                        View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY),
                        View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED));
                int contentHeight = keysContainer.getMeasuredHeight();
                int target = Math.min(maxKeysHeightPx, Math.max(dp(120), contentHeight));
                ViewGroup.LayoutParams lp = keysScroll.getLayoutParams();
                if (lp.height != target) {
                    lp.height = target;
                    keysScroll.setLayoutParams(lp);
                }
            }
        });
    }

    private void applyWindowTransparency() {
        try {
            if (getWindow() != null && getWindow().getWindow() != null) {
                Window window = getWindow().getWindow();
                window.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
                window.clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
                window.setDimAmount(0f);
            }
        } catch (Exception ignored) {
        }
    }

    private void registerAppearanceListener() {
        if (appearancePrefs == null) appearancePrefs = KeyboardSettings.prefs(this);
        if (appearanceListenerRegistered) return;
        appearanceListener = new SharedPreferences.OnSharedPreferenceChangeListener() {
            @Override public void onSharedPreferenceChanged(SharedPreferences prefs, String key) {
                mainHandler.post(new Runnable() {
                    @Override public void run() {
                        reloadAppearance();
                        buildKeys();
                    }
                });
            }
        };
        appearancePrefs.registerOnSharedPreferenceChangeListener(appearanceListener);
        appearanceListenerRegistered = true;
    }

    private void unregisterAppearanceListener() {
        if (appearancePrefs != null && appearanceListener != null && appearanceListenerRegistered) {
            appearancePrefs.unregisterOnSharedPreferenceChangeListener(appearanceListener);
        }
        appearanceListenerRegistered = false;
    }

    private void reloadAppearance() {
        theme = KeyboardTheme.load(this);
        loadBackgroundBitmap();
        applyChromeTheme();
    }

    private void loadBackgroundBitmap() {
        File file = KeyboardSettings.imageFile(this);
        String mode = KeyboardSettings.backgroundMode(this);
        if (!KeyboardSettings.BG_IMAGE.equals(mode) || !file.isFile() || file.length() <= 0L) {
            if (backgroundBitmap != null && !backgroundBitmap.isRecycled()) backgroundBitmap.recycle();
            backgroundBitmap = null;
            backgroundStamp = -1L;
            return;
        }
        long stamp = file.lastModified() ^ file.length();
        if (backgroundBitmap != null && !backgroundBitmap.isRecycled() && stamp == backgroundStamp) {
            return;
        }
        if (backgroundBitmap != null && !backgroundBitmap.isRecycled()) backgroundBitmap.recycle();
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(file.getAbsolutePath(), bounds);
        int largest = Math.max(bounds.outWidth, bounds.outHeight);
        int max = Math.min(2048, Math.max(1280, getResources().getDisplayMetrics().widthPixels));
        int sample = 1;
        while (largest > 0 && largest / sample > max) sample *= 2;
        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inSampleSize = sample;
        backgroundBitmap = BitmapFactory.decodeFile(file.getAbsolutePath(), options);
        backgroundStamp = backgroundBitmap == null ? -1L : stamp;
    }

    private Drawable buildKeyboardBackground() {
        String mode = KeyboardSettings.backgroundMode(this);
        int opacity = KeyboardSettings.backgroundOpacity(this);
        if (KeyboardSettings.BG_TRANSPARENT.equals(mode)) {
            return new ColorDrawable(Color.TRANSPARENT);
        }
        if (KeyboardSettings.BG_IMAGE.equals(mode) && backgroundBitmap != null
                && !backgroundBitmap.isRecycled()) {
            BitmapDrawable drawable = new BitmapDrawable(getResources(), backgroundBitmap);
            drawable.setGravity(Gravity.FILL);
            drawable.setAlpha(Math.round(255f * opacity / 100f));
            return drawable;
        }
        return new ColorDrawable(KeyboardTheme.withAlpha(
                theme == null ? Color.TRANSPARENT : theme.background, opacity));
    }

    private void applyChromeTheme() {
        if (theme == null) theme = KeyboardTheme.load(this);
        if (inputRoot != null) inputRoot.setBackground(buildKeyboardBackground());
        if (keyboardBody != null) keyboardBody.setBackgroundColor(Color.TRANSPARENT);
        if (bottomRowContainer != null) bottomRowContainer.setBackgroundColor(Color.TRANSPARENT);
        if (suggestionsPanel != null) {
            suggestionsPanel.setBackgroundColor(KeyboardTheme.withAlpha(theme.surface, 238));
        }
        if (suggestionsLabel != null) suggestionsLabel.setTextColor(theme.subtext);
        if (currentMeaningView != null) currentMeaningView.setTextColor(theme.candidateMeaning);
    }

    private void openAppearanceSettings() {
        try {
            Intent intent = new Intent(this, SettingsActivity.class);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception ex) {
            android.widget.Toast.makeText(this, "Could not open keyboard settings.",
                    android.widget.Toast.LENGTH_SHORT).show();
        }
    }

    private void loadRecentEmojis() {
        recentEmojis.clear();
        String saved = getSharedPreferences(EMOJI_PREFS, MODE_PRIVATE)
                .getString(EMOJI_RECENTS_KEY, "");
        if (!TextUtils.isEmpty(saved)) {
            String[] parts = saved.split("\u0001");
            for (String part : parts) {
                if (!TextUtils.isEmpty(part) && !recentEmojis.contains(part)) recentEmojis.add(part);
                if (recentEmojis.size() >= MAX_RECENT_EMOJI) break;
            }
        }
    }

    private void recordEmoji(String emoji) {
        if (TextUtils.isEmpty(emoji)) return;
        recentEmojis.remove(emoji);
        recentEmojis.add(0, emoji);
        while (recentEmojis.size() > MAX_RECENT_EMOJI) {
            recentEmojis.remove(recentEmojis.size() - 1);
        }
        getSharedPreferences(EMOJI_PREFS, MODE_PRIVATE).edit()
                .putString(EMOJI_RECENTS_KEY, TextUtils.join("\u0001", recentEmojis)).apply();
        if (emojiCategory == 0 && page == PAGE_EMOJI) {
            mainHandler.post(new Runnable() {
                @Override public void run() { buildKeys(); }
            });
        }
    }

    private String[] emojiForCategory(int category) {
        if (category == 0) return recentEmojis.toArray(new String[0]);
        if (category - 1 < 0 || category - 1 >= EMOJI_CATEGORIES.length) return new String[0];
        return EMOJI_CATEGORIES[category - 1];
    }

    private String[] emojiToneChoices(String emoji) {
        if (TextUtils.isEmpty(emoji)) return null;
        String[] toneBases = {"👋","🤚","🖐","✋","🖖","👌","🤞","🤟","🤘","🤙","👈","👉","👆","👇","☝",
                "👍","👎","✊","👊","🤛","🤜","👏","🙌","👐","🤲","🙏","💪","🦾","✍","💅",
                "👀","👁","👂","👃","👄","👅","💋"};
        for (String base : toneBases) {
            if (base.equals(emoji)) {
                return new String[]{emoji, emoji + "🏻", emoji + "🏼", emoji + "🏽", emoji + "🏾", emoji + "🏿"};
            }
        }
        return null;
    }

    private void loadEntriesAsync() {
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    InputStream is = getAssets().open("suggestions.json");
                    BufferedReader br = new BufferedReader(new InputStreamReader(is, "UTF-8"));
                    StringBuilder sb = new StringBuilder();
                    char[] buf = new char[8192];
                    int n;
                    while ((n = br.read(buf)) != -1) sb.append(buf, 0, n);
                    br.close();
                    JSONObject obj = new JSONObject(sb.toString());
                    JSONArray arr = obj.optJSONArray("entries");
                    if (arr == null) arr = new JSONArray();
                    List<Entry> tmp = new ArrayList<>(arr.length());
                    for (int i = 0; i < arr.length(); i++) {
                        JSONObject e = arr.optJSONObject(i);
                        if (e == null) continue;
                        String d = e.optString("d", "");
                        String en = e.optString("e", "");
                        String t = e.optString("t", "w");
                        if (!TextUtils.isEmpty(d) && !TextUtils.isEmpty(en)) {
                            tmp.add(new Entry(d, en, t));
                        }
                    }
                    synchronized (entries) {
                        entries.clear();
                        entries.addAll(tmp);
                    }
                    entriesReady = true;
                    mainHandler.post(new Runnable() {
                        @Override public void run() {
                            if (suggestionsLabel != null) suggestionsLabel.setText(getString(R.string.suggestions_hint));
                            updateSuggestions();
                        }
                    });
                } catch (Exception ex) {
                    entriesReady = false;
                    mainHandler.post(new Runnable() {
                        @Override public void run() {
                            if (suggestionsLabel != null) suggestionsLabel.setText("Suggestions (data unavailable)");
                        }
                    });
                }
            }
        }).start();
    }

    private void buildKeys() {
        hideVariationPanel();
        if (keysContainer == null) return;
        keysContainer.removeAllViews();
        if (page == PAGE_SYMBOLS) buildSymbolsPage();
        else if (page == PAGE_EMOJI) buildEmojiPage();
        else if (numericInput) buildNumericPage();
        else buildLettersPage();
        fitKeysHeight();
    }

    private void installBottomRow(LinearLayout row) {
        if (bottomRowContainer == null) return;
        bottomRowContainer.removeAllViews();
        bottomRowContainer.addView(row);
    }

    private void buildLettersPage() {
        keysContainer.addView(makeRowFromStrings(ROW1, true));
        keysContainer.addView(makeRowFromStrings(ROW2, true));
        keysContainer.addView(makeRow3());
        keysContainer.addView(makeSpecialRow());
        installBottomRow(makeLettersBottomRow());
    }

    /** Compact number-first layout for number/phone/date fields. */
    private void buildNumericPage() {
        keysContainer.addView(makeExactRow(NUMBER_ROW));
        keysContainer.addView(makeExactRow(SYMBOL_ROW));
        keysContainer.addView(makeExactRow(new String[]{".",",","-","+","*","/","=","(",")","#"}));
        keysContainer.addView(makeExactRow(CURRENCY_ROW));
        installBottomRow(makeNumericBottomRow());
    }

    private LinearLayout makeSpecialRow() {
        LinearLayout row = makeBaseRow();
        for (String k : SPECIAL_ROW) {
            String label = applyCase(k);
            Button b = makeKeyButton(label, label, false, 1f);
            b.setBackground(keyBg(true));
            b.setTextColor(accentColor());
            String[] variations = variationsFor(label);
            if (variations != null) attachLongPressVariations(b, variations);
            row.addView(b);
        }
        return row;
    }

    private void buildSymbolsPage() {
        keysContainer.addView(makeExactRow(NUMBER_ROW));
        keysContainer.addView(makeExactRow(SYMBOL_ROW));
        keysContainer.addView(makeExactRow(PUNCTUATION_ROW));
        keysContainer.addView(makeExactRow(CURRENCY_ROW));
        keysContainer.addView(makeChartHeaderRow());
        keysContainer.addView(makeVariationChart());
        installBottomRow(makeSymbolsBottomRow());
    }

    /** Row of keys that must be inserted literally (numbers, symbols, punctuation, currency). */
    private LinearLayout makeExactRow(String[] keys) {
        LinearLayout row = makeBaseRow();
        for (String k : keys) row.addView(makeCommittedKeyButton(k, k, 1f));
        return row;
    }

    private LinearLayout makeBaseRow() {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(4);
        row.setLayoutParams(lp);
        return row;
    }

    private LinearLayout makeRowFromStrings(String[] keys, boolean letters) {
        LinearLayout row = makeBaseRow();
        for (String k : keys) {
            String label = letters ? applyCase(k) : k;
            Button b = makeKeyButton(label, label, false, 1f);
            if (letters) {
                String[] variations = variationsFor(label);
                if (variations != null) attachLongPressVariations(b, variations);
            }
            row.addView(b);
        }
        return row;
    }

    private String[] variationsFor(String label) {
        if ("a".equals(label)) return V_A;
        if ("A".equals(label)) return V_A_SHIFT;
        if ("e".equals(label)) return V_E;
        if ("E".equals(label)) return V_E_SHIFT;
        if ("ɛ".equals(label)) return V_EPSILON;
        if ("Ɛ".equals(label)) return V_EPSILON_SHIFT;
        if ("i".equals(label)) return V_I;
        if ("I".equals(label)) return V_I_SHIFT;
        if ("o".equals(label)) return V_O;
        if ("O".equals(label)) return V_O_SHIFT;
        if ("ɔ".equals(label)) return V_OPEN_O;
        if ("Ɔ".equals(label)) return V_OPEN_O_SHIFT;
        if ("u".equals(label)) return V_U;
        if ("U".equals(label)) return V_U_SHIFT;
        return null;
    }

    private LinearLayout makeRow3() {
        LinearLayout row = makeBaseRow();
        row.addView(makeActionButton(shift ? (caps ? "CAPS" : "SHIFT") : "shift", new Runnable() {
            @Override public void run() { onShift(); }
        }, 1.2f));
        for (String k : ROW3) {
            final String label = applyCase(k);
            row.addView(makeKeyButton(label, label, false, 1f));
        }
        row.addView(makeBackspaceButton(1.3f));
        return row;
    }

    private LinearLayout makeLettersBottomRow() {
        LinearLayout row = makeBaseRow();
        row.addView(makeActionButton("?123", new Runnable() {
            @Override public void run() { setPage(PAGE_SYMBOLS); }
        }, 1.2f));
        row.addView(makeActionButton("😀", new Runnable() {
            @Override public void run() { setPage(PAGE_EMOJI); }
        }, 0.9f));
        row.addView(makeSettingsButton(0.7f));
        row.addView(makeCommittedKeyButton(",", ",", 0.8f));
        row.addView(makeActionButton("space", new Runnable() { @Override public void run() { onSpace(); } }, 2.6f));
        row.addView(makeCommittedKeyButton(".", ".", 0.8f));
        row.addView(makeActionButton(returnKeyLabel, new Runnable() { @Override public void run() { onEnter(); } }, 1.2f));
        return row;
    }

    private LinearLayout makeSymbolsBottomRow() {
        LinearLayout row = makeBaseRow();
        row.addView(makeActionButton("ABC", new Runnable() {
            @Override public void run() { setPage(PAGE_LETTERS); }
        }, 1.2f));
        row.addView(makeActionButton("😀", new Runnable() {
            @Override public void run() { setPage(PAGE_EMOJI); }
        }, 0.9f));
        row.addView(makeSettingsButton(0.7f));
        row.addView(makeCommittedKeyButton(",", ",", 0.8f));
        row.addView(makeActionButton("space", new Runnable() { @Override public void run() { onSpace(); } }, 2.6f));
        row.addView(makeCommittedKeyButton(".", ".", 0.8f));
        row.addView(makeBackspaceButton(1.1f));
        row.addView(makeActionButton(returnKeyLabel, new Runnable() { @Override public void run() { onEnter(); } }, 1.2f));
        return row;
    }

    private LinearLayout makeNumericBottomRow() {
        LinearLayout row = makeBaseRow();
        row.addView(makeActionButton("ABC", new Runnable() {
            @Override public void run() { setPage(PAGE_LETTERS); }
        }, 1.2f));
        row.addView(makeActionButton("😀", new Runnable() {
            @Override public void run() { setPage(PAGE_EMOJI); }
        }, 0.9f));
        row.addView(makeSettingsButton(0.7f));
        row.addView(makeActionButton("space", new Runnable() { @Override public void run() { onSpace(); } }, 2.6f));
        row.addView(makeBackspaceButton(1.1f));
        row.addView(makeActionButton(returnKeyLabel, new Runnable() { @Override public void run() { onEnter(); } }, 1.4f));
        return row;
    }

    private LinearLayout makeChartHeaderRow() {
        LinearLayout row = makeBaseRow();
        row.setGravity(Gravity.CENTER_VERTICAL);
        TextView label = new TextView(this);
        label.setText(caps ? "VOWEL VARIATIONS — CAPITALS" : "Vowel variations — tap to insert");
        label.setTextSize(11f);
        label.setTextColor(subtextColor());
        label.setPadding(dp(6), 0, dp(6), 0);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        row.addView(label, lp);
        row.addView(makeActionButton(caps ? "AA" : "Aa", new Runnable() {
            @Override public void run() {
                caps = !caps;
                shift = caps;
                buildKeys();
            }
        }, 0.5f));
        row.addView(makeActionButton("😀", new Runnable() {
            @Override public void run() { setPage(PAGE_EMOJI); }
        }, 0.5f));
        return row;
    }

    /**
     * Full vowel-intonation chart. Kept as a plain layout (not a nested
     * ScrollView) so the outer keys area scrolls to every row; nested scrolling
     * hid the lower/rising intonations.
     */
    private View makeVariationChart() {
        LinearLayout grid = new LinearLayout(this);
        grid.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams glp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        glp.topMargin = dp(2);
        glp.bottomMargin = dp(2);
        grid.setLayoutParams(glp);

        String[][] sets = caps ? VOWEL_SETS_SHIFT : VOWEL_SETS;
        int rows = 0;
        for (String[] set : sets) rows = Math.max(rows, set.length);

        for (int r = 0; r < rows; r++) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            for (int c = 0; c < sets.length; c++) {
                if (r < sets[c].length) {
                    String v = sets[c][r];
                    Button b = makeKeyButton(v, v, false, 1f);
                    b.setTextSize(14f);
                    LinearLayout.LayoutParams blp = (LinearLayout.LayoutParams) b.getLayoutParams();
                    blp.height = dp(44);
                    b.setMinHeight(dp(44));
                    b.setMinimumHeight(dp(44));
                    if (r == 0) {
                        b.setBackground(keyBg(true));
                        b.setTextColor(accentColor());
                    }
                    row.addView(b);
                } else {
                    View spacer = new View(this);
                    LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(0, dp(44), 1f);
                    slp.setMargins(dp(2), dp(2), dp(2), dp(2));
                    spacer.setLayoutParams(slp);
                    row.addView(spacer);
                }
            }
            grid.addView(row);
        }
        return grid;
    }

    // ---------------- Emoji page ----------------

    private void buildEmojiPage() {
        LinearLayout tabs = makeBaseRow();
        tabs.setGravity(Gravity.CENTER_VERTICAL);
        for (int i = 0; i < EMOJI_CATEGORY_LABELS.length; i++) {
            tabs.addView(makeEmojiCategoryTab(i));
        }
        keysContainer.addView(tabs);
        keysContainer.addView(makeEmojiGrid());
        installBottomRow(makeEmojiBottomRow());
    }

    private View makeEmojiCategoryTab(final int index) {
        Button b = new Button(this);
        b.setAllCaps(false);
        b.setText(EMOJI_CATEGORY_LABELS[index]);
        makeCompact(b, 17f);
        boolean active = index == emojiCategory;
        b.setBackground(keyBg(active));
        b.setTextColor(active ? accentColor() : keyTextColor());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        lp.setMargins(dp(1), 0, dp(1), 0);
        b.setLayoutParams(lp);
        b.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { emojiCategory = index; buildKeys(); }
        });
        return b;
    }

    private ScrollView makeEmojiGrid() {
        ScrollView sv = new ScrollView(this);
        LinearLayout.LayoutParams svlp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(190));
        svlp.topMargin = dp(2);
        svlp.bottomMargin = dp(2);
        sv.setLayoutParams(svlp);
        sv.setVerticalScrollBarEnabled(true);

        LinearLayout grid = new LinearLayout(this);
        grid.setOrientation(LinearLayout.VERTICAL);
        String[] emojis = emojiForCategory(emojiCategory);
        if (emojis.length == 0) {
            TextView empty = new TextView(this);
            empty.setText("No recent emoji yet — pick one from the categories");
            empty.setTextSize(13f);
            empty.setTextColor(subtextColor());
            empty.setPadding(dp(10), dp(14), dp(10), dp(14));
            grid.addView(empty);
        }
        final int columns = 8;
        for (int i = 0; i < emojis.length; i += columns) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            for (int c = 0; c < columns && i + c < emojis.length; c++) {
                row.addView(makeEmojiKey(emojis[i + c]));
            }
            grid.addView(row);
        }
        sv.addView(grid);
        return sv;
    }

    private Button makeEmojiKey(final String emoji) {
        Button b = new Button(this);
        b.setAllCaps(false);
        b.setText(emoji);
        makeCompact(b, 20f);
        b.setBackground(keyBg(false));
        b.setTextColor(keyTextColor());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        lp.setMargins(dp(1), 0, dp(1), 0);
        b.setLayoutParams(lp);
        b.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                recordEmoji(emoji);
                onCommitExact(emoji);
            }
        });
        String[] tones = emojiToneChoices(emoji);
        if (tones != null) attachLongPressChoices(b, tones, true);
        return b;
    }

    private LinearLayout makeEmojiBottomRow() {
        LinearLayout row = makeBaseRow();
        row.addView(makeActionButton("ABC", new Runnable() {
            @Override public void run() { setPage(PAGE_LETTERS); }
        }, 1.1f));
        row.addView(makeActionButton("?123", new Runnable() {
            @Override public void run() { setPage(PAGE_SYMBOLS); }
        }, 1.1f));
        row.addView(makeSettingsButton(0.7f));
        row.addView(makeActionButton("space", new Runnable() {
            @Override public void run() { onSpace(); }
        }, 2.6f));
        row.addView(makeBackspaceButton(1f));
        row.addView(makeActionButton(returnKeyLabel, new Runnable() {
            @Override public void run() { onEnter(); }
        }, 1.2f));
        return row;
    }

    private Drawable keyBg(boolean action) {
        if (theme != null) return theme.keyDrawable(this, action);
        return getResources().getDrawable(action ? R.drawable.key_bg_action : R.drawable.key_bg);
    }

    private int keyTextColor() {
        return theme != null ? theme.text : getResources().getColor(R.color.kb_key_text);
    }

    private int accentColor() {
        return theme != null ? theme.accent : getResources().getColor(R.color.kb_accent);
    }

    private int subtextColor() {
        return theme != null ? theme.subtext : getResources().getColor(R.color.kb_key_subtext);
    }

    /**
     * Android's default button style carries a 64dp minimum width and generous padding.
     * On a phone, ten-key rows overflowed and the last symbols were clipped; removing
     * the minimum and shrinking padding keeps every character visible.
     */
    private void makeCompact(Button b, float textSize) {
        b.setMinWidth(0);
        b.setMinimumWidth(0);
        b.setMinHeight(dp(44));
        b.setMinimumHeight(dp(44));
        b.setPadding(dp(1), dp(1), dp(1), dp(1));
        b.setIncludeFontPadding(false);
        b.setSingleLine(true);
        b.setTextSize(textSize);
    }

    private Button makeKeyButton(final String display, final String commit, boolean action, float weight) {
        return makeKeyButton(display, commit, action, weight, true);
    }

    private Button makeKeyButton(final String display, final String commit, boolean action, float weight, final boolean applyCase) {
        Button b = new Button(this);
        b.setAllCaps(false);
        b.setText(display);
        makeCompact(b, 16f);
        b.setBackground(keyBg(action));
        b.setTextColor(keyTextColor());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, weight);
        lp.setMargins(dp(1), 0, dp(1), 0);
        b.setLayoutParams(lp);
        b.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                if (applyCase) onTextKey(commit); else onTextExact(commit);
            }
        });
        return b;
    }

    /** Key that commits a literal character immediately, without composing underlines. */
    private Button makeCommittedKeyButton(final String display, final String commit, float weight) {
        Button b = new Button(this);
        b.setAllCaps(false);
        b.setText(display);
        makeCompact(b, 15f);
        b.setBackground(keyBg(false));
        b.setTextColor(keyTextColor());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, weight);
        lp.setMargins(dp(1), 0, dp(1), 0);
        b.setLayoutParams(lp);
        b.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { onCommitExact(commit); }
        });
        return b;
    }

    private View makeActionButton(String label, final Runnable action, float weight) {
        return makeActionButton(label, action, weight, 14f);
    }

    private View makeActionButton(String label, final Runnable action, float weight, float textSize) {
        Button b = new Button(this);
        b.setAllCaps(false);
        b.setText(label);
        makeCompact(b, textSize);
        b.setBackground(keyBg(true));
        b.setTextColor(keyTextColor());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, weight);
        lp.setMargins(dp(1), 0, dp(1), 0);
        b.setLayoutParams(lp);
        b.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { action.run(); }
        });
        return b;
    }

    /** Backspace on every page; long-press clears the whole text field. */
    private View makeBackspaceButton(float weight) {
        View b = makeActionButton("⌫", new Runnable() {
            @Override public void run() { onBackspace(); }
        }, weight, 18f);
        b.setOnLongClickListener(new View.OnLongClickListener() {
            @Override public boolean onLongClick(View v) {
                onClearAll();
                return true;
            }
        });
        return b;
    }

    /** Gear key that opens the in-app appearance settings. */
    private View makeSettingsButton(float weight) {
        return makeActionButton("⚙", new Runnable() {
            @Override public void run() { openAppearanceSettings(); }
        }, weight, 16f);
    }

    private void setPage(int newPage) {
        page = newPage;
        if (suggestionsPanel != null) {
            suggestionsPanel.setVisibility(newPage == PAGE_LETTERS ? View.VISIBLE : View.GONE);
        }
        buildKeys();
    }

    /**
     * Press-and-slide variations. The panel is a child of the keyboard view, not a system
     * popup, so it stays inside the keyboard and is anchored directly above the pressed vowel.
     * It does not take touches: the finger keeps the same touch stream as the key.
     */
    private void attachLongPressVariations(final Button key, final String[] variants) {
        attachLongPressChoices(key, variants, false);
    }

    /**
     * Same in-keyboard press-and-slide chooser, reusable for emoji skin tones.
     * commitDirect=true inserts the chosen text immediately instead of composing it.
     */
    private void attachLongPressChoices(final Button key, final String[] variants, final boolean commitDirect) {
        final Runnable[] showTask = new Runnable[1];
        final boolean[] shown = {false};
        final int[] selected = {-1};
        final TextView[] cells = new TextView[variants.length];
        final float[] down = new float[2];

        key.setOnTouchListener(new View.OnTouchListener() {
            @Override public boolean onTouch(View v, MotionEvent event) {
                switch (event.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        down[0] = event.getRawX();
                        down[1] = event.getRawY();
                        selected[0] = -1;
                        showTask[0] = new Runnable() {
                            @Override public void run() {
                                if (showVariationPanel(key, variants, cells, selected)) {
                                    shown[0] = true;
                                    key.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
                                }
                            }
                        };
                        mainHandler.postDelayed(showTask[0], 380);
                        return false;
                    case MotionEvent.ACTION_MOVE:
                        if (shown[0]) {
                            updateVariationSelection(cells, event.getRawX(), event.getRawY(), selected);
                            return true;
                        }
                        if (Math.abs(event.getRawX() - down[0]) > dp(22)
                                || Math.abs(event.getRawY() - down[1]) > dp(22)) {
                            mainHandler.removeCallbacks(showTask[0]);
                        }
                        return false;
                    case MotionEvent.ACTION_UP:
                        mainHandler.removeCallbacks(showTask[0]);
                        if (shown[0]) {
                            int index = selected[0] >= 0 ? selected[0] : 0;
                            hideVariationPanel();
                            key.setPressed(false);
                            if (commitDirect) {
                                recordEmoji(variants[index]);
                                onCommitExact(variants[index]);
                            } else {
                                onTextKey(variants[index]);
                            }
                            return true;
                        }
                        return false;
                    case MotionEvent.ACTION_CANCEL:
                        mainHandler.removeCallbacks(showTask[0]);
                        if (shown[0]) hideVariationPanel();
                        return false;
                    default:
                        return false;
                }
            }
        });
    }

    private boolean showVariationPanel(Button key, String[] variants, TextView[] cells, int[] selected) {
        if (variationOverlay == null) return false;
        hideVariationPanel();

        int columns = Math.min(4, variants.length);
        int rows = (variants.length + columns - 1) / columns;

        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        int pad = dp(6);
        content.setPadding(pad, pad, pad, pad);
        GradientDrawable background = new GradientDrawable();
        background.setColor(theme != null ? theme.surface : getResources().getColor(R.color.kb_surface));
        background.setCornerRadius(dp(14));
        background.setStroke(dp(1), theme != null ? theme.border : getResources().getColor(R.color.kb_border));
        content.setBackground(background);
        content.setElevation(dp(10));
        content.setClickable(false);
        content.setFocusable(false);

        int cellSize = dp(44);
        for (int r = 0; r < rows; r++) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            for (int c = 0; c < columns; c++) {
                int index = r * columns + c;
                if (index >= variants.length) {
                    View spacer = new View(this);
                    LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(cellSize, cellSize);
                    slp.setMargins(dp(2), dp(2), dp(2), dp(2));
                    spacer.setLayoutParams(slp);
                    row.addView(spacer);
                    continue;
                }
                TextView cell = new TextView(this);
                cell.setText(variants[index]);
                cell.setTextSize(20f);
                cell.setGravity(Gravity.CENTER);
                cell.setTextColor(keyTextColor());
                cell.setBackground(keyBg(false));
                cell.setClickable(false);
                cell.setFocusable(false);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(cellSize, cellSize);
                lp.setMargins(dp(2), dp(2), dp(2), dp(2));
                cell.setLayoutParams(lp);
                cells[index] = cell;
                row.addView(cell);
            }
            content.addView(row);
        }

        variationOverlay.removeAllViews();
        variationOverlay.addView(content);
        variationOverlay.setVisibility(View.VISIBLE);
        variationOverlay.measure(
                View.MeasureSpec.makeMeasureSpec(
                        inputRoot != null ? inputRoot.getWidth() : getResources().getDisplayMetrics().widthPixels,
                        View.MeasureSpec.AT_MOST),
                View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED));
        int popupWidth = variationOverlay.getMeasuredWidth();
        int popupHeight = variationOverlay.getMeasuredHeight();

        int[] keyLocation = new int[2];
        key.getLocationInWindow(keyLocation);
        int[] rootLocation = new int[2];
        if (inputRoot != null) inputRoot.getLocationInWindow(rootLocation);
        int keyLeft = keyLocation[0] - rootLocation[0];
        int keyTop = keyLocation[1] - rootLocation[1];
        int screenWidth = inputRoot != null ? inputRoot.getWidth() : getResources().getDisplayMetrics().widthPixels;
        int x = keyLeft + key.getWidth() / 2 - popupWidth / 2;
        x = Math.max(dp(4), Math.min(x, Math.max(dp(4), screenWidth - popupWidth - dp(4))));
        int y = keyTop - popupHeight - dp(6);
        if (y < dp(4)) y = dp(4);
        variationOverlay.setX(x);
        variationOverlay.setY(y);

        selected[0] = 0;
        cells[0].setBackground(keyBg(true));
        cells[0].setTextColor(accentColor());
        return true;
    }

    private void updateVariationSelection(TextView[] cells, float rawX, float rawY, int[] selected) {
        int[] location = new int[2];
        for (int i = 0; i < cells.length; i++) {
            TextView cell = cells[i];
            if (cell == null) continue;
            cell.getLocationOnScreen(location);
            boolean inside = rawX >= location[0] - dp(4) && rawX <= location[0] + cell.getWidth() + dp(4)
                    && rawY >= location[1] - dp(4) && rawY <= location[1] + cell.getHeight() + dp(4);
            if (!inside || selected[0] == i) continue;
            selected[0] = i;
            for (TextView c : cells) {
                if (c != null) {
                    c.setBackground(keyBg(false));
                    c.setTextColor(keyTextColor());
                }
            }
            cell.setBackground(keyBg(true));
            cell.setTextColor(accentColor());
            cell.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
        }
    }

    private void hideVariationPanel() {
        if (variationOverlay == null) return;
        variationOverlay.setVisibility(View.GONE);
        variationOverlay.removeAllViews();
    }

    private int dp(int v) {
        float d = getResources().getDisplayMetrics().density;
        return Math.round(v * d);
    }

    private String applyCase(String s) {
        if (s == null || s.isEmpty()) return s;
        if (!Character.isLetter(s.charAt(0))) return s;
        return (caps || shift) ? s.toUpperCase(Locale.ROOT) : s.toLowerCase(Locale.ROOT);
    }

    private void onShift() {
        if (shift && !caps) { caps = true; shift = true; }
        else if (caps) { caps = false; shift = false; }
        else { shift = true; }
        buildKeys();
    }

    private void onTextKey(String raw) {
        if (raw == null) return;
        String out = raw;
        if (raw.length() == 1 && Character.isLetter(raw.charAt(0))) {
            out = applyCase(raw);
        }
        if (shift && !caps) { shift = false; buildKeys(); }
        composing.append(out);
        InputConnection ic = getCurrentInputConnection();
        if (ic != null) ic.setComposingText(composing.toString(), 1);
        updateSuggestions();
    }

    /** Inserts a symbol/currency literally, without applying letter case. */
    private void onTextExact(String raw) {
        if (raw == null) return;
        if (shift && !caps) { shift = false; buildKeys(); }
        composing.append(raw);
        InputConnection ic = getCurrentInputConnection();
        if (ic != null) ic.setComposingText(composing.toString(), 1);
        updateSuggestions();
    }

    /** Commits an emoji directly (no composing underline) after flushing any pending word. */
    private void onCommitExact(String raw) {
        if (raw == null) return;
        if (shift && !caps) { shift = false; buildKeys(); }
        InputConnection ic = getCurrentInputConnection();
        if (composing.length() > 0) {
            String text = composing.toString();
            composing.setLength(0);
            if (ic != null) ic.commitText(text, 1);
        }
        if (ic != null) ic.commitText(raw, 1);
        updateSuggestions();
    }

    private void onBackspace() {
        if (composing.length() > 0) {
            composing.deleteCharAt(composing.length() - 1);
            InputConnection ic = getCurrentInputConnection();
            if (ic != null) {
                if (composing.length() > 0) ic.setComposingText(composing.toString(), 1);
                else ic.finishComposingText();
            }
            updateSuggestions();
            return;
        }
        InputConnection ic = getCurrentInputConnection();
        if (ic != null) ic.deleteSurroundingText(1, 0);
        updateSuggestions();
    }

    /** Long-press backspace: clear the whole field, not just one character. */
    private void onClearAll() {
        InputConnection ic = getCurrentInputConnection();
        composing.setLength(0);
        if (ic == null) return;
        try {
            ic.finishComposingText();
            CharSequence before = ic.getTextBeforeCursor(10000, 0);
            CharSequence after = ic.getTextAfterCursor(10000, 0);
            int beforeLen = before == null ? 0 : Math.min(before.length(), 10000);
            int afterLen = after == null ? 0 : Math.min(after.length(), 10000);
            if (beforeLen > 0 || afterLen > 0) ic.deleteSurroundingText(beforeLen, afterLen);
        } catch (Exception ignored) {
        }
        updateSuggestions();
    }

    private void onSpace() { commitComposingWithSuffix(" "); }

    private void onEnter() {
        if (editorAction != EditorInfo.IME_ACTION_NONE) {
            InputConnection ic = getCurrentInputConnection();
            if (composing.length() > 0) {
                String text = composing.toString();
                composing.setLength(0);
                if (ic != null) ic.commitText(text, 1);
            }
            if (ic != null) ic.performEditorAction(editorAction);
            updateSuggestions();
            return;
        }
        commitComposingWithSuffix("\n");
    }

    private void commitComposingWithSuffix(String suffix) {
        InputConnection ic = getCurrentInputConnection();
        if (composing.length() > 0) {
            String text = composing.toString();
            composing.setLength(0);
            if (ic != null) ic.commitText(text + (suffix == null ? "" : suffix), 1);
        } else {
            if (ic != null) ic.commitText(suffix == null ? "" : suffix, 1);
        }
        updateSuggestions();
    }

    private void commitSuggestion(Entry e, boolean mainIsDangme) {
        String insert = mainIsDangme ? e.d : e.e;
        composing.setLength(0);
        InputConnection ic = getCurrentInputConnection();
        if (ic != null) ic.commitText(insert + " ", 1);
        // show meaning of committed suggestion
        if (currentMeaningView != null) currentMeaningView.setText(e.d + "  →  " + e.e);
        updateSuggestions();
    }

    private void updateSuggestions() {
        if (pendingSuggestionSearch != null) {
            mainHandler.removeCallbacks(pendingSuggestionSearch);
            pendingSuggestionSearch = null;
        }
        final String q = composing.toString().toLowerCase(Locale.ROOT).trim();
        final int generation = ++searchGeneration;
        if (q.isEmpty() || !entriesReady) {
            if (currentMeaningView != null && q.isEmpty()) currentMeaningView.setText("");
            renderCandidates(Collections.<Match>emptyList(), q);
            return;
        }
        // Debounce: a fast typist should not launch a full scan on every keystroke.
        pendingSuggestionSearch = new Runnable() {
            @Override public void run() {
                pendingSuggestionSearch = null;
                executeSuggestionSearch(q, generation);
            }
        };
        mainHandler.postDelayed(pendingSuggestionSearch, 90);
    }

    private void executeSuggestionSearch(final String q, final int generation) {
        if (generation != searchGeneration) return;
        final List<Entry> snapshot;
        synchronized (entries) { snapshot = new ArrayList<>(entries); }
        new Thread(new Runnable() {
            @Override public void run() {
                final List<Match> results = search(snapshot, q, 20);
                mainHandler.post(new Runnable() {
                    @Override public void run() {
                        if (generation != searchGeneration) return;
                        renderCandidates(results, q);
                        if (!results.isEmpty() && currentMeaningView != null) {
                            Entry top = results.get(0).e;
                            currentMeaningView.setText(top.d + "  →  " + top.e);
                        } else if (currentMeaningView != null) {
                            currentMeaningView.setText("");
                        }
                    }
                });
            }
        }).start();
    }

    private List<Match> search(List<Entry> list, String q, int max) {
        List<Match> out = new ArrayList<>();
        for (int i = 0; i < list.size(); i++) {
            Entry e = list.get(i);
            boolean md = false, me = false; int score = 1000;
            if (e.dl.startsWith(q)) { md = true; score = typeScore(e.t) + Math.min(e.dl.length(), 60); }
            else if (e.el.startsWith(q)) { me = true; score = 1 + typeScore(e.t) + Math.min(e.el.length(), 60); }
            else if (e.dl.contains(q)) { md = true; score = 200 + e.dl.indexOf(q) + ("s".equals(e.t) ? 20 : 0); }
            else if (e.el.contains(q)) { me = true; score = 201 + e.el.indexOf(q) + ("s".equals(e.t) ? 20 : 0); }
            if (md || me) out.add(new Match(e, md, score));
        }
        Collections.sort(out, new Comparator<Match>() {
            @Override public int compare(Match a, Match b) {
                if (a.score != b.score) return a.score - b.score;
                return a.e.d.length() - b.e.d.length();
            }
        });
        List<Match> uniq = new ArrayList<>();
        java.util.HashSet<String> seen = new java.util.HashSet<>();
        for (Match m : out) {
            String k = m.e.dl + "\u0001" + m.e.el;
            if (seen.contains(k)) continue;
            seen.add(k);
            uniq.add(m);
            if (uniq.size() >= max) break;
        }
        return uniq;
    }

    private int typeScore(String t) {
        if ("w".equals(t)) return 0;
        if ("p".equals(t)) return 10;
        return 20;
    }

    private void renderCandidates(List<Match> matches, String q) {
        if (candidatesContainer == null) return;
        candidatesContainer.removeAllViews();
        if (matches.isEmpty()) {
            TextView tv = new TextView(this);
            tv.setText(q == null || q.isEmpty() ? "Type to see suggestions from entire Dangme⇄English data" : "No matches — keep typing");
            tv.setTextColor(subtextColor());
            tv.setTextSize(13f);
            tv.setPadding(dp(8), dp(8), dp(8), dp(8));
            candidatesContainer.addView(tv);
            return;
        }
        LayoutInflater inflater = LayoutInflater.from(this);
        for (final Match m : matches) {
            View item = inflater.inflate(R.layout.candidate_item, candidatesContainer, false);
            TextView main = item.findViewById(R.id.candidate_main);
            TextView meaning = item.findViewById(R.id.candidate_meaning);
            item.setBackground(keyBg(false));
            main.setTextColor(keyTextColor());
            meaning.setTextColor(theme != null ? theme.candidateMeaning
                    : getResources().getColor(R.color.kb_candidate_meaning));
            final String mainText = m.mainIsDangme ? m.e.d : m.e.e;
            final String meaningText = m.mainIsDangme ? m.e.e : m.e.d;
            main.setText(mainText);
            meaning.setText(meaningText); // faint via color
            item.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { commitSuggestion(m.e, m.mainIsDangme); }
            });
            candidatesContainer.addView(item);
        }
    }

    @Override
    public void onWindowHidden() {
        super.onWindowHidden();
        hideVariationPanel();
    }

    @Override
    public void onFinishInput() {
        super.onFinishInput();
        if (pendingSuggestionSearch != null) {
            mainHandler.removeCallbacks(pendingSuggestionSearch);
            pendingSuggestionSearch = null;
        }
        searchGeneration++;
        composing.setLength(0);
        hideVariationPanel();
    }

    @Override
    public void onDestroy() {
        unregisterAppearanceListener();
        if (backgroundBitmap != null && !backgroundBitmap.isRecycled()) {
            backgroundBitmap.recycle();
            backgroundBitmap = null;
        }
        super.onDestroy();
    }
}
