import JSZip from "jszip";

type Cell = { col: number; value: string };

function columnIndex(ref: string): number {
  let index = 0;
  for (const character of ref) {
    if (character >= "0" && character <= "9") break;
    index = index * 26 + character.charCodeAt(0) - 64;
  }
  return index;
}

function textOf(xml: string, tag: string): string[] {
  const values: string[] = [];
  const pattern = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "g");
  for (const match of xml.matchAll(pattern)) values.push(match[1] ?? "");
  return values;
}

function sharedStrings(xml: string): string[] {
  return textOf(xml, "si").map((item) =>
    [...item.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((match) => decode(match[1] ?? "")).join(""),
  );
}

function decode(value: string): string {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'");
}

function sheetRows(xml: string, strings: string[]): string[][] {
  const rows: string[][] = [];
  for (const row of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: Cell[] = [];
    for (const cell of (row[1] ?? "").matchAll(/<c([^>]*)>([\s\S]*?)<\/c>/g)) {
      const attrs = cell[1] ?? "";
      const body = cell[2] ?? "";
      const ref = /r="([A-Z]+)\d+"/.exec(attrs)?.[1] ?? "A";
      const type = /t="([^"]+)"/.exec(attrs)?.[1] ?? "";
      const raw = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "";
      let value = "";
      if (type === "s") value = strings[Number(raw)] ?? "";
      else if (type === "inlineStr") value = [...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((item) => decode(item[1] ?? "")).join("");
      else value = decode(raw);
      cells.push({ col: columnIndex(ref), value });
    }
    if (!cells.length) continue;
    const width = Math.max(...cells.map((cell) => cell.col));
    const line = Array.from({ length: width }, () => "");
    for (const cell of cells) line[cell.col - 1] = cell.value;
    rows.push(line);
  }
  return rows;
}

function excelDate(value: string): string {
  if (!/^\d+(\.\d+)?$/.test(value)) return value;
  const serial = Number(value);
  if (serial < 20000 || serial > 80000) return value;
  const date = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
  return date.toISOString().slice(0, 10);
}

export async function readTrackerSheet(bytes: Uint8Array): Promise<Record<string, string>[]> {
  const zip = await JSZip.loadAsync(bytes);
  const workbook = await zip.file("xl/workbook.xml")?.async("string");
  const rels = await zip.file("xl/_rels/workbook.xml.rels")?.async("string");
  const stringsXml = await zip.file("xl/sharedStrings.xml")?.async("string");
  if (!workbook || !rels) throw new Error("This file is not an Excel workbook.");
  const strings = stringsXml ? sharedStrings(stringsXml) : [];
  const sheets = [...workbook.matchAll(/<sheet[^>]*name="([^"]+)"[^>]*r:id="([^"]+)"/g)].map((match) => ({
    name: match[1] ?? "",
    id: match[2] ?? "",
  }));
  const tracker = sheets.find((sheet) => sheet.name === "Tracker") ?? sheets[0];
  if (!tracker) throw new Error("The workbook has no sheets.");
  const target = new RegExp(`Id="${tracker.id}"[^>]*Target="([^"]+)"`).exec(rels)?.[1];
  if (!target) throw new Error("The Tracker sheet is missing.");
  const path = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\.\//, "")}`;
  const sheetXml = await zip.file(path)?.async("string");
  if (!sheetXml) throw new Error("The Tracker sheet could not be read.");
  const rows = sheetRows(sheetXml, strings);
  const header = rows[0] ?? [];
  const dateHeaders = new Set(["Start date", "End date", "Update date", "Photo date"]);
  return rows.slice(1).flatMap((row) => {
    const record: Record<string, string> = {};
    header.forEach((name, index) => {
      const value = row[index] ?? "";
      record[name] = dateHeaders.has(name) ? excelDate(value) : value;
    });
    return record.ID?.trim() ? [record] : [];
  });
}
