# Song lists

The Liturgy Helper suggests songs from a song list. A list names songs by title and songbook number and says where they fit: the part of Mass, the season, and particular celebrations. **A list never holds lyrics, melodies, or scans.** Those belong to their publishers, and the format rejects any field it doesn't know.

Every list uses the same format, whether it is built into Tageswort, published for a community, imported by a parish team, or used in a fork. [`public/repertoires/schema.json`](../public/repertoires/schema.json) describes it as a JSON Schema, and [`public/assets/repertoire.js`](../public/assets/repertoire.js) checks it.

## Example

```json
{
  "format": "tageswort.repertoire/1",
  "id": "kki-auckland",
  "name": "Komunitas Katolik Indonesia Auckland",
  "language": "id",
  "songbooks": [{ "id": "ps", "title": "Puji Syukur", "short": "PS" }],
  "songs": [
    { "title": "O Datanglah Imanuel", "book": "ps", "number": "442", "parts": ["entrance", "closing"], "seasons": ["ADVENT"] },
    { "title": "Malam Kudus", "book": "ps", "number": "451", "parts": ["communion"], "celebrations": ["Christmas"], "note": "Loved by the whole community" }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `id` | Lowercase letters, digits, and hyphens. A published list is served as `<id>.json`. |
| `language` | The language of the titles, such as `id` or `en` |
| `songbooks` | Optional. `short` is the abbreviation shown with a number, as in "O Datanglah Imanuel (PS 442)". |
| `parts` | `entrance`, `gifts`, `communion`, or `closing` |
| `seasons` | `ADVENT`, `CHRISTMAS`, `LENT`, `EASTER_TRIDUUM`, `EASTER`, or `ORDINARY_TIME` |
| `celebrations` | Event keys from the calendar files, such as `Epiphany`, `Pentecost`, `ChristKing`, or `OrdSunday5` |
| `themes` | Optional and reserved for matching songs to the day's readings |
| `note` | Optional. Why the song fits, in up to 200 characters |

## How suggestions are chosen

For each part of Mass, the Liturgy Helper suggests up to five songs: first those for the day's celebration, then those for its season, then songs without a season or celebration, which fit any time. Songs that name another season or celebration are left out. Within each group the order of the list decides. The team can always change the suggestions by hand.

## Using a list

- **Built in:** `default-<language>.json` holds the suggestions for each language.
- **Imported:** In Settings, a team can import a list from a file. It stays in their browser, and in their account if they sign in, so it can stay private. A list can hold up to 1,000 songs in 50 KB, enough for several hundred songs with short notes.
- **Published:** Lists named in `public/repertoires/index.json` appear in Settings for everyone, and a community link can select one with `&repertoire=<id>`.
- **Forks:** A fork can put its own lists in `public/repertoires`.

## From a spreadsheet

A community can collect its songs in a spreadsheet with the columns `approved`, `book`, `number`, `title`, `parts`, `seasons`, `celebrations`, and `note`. Several parts, seasons, or celebrations are separated by spaces. Only rows marked `yes` in `approved` are used, if that column exists. Save it as CSV and convert it:

```sh
node tools/song-list-from-csv.mjs songs.csv --id kki-auckland --name "KKI Auckland" \
  --language id --songbook "ps=Puji Syukur=PS" > public/repertoires/kki-auckland.json
```

The command stops with an explanation if the list doesn't meet the format.
