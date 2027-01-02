/** Reading the tables other apps export, Excel files, and what the collection makes of them (src/cardTable.ts, src/sheetFile.ts). */
import { readFileSync } from 'node:fs'
import { deflateRawSync } from 'node:zlib'
import { readCards, readFiles, readTable, takeIn } from '../src/cardTable.ts'
import { findPrint } from '../src/cardList.ts'
import { textsOf } from '../src/sheetFile.ts'

const assert = (cond, msg) => { if (!cond) throw new Error(msg) }
const { cards } = JSON.parse(readFileSync(new URL('../public/cards.json', import.meta.url), 'utf8'))

/** "2x OGN-001/298, 1x OGN-001/298 foil", with what is known about the copies behind it. */
const said = (items) => items.map((i) => [`${i.qty}x ${i.card?.code ?? `? ${i.name}`}`, i.foil && 'foil', i.lang && i.lang !== 'EN' && i.lang, i.cond && i.cond !== 'NM' && i.cond, i.buy && `${i.buy} €`].filter(Boolean).join(' ')).join(', ')
function reads(app, text, want, other = 0) {
  const r = readTable(text, cards, new Map([['800001', cards.find((c) => c.code === 'OGN-202/298')]]))
  assert(r, `${app ?? 'table'} is not seen as a table`)
  assert(r.app === app, `${app} is taken for ${r.app}`)
  assert(said(r.items) === want, `${app ?? 'table'} reads as\n  ${said(r.items)}\nnot\n  ${want}`)
  assert(r.other === other, `${app ?? 'table'}: ${r.other} rows of something else, not ${other}`)
  return r
}

