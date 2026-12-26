// Conveniences on top of pages that work without any script.

// Menus: close on a click elsewhere or with Escape.
const menus = document.querySelectorAll('details.menu')
document.addEventListener('click', (event) => {
    for (const menu of menus)
        if (menu.open && !menu.contains(event.target)) menu.open = false
})
document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return
    for (const menu of menus)
        if (menu.open) {
            menu.open = false
            menu.querySelector('summary').focus()
        }
})

// Filters: apply a selection right away.
for (const form of document.querySelectorAll('form[data-autosubmit]'))
    for (const select of form.querySelectorAll('select'))
        select.addEventListener('change', () => form.requestSubmit())

// Ask before changes that are hard to undo.
for (const form of document.querySelectorAll('form[data-confirm]'))
    form.addEventListener('submit', (event) => {
        if (!confirm(form.dataset.confirm)) event.preventDefault()
    })

for (const button of document.querySelectorAll('button[data-copy]')) {
    button.hidden = false
    button.addEventListener('click', async () => {
        const input = document.getElementById(button.dataset.copy)
        try {
            await navigator.clipboard.writeText(input.value)
            button.textContent = button.dataset.copied
        } catch {
            // No access to the clipboard: leave the text selected instead.
            input.select()
        }
    })
}

/** Calls `action` once the visitor pauses typing. */
const whenTyping = (input, action) => {
    let timer
    let latest = 0
    input.addEventListener('input', () => {
        clearTimeout(timer)
        const turn = ++latest
        timer = setTimeout(() => action(() => turn === latest), 250)
    })
}

for (const input of document.querySelectorAll('input[data-suggest-players]'))
    whenTyping(input, async (isLatest) => {
        const query = input.value.trim()
        if (query.length < 2) return
        const response = await fetch(
            `/data/player-names.json?q=${encodeURIComponent(query)}`
        ).catch(() => undefined)
        if (!response?.ok) return
        const names = await response.json()
        if (!isLatest()) return
        input.list.replaceChildren(
            ...names.map((name) => new Option(name, name))
        )
    })

for (const input of document.querySelectorAll('input[data-check-username]')) {
    const message = document.createElement('p')
    message.className = 'field-error'
    message.setAttribute('role', 'status')
    input.closest('.field').append(message)
    whenTyping(input, async (isLatest) => {
        message.textContent = ''
        if (!/^[A-Za-z][A-Za-z0-9_-]{2,15}$/.test(input.value)) return
        const response = await fetch(
            `/account/checkUsername?username=${encodeURIComponent(input.value)}`
        ).catch(() => undefined)
        if (response?.status === 400 && isLatest())
            message.textContent = input.dataset.checkUsername
    })
}

// Offer the download for the visitor's own system first.
const downloads = document.querySelector('.download[data-platform="linux"]')
if (
    downloads &&
    /Linux/.test(navigator.userAgent) &&
    !/Android/.test(navigator.userAgent)
) {
    const windows = document.querySelector('.download[data-platform="windows"]')
    downloads.querySelector('a').classList.remove('button-secondary')
    windows?.querySelector('a').classList.add('button-secondary')
    windows?.before(downloads)
}
