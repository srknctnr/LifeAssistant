package com.lifeassistant.app;

import android.content.Context;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/** the day at a glance: what can be spent, what comes next */
public class TodayWidget extends BaseWidget {
    private static final int[] ROWS = {R.id.row1, R.id.row2, R.id.row3};
    private static final int[] TIMES = {R.id.time1, R.id.time2, R.id.time3};
    private static final int[] TITLES = {R.id.title1, R.id.title2, R.id.title3};

    @Override
    RemoteViews draw(Context context, Snapshot snapshot, int heightDp) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_today);
        JSONObject day = snapshot == null ? null : snapshot.day;
        String money = day == null ? null : Snapshot.text(day, "money");

        text(views, R.id.label, day == null ? null
                : money == null ? context.getString(R.string.no_income) : day.optString("label"));
        text(views, R.id.money, money);
        views.setTextColor(R.id.money, context.getColor(
                day != null && day.optBoolean("over") ? R.color.widget_warning
                        : R.color.widget_on_money));
        show(views, R.id.add, day != null);

        JSONArray items = day == null ? new JSONArray() : day.optJSONArray("items");
        int count = items == null ? 0 : items.length();
        int fits = heightDp >= 210 ? 3 : heightDp >= 165 ? 2 : heightDp >= 130 ? 1 : 0;
        for (int i = 0; i < ROWS.length; i++) {
            boolean visible = i < fits && i < count;
            show(views, ROWS[i], visible);
            if (!visible) continue;
            JSONObject item = items.optJSONObject(i);
            views.setTextViewText(TIMES[i], item.optString("time"));
            views.setTextViewText(TITLES[i], item.optString("title"));
        }
        text(views, R.id.empty, day == null ? context.getString(R.string.open_to_fill)
                : count == 0 && fits > 0 ? context.getString(R.string.free_day) : null);

        opens(context, views, android.R.id.background, "/");
        opens(context, views, R.id.add, "/?add=harcama");
        return views;
    }
}
