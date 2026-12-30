// Passport stores state in a host-only session. Give each website alias its
// own callback and select the same strategy on both legs of the login.
function loginSites(config) {
    const main = {
        strategy: config.oauth.strategy,
        host: config.host,
        hydra: config.oauth.publicUrl,
        user: config.userServiceUrl,
        forum: config.forumUrl,
    }
    const sites = [main]
    const regions = new Map()
    if (config.baseDomain && config.regions.length) {
        for (const region of ['global', ...config.regions]) {
            const domain =
                region === 'global'
                    ? config.baseDomain
                    : `${region}.${config.baseDomain}`
            const hosts = new Map()
            for (const prefix of ['www.', 'clans.', '']) {
                const hostname = prefix + domain
                if (region === 'global' && prefix === 'www.') {
                    hosts.set(hostname, main)
                    continue
                }
                const site = {
                    strategy: `${main.strategy}-${hostname}`,
                    host: `https://${hostname}`,
                    hydra:
                        region === 'global'
                            ? main.hydra
                            : `https://hydra.${domain}`,
                    user:
                        region === 'global'
                            ? main.user
                            : `https://user.${domain}`,
                    forum:
                        region === 'global'
                            ? main.forum
                            : `https://forum.${domain}`,
                }
                hosts.set(hostname, site)
                sites.push(site)
            }
            regions.set(region, hosts)
        }
    }

    return {
        sites,
        forRequest(req) {
            const region = req.get('FAF-Region') || 'global'
            return regions.get(region)?.get(req.hostname?.toLowerCase()) || main
        },
    }
}

module.exports = loginSites
