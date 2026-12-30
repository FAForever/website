const loginSites = require('../src/backend/security/loginSites')

const config = {
    host: 'https://www.faforever.xyz',
    baseDomain: 'faforever.xyz',
    regions: ['ru', 'eu'],
    oauth: { strategy: 'faforever', publicUrl: 'https://hydra.faforever.xyz' },
}
const login = loginSites(config)

test.each(['www.', 'clans.', ''])('regional login on %s', (prefix) => {
    const hostname = prefix + 'ru.faforever.xyz'
    const req = { hostname, get: () => 'ru' }
    const site = login.forRequest(req)
    expect(site.host).toBe('https://' + hostname)
    expect(site.hydra).toBe('https://hydra.ru.faforever.xyz')
    expect(site.user).toBe('https://user.ru.faforever.xyz')
    expect(login.sites).toContain(site)
    expect(login.forRequest({ ...req })).toBe(site)
})

test.each(['global', undefined, 'evil.example', 'ru,eu'])(
    'keeps the configured default for %s',
    (region) => {
        const req = { hostname: 'www.faforever.xyz', get: () => region }
        expect(login.forRequest(req).host).toBe(config.host)
    }
)