// What the apps and websites export. Their columns, with cards made up for this check.
reads('Piltover Archive', `Variant Number,Card Name,Set,Set Prefix,Rarity,Variant Type,Variant Label,Foil,Quantity,Language,Condition,Grading Company,Grading Value,Grading Label,Notes
OGN-001,Blazing Scorcher,Origins,OGN,Common,Standard,Standard,false,3,English,,,,,
OGN-001-Foil,Blazing Scorcher,Origins,OGN,Common,Standard Foil,Foil,true,1,German,Lightly Played,,,,
OGN-066a,"Ahri, Alluring",Origins,OGN,Showcase,Alt Art,Alternate Art,true,1,English,Near Mint,,,,"with a, comma"
RAD-172*,"K'Sante, Pride of Nazumah",Radiance,RAD,Showcase,Overnumbered Signed,Signed,true,1,English,,,,,
SFD-214,Power Nexus,Spiritforged,SFD,Uncommon,Standard,Standard,false,0,English,,,,,`,
'3x OGN-001/298, 1x OGN-001/298 foil DE EX, 1x OGN-066a/298 foil, 1x RAD-172* foil')
reads('riftbound.gg', `CardId,Normal,Foil,Name,Set
"OGN-001",3,1,"Blazing Scorcher","Origins"
"UNL-043",0,1,"Enthusiastic Promoter","Unleashed"
"OGS-010-P",0,1,"Annie - Stubborn (Spiritforged Nexus Night Promo)","Proving Grounds"
"UNL-056-P",0,1,"Yuumi - Magical Cat (Unleashed Summoner Skirmish Participation Promo)","Unleashed"
"UNL-058-P",0,1,"Lillia - Protector of Dreams (Unleashed Summoner Skirmish Top 8 Promo)","Unleashed"
"SFD-116-P",0,1,"Yone - Blademaster (Pre-Rift Promo)","Spiritforged"
"OGN-XXX",2,0,"Buff","Origins"`,
'3x OGN-001/298, 1x OGN-001/298 foil, 1x UNL-043/219 foil, 1x OGS-010-P foil, 1x UNL-056-SKIRMISH foil, 1x UNL-058-TOP8 foil, 1x SFD-116A foil, 2x OGN-999')
reads('RiftMana', `Normal Qty,Foil Qty,Card Name,Card ID,Set,Color,Rarity,Normal Price,Foil Price,Normal Condition,Foil Condition,Notes,Language
3,1,Blazing Scorcher,OGN-001,Origins,Fury,Common,0.11,0.25,NM:2;LP:1,NM:1,,English
0,2,Stacked Deck,OGN-183-p,Riftbound Promotional Cards,Chaos,Promo,0,1.50,,NM:2,,German`,
'2x OGN-001/298, 1x OGN-001/298 EX, 1x OGN-001/298 foil, 2x OGN-183-P foil DE')
reads('CardNexus', `"totalQtyOwned","name","printNumber","finish","variant","expansion","game","condition","language","price","finishes","rarity","riotId","cardType"
"3","Blazing Scorcher","001","Standard","","Origins - Main Set","Riftbound: League of Legends TCG","Near Mint","en","0.17","Standard, Foil","Common","OGN-001","Unit"
"1","Fury Rune","R01b","Foil","","Spiritforged - Promo Cards","Riftbound: League of Legends TCG","Near Mint","de","7.37","Foil","Showcase","SFD-R01b","Rune"
"4","Lightning Bolt","148","Standard","","Some Set","Magic: The Gathering","Near Mint","en","1.00","Standard","Common","","Instant"`,
'3x OGN-001/298, 1x SFD-R01B foil DE', 1)
reads('CardNexus', `Quantity,Card Name,Collector Number,Expansion,Condition,Language,Finish
2,"Jinx, Rebel",202,Origins,NM,English,Foil`, '2x OGN-202/298 foil')
reads('RiftCore', `RIFTCORE COLLECTION EXPORT

Exported from RiftCore on 2026-12-24

Card ID,Card Name,Set,Card Number,Type,Rarity,Domain,Standard Qty,Foil Qty,Proving Grounds Qty,Total Qty
OGN-001,Blazing Scorcher,Origins,001,Unit,Common,Fury,2,1,1,4
OGN-299S,"Kai'Sa, Daughter of the Void",Origins,299,Legend,Overnumbered,Fury,0,1,0,1`,
'3x OGN-001/298, 1x OGN-001/298 foil, 1x OGN-299*/298 foil')
reads('OpenRift', `Card ID,Card Name,Rarity,Type,Domain,Finish,Art Variant,Overnumbered,Promo,Language,Quantity,Condition,Grader,Grade,Altered,Proxy,Public Notes,Private Notes,Links
OGN-001,Blazing Scorcher,common,unit,fury,normal,normal,false,,FR,2,NM,,,,false,,,
OGN-066,"Ahri, Alluring",showcase,unit,calm,foil,altart,false,,EN,1,NM,,,,,,,
OGN-001,Blazing Scorcher,common,unit,fury,normal,normal,false,,EN,9,NM,,,,true,,,`,
'2x OGN-001/298 FR, 1x OGN-066a/298 foil')
reads('Collectr', `Portfolio Name,Category,Set,Product Name,Card Number,Rarity,Variance,Grade,Card Condition,Average Cost Paid,Quantity,Market Price (As of 2027-01-02),Price Override,Watchlist,Date Added,Notes
Main,Riftbound,Origins,"Jinx, Rebel",202/298,Rare,Foil,Ungraded,Near Mint,3.5,2,4.10,0,false,2026-12-01,
Main,Riftbound,Radiance,"Jarvan IV, Exemplar of Demacia (Signature)",176*/167,Showcase,Foil,Ungraded,Near Mint,0,1,90,0,false,2026-12-01,
Main,Riftbound,Origins,Origins - Booster Display,,,Normal,Ungraded,,90,1,150,0,false,2026-12-01,
Main,Riftbound,Origins,Blazing Scorcher,001/298,Common,Normal,Ungraded,Near Mint,0,1,0.1,0,true,2026-12-01,
Main,Pokemon,Base,Pikachu,58,Common,Normal,Ungraded,Near Mint,1,1,2,0,false,2026-12-01,`,
'2x OGN-202/298 foil 3.5 €, 1x RAD-176* foil', 2)
reads('TCGplayer', `Quantity,Name,Simple Name,Set,Card Number,Set Code,Printing,Condition,Language,Rarity,Product ID,SKU
3,Blazing Scorcher,Blazing Scorcher,Origins,001/298,OGN,Normal,Near Mint,English,Common,1,10
1,"Ahri, Alluring (Alternate Art)",Ahri Alluring,Origins,066a/298,OGN,Foil,Moderately Played,English,Showcase,2,20
1,Edge of Night (Champion),Edge of Night,Riftbound Organized Play Promotional Cards,139/221,OPP,Foil,Near Mint,English,Promo,3,30
1,Edge of Night (Top 8),Edge of Night,Riftbound Organized Play Promotional Cards,139/221,OPP,Foil,Near Mint,English,Promo,4,40
1,"Annie, Dark Child (Metal) (Best Of)",Annie Dark Child,Riftbound Organized Play Promotional Cards,017/024,OPP,Foil,Near Mint,English,Promo,5,50
1,"Ahri, Nine-Tailed Fox","Ahri, Nine-Tailed Fox",Riftbound Promotional Cards,001*/005,RFTB,Foil,Near Mint,English,Showcase,6,60`,
'3x OGN-001/298, 1x OGN-066a/298 foil GD, 1x SFD-139-P2 foil, 1x SFD-139-TOP8 foil, 1x OGS-017-MB-P foil, 1x KDA-001-P foil')
reads('TCGplayer', `TCGplayer Id,Product Line,Set Name,Product Name,Title,Number,Rarity,Condition,TCG Market Price,Total Quantity,Add to Quantity,TCG Marketplace Price,Photo URL
100,Riftbound: League of Legends Trading Card Game,Origins: Proving Grounds,"Annie, Fiery",,001/024,Epic,Near Mint Foil,1.00,2,0,1.20,`, '2x OGS-001/024 foil')
reads('Super Rift Deck', `CardId,Variant,Name,Set,SetPrefix,CollectorNumber,Rarity,Type,Supertype,Domain,Energy,Might,QuantityNormal,QuantityFoil
OGN-001,Standard,Blazing Scorcher,Origins,OGN,001,Common,Unit,,Fury,5,5,4,1
OGN-066,Alternate Art,"Ahri - Alluring (Alternate Art)",Origins,OGN,066,Showcase,Unit,Champion,Calm,5,4,0,1`,
'4x OGN-001/298, 1x OGN-001/298 foil, 1x OGN-066a/298 foil')
reads('Cardmarket', `idProduct;count;price;idLanguage;condition;isFoil
800001;2;"1,20";3;EX;
800001;1;"2,00";1;LP;X`, '2x OGN-202/298 DE EX, 1x OGN-202/298 foil LP')
// The app's own export up to 0.9.34.
reads('Deakrix', 'id,code,name,set,qty,foil\nogn-001-298,OGN-001/298,Blazing Scorcher,OGN,2,1', '2x OGN-001/298, 1x OGN-001/298 foil')

