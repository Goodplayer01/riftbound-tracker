# Deakrix Riftbound Tracker

I love Riftbound. Opening packs, building decks, hunting that one missing card for a set: at some point my spreadsheets just couldn't keep up any more. So I built the app I always wanted for myself: my cards, my decks, their prices and everything around the game in one place.

It started as a simple collection list and kept growing with every new set and every idea that came up while playing. It's made for Riftbound and nothing else, so every part of it can fit the game exactly. No account, no server, no ads: everything stays on your PC.

Made by Stefan, with my Bengal cat Dante watching over it (he's the app icon). Website: [goodplayer01.github.io/riftbound-tracker](https://goodplayer01.github.io/riftbound-tracker/)

## Install

Grab the latest setup from the [Releases page](https://github.com/Goodplayer01/riftbound-tracker/releases) and run it. Windows only. After that the app updates itself when a new version is out.

Windows SmartScreen might complain the first time because the installer isn't signed.

## What it does

Here's everything that's in it so far.

**Overview**

The start page: what changed since last week and what is open.

- Collection value with the change over the last week, and the cards of yours that went up or down the most
- Your next events: once the app knows your Riot ID and a home location, it finds the events you are signed up for, in all of Germany and around you. Day, time and countdown, how many are coming, your place on the waitlist. Open one for the big event window: format, rounds and deck list deadline, every player with record, last Legend and your own matches against them, sortable and searchable, plus the date for your calendar and your deck list as a PDF. Export turns the list into a picture for Discord or WhatsApp, or into text for a spreadsheet
- Your decks with what is still missing, the sets you are closest to finishing, price alerts, your latest matches and the next official dates
- The blocks open their tabs
- Your Riftbound year: in December and January the Overview offers a look back, page by page, with your matches, your best finish, your Legend, your collection and how prices moved. It ends with a picture to share that holds no names and no prices

**Quick search**

Press Ctrl+K anywhere, or click the search field at the top of the sidebar: it finds cards, decks, sets, rules, answers from Riot's FAQ, tabs and actions, with a preview on the right. Arrow keys and Enter are all you need.

**Matches**

- Official matches: enter your Riot ID once. The app looks for you in all official events in Germany since the end of September 2026 (when Riot's event platform started) and after that adds new ones by itself at every start: win rate, games won and lost, your place in every event, each match with its score and the opponents you meet most. The first search takes a few minutes and runs in the background, your events show up as they are found. A typo in the tag is noticed. The results come straight from Riot's event platform behind [playriftbound.com](https://playriftbound.com/events)
- Own log, because the official results do not know the Legends: log a match in a few clicks: deck, opposing Legend, result (Bo1 or Bo3), who went first, event and a note
- Win rate overall, going first and second, per opposing Legend and per deck, with your current streak. Filter by deck and time
- The community win rate stands next to yours, and the Matchup view shows your own record against each Legend
- The log stays on your PC and is part of the backup

**Sets**

This is where it all started: see at a glance what you have, what's missing and what it's worth.

- Sets tab: binders per set: OGN, OGS, SFD, UNL, VEN and RAD. Nexus Night binders can be hidden
- Each card shows which of your decks use it and how many copies each: one badge per deck, stacked in the top right of the image, and the same in the card detail. Click one to jump to that deck
- Set, ban and errata tags on every card tile
- Progress per rarity so you see what's still missing. In a set, click a rarity to show only those cards
- Filters for owned, missing and missing foils in each set
- Foil progress per set, what the missing cards would cost, and a missing list for Cardmarket or the wishlist
- Language, condition and purchase price per copy, with profit or loss against today's price. Every copy can say where it came from: Bought, Pulled or Gifted (promos, presents from friends: they count as 0 € paid). One click per copy, or all at once, and "Add another copy" puts a new copy into the collection together with its source. Pulled copies can carry the price of the product they came from (booster, display, Pre-Rift kit, box set like Proving Grounds, Gift of the Rift, vault or precon deck): each card then costs its share of that product and counts for profit or loss. Split off a copy to give it its own price or source
- Normal and foil counts for every card. Cards that only exist as foil get a single counter
- Plain runes are bulk and not tracked: no counters, not in set progress or the value, and a deck never misses them. Alt art runes are tracked like any other card
- Quick import: paste card codes or a whole deck list

**Wishlist**

- Cards you still want, shown as tiles like in the catalogue
- Copy the list in Cardmarket's wants format and paste it into a Cardmarket wants list
- Drag cards in from the search on the right, the same way as in the deck builder, and drag them out again to remove a copy
- Total value of the list, and a Got it button that moves a card into your collection
- Price alerts: set a target price per card and get a notification when it drops below

**Catalogue**

- Every card in the game
- Filters for set, type, rarity, domains, Energy cost and abilities like Hidden
- Owned only shows everything you own in one place, sorted by set or by price. Borrowed only and Not needed in decks (how many copies no deck needs, all decks added up) work together: both on lists the borrowed copies you can give back
- Search with an X to clear it in one click
- Card detail with a big zoomed scan and the rules text you can actually read
- Battlefields are shown sideways in the detail view so the text is straight
- Ban badges for Standard and 2v2
- An Errata tag on cards with official errata, and the new text right under the card in the detail view
- Official rulings under the card: the questions from Riot's rules FAQs that are about it, with the answer, the source and its date, and the rules that name it. Every keyword links to its rule
- The big art leans with your mouse like a real card, and foil only prints shimmer

**Prices**

- Cardmarket prices from Cardmarket's daily price guide: low, 30 day average, trend and foil, Radiance included
- Total value of your collection in EUR
- Click a card name to open it on Cardmarket, in the app's language and filtered to English copies from German sellers
- Prices are updated every morning and the app picks them up at start, you don't need a new version for that
- Value history: a chart of what your collection was worth at each price update, plus the cards that went up or down the most

**Decks**

Building decks is half the fun of Riftbound, so this part got a lot of love.

- Legend, Champion, Main Deck (39), Battlefields, Runes and Sideboard, with the usual limits. The 3 copy limit counts per full name, so "Evelynn, in Control" and "Evelynn, Entrancing" are separate cards. A card split between main deck and sideboard says so on both rows ("+1× in Sideboard", "+2× in Main Deck")
- Find a Legend by typing the champion name
- Drag cards from the search list into a deck section, and drag them out again to remove one copy per drag. The search list shows how many copies are already in the deck
- Every deck card shows how many you own and how many the deck needs, with buttons to add or remove normal and foil copies in your collection. Alt arts, overnumbered, signed and reprinted versions of a card count as the same card, so owning the alt art Kai'Sa covers the normal one in your deck and in the missing list
- Cards that another deck uses get an "Also in Deck ×n" tag in the deck builder, red when your copies don't cover every deck at once. Click it to jump to that deck
- Runes as one big counter per domain of your Legend. Add Runes lists the alt art and Nexus Night runes, the counters cover the normal ones
- The open deck shows its Legend big, with the deck's value and what the missing copies would cost. Click the missing tile to list those cards by set with big images, add them to your collection, or copy them as a Cardmarket wants list
- Deck Curve: Energy and Might curve, Units, Spells and Gear, domains with their Power costs, and the chance to have a card (or any of several) by a given turn, with or without a mulligan, plus your runes by domain
- History: every deck remembers its earlier lists by itself. See what you changed and when, how each list did in your match log, and go back to an earlier list with one click, or turn it into a new deck. Give a version a name if you want to find it again
- Tournament deck list as a PDF: one clean A4 page to print and hand in, with everything the Tournament Rules ask for. The app tells you first what a judge would object to, like banned cards or missing runes
- Import and export deck lists as text. Card codes in brackets like `[RAD-SP3]` (Rift Atlas and similar) pick the exact print, alt arts included
- Drag decks around to sort them
- Delete asks first, and Delete all can be undone until you close the app
- Once a deck is full you get a Share button that makes a clean image of the whole deck: Legend, runes, battlefields, main deck and sideboard with counts. The image goes straight into your clipboard, so you just paste it into Discord or WhatsApp; saving it as a file is still there
- Hand tester by the Core Rules ("Test hand" next to Share once the deck is complete; the app offers it when you add the last card or import a full list): opening hand of 4, mulligan of up to 2 cards before the first turn, going first or second (the second player channels an extra rune on turn 1), then turn by turn 2 runes and 1 draw. The Chosen Champion sits in the Champion Zone, and cards the runes on the board can pay for (Energy and Power) are marked
- Matchup button (once the deck has a Legend): a sideboard planner for best of three. Pick the opposing Legend and set what goes out and what comes in, which Battlefield you want when going first or second, and a note; the plan is saved with the deck. Tips come from official tournament lists and always say why ("In: Ornn runs 17.6 Gear on average"), and every card shows how many lists of your own Legend run it. Below that: the opponent's Legend ability, its Hidden / Reaction / Action tricks and what it usually plays in Main Deck and sideboard. Community win rates (RiftLite) stand next to each Legend
- Card suggestions in the same view: cards from official tournament lists that your deck lacks, for the sideboard against the picked Legend (with the reason) and for the Main Deck, each with what it could replace and how many you own. Banned cards and cards your Legend cannot play are left out

**Purchases**

Enter a whole order at once with "Add a purchase" (in the Catalogue, on the Overview, or from a card's detail): seller, day and shipping, then the cards with their price per copy. The cards join your collection and every copy carries its share of the shipping in its purchase price, so profit and value stay exact even when you bought the same card from different sellers for different prices.

**Sales**

Three views. **For sale** is the list of cards you want to get rid of: add them from the search next to it, drag them in and out, or paste a list. Each row has the count, your price per copy (the Cardmarket price counts where you leave it empty) and the total, and a "Source missing" tag marks cards whose copies don't say yet whether they were bought, pulled or gifted. The search shows what you own, or the whole catalogue, and lets you fix your owned count right there. Click "Sold" when a card is gone, or tick the cards one buyer took together and mark them as sold in one go: you pick which copies leave (the one you bought for 4 €, the one you pulled, ...), enter what you got per copy and the date. Sold in person, for cash or in a swap? One click on "In person" and that is all it asks. For Cardmarket it also takes the commission (5 %, rounded per card like Cardmarket does), the postage the buyer paid and what sending it cost you, then your collection is updated. Shared postage is split over the cards by price, and a receipt shows payout and profit before you confirm. A card that never was on the list, like a cash sale at a tournament, can be booked straight from the search. You can't add more copies than you own. Export the list as text or as a CSV with Cardmarket product ids, priced at what you entered for each card (the trend where you entered nothing).

**Sold** lists every sale by month, with what came in, commission and postage, what the copies cost you (purchase price or their share of the booster / display) and the profit, with totals on top.

**Add sources** works through every card whose copies don't say yet whether they were bought, pulled or gifted, one card at a time like a stack, most valuable first, with a counter of what's left. Bulk under 1 € per copy is left out. Set the booster or display you opened once and "+ Pulled" fills it in for every card. Skip a card or press → to move on, stop whenever you like and continue later right where you were.

**Borrowed**

Keep track of cards you lent to friends, sorted by person. Drag cards in from the search and out again when you get them back. Those copies don't count as available when you build decks.

It works the other way round too: switch an entry to "Borrowed from" for cards a friend lent you. They show up in the Catalogue under Owned only and count when you build decks, with a purple tag that says who you borrowed them from and how many, so you know they aren't yours. Export a list with one click and send it over. Your friend pastes it into Import and gets the exact same prints as cards borrowed from you.

When a card changes hands for good, say you traded it or sold it to them, tick it off: cards borrowed from someone move into your collection, cards you lent out leave it. One click per card, or all of an entry at once.

**Events & Dates**

Local Events shows Riftbound stores on a map with a radius around you, taken from the official event search on playriftbound.com: every store with upcoming events, its contact info, its next events (date, type, entry fee, sign-ups) with a link to each event, and the list of players signed up for an event (Riot ID, checked in, waitlist, and your own record against people you have met) with each player's record at all official events in Germany and the Legend they played last, where Riot shows it. Save a place as home location and the search runs there as soon as you open the view. Hover a pin to see the store and its next events, hover a store in the list to find its pin, and filter by day (today, tomorrow, next 7 days) and event kind (Nexus Night, Summoner Skirmish, other).

Dates lists Riot's official dates still ahead: set releases and Pre-Rift weeks, Summoner Skirmish, Regional and Continental Championships, Showdown Series and conventions, by month with a countdown. Dates in Germany are highlighted. New dates come with the app's data updates, no new version needed.

**Da Rules**

The official Riftbound Core Rules and Tournament Rules right in the app, with a search: type a rule number like `350.2` or a few words like `token play` in any order, matches are highlighted, and a click on a rule number shows it in context. Rule numbers inside the text lead to that rule, and Back takes you to where you were. The FAQ next to them holds the questions and answers from Riot's rules FAQ articles, newest set first, with the same search; the app loads them from playriftbound.com and always links the original article. The rules come from the PDFs Riot links on playriftbound.com and are checked every day, so a rules update shows up in the app without a new version.

**Backup**

Everything in the app fits in one JSON file: your collection with language, condition and purchase price, all decks, wishlist and price alerts, sales list, borrowed lists, matches and settings. Export it to keep it safe or to move to another PC. When you import a file you tick what gets replaced: collection, decks, wishlist, sales, borrowed or settings, next to a comparison of what you have now and what's in the file. Everything you don't tick stays as it is, so two people can share one collection and still keep their own wishlists. Nothing is ticked at first, and your current state is backed up before anything changes so you can go back. The app also backs up by itself once a day at startup into `Documents\Deakrix Riftbound Tracker\Backups`, outside the app, so the backups survive an uninstall. Pick your own backup folder if you like (a cloud drive folder, say). After a reinstall, choose your old folder again and the newest backup in it is offered for loading right away. The Backup tab lists every backup with its date and contents and restores any of them with one click.

**Look and feel**

- Dark design in the style of macOS, with Dante's amber as the accent color
- Domain icons drawn for the app, sharp at every size
- The window button maximizes the app and leaves the Windows taskbar visible, and the app then uses the full width of the screen
- Click anywhere on a card to open its detail view, and drag a card from anywhere on its tile
- The card search on the right looks and works the same in the wishlist, sales, deck builder and borrowed: tags, prices, how many you own, drag and add. A tag shows every deck the card is in, so you don't sell or lend a card a deck still needs
- Prices show as small boxes (from, 30 day average, foil) on every card and in every list, and the price and counters always sit at the bottom of a card, so a row of cards lines up
- Card names in deck lists get the full width, tags sit on their own line below
- In the wishlist, sales and deck builder you can hide the card search on the right to get more room
- The app runs in German or English
- Release notes at the bottom of the sidebar tell what changed in each version
- Card images load fast: small previews ship with the app, full-size art is cached on your PC after the first view

## Note

I built this app for myself and my friends I play with in real life. Anyone is welcome to use it, but it's a hobby project with no commercial goal of any kind: it's free, has no ads, no tracking and no accounts, and it runs 100 % locally on your PC. What it fetches comes straight from the source: prices and card data from this repository, events, matches and rules from Riot. If you enter a home location, the app looks it up on OpenStreetMap and asks Riot for the events in that area; your Riot ID is only compared on your PC and never sent.

Deakrix Riftbound Tracker isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, Riftbound and all associated properties are trademarks or registered trademarks of Riot Games, Inc. It's not affiliated with UVS Games either.

## Credits

The icons, including the domain icons, were drawn for this app and are not Riot's artwork.
