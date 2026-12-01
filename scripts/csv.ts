import { parse } from 'csv-parse/sync'

export type Row = Record<string, string>

export const readCsv = (text: string | Buffer): Row[] => parse(text, { columns: true, skip_empty_lines: true, bom: true })