// Tables people keep themselves, also as Excel puts them on the clipboard, with a hint at the separator or without a count.
reads(undefined, 'Karte;Set;Nummer;Anzahl;Foil;Sprache;Zustand;Kaufpreis\nJinx, Rebel;Origins;202;2;ja;Deutsch;NM;1.234,50 €\nBlazing Scorcher;;;3;nein;Englisch;LP;\nVex, Gloomist;Unleashed;;1;;;GD;0,40', '2x OGN-202/298 foil DE 1234.5 €, 3x OGN-001/298 LP, 1x UNL-193/219 GD 0.4 €')
reads(undefined, '\uFEFFsep=,\r\nCard Name,Quantity,Foil\r\nBlazing Scorcher,2,1\r\n"Jinx, Rebel",1,0\r\n', '2x OGN-001/298, 1x OGN-001/298 foil, 1x OGN-202/298')
reads(undefined, 'Code\tOwned\nOGN-001\t2\nOGN-202\tx\nOGN-066a\t\n', '2x OGN-001/298, 1x OGN-202/298')
reads(undefined, 'Name,Set\n"Jinx, Rebel",Origins\nNobody Knows,Origins', '1x OGN-202/298, 1x ? Nobody Knows')
reads(undefined, 'Name,Count,Purchase Price,Purchase Price Currency\n"Jinx, Rebel",1,2.00,USD\n"Jinx, Rebel",1,2.00,EUR', '1x OGN-202/298, 1x OGN-202/298 2 €')
// One column for both, and a name nobody knows in it.
reads(undefined, 'Karte;Normal;Foil;Sprache\nJinx, Rebel;2;1;DE\nOGN-001;3;;EN\nOGN-066a;;1;\nSomebody Else;1;;', '2x OGN-202/298 DE, 1x OGN-202/298 foil DE, 3x OGN-001/298, 1x OGN-066a/298 foil, 1x ? Somebody Else')
// A name with a line break, a quote inside and one that never ends.
reads(undefined, 'Name,Qty\n"Jinx,\nRebel",1\n"Jinx, ""Rebel""",1\n"Blazing Scorcher,4', '1x OGN-202/298, 1x OGN-202/298, 4x OGN-001/298')

