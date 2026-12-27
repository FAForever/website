import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Marked } from 'marked'
import { plainText } from '../data/wordpress-markup.ts'

export const DOCUMENTS = [
    'rules',
    'moderation',
    'privacy',
    'tos',
    'cg',
] as const
export type DocumentName = (typeof DOCUMENTS)[number]

export interface TextDocument {
    html: string
    /** The second-level headings, for the table of contents. */
    headings: { id: string; text: string }[]
}

/** Renders one of the documents in src/content. */
export function loadDocument(name: DocumentName): TextDocument {
    const source = readFileSync(
        join(import.meta.dirname, '../content', `${name}.md`),
        'utf8'
    )
    const headings: TextDocument['headings'] = []
    const used = new Map<string, number>()

    const marked = new Marked({
        renderer: {
            heading({ tokens, depth }) {
                const html = this.parser.parseInline(tokens)
                const text = plainText(html)
                // The documents link to these ids, which leave out everything
                // but letters, digits and underscores.
                const base = text.toLowerCase().replace(/[^\w]/g, '')
                const count = used.get(base) ?? 0
                used.set(base, count + 1)
                const id = count ? `${base}-${count}` : base
                // The page itself already shows the document's title.
                if (depth === 1 && headings.length === 0 && used.size === 1)
                    return ''
                if (depth <= 2) headings.push({ id, text })
                return `<h${depth} id="${id}">${html}</h${depth}>\n`
            },
        },
    })
    return { html: marked.parse(source, { async: false }), headings }
}
