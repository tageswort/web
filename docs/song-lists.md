# Song lists

The Liturgy Helper suggests songs from a song list. A list names songs by title and songbook number and says where they fit: the part of Mass, the season, and particular celebrations. **A list never holds lyrics, melodies, or scans.** Those belong to their publishers, and the format rejects any field it doesn't know.

Every list uses the same format, whether it is built into Tageswort, published on request, or used in a fork. [`public/repertoires/schema.json`](../public/repertoires/schema.json) describes it as a JSON Schema, and [`public/assets/repertoire.js`](../public/assets/repertoire.js) checks it.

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
| `themes` | Optional. Themes from the list below, matched with the themes of the day's readings |
| `language` | Optional. The language the song is sung in when it differs from the list's, as a code such as `la` (Latin), `su` (Sundanese), `jv` (Javanese), or `mi` (Maori) |
| `note` | Optional. Why the song fits, in up to 200 characters |

## How suggestions are chosen

For each part of Mass, the Liturgy Helper suggests up to five songs. Songs for the day's celebration come first. Songs for the season and songs without a season or celebration, which fit any time, follow, ranked by the themes they share with the day's readings. A song for Advent, Christmas, Lent, or Easter stays ahead of any song for any time. In Ordinary Time, a song for any time that shares three themes with the readings comes before a song for Ordinary Time that shares none. Songs that name another season or celebration are left out, and the order of the list breaks ties. The team can always change the suggestions by hand.

Songs in the list's own language come first. When a list has songs in more than one language, the Liturgy Helper offers a song language for the plan, for a Mass in Latin or Sundanese, for example. Songs in that language then come first for every part, in the usual order among themselves, and other songs fill in where none fits. Changing the choice replaces the songs taken from the list and keeps titles typed by hand.

`public/api/reading-themes.json` gives the themes of the readings for every Sunday and feast in the three-year cycle. The Liturgy Helper shows them above the readings. These are the themes:

`hope`, `waiting`, `light`, `joy`, `peace`, `faith`, `trust`, `love`, `mercy`, `forgiveness`, `conversion`, `healing`, `calling`, `mission`, `service`, `word`, `prayer`, `eucharist`, `baptism`, `shepherd`, `kingdom`, `justice`, `humility`, `praise`, `thanksgiving`, `creation`, `cross`, `resurrection`, `spirit`, `unity`, `family`, `mary`

## Using a list

- **Built in:** `default-<language>.json` holds the suggestions for each language. In the English list, the parts and seasons of most hymns follow the [liturgy planning guides of the Saint Michael Hymnal](https://www.stmichaelhymnal.com/ordo/).
- **On request:** Lists stay at the level of a songbook, such as Puji Syukur. A community whose songbook is missing writes to admin@tageswort.com, and the list is published for everyone if it fits. Any other song, such as one the community likes from elsewhere, is typed into the plan. A list can hold up to 1,000 songs in 50 KB.
- **Published:** Lists named in `public/repertoires/index.json` appear in Settings for everyone, and a community link can select one with `&repertoire=<id>`.
- **Forks:** A fork can put its own lists in `public/repertoires`.

## From a spreadsheet

A community can collect its songs in a spreadsheet with the columns `approved`, `book`, `number`, `title`, `language`, `parts`, `seasons`, `celebrations`, `themes`, and `note`. Several parts, seasons, celebrations, or themes are separated by spaces. Only rows marked `yes` in `approved` are used, if that column exists. Commas or semicolons can separate the columns. Save it as CSV and convert it:

```sh
node tools/song-list-from-csv.mjs songs.csv --id kki-auckland --name "KKI Auckland" \
  --language id --songbook "ps=Puji Syukur=PS" > public/repertoires/kki-auckland.json
```

The command stops with an explanation if the list doesn't meet the format.