// Where a row stands, so that the field can mark it and put a name in its place.
const text = 'Name,Qty\n"Jinx, Rebbel",1\nBlazing Scorcher,2'
const [lost] = readTable(text, cards).items
assert(text.slice(lost.from, lost.to) === '"Jinx, Rebbel",1' && text.slice(...lost.cell) === '"Jinx, Rebbel"', 'place of a row')

// No tables.
for (const list of ['Legend:\n1 Jinx, Loose Cannon\nMain deck:\n2x Blazing Scorcher (OGN-001)\n3 OGN-007', '1 Vex, Gloomist\n2 Jinx, Rebel', 'OGN-001, OGN-202, OGN-066a', '']) assert(!readTable(list, cards), `a list is taken for a table: ${list}`)
assert(said(readCards('2 Jinx, Rebel', cards).items) === '2x OGN-202/298', 'a list still reads')
assert(said(readCards('3 Blazing Scorcher (OGN) #001\n1 Fury Rune (SFDX) #R01b *F*\n2 Buff (OGN) #XXX', cards).items) === '3x OGN-001/298, 1x SFD-R01B foil, 2x OGN-999', "CardNexus's text list")

// Prints by what lists say about them.
const print = (what, code) => assert(findPrint(cards, what)?.code === code, `${JSON.stringify(what)} is ${findPrint(cards, what)?.code}, not ${code}`)
print({ code: '202/298', name: 'Jinx, Rebel', said: 'Organized Play Promotional Cards' }, 'OGN-202-RELEASE')
print({ code: '134/166', name: 'Kayle, Justified (Top 8)' }, 'VEN-134-P2')
print({ code: 'T1S 001/005', name: 'Ambessa, The Wolf (T1 Worlds Champion Signature Edition Bundle)' }, 'T1S-001-P')
print({ code: '001/003', name: 'Lillia, Bashful Bloom', said: 'Promo' }, 'SGN-001/003-P')
print({ name: 'Ahri, Alluring (Alternate Art)' }, 'OGN-066a/298')
print({ name: 'Ahri, Alluring', set: 'OGN' }, 'OGN-066/298')
print({ name: 'Pouty Poro', set: 'UNL' }, 'UNL-220/219')
// A wrong number beside a clear name, a name that only is another one for the same card, and a card the app does not have.
print({ code: 'OGN-001', name: 'Jinx, Rebel' }, 'OGN-202/298')
print({ code: 'OGS-018', name: 'Tibbers' }, 'OGS-018/024')
print({ code: 'OGN-001', name: 'from a friend' }, 'OGN-001/298')
print({ code: 'RAD-T99', name: 'Bird // Buff' }, undefined)
for (const c of cards) assert(findPrint(cards, { code: c.code, name: c.subtitle ? `${c.name}, ${c.subtitle}` : c.name }) === c, `${c.code} is taken for another print`)

