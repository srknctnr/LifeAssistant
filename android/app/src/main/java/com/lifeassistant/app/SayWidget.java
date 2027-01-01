package com.lifeassistant.app;

import android.content.Context;
import android.widget.RemoteViews;

/** one tap to the sentence box */
public class SayWidget extends BaseWidget {
    @Override
    RemoteViews draw(Context context, Snapshot snapshot, int heightDp) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_say);
        opens(context, views, android.R.id.background, "/say");
        return views;
    }
}
