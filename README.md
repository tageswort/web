# Tageswort web

The public website uses static HTML, CSS, and JavaScript. Verse supplies the Bible edition and liturgical calendar snapshot. Published reflection and planning JSON contain the material for readers. The production selection job and its inputs live in the private recipes repository.

## Preview on Delphi

From this repository, prepare the 2027 calendar using the sibling Verse checkout.

```sh
gzip -dc ../verse/data/liturgy-2027.json.gz > public/api/liturgy-2027.json
python3 -m http.server 8815 --bind 127.0.0.1 --directory public
```

The site uses the browser locale to suggest a default calendar and provides an override in Settings. Calendar, appearance, rosary position, and novena progress use browser storage.

Liturgy Helper shows the celebration from the Sunday that begins the selected service week. The bundled 2026 supplement covers the four Sundays of Advent and Holy Family using the same Liturgical Calendar API and Year B citation corpus as the Verse snapshot. The calendar data license applies to both files.

The browser can generate a draft for a regular Sunday Mass with bundled readings. It uses built-in seasonal suggestions and keeps the draft in browser storage by calendar and date. The completed plan can be printed, exported as versioned JSON, or opened as a draft in the user's email app.

The public Cloudflare tunnel points at the Delphi static origin on port 8805. The live document root is `~/Library/Application Support/Tageswort/site`. The featured reflection is served from `/api/reflection.json`; preserve the published JSON when updating the site's page assets.
