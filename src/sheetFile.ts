/** Names and numbers are in there as well, but read line by line they would make a wrong list. */
function isJson(text: string) {
  if (!/^\s*[[{]/.test(text)) return false
  try { JSON.parse(text); return true } catch { return false }
}

/** A text, or one sheet of an Excel file. */
export type Sheet = { name: string; text: string }

/**
 * What is in a file somebody opens, as text: CSV and text files however they were saved, and the sheets of an Excel file
 * (.xlsx, a zip of XML files), which become tables with tabs between the cells. Null: nothing that can be read here.
 */
export async function textsOf(file: Blob): Promise<Sheet[] | null> {
  if (file.size > MOST) return null
  const data = new Uint8Array(await file.arrayBuffer())
  if (data[0] === 0x50 && data[1] === 0x4b) return sheetsOf(data).catch(() => null)
  const utf16 = data[0] === 0xff && data[1] === 0xfe ? 'utf-16le' : data[0] === 0xfe && data[1] === 0xff ? 'utf-16be' : null
  let text: string
  try { text = new TextDecoder(utf16 ?? 'utf-8', { fatal: true }).decode(data) }
  // Excel saves a plain "CSV" in the old Windows encoding.
  catch { text = new TextDecoder('windows-1252').decode(data) }
  // No text file has these. The .xls of old Excel versions ends here.
  return text.includes('\0') || isJson(text) ? null : [{ name: '', text }]
}

const MOST = 30_000_000

/** The files in a zip by their names, each one unpacked when it is asked for. */
function filesOf(data: Uint8Array) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  let end = data.length - 22
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--
  const files = new Map<string, () => Promise<string>>()
  let at = view.getUint32(end + 16, true)
  for (let n = view.getUint16(end + 10, true); n > 0 && view.getUint32(at, true) === 0x02014b50; n--) {
    const [method, size, name, extra, note, head] = [view.getUint16(at + 10, true), view.getUint32(at + 20, true), view.getUint16(at + 28, true), view.getUint16(at + 30, true), view.getUint16(at + 32, true), view.getUint32(at + 42, true)]
    files.set(new TextDecoder().decode(data.subarray(at + 46, at + 46 + name)), () => {
      const from = head + 30 + view.getUint16(head + 26, true) + view.getUint16(head + 28, true)
      return unpack(data.slice(from, from + size), method)
    })
    at += 46 + name + extra + note
  }
  return files
}

async function unpack(data: Uint8Array<ArrayBuffer>, method: number) {
  const text = new TextDecoder()
  if (!method) return text.decode(data)
  let out = ''
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return out + text.decode()
    out += text.decode(value, { stream: true })
    // A small file that unpacks into something huge is no table.
    if (out.length > MOST * 5) { await reader.cancel(); throw new Error('too big') }
  }
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const plainText = (xml: string) => xml.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => (hex || dec ? String.fromCodePoint(parseInt(hex ?? dec, hex ? 16 : 10)) : ENTITIES[name] ?? all))
/** All text of a cell. One with two fonts in it has several parts, and a reading aid for Japanese is none. */
const textIn = (xml: string) => [...xml.replace(/<(\w+:)?rPh\b[\s\S]*?<\/(\w+:)?rPh>/g, '').matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => plainText(m[1])).join('')
const attribute = (tag: string, name: string) => plainText(tag.match(new RegExp(`\\s(?:\\w+:)?${name}="([^"]*)"`))?.[1] ?? '')
/** "AB12" is in column 27. */
const columnOf = (place: string) => [...(place.match(/^[A-Z]+/)?.[0] ?? '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1

async function sheetsOf(data: Uint8Array) {
  const files = filesOf(data)
  const read = (name: string) => files.get(name)?.() ?? Promise.resolve('')
  const [book, links, shared] = await Promise.all(['xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/sharedStrings.xml'].map(read))
  const strings = [...shared.matchAll(/<(?:\w+:)?si\b[^>]*>([\s\S]*?)<\/(?:\w+:)?si>/g)].map((m) => textIn(m[1]))
  const targets = new Map([...links.matchAll(/<(?:\w+:)?Relationship\s[^>]*>/g)].map(([tag]) => [attribute(tag, 'Id'), attribute(tag, 'Target').replace(/^\/?(xl\/)?/, 'xl/')]))
  // Nobody sees the hidden ones.
  const sheets = [...book.matchAll(/<(?:\w+:)?sheet\s[^>]*>/g)].map(([tag]) => tag).filter((tag) => !/hidden/i.test(attribute(tag, 'state')))
  const texts = await Promise.all(sheets.map(async (sheet) => {
    const rows: string[] = []
    for (const [, body] of (await read(targets.get(attribute(sheet, 'id')) ?? '')).matchAll(/<(?:\w+:)?row\b[^>]*>([\s\S]*?)<\/(?:\w+:)?row>/g)) {
      const cells: string[] = []
      for (const [, tag, inside = ''] of body.matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const kind = attribute(tag, 't')
        const value = plainText(inside.match(/<(?:\w+:)?v\b[^>]*>([\s\S]*?)<\/(?:\w+:)?v>/)?.[1] ?? '')
        const text = kind === 's' ? strings[Number(value)] ?? '' : kind === 'inlineStr' ? textIn(inside) : kind === 'b' ? (value === '1' ? 'true' : 'false') : kind === 'e' ? '' : value
        const column = columnOf(attribute(tag, 'r'))
        cells[column >= 0 && column < 1000 ? column : cells.length] = /[\t\n\r"]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
      }
      rows.push(Array.from(cells, (c) => c ?? '').join('\t'))
    }
    return { name: attribute(sheet, 'name'), text: rows.join('\n') }
  }))
  const filled = texts.filter((t) => t.text.trim())
  return filled.length ? filled : null
}
