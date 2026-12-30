const request = require('supertest')
const passport = require('passport')
const { UserRepository } = require('../../src/backend/services/UserRepository')
const config = require('../../src/backend/config/app')
const { AppKernel } = require('../../src/backend/AppKernel')

test.each(['www', 'clans'])(
    'keeps %s login state through the callback',
    async (alias) => {
        config.baseDomain = 'faforever.xyz'
        config.regions = ['ru']
        config.oauth.url = 'https://hydra.faforever.xyz'
        const kernel = new AppKernel()
        await kernel.boot()
        kernel.loadControllers()
        const host = alias + '.ru.faforever.xyz'
        const headers = { Host: host, 'FAF-Region': 'ru' }
        const start = await request(kernel.expressApp)
            .get('/login')
            .set(headers)
            .expect(302)
        const location = new URL(start.headers.location)
        expect(location.origin).toBe('https://hydra.ru.faforever.xyz')
        const callback = 'https://' + host + '/' + config.oauth.callback
        expect(location.searchParams.get('redirect_uri')).toBe(callback)

        const oauth = passport._strategy(
            config.oauth.strategy + '-' + host
        )._oauth2
        const now = Math.floor(Date.now() / 1000)
        const claims = {
            sub: '1',
            iss: config.oauth.url,
            aud: config.oauth.clientId,
            iat: now,
            exp: now + 60,
        }
        const payload = Buffer.from(JSON.stringify(claims)).toString(
            'base64url'
        )
        const exchange = jest
            .spyOn(oauth, 'getOAuthAccessToken')
            .mockImplementation((code, params, done) => {
                done(null, 'access-token', 'refresh-token', {
                    id_token: 'test.' + payload + '.test',
                })
            })
        jest.spyOn(oauth, 'get').mockImplementation((url, token, done) =>
            done(null, '{"sub":"1"}')
        )
        jest.spyOn(UserRepository.prototype, 'fetchUser').mockResolvedValue({
            id: 1,
        })
        await request(kernel.expressApp)
            .get('/' + config.oauth.callback)
            .set(headers)
            .set('Cookie', start.headers['set-cookie'][0].split(';')[0])
            .query({
                state: location.searchParams.get('state'),
                code: 'test-code',
            })
            .expect(302)
            .expect('Location', '/')
        expect(exchange).toHaveBeenCalledWith(
            'test-code',
            expect.objectContaining({ redirect_uri: callback }),
            expect.any(Function)
        )
    }
)
