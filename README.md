# Tageswort web

The public website uses static HTML, CSS, and JavaScript. Verse supplies the Bible edition and liturgical calendar snapshot. Published reflection and planning JSON contain the material for readers. The production selection job and its inputs live in the private recipes repository.

## Preview on Delphi

From this repository, prepare the 2026 and 2027 calendars using the sibling Verse checkout.

```sh
(cd ../verse && go run ./cmd/calendar-export -out ../tageswort-web/public/api/calendar)
python3 -m http.server 8815 --bind 127.0.0.1 --directory public
```

Each calendar and each language has its own file, so a reader downloads the ones in use. Run `npm test` for the checks. They need Node 22 or later and no packages.

The site uses the time zone and browser locale to suggest a calendar, and the browser language to choose the text. Settings overrides both. `?lang=de` opens the site in a given language. Calendar, language, appearance, rosary position, novena progress, and liturgy plans use browser storage.

## Languages and calendars

The site is available in Dutch, English, French, German, Italian, Portuguese, and Spanish. `public/assets/locales/en.js` is the template for a translation.

1. Copy `en.js`, translate it, and add `books` and `citation` as in the other locales. `citation` sets the separator and the Psalm numbering: `hebrew`, `hebrew-vulgate` for 72 (71), or `vulgate` for 71 (72).
2. Add the language to `languages` in `i18n.js`.
3. Add the language to `cmd/calendar-snapshot/names.json` in Verse and rebuild the event names there.
4. Add `public/api/reflection.<language>.json` with the featured verse from a Bible edition that permits it.

The translations, prayers, and hymn suggestions need a review by a native speaker who knows the local liturgy. Citations are the English calendar citations written the way each language prints them. Verse numbers can differ from a local lectionary in books such as Sirach.

Calendars come from Verse. After adding one there, add it to `profiles.js` with its country, time zones, and an official page for the readings. The tests compare the two lists.

The logo is `public/icons/logo.svg`. `favicon.svg` is a simpler version for small sizes, and the PNG files next to them are rendered from these two.

Every asset is requested with the same `?v=` number. Raise it in all files when assets change, because browsers and Cloudflare keep old copies.

Liturgy Helper shows the celebration from the Sunday that begins the selected service week.

## Daily reflection

The home page looks for the reflection of the reader's date, calendar, and language, such as `/api/reflections/nz/en/2027-01-03.json`, and shows its verse with the reason it was chosen. The private recipes repository publishes these files. Without one for the day, the page shows the featured verse in `/api/reflection.json` or `/api/reflection.<language>.json`.

The browser can generate a draft for a regular Sunday Mass with bundled readings. It uses built-in seasonal suggestions and keeps the draft in browser storage by calendar and date. The completed plan can be printed, exported as versioned JSON, or opened as a draft in the user's email app.

## Accounts

Accounts are optional and off by default. With an account, settings, prayer progress, and liturgy plans follow the reader to other devices. The site stays static: the browser talks directly to a [Supabase](https://supabase.com) project, which handles sign-in with Google, Apple, Microsoft, GitHub, or Facebook. The web server never receives passwords, tokens, or synced data. The browser keeps the session.

[Turn on sign-in with Supabase](docs/supabase-setup.md) explains the setup step by step. In short:

1. Create a Supabase project and run `supabase/schema.sql`. Row level security limits each reader to their own documents.
2. Set the Site URL and Redirect URLs, and turn on the providers you want.
3. Put the project URL, the publishable key, and the providers in `api/account.json` in the live document root.

The publishable key is meant for browsers. The site refuses a secret key. Use of a prayer site reveals religious belief, so keep the notices in `public/privacy`, `public/terms`, and their German versions in `public/datenschutz` and `public/nutzungsbedingungen` up to date. Readers can delete their account and its data in Settings.

Sync keeps the version of each document that was edited last. Signing out removes prayer progress and plans from the browser once they are saved to the account.

## Publishing

The public Cloudflare tunnel points at the Delphi static origin on port 8805. The live document root is `~/Library/Application Support/Tageswort/site`. Update the live site from this repository with these two commands. The first one leaves the published JSON alone. The second one adds files the live site doesn't have yet.

```sh
SITE="$HOME/Library/Application Support/Tageswort/site"
rsync -a --exclude '/api/account.json' --exclude '/api/reflection*.json' public/ "$SITE/"
rsync -a --ignore-existing public/api/ "$SITE/api/"
```

Neither command deletes anything. Pages that were opened before an update still use the older `/api/liturgy-2027.json` and `/api/sundays-2026.json`.

## License

The code, translations, and hymn suggestions use the [MIT License](LICENSE). Other material keeps its own terms:

- The calendar data derives from the Liturgical Calendar API under the [Apache License 2.0](public/data/liturgical-calendar.LICENSE).
- The featured verses come from public domain Bible editions published by [eBible.org](https://ebible.org). Each file names its edition.
- `public/assets/vendor` contains supabase-js under its own [MIT License](public/assets/vendor/supabase-js.LICENSE).
- The Rosary prayers are traditional texts.
