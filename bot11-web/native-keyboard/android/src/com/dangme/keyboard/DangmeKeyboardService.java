package com.dangme.keyboard;

import android.inputmethodservice.InputMethodService;
import android.view.View;
import android.view.inputmethod.InputConnection;

public class DangmeKeyboardService extends InputMethodService {
    @Override
    public View onCreateInputView() {
        return getLayoutInflater().inflate(R.layout.keyboard, null);
    }

    @Override
    public boolean onKeyDown(int keyCode, android.view.KeyEvent event) {
        InputConnection ic = getCurrentInputConnection();
        if (ic != null) {
            ic.commitText(String.valueOf((char) keyCode), 1);
        }
        return true;
    }
}
