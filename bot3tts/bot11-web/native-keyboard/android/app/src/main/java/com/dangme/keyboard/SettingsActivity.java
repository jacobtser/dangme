package com.dangme.keyboard;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.drawable.GradientDrawable;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.SeekBar;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;

/** Appearance settings for the keyboard: themes, photo background and transparency. */
public class SettingsActivity extends Activity {

    private static final int REQUEST_PICK_IMAGE = 410;
    private static final int MAX_STORED_IMAGE = 2048;

    private Spinner themeSpinner;
    private RadioGroup backgroundGroup;
    private RadioButton bgTheme;
    private RadioButton bgImage;
    private RadioButton bgTransparent;
    private Button chooseImage;
    private Button removeImage;
    private Button resetAppearance;
    private ImageView imagePreview;
    private TextView imageEmpty;
    private SeekBar opacitySeek;
    private TextView opacityValue;
    private LinearLayout colorRows;
    private LinearLayout previewPanel;

    private boolean updating = false;
    private boolean pendingImageSelection = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_settings);

        themeSpinner = findViewById(R.id.theme_spinner);
        backgroundGroup = findViewById(R.id.background_group);
        bgTheme = findViewById(R.id.bg_theme);
        bgImage = findViewById(R.id.bg_image);
        bgTransparent = findViewById(R.id.bg_transparent);
        chooseImage = findViewById(R.id.choose_image);
        removeImage = findViewById(R.id.remove_image);
        resetAppearance = findViewById(R.id.reset_appearance);
        imagePreview = findViewById(R.id.image_preview);
        imageEmpty = findViewById(R.id.image_empty);
        opacitySeek = findViewById(R.id.opacity_seek);
        opacityValue = findViewById(R.id.opacity_value);
        colorRows = findViewById(R.id.color_rows);
        previewPanel = findViewById(R.id.preview_panel);

        ArrayAdapter<String> adapter = new ArrayAdapter<>(this,
                android.R.layout.simple_spinner_item, KeyboardSettings.THEME_LABELS);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        themeSpinner.setAdapter(adapter);
        themeSpinner.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override
            public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
                if (updating) return;
                String themeId = KeyboardSettings.THEME_IDS[position];
                if (KeyboardSettings.THEME_CUSTOM.equals(themeId)) {
                    ensureCustomColors();
                }
                KeyboardSettings.setThemeId(SettingsActivity.this, themeId);
                refreshAll();
            }

            @Override
            public void onNothingSelected(AdapterView<?> parent) {
            }
        });

        backgroundGroup.setOnCheckedChangeListener(new RadioGroup.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(RadioGroup group, int checkedId) {
                if (updating) return;
                if (checkedId == R.id.bg_image) {
                    if (!KeyboardSettings.hasImage(SettingsActivity.this)) {
                        pendingImageSelection = true;
                        pickImage();
                        return;
                    }
                    KeyboardSettings.setBackgroundMode(SettingsActivity.this, KeyboardSettings.BG_IMAGE);
                } else if (checkedId == R.id.bg_transparent) {
                    KeyboardSettings.setBackgroundMode(SettingsActivity.this, KeyboardSettings.BG_TRANSPARENT);
                } else {
                    KeyboardSettings.setBackgroundMode(SettingsActivity.this, KeyboardSettings.BG_THEME);
                }
                refreshAll();
            }
        });

        chooseImage.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                pendingImageSelection = false;
                pickImage();
            }
        });

        removeImage.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                KeyboardSettings.deleteImage(SettingsActivity.this);
                KeyboardSettings.setBackgroundMode(SettingsActivity.this, KeyboardSettings.BG_THEME);
                refreshAll();
            }
        });

        opacitySeek.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                if (updating) return;
                KeyboardSettings.setBackgroundOpacity(SettingsActivity.this, progress);
                updateOpacityLabel(progress);
                refreshPreview();
            }

            @Override
            public void onStartTrackingTouch(SeekBar seekBar) {
            }

            @Override
            public void onStopTrackingTouch(SeekBar seekBar) {
            }
        });

        resetAppearance.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                resetAppearance();
            }
        });

        findViewById(R.id.done_button).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                finish();
            }
        });

        refreshAll();
    }

    private void pickImage() {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("image/*");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            startActivityForResult(intent, REQUEST_PICK_IMAGE);
        } catch (Exception ex) {
            pendingImageSelection = false;
            Toast.makeText(this, "No photo picker is available on this device.", Toast.LENGTH_LONG).show();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQUEST_PICK_IMAGE) return;
        if (resultCode == RESULT_OK && data != null && data.getData() != null) {
            pendingImageSelection = false;
            importImage(data.getData());
            return;
        }
        if (pendingImageSelection) {
            pendingImageSelection = false;
            KeyboardSettings.setBackgroundMode(this, KeyboardSettings.BG_THEME);
            refreshAll();
        }
    }

    private void importImage(final Uri uri) {
        Toast.makeText(this, "Preparing photo...", Toast.LENGTH_SHORT).show();
        new Thread(new Runnable() {
            @Override
            public void run() {
                Bitmap bitmap = null;
                try {
                    bitmap = decodeSampledUri(uri, MAX_STORED_IMAGE);
                    if (bitmap == null) throw new IOException("Could not read that image.");
                    bitmap = rotateForExif(uri, bitmap);
                    File target = KeyboardSettings.imageFile(SettingsActivity.this);
                    FileOutputStream output = new FileOutputStream(target);
                    try {
                        bitmap.compress(Bitmap.CompressFormat.JPEG, 88, output);
                        output.flush();
                    } finally {
                        output.close();
                    }
                    KeyboardSettings.setBackgroundMode(SettingsActivity.this, KeyboardSettings.BG_IMAGE);
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            refreshAll();
                            Toast.makeText(SettingsActivity.this, "Keyboard photo saved.", Toast.LENGTH_SHORT).show();
                        }
                    });
                } catch (Exception ex) {
                    KeyboardSettings.deleteImage(SettingsActivity.this);
                    final String message = ex.getMessage() == null ? "Could not save that photo." : ex.getMessage();
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            Toast.makeText(SettingsActivity.this, message, Toast.LENGTH_LONG).show();
                            refreshAll();
                        }
                    });
                } finally {
                    if (bitmap != null && !bitmap.isRecycled()) bitmap.recycle();
                }
            }
        }).start();
    }

    private void refreshAll() {
        updating = true;
        try {
            String themeId = KeyboardSettings.themeId(this);
            int index = indexOf(KeyboardSettings.THEME_IDS, themeId);
            themeSpinner.setSelection(index < 0 ? 0 : index, false);

            String mode = KeyboardSettings.backgroundMode(this);
            if (KeyboardSettings.BG_IMAGE.equals(mode) && KeyboardSettings.hasImage(this)) {
                bgImage.setChecked(true);
            } else if (KeyboardSettings.BG_TRANSPARENT.equals(mode)) {
                bgTransparent.setChecked(true);
            } else {
                bgTheme.setChecked(true);
            }

            int opacity = KeyboardSettings.backgroundOpacity(this);
            boolean transparent = KeyboardSettings.BG_TRANSPARENT.equals(mode);
            opacitySeek.setProgress(transparent ? 0 : opacity);
            opacitySeek.setEnabled(!transparent);
            updateOpacityLabel(opacity);

            refreshImagePreview();
            rebuildColorRows();
            refreshPreview();
        } finally {
            updating = false;
        }
    }

    private void updateOpacityLabel(int opacity) {
        if (KeyboardSettings.BG_TRANSPARENT.equals(KeyboardSettings.backgroundMode(this))) {
            opacityValue.setText("Background hidden - keys stay visible.");
            return;
        }
        String detail;
        if (opacity >= 100) detail = "solid";
        else if (opacity <= 0) detail = "fully transparent";
        else detail = "partly transparent";
        opacityValue.setText(String.format(Locale.US, "%d%% - %s", opacity, detail));
    }

    private void refreshImagePreview() {
        File file = KeyboardSettings.imageFile(this);
        if (file.isFile()) {
            Bitmap bitmap = decodeSampledFile(file, 900);
            if (bitmap != null) {
                imagePreview.setImageBitmap(bitmap);
                imagePreview.setVisibility(View.VISIBLE);
                imageEmpty.setVisibility(View.GONE);
                removeImage.setEnabled(true);
                return;
            }
        }
        imagePreview.setImageDrawable(null);
        imagePreview.setVisibility(View.GONE);
        imageEmpty.setVisibility(View.VISIBLE);
        removeImage.setEnabled(false);
    }

    private void rebuildColorRows() {
        colorRows.removeAllViews();
        KeyboardTheme theme = KeyboardTheme.load(this);
        String[] labels = {"Background", "Keys", "Action keys", "Text", "Accent"};
        String[] keys = {
                KeyboardSettings.KEY_CUSTOM_BG,
                KeyboardSettings.KEY_CUSTOM_KEY,
                KeyboardSettings.KEY_CUSTOM_ACTION,
                KeyboardSettings.KEY_CUSTOM_TEXT,
                KeyboardSettings.KEY_CUSTOM_ACCENT
        };
        for (int i = 0; i < keys.length; i++) {
            colorRows.addView(makeColorRow(labels[i], keys[i], theme));
        }
    }

    private View makeColorRow(String label, final String prefKey, KeyboardTheme theme) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(10), dp(6), dp(10), dp(6));
        LinearLayout.LayoutParams rowLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        rowLp.bottomMargin = dp(4);
        row.setLayoutParams(rowLp);
        GradientDrawable rowBg = new GradientDrawable();
        rowBg.setColor(theme.surface);
        rowBg.setCornerRadius(dp(10));
        rowBg.setStroke(dp(1), theme.border);
        row.setBackground(rowBg);

        TextView name = new TextView(this);
        name.setText(label);
        name.setTextColor(theme.text);
        name.setTextSize(14f);
        name.setLayoutParams(new LinearLayout.LayoutParams(0,
                LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        row.addView(name);

        int color = KeyboardSettings.customColor(this, prefKey, defaultFor(prefKey));
        TextView hex = new TextView(this);
        hex.setText(String.format(Locale.US, "#%06X", color & 0xFFFFFF));
        hex.setTextColor(theme.subtext);
        hex.setTextSize(12f);
        hex.setGravity(Gravity.END);
        hex.setPadding(0, 0, dp(10), 0);
        row.addView(hex);

        Button swatch = new Button(this);
        swatch.setAllCaps(false);
        swatch.setText("");
        LinearLayout.LayoutParams swatchLp = new LinearLayout.LayoutParams(dp(44), dp(44));
        swatch.setLayoutParams(swatchLp);
        swatch.setBackground(colorBox(color, theme.border));
        swatch.setContentDescription("Choose " + label.toLowerCase(Locale.US) + " colour");
        swatch.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openColorDialog(label, prefKey);
            }
        });
        row.addView(swatch);
        return row;
    }

    private void openColorDialog(final String label, final String prefKey) {
        ensureCustomColors();
        int original = KeyboardSettings.customColor(this, prefKey, defaultFor(prefKey));
        final int[] initial = {Color.red(original), Color.green(original), Color.blue(original)};

        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(20), dp(16), dp(20), dp(4));

        final View preview = new View(this);
        LinearLayout.LayoutParams previewLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(58));
        previewLp.bottomMargin = dp(12);
        preview.setLayoutParams(previewLp);
        preview.setBackground(colorBox(original, KeyboardTheme.load(this).border));
        content.addView(preview);

        final TextView hex = new TextView(this);
        hex.setTextColor(Color.DKGRAY);
        hex.setTextSize(14f);
        hex.setGravity(Gravity.CENTER);
        hex.setPadding(0, 0, 0, dp(8));
        content.addView(hex);

        final SeekBar[] bars = new SeekBar[3];
        String[] names = {"Red", "Green", "Blue"};
        for (int i = 0; i < names.length; i++) {
            TextView name = new TextView(this);
            name.setText(names[i]);
            name.setTextSize(13f);
            name.setTextColor(Color.DKGRAY);
            content.addView(name);

            SeekBar bar = new SeekBar(this);
            bar.setMax(255);
            bar.setProgress(initial[i]);
            bars[i] = bar;
            content.addView(bar);
        }

        final Runnable updatePreview = new Runnable() {
            @Override
            public void run() {
                int color = Color.rgb(bars[0].getProgress(), bars[1].getProgress(), bars[2].getProgress());
                preview.setBackground(colorBox(color, KeyboardTheme.load(SettingsActivity.this).border));
                hex.setText(String.format(Locale.US, "#%06X", color & 0xFFFFFF));
            }
        };
        for (SeekBar bar : bars) {
            bar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
                @Override
                public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                    updatePreview.run();
                }

                @Override
                public void onStartTrackingTouch(SeekBar seekBar) {
                }

                @Override
                public void onStopTrackingTouch(SeekBar seekBar) {
                }
            });
        }
        updatePreview.run();

        new AlertDialog.Builder(this)
                .setTitle(label)
                .setView(content)
                .setPositiveButton("Use colour", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        int color = Color.rgb(bars[0].getProgress(), bars[1].getProgress(), bars[2].getProgress());
                        KeyboardSettings.setCustomColor(SettingsActivity.this, prefKey, color);
                        KeyboardSettings.setThemeId(SettingsActivity.this, KeyboardSettings.THEME_CUSTOM);
                        refreshAll();
                    }
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void ensureCustomColors() {
        SharedPreferences prefs = KeyboardSettings.prefs(this);
        if (prefs.contains(KeyboardSettings.KEY_CUSTOM_BG)) return;
        KeyboardTheme current = KeyboardTheme.load(this);
        prefs.edit()
                .putInt(KeyboardSettings.KEY_CUSTOM_BG, current.background)
                .putInt(KeyboardSettings.KEY_CUSTOM_KEY, current.key)
                .putInt(KeyboardSettings.KEY_CUSTOM_ACTION, current.actionKey)
                .putInt(KeyboardSettings.KEY_CUSTOM_TEXT, current.text)
                .putInt(KeyboardSettings.KEY_CUSTOM_ACCENT, current.accent)
                .apply();
    }

    private void resetAppearance() {
        KeyboardSettings.prefs(this).edit()
                .remove(KeyboardSettings.KEY_THEME)
                .remove(KeyboardSettings.KEY_BG_MODE)
                .remove(KeyboardSettings.KEY_BG_OPACITY)
                .remove(KeyboardSettings.KEY_CUSTOM_BG)
                .remove(KeyboardSettings.KEY_CUSTOM_KEY)
                .remove(KeyboardSettings.KEY_CUSTOM_ACTION)
                .remove(KeyboardSettings.KEY_CUSTOM_TEXT)
                .remove(KeyboardSettings.KEY_CUSTOM_ACCENT)
                .apply();
        KeyboardSettings.deleteImage(this);
        refreshAll();
        Toast.makeText(this, "Appearance reset.", Toast.LENGTH_SHORT).show();
    }

    private void refreshPreview() {
        previewPanel.removeAllViews();
        KeyboardTheme theme = KeyboardTheme.load(this);
        GradientDrawable panel = new GradientDrawable();
        panel.setColor(theme.background);
        panel.setCornerRadius(dp(14));
        panel.setStroke(dp(1), theme.border);
        previewPanel.setBackground(panel);

        addPreviewRow(theme, new String[]{"q", "w", "e", "r", "t"});
        addPreviewRow(theme, new String[]{"a", "s", "d", "f", "g"});
        addPreviewRow(theme, new String[]{"\u025b", "\u0254", "space"});
        addPreviewRow(theme, new String[]{"?123", "\ud83d\ude00", "\u2699"});
    }

    private void addPreviewRow(KeyboardTheme theme, String[] keys) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams rowLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        rowLp.bottomMargin = dp(4);
        row.setLayoutParams(rowLp);
        for (String key : keys) {
            TextView cell = new TextView(this);
            cell.setText(key);
            cell.setTextSize(14f);
            cell.setGravity(Gravity.CENTER);
            cell.setTextColor(theme.text);
            cell.setMinHeight(dp(34));
            cell.setBackground(theme.keyDrawable(this, false));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0,
                    LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
            lp.setMargins(dp(2), 0, dp(2), 0);
            cell.setLayoutParams(lp);
            row.addView(cell);
        }
        previewPanel.addView(row);
    }

    private int defaultFor(String prefKey) {
        if (KeyboardSettings.KEY_CUSTOM_BG.equals(prefKey)) return KeyboardTheme.LIGHT.background;
        if (KeyboardSettings.KEY_CUSTOM_KEY.equals(prefKey)) return KeyboardTheme.LIGHT.key;
        if (KeyboardSettings.KEY_CUSTOM_ACTION.equals(prefKey)) return KeyboardTheme.LIGHT.actionKey;
        if (KeyboardSettings.KEY_CUSTOM_TEXT.equals(prefKey)) return KeyboardTheme.LIGHT.text;
        return KeyboardTheme.LIGHT.accent;
    }

    private GradientDrawable colorBox(int color, int border) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(color);
        drawable.setCornerRadius(dp(9));
        drawable.setStroke(dp(1), border);
        return drawable;
    }

    private int indexOf(String[] values, String value) {
        for (int i = 0; i < values.length; i++) {
            if (values[i].equals(value)) return i;
        }
        return -1;
    }

    private Bitmap decodeSampledFile(File file, int maxDimension) {
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(file.getAbsolutePath(), bounds);
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null;
        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inSampleSize = sampleSize(bounds.outWidth, bounds.outHeight, maxDimension);
        return BitmapFactory.decodeFile(file.getAbsolutePath(), options);
    }

    private Bitmap decodeSampledUri(Uri uri, int maxDimension) throws IOException {
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        InputStream input = getContentResolver().openInputStream(uri);
        if (input == null) return null;
        try {
            BitmapFactory.decodeStream(input, null, bounds);
        } finally {
            input.close();
        }
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null;

        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inSampleSize = sampleSize(bounds.outWidth, bounds.outHeight, maxDimension);
        input = getContentResolver().openInputStream(uri);
        if (input == null) return null;
        try {
            return BitmapFactory.decodeStream(input, null, options);
        } finally {
            input.close();
        }
    }

    private int sampleSize(int width, int height, int maxDimension) {
        int largest = Math.max(width, height);
        int sample = 1;
        while (largest / sample > maxDimension) {
            sample *= 2;
        }
        return sample;
    }

    private Bitmap rotateForExif(Uri uri, Bitmap bitmap) {
        int orientation = ExifInterface.ORIENTATION_NORMAL;
        InputStream input = null;
        try {
            input = getContentResolver().openInputStream(uri);
            if (input != null) {
                ExifInterface exif = new ExifInterface(input);
                orientation = exif.getAttributeInt(ExifInterface.TAG_ORIENTATION,
                        ExifInterface.ORIENTATION_NORMAL);
            }
        } catch (Exception ignored) {
        } finally {
            if (input != null) {
                try {
                    input.close();
                } catch (IOException ignored) {
                }
            }
        }

        int degrees = 0;
        if (orientation == ExifInterface.ORIENTATION_ROTATE_90) degrees = 90;
        else if (orientation == ExifInterface.ORIENTATION_ROTATE_180) degrees = 180;
        else if (orientation == ExifInterface.ORIENTATION_ROTATE_270) degrees = 270;
        if (degrees == 0) return bitmap;

        Matrix matrix = new Matrix();
        matrix.postRotate(degrees);
        Bitmap rotated = Bitmap.createBitmap(bitmap, 0, 0, bitmap.getWidth(), bitmap.getHeight(), matrix, true);
        if (rotated != bitmap) bitmap.recycle();
        return rotated;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
