# Tageswort web

The public website uses static HTML, CSS, and JavaScript. Verse supplies the Bible edition and liturgical calendar snapshot. Published reflection and planning JSON contain the material for readers. The job that selects and drafts it lives in the [recipes repository](https://github.com/tageswort/recipes), and its private inputs stay on the computer that runs it.

## Preview on Delphi

From this repository, prepare the 2026 and 2027 calendars using the sibling Verse checkout.

```sh
(cd ../verse && go run ./cmd/calendar-export -out ../tageswort-web/public/api/calendar)
python3 -m http.server 8815 --bind 127.0.0.1 --directory public
```

Each calendar and each language has its own file, so a reader downloads the ones in use. Run `npm test` for the checks. They need Node 22 or later and no packages.

The site uses the time zone and browser locale to suggest a calendar, and the browser language to choose the text. Settings overrides both. `?lang=de` opens the site in a given language. Calendar, language, appearance, rosary position, novena progress, liturgy plans, and the reader's own prayers use browser storage. A chosen date stands in the address, as in `#readings/2026-12-25` or `#liturgy/2027-01-03`; without one, the views follow the day and the coming Sunday. A Sunday can have several Masses: each further one starts as a copy of the open plan without its ministers and notes, and is saved and synced on its own. On a solemnity whose Masses have different readings, such as Pentecost with its vigil Mass, each plan says which Mass it is for.

The Liturgy Helper covers the usual Eucharist only. Whatever a community adds to it, such as the Stations of the Cross, another prayer, or an event, goes into items of free text with a place in the celebration (`additions.js`). A timeline (`timeline.js`) can be switched on: it counts from the beginning of the Mass with minutes that can be changed.

Every part of the Mass stands in its place in the plan, from the greeting to the dismissal (`mass-order.js`). Each opens to show who leads it, what fits the day, and the words of the people's prayers. Fixed rules decide about the Gloria, Alleluia, sequence, genuflection, and vestments from the calendar. The explanations are our own summaries with the numbers of the General Instruction of the Roman Missal; AI helped to draft them, and no Church authority has reviewed them. The words appear in Latin. Only the Apostles' Creed and the Our Father also appear in each language, in the usual words, because publishers hold the rights to modern translations of the Missal. In French they are links, because AELF allows its texts on other websites only with permission. The homily belongs to an ordained minister, so the planner suggests nothing for it.

Readers can save up to 100 prayers of their own (`my-prayers.js`), from an intention in a plan or in Settings, and use them in any plan. Each one is a document of its own, and a changed prayer is a new document, so devices that sync don't overwrite each other's prayers, even if both change the same one. An AI draft can be saved only after someone has changed it.

## Languages and calendars

The site is available in Dutch, English, French, German, Indonesian, Italian, Portuguese, Spanish, and Tagalog. `public/assets/locales/en.js` is the template for a translation.

1. Copy `en.js`, translate it, and add `books` and `citation` as in the other locales. `citation` sets the separator and the Psalm numbering: `hebrew`, `hebrew-vulgate` for 72 (71), or `vulgate` for 71 (72).
2. Add the language to `languages` in `i18n.js`.
3. Add the language to `cmd/calendar-snapshot/names.json` in Verse and rebuild the event names there.
4. Add `public/api/reflection.<language>.json` with the featured verse from a Bible edition that permits it.
5. Add `public/repertoires/default-<language>.json` with song titles and the names in `public/novenas/index.json`.
6. Count the language in `home.intro` of every locale and in the previews of `index.html`.

The translations, prayers, and hymn suggestions need a review by a native speaker who knows the local liturgy. Citations are the English calendar citations written the way each language prints them. Verse numbers can differ from a local lectionary in books such as Sirach.

### Song lists

The Liturgy Helper suggests songs from a [song list](docs/song-lists.md): titles and songbook numbers with the parts of Mass, seasons, and celebrations they suit, never lyrics. Each language has a built-in list in `public/repertoires`. The Indonesian list names songs from Puji Syukur by title and number. Published lists appear in Settings for everyone; [docs/song-lists.md](docs/song-lists.md) describes how a community's songbook gets there. Any other song can be typed into a plan.

### Communities abroad

The calendar and the language are separate choices. A calendar follows the country where people go to Mass, and the language is the one they pray in. An Indonesian community in Auckland uses the New Zealand calendar in Indonesian. Settings explains both and offers a link such as `/?lang=id&calendar=nz` for a community to share. On a device without saved settings the link becomes the reader's setting. Otherwise it applies to that visit only.

Calendars come from Verse. After adding one there, add it to `profiles.js` with its country, time zones, and an official page for the readings. The tests compare the two lists.

The logo is `public/icons/logo.svg`. `favicon.svg` is a simpler version for small sizes, and the PNG files next to them are rendered from these two.

Every asset is requested with the same `?v=` number. Raise it in all files whenever an asset changes, before publishing. Browsers and Cloudflare keep a versioned asset for up to a year.

Liturgy Helper opens the coming Sunday and offers the next solemnity on a weekday, such as Christmas, when it is less than two weeks away.

## Daily reflection

The home page looks for the reflection of the reader's date, calendar, and language, such as `/api/reflections/nz/en/2027-01-03.json`, and shows its verse with the reason it was chosen. The recipes publish these files. Without one for the day, the page shows the featured verse in `/api/reflection.json` or `/api/reflection.<language>.json`.

The browser can draft the Mass of a Sunday or a solemnity with bundled readings. Ash Wednesday, the days from Holy Thursday to the Easter Vigil, and All Souls have an order of their own and can't be planned yet. It uses built-in seasonal suggestions and keeps the draft in browser storage by calendar and date. The completed plan can be printed, exported as versioned JSON, or opened as a draft in the user's email app.

## Accounts

Accounts are optional and off by default. With an account, settings, prayer progress, liturgy plans, and the reader's own prayers follow the reader to other devices. The site stays static: the browser talks directly to a [Supabase](https://supabase.com) project, which handles sign-in with Google, Apple, Microsoft, GitHub, or Facebook. The web server never receives passwords, tokens, or synced data. The browser keeps the session.

[Turn on sign-in with Supabase](docs/supabase-setup.md) explains the setup step by step. In short:

1. Create a Supabase project and run `supabase/schema.sql`. Row level security limits each reader to their own documents.
2. Set the Site URL and Redirect URLs, and turn on the providers you want.
3. Put the project URL, the publishable key, and the providers in `api/account.json` in the live document root.

The publishable key is meant for browsers. The site refuses a secret key. Use of a prayer site reveals religious belief, so keep the notices in `public/privacy`, `public/terms`, and their German versions in `public/datenschutz` and `public/nutzungsbedingungen` up to date. Readers can delete their account and its data in Settings.

An account can hold 500 documents and 1 MB in total, so a few accounts can't fill the database for everyone. Sync keeps the version of each document that was edited last. A change is sent after a moment, and an open page asks every 15 seconds for the times of the edits, until it hasn't been used for 10 minutes. It downloads the documents only when one of them has changed. Signing out removes prayer progress, plans, and saved prayers from the browser once they are saved to the account.

## Planned: parish accounts

A later release will add multi-tenant parish accounts, so that a team can share its own prayers:

- **One space for each parish.** Row level security separates the parishes, and only the members of a parish can read or change its prayers.
- **On request and verified.** The request is checked with the parish office. The check says who uses the account, not that anyone approved the prayers.
- **Free within a limit,** such as 1 MB for each parish, which is room for more than a thousand prayers.

Still open are the roles in a team, how members are invited and removed, and the rules for names and for texts under copyright. The notices on privacy and the terms have to cover all of that first. Parishes that would like to take part can write to admin@tageswort.com.

## Publishing

The public Cloudflare tunnel points at the Delphi static origin on port 8805. The live document root is `~/Library/Application Support/Tageswort/site`. The live site is served by `serve.py`, which adds security headers such as a content security policy, never lists directories, never serves hidden files, and keeps sign-in codes out of its log. It also names the canonical address of each page in a `Link` header, because the home page is one file for every language. The policy allows connections only to this site and to the sign-in service in `api/account.json`, so restart the server after changing that address. The LaunchAgent `com.tageswort.public-origin` runs a copy next to the live folder, so changes in this repository only take effect on the next update:

```sh
/opt/homebrew/bin/python3 "$HOME/Library/Application Support/Tageswort/serve.py" --port 8805 --bind 127.0.0.1 --directory "$HOME/Library/Application Support/Tageswort/site"
```

Update the live site from this repository with `tools/deploy.sh`. It leaves the published JSON alone, above all the dated reflections and intentions, and adds files the live site doesn't have yet. Build `public/bible` first if it is missing ([docs/bible-texts.md](docs/bible-texts.md)).

After changing `serve.py`, copy it next to the site and restart the server with `launchctl kickstart -k gui/$(id -u)/com.tageswort.public-origin`. The script deletes nothing. Pages that were opened before an update still use the older `/api/liturgy-2027.json` and `/api/sundays-2026.json`.

## License

The code, translations, and hymn suggestions use the [MIT License](LICENSE). Other material keeps its own terms:

- The calendar data derives from the Liturgical Calendar API under the [Apache License 2.0](public/data/liturgical-calendar.LICENSE).
- The Bible texts in `public/bible`, built by `tools/bible-texts.sh`, come from public-domain editions published by eBible.org: the World English Bible (Catholic), the Douay-Rheims (1899), and the Clementine Vulgate. See [docs/bible-texts.md](docs/bible-texts.md).
- The Bible index (`public/data/bible-index.json`) is adapted from the versification mappings of the Copenhagen Alliance under [CC BY-SA 4.0](public/data/bible-index.LICENSE). See [docs/bible-index.md](docs/bible-index.md).
- The featured verses come from Bible editions published by [eBible.org](https://ebible.org). Each file names its edition. All are in the public domain, except the Indonesian verse from Alkitab Yang Terbuka (AYT), © YLSA, which is quoted unchanged for non-commercial use under its Creative Commons license.
- `public/assets/vendor` contains supabase-js under its own [MIT License](public/assets/vendor/supabase-js.LICENSE).
- The Rosary prayers are traditional texts. The English Apostles' Creed in `public/assets/locales/en.js` is not under the MIT License: The English translation of the Apostles' Creed from *The Roman Missal* © 2010, International Commission on English in the Liturgy Corporation. All rights reserved. [ICEL's policies](https://icelweb.org/PubPolicy.PDF) (page 25) allow it on non-commercial websites that charge no access fee, subject to ICEL's conditions, among them the exact text and this notice. They give no permission for any other use. If you run a copy of this site, check that yours meets the conditions, or remove the text.
