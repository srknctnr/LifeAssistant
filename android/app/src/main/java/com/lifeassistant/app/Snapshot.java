package com.lifeassistant.app;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.LocalDate;

/** what the app last told the widgets; see src/features/widget/snapshot.ts */
final class Snapshot {
    private static final String FILE = "widget";
    private static final String KEY = "snapshot";

    final JSONObject data;
    /** today's entry, or null once the prepared week has run out */
    final JSONObject day;

    private Snapshot(JSONObject data, JSONObject day) {
        this.data = data;
        this.day = day;
    }

    static void save(Context context, String json) {
        SharedPreferences.Editor editor =
                context.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit();
        if (json == null) editor.remove(KEY);
        else editor.putString(KEY, json);
        // the process may be gone a moment after the app is left
        editor.commit();
    }

    /** null when signed out or never opened */
    static Snapshot load(Context context, LocalDate today) {
        String json = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
                .getString(KEY, null);
        if (json == null) return null;
        try {
            JSONObject data = new JSONObject(json);
            if (data.getInt("version") != 1) return null;
            JSONArray days = data.getJSONArray("days");
            for (int i = 0; i < days.length(); i++) {
                JSONObject day = days.getJSONObject(i);
                if (today.toString().equals(day.getString("date"))) {
                    return new Snapshot(data, day);
                }
            }
            return new Snapshot(data, null);
        } catch (JSONException broken) {
            return null;
        }
    }

    static String text(JSONObject object, String key) {
        return object.isNull(key) ? null : object.optString(key, null);
    }
}
