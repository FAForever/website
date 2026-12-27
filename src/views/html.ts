import { html, raw } from 'hono/html'

export { html, raw }
/** Escaped markup. Interpolated strings are escaped automatically. */
export type Html = ReturnType<typeof html>
/** `null` and `false` render nothing. */
export type Part = Html | string | null | false | undefined