// Into the collection, or instead of it.
const foilOnly = (c) => ['Rare', 'Epic', 'Showcase'].includes(c.rarity)
const id = (code) => cards.find((c) => c.code === code).id
const [scorcher, jinx] = [id('OGN-001/298'), id('OGN-202/298')]
const now = { collection: { [scorcher]: { qty: 1, foil: 0 }, [jinx]: { qty: 0, foil: 2 } }, copies: { [jinx]: [{ id: 'a', foil: true, n: 2, lang: 'DE', cond: 'NM', buy: 3 }] } }
const file = readCards('Name,Qty,Foil,Language\nBlazing Scorcher,2,1,English\n"Jinx, Rebel",1,0,English', cards).items
const added = takeIn(file, now, false, foilOnly)
assert(JSON.stringify(added.collection) === JSON.stringify({ [scorcher]: { qty: 3, foil: 1 }, [jinx]: { qty: 0, foil: 3 } }), 'added to what is there')
assert(added.copies[jinx].length === 1 && !added.copies[scorcher], 'details stay, and English in Near Mint needs none')
const instead = takeIn(file, now, true, foilOnly)
assert(JSON.stringify(instead.collection) === JSON.stringify({ [scorcher]: { qty: 2, foil: 1 }, [jinx]: { qty: 0, foil: 1 } }), 'instead of what is there')
assert(instead.copies[jinx][0].buy === 3, 'details of a card the list says nothing about stay')
const priced = takeIn(readCards('Name,Qty,Language,Purchase price\n"Jinx, Rebel",1,German,2\n"Jinx, Rebel",1,German,2\n"Jinx, Rebel",1,French,2', cards).items, now, true, foilOnly)
assert(priced.copies[jinx].map((l) => `${l.n} ${l.lang} ${l.buy}`).join() === '2 DE 2,1 FR 2' && !priced.collection[scorcher], 'what the list knows counts more')
assert(now.collection[jinx].foil === 2 && now.copies[jinx].length === 1, 'nothing is changed in place')

// A table as long as the whole catalogue.
const long = `Card ID,Name,Quantity,Set\n${cards.map((c) => `${c.code},"${c.name}${c.subtitle ? `, ${c.subtitle}` : ''}",1,${c.setName}`).join('\n')}`
readCards(long, cards)
const start = performance.now()
assert(readCards(long, cards).items.every((i, n) => i.card === cards[n]), 'the whole catalogue')
assert(performance.now() - start < 600, 'reading a long table takes too long')

