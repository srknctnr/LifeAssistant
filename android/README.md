# Android shell

One activity with a WebView on the live site, and four home screen widgets.
No Capacitor: the page needs six things from the phone (widget data, theme,
dictation, opening a calendar file, external links, sign-in in the browser) and `MainActivity` is all
of them.

- The page talks to the shell through `window.LifeApp`, which exists only on
  our own origin. The other end is `src/lib/native-app.ts`.
- Widgets never fetch. The app hands over eight prepared days
  (`src/features/widget/snapshot.ts`) and each widget picks today's.
- Signing out clears them.

`./gradlew :app:testDebugUnitTest` also draws every widget to
`app/build/widgets/*.png`. To point the shell at another deployment, set
`APP_URL` when building.
