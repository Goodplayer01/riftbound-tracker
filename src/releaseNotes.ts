/** What changed per version, newest first, for the "Release Notes" link in the sidebar. A new version gets
 *  its entry here before `package.json` is bumped: `scripts/check_releasenotes.mjs` fails without one. */
export type ReleaseNote = { version: string; date: string; de: string[]; en: string[] }

export const RELEASES_URL = 'https://github.com/Goodplayer01/riftbound-tracker/releases'

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: '2.5.1',
    date: '2026-12-31',
    de: [
      'Offizielle Matches im neuen Look: oben deine Legend mit Winrate-Ring und bestem Ergebnis, darunter jedes Event als Säule aus Siegen und Niederlagen. Ein Klick auf eine Säule öffnet das Event im Verlauf',
      'Das eigene Protokoll sieht jetzt genauso aus',
      'Das große Kartenbild an der Maus folgt weich und wird beim Klick zum Bild in den Kartendetails',
      'Decks: In der Vorschau anderer Drucke scheinen keine Zahlen der Zeile darunter mehr durch',
    ],
    en: [
      'Official matches have a new look: your Legend on top with a win rate ring and your best finish, below it every event as a column of wins and losses. A click on a column opens that event in the history',
      'Your own log now looks the same',
      'The big card picture at the mouse follows smoothly and turns into the picture of the card details when you click',
      'Decks: numbers of the row below no longer shine through the preview of other prints',
    ],
  },
  {
    version: '2.5.0',
    date: '2026-12-31',
    de: ['Kartendetails: Der Scrollbalken neben dem Kartenbild ist weg. Geht es weiter, blendet der Text am Rand weich aus'],
    en: ['Card details: the scrollbar beside the card art is gone. Where there is more to read, the text fades out at the edge'],
  },
  {
    version: '2.4.8',
    date: '2026-12-31',
    de: ['Sicherheitsupdates für Pakete, die in der App stecken'],
    en: ['Security updates for packages the app is built with'],
  },
  {
    version: '2.4.7',
    date: '2026-12-31',
    de: ['Die App heißt jetzt einfach Deakrix. Deine Sammlung, Decks und Backups bleiben, wo sie sind. War die App an die Taskleiste angeheftet, heftest du sie einmal neu an'],
    en: ['The app is now simply called Deakrix. Your collection, decks and backups stay where they are. If you had the app pinned to the taskbar, pin it once more'],
  },
  {
    version: '2.4.6',
    date: '2026-12-31',
    de: [
      'Eine Karte fliegt beim Öffnen aus ihrer Kachel ins große Bild und beim Schließen zurück. Beim Blättern läuft die Seite dahinter mit, Fenster blenden sanft aus und Zahlen rollen beim Zählen',
      'Der Katalog öffnet schneller, und + und − reagieren dort sofort',
      'Zurück mit der Maus: Die Zurück-Taste schließt das Fenster, verlässt den Binder und geht dann zum vorigen Bereich. Ein Klick auf den offenen Bereich links führt an seinen Anfang, und die Set-Liste merkt sich die Stelle, an der du warst',
      'Strg+F springt ins Suchfeld der Ansicht',
      'Mehr Übersicht: ruhigere Suchlisten, eine dunkle Karte bei Local Events, Balken der Sets auf einer Höhe, und „Alle löschen“ ist nur noch ein kleines Symbol',
      'Bei 150 % Skalierung wird in Decks und Ausgeliehen nichts mehr abgeschnitten',
    ],
    en: [
      'A card flies out of its tile into the big picture when you open it, and back when you close it. The page behind follows while you browse, windows fade out and numbers roll as you count',
      'The catalogue opens faster, and + and − react at once there',
      'Back with the mouse: the back button closes the window, leaves the binder and then goes to the tab before. A click on the open tab on the left leads to its start, and the list of sets remembers where you were',
      'Ctrl+F jumps into the search field of the view',
      'Easier to read: calmer search lists, a dark map in Local Events, the bars of the sets at one height, and "Delete all" is only a small icon now',
      'At 150 % scaling nothing is cut off in Decks and Borrowed any more',
    ],
  },
  {
    version: '2.4.5',
    date: '2026-12-30',
    de: ['Turnier-Deckliste: Der Hinweis auf die App unten auf der Seite ist weg, lange Decklisten haben dafür etwas mehr Platz'],
    en: ['Tournament deck list: the note about the app at the bottom of the page is gone, which leaves long deck lists a little more room'],
  },
  {
    version: '2.4.4',
    date: '2026-12-30',
    de: ['Die Pfeile bei Export und Import sind jetzt richtig herum: Export zeigt nach oben, Import nach unten'],
    en: ['The arrows on Export and Import are the right way round now: Export points up, Import points down'],
  },
  {
    version: '2.4.3',
    date: '2026-12-27',
    de: ['Event-Fenster: „Exportieren“ macht aus der Spielerliste ein Bild für Discord, WhatsApp & Co. oder Text für eine Tabelle, so sortiert und gefiltert, wie du sie gerade siehst'],
    en: ['Event window: "Export" turns the player list into a picture for Discord, WhatsApp and co. or into text for a spreadsheet, sorted and filtered the way you see it'],
  },
  {
    version: '2.4.2',
    date: '2026-12-27',
    de: [
      'Events haben jetzt ein eigenes großes Fenster: Format, Runden, Frist für die Deckliste und alle Spieler mit Bilanz, letzter Legend und deinen Matches gegen sie, zum Sortieren und Durchsuchen. Es öffnet sich aus der Übersicht über „Spieler & Details“ und aus Local Events',
      'Du siehst immer, ob die App gerade zählt, ob etwas fehlt oder ob es zu einem Spieler nichts gibt',
      'Fehler behoben: Die Bilanzen aus 2.4.0 fehlten, wenn die App kurz vor dem Update offen war',
    ],
    en: [
      'Events now have a big window of their own: format, rounds, the deck list deadline and all players with record, last Legend and your matches against them, sortable and searchable. It opens from the Overview with "Players & details" and from Local Events',
      'You always see whether the app is still counting, whether something is missing or whether there is nothing about a player',
      'Fixed: the records from 2.4.0 were missing when the app had been open shortly before the update',
    ],
  },
  {
    version: '2.4.1',
    date: '2026-12-27',
    de: ['Die zuletzt gespielte Legend eines Spielers wird jetzt auch bei Legends aus Radiance angezeigt'],
    en: ['The Legend a player played last now also shows for Legends from Radiance'],
  },
  {
    version: '2.4.0',
    date: '2026-12-27',
    de: [
      'Spielerlisten zeigen jetzt die Bilanz jedes Spielers aus allen offiziellen Events in Deutschland und die zuletzt gespielte Legend, wo Riot sie zeigt. Das ersetzt die Elo von eloshowdown mit ihrem Stundenlimit. Beim ersten Start geht die App dafür einmal alle Events durch, das dauert ein paar Minuten',
      'Ausgeliehen steht in der Seitenleiste jetzt bei der Sammlung',
    ],
    en: [
      'Player lists now show every player\'s record from all official events in Germany and the Legend they played last, where Riot shows it. This replaces the Elo from eloshowdown with its hourly limit. On the first start the app goes through all events once for this, which takes a few minutes',
      'Borrowed moved up to the collection in the sidebar',
    ],
  },
  {
    version: '2.3.8',
    date: '2026-12-27',
    de: [
      'Verkauf ist neu aufgeteilt: „Zu verkaufen“ ist deine Liste, „Verkauft“ zeigt Erlös und Gewinn. Die Karten stehen in kompakten Zeilen mit Anzahl, Preis und einem Klick auf „Verkauft“',
      'Die Suche daneben zeigt zuerst die Karten, die du besitzt. Der ganze Katalog ist einen Klick entfernt',
      'Gezogen aus: Die englische Gift of the Rift steht jetzt zur Auswahl (16 Booster, Akali-Promo, 36 Foil-Runen)',
      'Deine nächsten Events: Die App sucht jetzt in ganz Deutschland, nicht mehr nur 160 km um deinen Ort',
    ],
    en: [
      'Sales has a new layout: "For sale" is your list, "Sold" shows what came in and your profit. Cards are compact rows with count, price and one click on "Sold"',
      'The search next to it starts with the cards you own. The whole catalogue is one click away',
      'Pulled from: the English Gift of the Rift is now an option (16 boosters, Akali promo, 36 foil runes)',
      'Your next events: the app now searches all of Germany, not only 160 km around your place',
    ],
  },
  {
    version: '2.3.7',
    date: '2026-12-26',
    de: ['„Als verkauft markieren“ ist aufgeräumt: oben wählst du „Cardmarket“ oder „Persönlich“ (bar oder getauscht, ohne Gebühr und Porto), und das Fenster zeigt nur noch, was für diesen Verkauf zählt'],
    en: ['"Mark as sold" is tidied up: pick "Cardmarket" or "In person" at the top (cash or swapped, no fee and no postage), and the window only shows what counts for this sale'],
  },
  {
    version: '2.3.6',
    date: '2026-12-25',
    de: ['Der Trade-Rechner ist weg, damit die App schlank bleibt. Schon gebuchte Trades bleiben in der Verkaufsliste und in deiner Sammlung'],
    en: ['The trade calculator is gone to keep the app lean. Trades you already booked stay in the sold list and in your collection'],
  },
  {
    version: '2.3.5',
    date: '2026-12-25',
    de: [
      'Offizielle Rulings: In der Kartenansicht steht jetzt, was Riot in den FAQs und Regeln zu einer Karte sagt. Da Rules hat dazu einen neuen Bereich FAQ, und Regelnummern führen direkt zur Regel und wieder zurück',
      'Schnellsuche mit Strg+K: findet Karten, Decks, Sets, Regeln, FAQ, Tabs und Aktionen, egal wo du gerade bist',
      'Deck-Verlauf: Jedes Deck merkt sich seine früheren Listen. Unter „Verlauf“ siehst du, was du wann geändert hast und wie jede Liste lief, und gehst mit einem Klick zu ihr zurück',
      'Deine nächsten Events in der Übersicht: wann, wo, wie viele kommen und dein Platz auf der Warteliste. Aufgeklappt siehst du die Spieler mit deiner Bilanz gegen sie und speicherst den Termin im Kalender',
      'Turnier-Deckliste als PDF, im Export-Menü eines Decks: eine A4-Seite zum Ausdrucken und Abgeben. Die App sagt dir vorher, wenn etwas nicht zu den Tournament Rules passt',
      'Dein Riftbound-Jahr: Im Dezember und Januar blickt die Übersicht auf dein Jahr zurück, mit deinen Matches, deiner Legend und deiner Sammlung. Am Ende gibt es ein Bild zum Teilen, ohne Namen und ohne Preise',
      'Das große Bild in der Kartenansicht neigt sich mit der Maus wie eine echte Karte, und reine Foil-Karten schimmern dabei',
      'Errata: Acht Karten aus Riots Vendetta-Errata fehlten, und einige Texte zeigten falsche Symbole. In den Core Rules fehlten acht Überschriften',
      'Behoben: Escape schließt wieder jedes Fenster eines Decks, die Suche findet ganze Namen wie „Vex, Gloomist“, und nach „Alle Decks löschen“ überschreibt „Wiederherstellen“ keine neuen Decks mehr',
    ],
    en: [
      "Official rulings: the card detail now shows what Riot's FAQs and rules say about a card. Da Rules has a new FAQ section, and rule numbers lead straight to the rule and back",
      'Quick search with Ctrl+K: finds cards, decks, sets, rules, FAQ, tabs and actions from anywhere in the app',
      'Deck history: every deck remembers its earlier lists. "History" shows what you changed and when and how each list did, and takes you back to it with one click',
      'Your next events on the Overview: when, where, how many are coming and your place on the waitlist. Open one to see the players with your record against them and save the date to your calendar',
      "Tournament deck list as a PDF, in a deck's Export menu: one A4 page to print and hand in. The app tells you first when something does not match the Tournament Rules",
      'Your Riftbound year: in December and January the Overview looks back on your year, with your matches, your Legend and your collection. It ends with a picture to share, without names or prices',
      'The large picture in the card detail leans with the mouse like a real card, and foil only prints shimmer as it moves',
      "Errata: eight cards from Riot's Vendetta errata were missing and some texts showed wrong symbols. The Core Rules lacked eight headings",
      'Fixed: Escape closes every window of a deck again, the search finds full names like "Vex, Gloomist", and after "Delete all decks" restoring no longer overwrites new decks',
    ],
  },
  {
    version: '2.3.4',
    date: '2026-12-24',
    de: [
      'Deck aus einem Bild einlesen: klappt jetzt auch mit Legends, deren Bild sehr dunkel ist, zum Beispiel Darius oder die Overnumbered Leona. Vorher kam das Deck ohne Legend, Runes und Battlefields an',
      'Beim Einlesen werden normale Karten nicht mehr als Promo mit demselben Bild erkannt (Release, Top 8, Skirmish und andere)',
    ],
    en: [
      'Reading a deck from an image now also works with Legends whose art is very dark, for example Darius or the overnumbered Leona. Before, the deck came in without its Legend, runes and Battlefields',
      'Reading an image no longer takes ordinary cards for a promo with the same picture (release, top 8, skirmish and others)',
    ],
  },
  {
    version: '2.3.3',
    date: '2026-12-23',
    de: [
      'Alle Icons sind neu und extra für die App gezeichnet. Decks, Sets, Verkauf, Ausgeliehen und Testhand bauen jetzt auf einer Karte auf',
      '„Einkauf erfassen“ und fehlende Karten haben eigene Icons, die Domain-Icons mehr Details in den gewohnten Farben',
    ],
    en: [
      'All icons are new and drawn for the app. Decks, sets, sales, borrowed cards and the test hand are now built from a card',
      '"Add a purchase" and missing cards have icons of their own, the domain icons more detail in their usual colours',
    ],
  },
  {
    version: '2.3.2',
    date: '2026-12-22',
    de: [
      'Matchup: Unter „Kartenvorschläge“ steht jetzt, welche Karten dir gegen eine Legend im Sideboard helfen und was im Main Deck fehlt, mit Grund und welche deiner Karten dafür gehen kann. Grundlage sind Riots Turnierlisten',
      'Karten, die neuer sind als die Turnierlisten, gelten im Sideboard-Plan nicht mehr als erste Wahl zum Rausnehmen',
      '„Statistik“ im Deck heißt jetzt „Deck Curve“, „Match eintragen“ gibt es nur noch in der Übersicht und unter Matches',
    ],
    en: [
      "Matchup: \"Card suggestions\" shows which cards help your sideboard against a Legend and what your Main Deck lacks, with the reason and which of your cards could make room. Based on Riot's tournament lists",
      'Cards newer than the tournament lists are no longer the first pick to take out in the sideboard plan',
      '"Statistics" in a deck is now called "Deck Curve", "Log a match" is only on the Overview and under Matches',
    ],
  },
  {
    version: '2.3.1',
    date: '2026-12-22',
    de: [
      'Offizielle Matches: Ort und Umkreis sind weg, deine Riot-ID reicht. Die App durchsucht einmal alle offiziellen Events in Deutschland und zeigt deine Turniere, sobald sie gefunden sind',
      'Schließt du die App während der ersten Suche, macht sie beim nächsten Start dort weiter',
      'Tippfehler im Tag? Die App schlägt die passende Riot-ID vor',
    ],
    en: [
      'Official matches: no more place and radius, your Riot ID is enough. The app goes through all official events in Germany once and shows your tournaments as soon as they are found',
      'Closing the app during the first search is fine, it goes on from there at the next start',
      'Typo in the tag? The app suggests the matching Riot ID',
    ],
  },
  {
    version: '2.3.0',
    date: '2026-12-22',
    de: [
      'Offizielle Matches kommen jetzt direkt von Riots Event-Plattform statt von eloshowdown: mit Game-Ergebnissen, Platzierung und Store. Gib dafür einmal deine Riot-ID und deinen Ort ein. Elo und Rang gibt es dort nicht',
      'Neue Herkunft „Geschenkt“ für Promos und Karten von Freunden, zählt als 0 € Einkauf',
      'Herkunft je Exemplar mit einem Klick, ohne vorher die Anzahl zu ändern. „Noch ein Exemplar dazu“ legt die Karte gleich mit Herkunft in die Sammlung',
      'Kartendaten jetzt aus der offiziellen Riftbound API von Riot',
      'Power-Kosten: im Kartendetail, im Hand-Tester (Grün heißt jetzt Energy und Power bezahlbar) und je Domain in der Deck-Statistik',
      '41 bessere Kartenbilder: vollständige Signaturen, korrigierte Texte und kein aufgedruckter BANNED-Stempel mehr',
      'Behoben: Whirlwind kostet 4 Energy, Radiance Legends, Battlefields und Runes stehen nicht mehr mit 0 Energy im Filter, „Riven, Deserter“ und „Hunters’ Circle“ heißen wie auf der Karte',
      'Behoben: Otterpus und Mask Mother sind Common, Ravenbloom Prefect ist Uncommon',
    ],
    en: [
      "Official matches now come straight from Riot's event platform instead of eloshowdown: with game scores, your place and the store. Enter your Riot ID and your place once. Elo and rank do not exist there",
      'New source "Gifted" for promos and cards from friends, counts as 0 € paid',
      'Set the source of each copy with one click, without changing the count first. "Add another copy" puts the card into the collection together with its source',
      "Card data now comes from Riot's official Riftbound API",
      'Power costs: in the card detail, in the hand tester (green now means Energy and Power are payable) and per domain in the deck statistics',
      '41 better card images: complete signatures, corrected texts and no more printed BANNED stamp',
      'Fixed: Whirlwind costs 4 Energy, Radiance Legends, Battlefields and Runes no longer show up as 0 Energy in the filter, "Riven, Deserter" and "Hunters’ Circle" are named like on the card',
      'Fixed: Otterpus and Mask Mother are Common, Ravenbloom Prefect is Uncommon',
    ],
  },
  {
    version: '2.2.0',
    date: '2026-12-22',
    de: [
      'Offizielle Matches: Such einmal deinen Spielernamen, dann holt sich die App deinen ganzen Turnier-Verlauf mit Winrate, Elo, Platz und häufigsten Gegnern selbst',
      'Ruhigerer Look: gruppierte Seitenleiste, Wertkurve in der Übersicht, Umschalter statt einzelner Knöpfe, Kartenlicht hinter Kartendetail und Deck',
      '„Alles im Besitz“ steckt jetzt im Katalog: Nur im Besitz, Nur geliehene, Nicht in Decks gebraucht und Sortieren nach Preis',
      'Händler heißt jetzt Events & Termine und zeigt nur noch Local Events und Termine',
      'Dopamin und der Display-Preisvergleich sind entfernt',
      'Release Notes in der App',
      'Behoben: abgeschnittene Preise auf Karten im Raster',
    ],
    en: [
      'Official matches: search your player name once and the app fetches your whole tournament history with win rate, Elo, rank and most played opponents',
      'Calmer look: grouped sidebar, value line on the Overview, segmented controls instead of single buttons, card light behind the card detail and the deck',
      'All owned now lives in the Catalogue: Owned only, Borrowed only, Not needed in decks and sorting by price',
      'Stores is now Events & Dates and only shows Local Events and Dates',
      'Dopamin and the display price comparison are gone',
      'Release notes in the app',
      'Fixed: prices cut off on cards in the grids',
    ],
  },
  {
    version: '2.1.0',
    date: '2026-12-22',
    de: [
      'Die Matchup-Ansicht im Deckbuilder ist jetzt ein Sideboard-Planer für Best of three: ein Plan pro gegnerischer Legend, gespeichert mit deinem Deck',
      'Tipps mit Begründung aus offiziellen Turnierlisten, dazu Tricks, Main Deck und Sideboard des Gegners',
    ],
    en: [
      'The Matchup view in the deck builder is now a sideboard planner for best of three: one plan per opposing Legend, saved with your deck',
      'Tips that say why, from official tournament lists, plus the opponent’s tricks, Main Deck and sideboard',
    ],
  },
  {
    version: '2.0.0',
    date: '2026-12-22',
    de: [
      'Übersicht als neue Startseite: Sammlungswert, Gewinner und Verlierer, Decks, Sets, Preisalarme und Termine',
      'Matches: eigenes Protokoll mit Winrate je Legend und Deck',
      'Deck-Statistik: Energy- und Might-Kurve, Typen, Domains und Ziehchancen',
      'Trade-Rechner im Verkauf',
    ],
    en: [
      'Overview as the new start page: collection value, winners and losers, decks, sets, price alerts and dates',
      'Matches: your own log with win rates per Legend and deck',
      'Deck statistics: Energy and Might curve, types, domains and draw odds',
      'Trade calculator in Sales',
    ],
  },
  {
    version: '1.1.3',
    date: '2026-12-22',
    de: ['Sicherheitsupdates für die Pakete, mit denen die App gebaut wird (1.1.2 und 1.1.3)'],
    en: ['Security updates for the packages the app is built with (1.1.2 and 1.1.3)'],
  },
  {
    version: '1.1.1',
    date: '2026-12-20',
    de: ['Matchup-Daten aus dem neuen Format von RiftLite', 'Deck-Zeilen: Sammlung, Besitz und Benötigt stehen auf einer Linie'],
    en: ['Matchup data from RiftLite’s new format', 'Deck rows: Collection, Owns and Need share one line'],
  },
  {
    version: '1.1.0',
    date: '2026-12-14',
    de: ['Neue Embleme für die Nexus-Night-Sets und Promos', 'Filter nach Energy-Kosten im Katalog und in den Sets'],
    en: ['New emblems for the Nexus Night sets and Promos', 'Energy cost filter in the Catalogue and the sets'],
  },
  {
    version: '1.0.26',
    date: '2026-12-14',
    de: ['Das Legacy-Set mit allen bis dahin gezeigten Karten', 'Runen aus dem Gift of the Rift'],
    en: ['The Legacy set with every card revealed so far', 'Gift of the Rift runes'],
  },
  {
    version: '1.0.25',
    date: '2026-12-12',
    de: ['Karten in anderen Decks werden nur noch markiert und nie mehr als fehlend gezählt'],
    en: ['Cards other decks use only get a tag and never count as missing any more'],
  },
  {
    version: '1.0.24',
    date: '2026-12-11',
    de: ['252 neue Prints, darunter Akali aus dem Gift of the Rift und viele Promos', 'Foil-Zeichen auf Karten, die es nur als Foil gibt'],
    en: ['252 new prints, among them Akali from the Gift of the Rift and many promos', 'Foil pill on cards that only exist as foil'],
  },
]