// Files: every encoding Excel saves in, and its own format.
const file1 = async (...parts) => (await textsOf(new Blob(parts)))?.map((s) => s.text) ?? null
assert((await file1('Name;Anzahl\nKönig;1'))[0].includes('König'), 'UTF-8')
assert((await file1(Buffer.from('Name;Anzahl\nKönig;1', 'latin1')))[0].includes('König'), 'the old Windows encoding')
assert((await file1(Buffer.from([0xff, 0xfe]), Buffer.from('Name\tAnzahl\nKönig\t1', 'utf16le')))[0].includes('König'), 'UTF-16')
assert(await file1(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0])) === null, 'an old .xls is none')
/** A zip with these files, every second one packed. */
function zip(files) {
  const [heads, list] = [[], []]
  let at = 0
  Object.entries(files).forEach(([name, body], i) => {
    const raw = Buffer.from(body)
    const data = i % 2 ? deflateRawSync(raw) : raw
    const common = Buffer.alloc(26)
    common.writeUInt16LE(20, 0); common.writeUInt16LE(i % 2 ? 8 : 0, 4); common.writeUInt32LE(data.length, 14); common.writeUInt32LE(raw.length, 18); common.writeUInt16LE(name.length, 22)
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0); common.copy(central, 6, 0, 26); central.writeUInt32LE(at, 42)
    heads.push(Buffer.from('PK\x03\x04'), common, Buffer.from(name), data)
    list.push(central, Buffer.from(name))
    at += 30 + name.length + data.length
  })
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(Buffer.concat(list).length, 12); end.writeUInt32LE(at, 16)
  return Buffer.concat([...heads, ...list, end])
}
const sheet = (rows) => `<?xml version="1.0"?><worksheet><sheetData>${rows}</sheetData></worksheet>`
const book = zip({
  'xl/workbook.xml': '<workbook><sheets><sheet name="Notes" sheetId="1" r:id="rId1"/><sheet name="Cards &amp; more" sheetId="2" r:id="rId2"/><sheet name="Old" sheetId="3" state="hidden" r:id="rId2"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Target="/xl/worksheets/sheet2.xml" Id="rId2"/></Relationships>',
  'xl/sharedStrings.xml': '<sst><si><t>Name</t></si><si><r><t>Jinx, </t></r><r><t xml:space="preserve">Rebel</t></r></si><si><t>Kai&apos;Sa, Daughter of the Void</t></si></sst>',
  'xl/worksheets/sheet1.xml': sheet('<row r="1"><c r="A1" t="inlineStr"><is><t>only a note</t></is></c></row>'),
  'xl/worksheets/sheet2.xml': sheet('<row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Qty</t></is></c><c r="D1" t="str"><v>Foil?</v></c></row><row r="3"><c r="A3" t="s"><v>1</v></c><c r="B3"/><c r="C3"><v>2</v></c><c r="D3" t="b"><v>1</v></c></row><row r="4"><c r="A4" t="s"><v>2</v></c><c r="C4"><v>1</v></c><c r="D4" t="b"><v>0</v></c></row>'),
})
const sheets = await file1(book)
assert(sheets?.length === 2 && readTable(sheets[0], cards) === null, 'both sheets of a file')
assert(said(readTable(sheets[1], cards).items) === '2x OGN-202/298 foil, 1x OGN-247/298', 'an Excel file')
assert(await file1(zip({ 'word/document.xml': '<w/>' })) === null, 'another zip is none')
assert(await file1('{"cards":[{"name":"Jinx, Rebel","qty":2}]}') === null && (await file1('[Main Deck]\n1 Jinx, Rebel')).length === 1, 'JSON is no list')

// Several files at once, and the sheets of one: each a part of its own, what is no collection switched off.
const opened = async (...files) => { const r = await readFiles(files.map(([name, ...data]) => ({ name, data: new Blob(data) })), cards); return `${r.parts.map((p) => `${p.on ? '+' : '-'} ${p.name}: ${said(p.read.items)}`).join(' | ')}${r.readable ? '' : ' unreadable'}` }
assert(await opened(['a.csv', 'Name,Qty\n"Jinx, Rebel",2'], ['b.txt', '1 Blazing Scorcher'], ['c.pdf', '%PDF\0']) === '+ a.csv: 2x OGN-202/298 | + b.txt: 1x OGN-001/298', 'several files')
assert(await opened(['my cards.xlsx', book]) === '+ my cards.xlsx: 2x OGN-202/298 foil, 1x OGN-247/298', 'the one sheet with cards has the name of its file')
assert(await opened(['c.pdf', '%PDF\0']) === ' unreadable' && await opened(['d.csv', 'Name,Qty\nNobody,1']) === '', 'a file without cards')
const twice = zip({
  'xl/workbook.xml': '<workbook><sheets><sheet name="OGN" r:id="rId1"/><sheet name="Wishlist" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
  'xl/worksheets/sheet1.xml': sheet('<row r="1"><c r="A1" t="inlineStr"><is><t>Name</t></is></c><c r="B1" t="inlineStr"><is><t>Qty</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>Blazing Scorcher</t></is></c><c r="B2"><v>1</v></c></row>'),
})
assert(await opened(['x.xlsx', twice]) === '+ OGN: 1x OGN-001/298 | - Wishlist: 1x OGN-001/298', 'sheets of one file')

console.log('check_cardtable ok')
