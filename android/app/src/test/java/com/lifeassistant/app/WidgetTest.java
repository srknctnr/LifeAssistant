package com.lifeassistant.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.net.Uri;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.TextView;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

import java.io.File;
import java.io.FileOutputStream;
import java.time.LocalDate;

@RunWith(RobolectricTestRunner.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = 35, qualifiers = "tr-rTR-xhdpi")
public class WidgetTest {
    private static final LocalDate DAY = LocalDate.of(2027, 1, 1);
    private static final String DATA = "{\"version\":1,\"days\":["
            + "{\"date\":\"2027-01-01\",\"money\":\"₺550\",\"label\":\"Bugün harcayabilirsin\","
            + "\"over\":false,\"items\":[{\"time\":\"19:30\",\"title\":\"Annemlerde yemek\"},"
            + "{\"time\":\"Akşam\",\"title\":\"Menemen\"}]},"
            + "{\"date\":\"2027-01-02\",\"money\":null,\"label\":\"\",\"over\":false,\"items\":[]}],"
            + "\"market\":{\"open\":3,\"names\":[\"Domates\",\"Süt\",\"Ekmek\"]},"
            + "\"purchase\":{\"name\":\"Kulaklık\",\"percent\":60,\"saved\":\"₺7.500 / ₺12.500\","
            + "\"line\":\"Ayda ₺2.500\",\"path\":\"/lists/urun/b\"}}";

    private Context context;

    @Before
    public void setUp() {
        context = RuntimeEnvironment.getApplication();
        Snapshot.save(context, DATA);
    }

    private View draw(BaseWidget widget, LocalDate day, int width, int height) {
        return widget.draw(context, Snapshot.load(context, day), height)
                .apply(context, new FrameLayout(context));
    }

    private String textOf(View view, int id) {
        TextView text = view.findViewById(id);
        return text.getVisibility() == View.VISIBLE ? text.getText().toString() : null;
    }

    @Test
    public void todayShowsMoneyAndPlans() {
        View view = draw(new TodayWidget(), DAY, 320, 180);
        assertEquals("₺550", textOf(view, R.id.money));
        assertEquals("Annemlerde yemek", textOf(view, R.id.title1));
        assertEquals(View.GONE, view.findViewById(R.id.row3).getVisibility());
        assertNull(textOf(view, R.id.empty));
    }

    @Test
    public void aShortWidgetKeepsTheMoney() {
        View view = draw(new TodayWidget(), DAY, 320, 110);
        assertEquals("₺550", textOf(view, R.id.money));
        assertEquals(View.GONE, view.findViewById(R.id.row1).getVisibility());
    }

    @Test
    public void tomorrowIsReadyWithoutOpeningTheApp() {
        View view = draw(new TodayWidget(), DAY.plusDays(1), 320, 180);
        assertNull(textOf(view, R.id.money));
        assertEquals(context.getString(R.string.no_income), textOf(view, R.id.label));
        assertEquals(context.getString(R.string.free_day), textOf(view, R.id.empty));
    }

    @Test
    public void anOldOrMissingSnapshotShowsNoFigures() {
        View old = draw(new TodayWidget(), DAY.plusDays(30), 320, 180);
        assertNull(textOf(old, R.id.money));
        assertEquals(context.getString(R.string.open_to_fill), textOf(old, R.id.empty));

        Snapshot.save(context, null);
        BaseWidget[] all = {
            new TodayWidget(), new MarketWidget(), new PurchaseWidget(), new SayWidget()
        };
        for (BaseWidget widget : all) draw(widget, DAY, 160, 160);
        assertNull(textOf(draw(new PurchaseWidget(), DAY, 160, 160), R.id.saved));
    }

    @Test
    public void aTapOpensThePage() {
        View view = draw(new PurchaseWidget(), DAY, 160, 160);
        view.findViewById(android.R.id.background).performClick();
        Intent intent = Shadows.shadowOf(RuntimeEnvironment.getApplication())
                .getNextStartedActivity();
        assertEquals("/lists/urun/b", intent.getStringExtra(MainActivity.EXTRA_PATH));
    }

    @Test
    public void onlyOwnAddressesStayInTheApp() {
        assertTrue(MainActivity.isOwn(Uri.parse(BuildConfig.APP_URL + "/week")));
        assertFalse(MainActivity.isOwn(Uri.parse("https://srknctnr.github.io.evil.com/LifeAssistant/")));
        assertFalse(MainActivity.isOwn(Uri.parse("https://srknctnr.github.io/other/")));
        assertFalse(MainActivity.isOwn(Uri.parse("http://srknctnr.github.io/LifeAssistant/")));
        assertEquals("/", MainActivity.safePath("//evil.com"));
        assertEquals("/", MainActivity.safePath(null));
        assertEquals("/say", MainActivity.safePath("/say"));
    }

    @Test
    public void signInComesBackToTheSignInPageOnly() {
        Intent back = new Intent(Intent.ACTION_VIEW,
                Uri.parse("com.lifeassistant.app://auth?code=a%2Bb"));
        assertEquals("/auth?code=a%2Bb", MainActivity.pathOf(back));
        back.setData(Uri.parse("com.lifeassistant.app://auth#error=access_denied"));
        assertEquals("/auth?error=access_denied", MainActivity.pathOf(back));
        back.setData(Uri.parse("com.lifeassistant.app://auth/../week"));
        assertEquals("/auth", MainActivity.pathOf(back));
        assertEquals("/say", MainActivity.pathOf(MainActivity.open(context, "/say")));
        assertNull(MainActivity.pathOf(new Intent(Intent.ACTION_MAIN)));
    }

    @Test
    public void theReturnAddressIsOurs() {
        Intent back = new Intent(Intent.ACTION_VIEW,
                Uri.parse("com.lifeassistant.app://auth?code=x"))
                .addCategory(Intent.CATEGORY_BROWSABLE)
                .addCategory(Intent.CATEGORY_DEFAULT);
        assertEquals(MainActivity.class.getName(),
                back.resolveActivity(context.getPackageManager()).getClassName());
    }

    /** pictures of every widget in app/build/widgets, to look at */
    @Test
    public void pictures() throws Exception {
        save(new TodayWidget(), "today", 320, 180);
        save(new TodayWidget(), "today-short", 320, 110);
        save(new MarketWidget(), "market", 160, 160);
        save(new PurchaseWidget(), "purchase", 160, 170);
        save(new SayWidget(), "say", 320, 60);
    }

    @Test
    @Config(qualifiers = "tr-rTR-night-xhdpi")
    public void picturesAtNight() throws Exception {
        save(new MarketWidget(), "market-night", 160, 160);
        save(new PurchaseWidget(), "purchase-night", 160, 170);
    }

    private void save(BaseWidget widget, String name, int widthDp, int heightDp) throws Exception {
        View view = draw(widget, DAY, widthDp, heightDp);
        float density = context.getResources().getDisplayMetrics().density;
        int width = Math.round(widthDp * density);
        int height = Math.round(heightDp * density);
        view.measure(View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY));
        view.layout(0, 0, width, height);
        Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        view.draw(new Canvas(bitmap));
        File folder = new File("build/widgets");
        folder.mkdirs();
        try (FileOutputStream out = new FileOutputStream(new File(folder, name + ".png"))) {
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, out);
        }
    }
}
