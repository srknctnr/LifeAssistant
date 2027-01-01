package com.lifeassistant.app;

import android.content.Context;
import android.widget.RemoteViews;

import org.json.JSONObject;

/** the big purchase closest to being paid for */
public class PurchaseWidget extends BaseWidget {
    @Override
    RemoteViews draw(Context context, Snapshot snapshot, int heightDp) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_purchase);
        JSONObject item = snapshot == null ? null : snapshot.data.optJSONObject("purchase");
        text(views, R.id.name, item == null
                ? context.getString(snapshot == null ? R.string.open_to_fill : R.string.no_purchase)
                : item.optString("name"));
        text(views, R.id.percent, item == null ? null : "%" + item.optInt("percent"));
        text(views, R.id.saved, item == null ? null : item.optString("saved"));
        text(views, R.id.line, item == null ? null : item.optString("line"));
        show(views, R.id.bar, item != null);
        if (item != null) views.setProgressBar(R.id.bar, 100, item.optInt("percent"), false);
        opens(context, views, android.R.id.background,
                item == null ? "/lists?tab=buyuk" : item.optString("path"));
        return views;
    }
}
