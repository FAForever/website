import { html, raw, type Html, type Part } from './html.ts'
import type { View } from './view.ts'

export const button = (label: string, href: string, secondary = false) =>
    html`<a class="button ${secondary ? 'button-secondary' : ''}" href="${href}"
        >${label}</a
    >`

export const notice = (kind: 'error' | 'info', text: string) =>
    html`<p
        class="notice notice-${kind}"
        ${kind === 'error' ? raw('role="alert"') : ''}
    >
        ${text}
    </p>`

interface Field {
    name: string
    label: string
    value?: string
    hint?: string
    error?: string
    type?: string
    required?: boolean
    maxLength?: number
    minLength?: number
    autocomplete?: string
    /** Turns the field into a text area with this many rows. */
    rows?: number
    /** Offers the names of FAF players while typing. */
    suggestPlayers?: boolean
    /** Checks while typing whether the username is still free. */
    checkUsername?: string
}

export function field(v: View, f: Field): Html {
    const describedBy = [
        f.hint && `${f.name}-hint`,
        f.error && `${f.name}-error`,
    ]
        .filter(Boolean)
        .join(' ')
    const shared = html`id="${f.name}" name="${f.name}"
    ${f.required === false ? '' : raw('required')}
    ${f.maxLength ? html`maxlength="${f.maxLength}"` : ''}
    ${f.minLength ? html`minlength="${f.minLength}"` : ''}
    ${f.error ? raw('aria-invalid="true"') : ''}
    ${describedBy ? html`aria-describedby="${describedBy}"` : ''}`

    return html`<div class="field">
        <label for="${f.name}">${f.label}</label>
        ${
            f.rows
                ? html`<textarea ${shared} rows="${f.rows}">
${raw('\n')}${f.value ?? ''}</textarea>`
                : html`<input
                      ${shared}
                      type="${f.type ?? 'text'}"
                      value="${f.value ?? ''}"
                      autocomplete="${f.autocomplete ?? 'off'}"
                      ${f.suggestPlayers ? html`list="${f.name}-players" data-suggest-players` : ''}
                      ${f.checkUsername ? html`data-check-username="${f.checkUsername}"` : ''}
                  />`
        }
        ${f.suggestPlayers && html`<datalist id="${f.name}-players"></datalist>`}
        ${f.hint && html`<p class="hint" id="${f.name}-hint">${f.hint}</p>`}
        ${f.error && html`<p class="field-error" id="${f.name}-error">${f.error}</p>`}
    </div>`
}

/** Links to the previous and next page, keeping the other parameters. */
export function pagination(
    v: View,
    page: number,
    pages: number,
    query: Record<string, string>
): Part {
    if (pages <= 1) return null
    const href = (target: number) =>
        `?${new URLSearchParams({ ...query, page: String(target) })}`
    return html`<nav class="pagination" aria-label="${v.t.common.pages}">
        ${page > 1 ? html`<a class="button button-secondary" rel="prev" href="${href(page - 1)}">${v.t.common.previous}</a>` : html`<span></span>`}
        <span>${v.t.common.pageOf(page, pages)}</span>
        ${page < pages ? html`<a class="button button-secondary" rel="next" href="${href(page + 1)}">${v.t.common.next}</a>` : html`<span></span>`}
    </nav>`
}

// The first icons in strategic-icons.png, a sheet made of the game's own icons
// (textures/ui/common/game/strategicicons in FAForever/fa). See public/js/zoom.js.
const ICONS = [
    'tank',
    'commander',
    'fighter',
    'destroyer',
    'shield',
    'experimental',
] as const
export type IconKind = (typeof ICONS)[number]

export const strategicIcon = (v: View, kind: IconKind) =>
    html`<svg
        class="unit-icon"
        viewBox="${ICONS.indexOf(kind) * 20} 0 20 20"
        aria-hidden="true"
    >
        <image href="${v.asset('/img/strategic-icons.png')}" />
    </svg>`

/** Escapes a text and turns the web addresses in it into links. */
export const linkify = (text: string): Html[] =>
    text
        .split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]])/)
        .map((part, index) =>
            index % 2
                ? html`<a href="${part}" rel="nofollow ugc noopener"
                      >${part}</a
                  >`
                : html`${part}`
        )
