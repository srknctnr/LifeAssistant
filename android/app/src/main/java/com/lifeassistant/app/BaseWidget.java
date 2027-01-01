package com.lifeassistant.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import java.time.LocalDate;

abstract class BaseWidget extends AppWidgetProvider {

    /** draws one widget; snapshot is null when there is nothing to show */
    abstract RemoteViews draw(Context context, Snapshot snapshot, int heightDp);

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        Snapshot snapshot = Snapshot.load(context, LocalDate.now());
        for (int id : ids) update(context, manager, id, snapshot);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id,
            Bundle options) {
        update(context, manager, id, Snapshot.load(context, LocalDate.now()));
    }

    private void update(Context context, AppWidgetManager manager, int id, Snapshot snapshot) {
        int height = manager.getAppWidgetOptions(id)
                .getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        manager.updateAppWidget(id, draw(context, snapshot, height == 0 ? 180 : height));
    }

    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        BaseWidget[] all = {
            new TodayWidget(), new MarketWidget(), new PurchaseWidget(), new SayWidget()
        };
        for (BaseWidget widget : all) {
            int[] ids = manager.getAppWidgetIds(new ComponentName(context, widget.getClass()));
            if (ids.length > 0) widget.onUpdate(context, manager, ids);
        }
    }

    static void opens(Context context, RemoteViews views, int view, String path) {
        views.setOnClickPendingIntent(view, PendingIntent.getActivity(context, 0,
                MainActivity.open(context, path),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
    }

    static void show(RemoteViews views, int view, boolean visible) {
        views.setViewVisibility(view, visible ? View.VISIBLE : View.GONE);
    }

    static void text(RemoteViews views, int view, String text) {
        views.setTextViewText(view, text == null ? "" : text);
        show(views, view, text != null && !text.isEmpty());
    }
}
