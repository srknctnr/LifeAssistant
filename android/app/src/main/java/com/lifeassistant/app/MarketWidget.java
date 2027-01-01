package com.lifeassistant.app;

import android.content.Context;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/** what is still to buy */
public class MarketWidget extends BaseWidget {
    @Override
    RemoteViews draw(Context context, Snapshot snapshot, int heightDp) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_list);
        JSONObject market = snapshot == null ? null : snapshot.data.optJSONObject("market");
        int open = market == null ? 0 : market.optInt("open");
        views.setTextViewText(R.id.heading, context.getString(R.string.widget_market));
        text(views, R.id.count, open > 0 ? String.valueOf(open) : null);

        StringBuilder lines = new StringBuilder();
        JSONArray names = market == null ? null : market.optJSONArray("names");
        int fits = Math.max(1, Math.min(8, (heightDp - 62) / 22));
        for (int i = 0; names != null && i < names.length() && i < fits; i++) {
            if (i > 0) lines.append('\n');
            lines.append(names.optString(i));
        }
        views.setTextViewText(R.id.lines, market == null ? context.getString(R.string.open_to_fill)
                : open == 0 ? context.getString(R.string.nothing_to_buy) : lines);
        opens(context, views, android.R.id.background, "/lists");
        return views;
    }
}
