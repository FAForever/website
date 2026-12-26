const ENTITIES: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
}

/** Strips tags and decodes entities. The result must be escaped again. */
export const plainText = (html: string) =>
    html
        .replace(/<[^>]*>/g, ' ')
        .replace(/&(#x?[\da-f]+|[a-z]+);/gi, (entity, name: string) => {
            if (!name.startsWith('#')) return ENTITIES[name] ?? entity
            const hex = /^#x/i.test(name)
            const code = parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10)
            return code > 0 && code <= 0x10ffff
                ? String.fromCodePoint(code)
                : entity
        })
        .replace(/\s+/g, ' ')
        .trim()

export function excerpt(html: string, length: number) {
    const text = plainText(html)
    if (text.length <= length) return text
    return `${text.slice(0, text.lastIndexOf(' ', length))}…`
}
