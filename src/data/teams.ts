/**
 * Who leads the FAF teams and sits on the association's board. The source is
 * the wiki (Infrastructure/FAF-Teams and Association); update both together.
 */
export const TEAMS = [
    { id: 'balance', lead: 'Nomander', logo: 'balance' },
    { id: 'campaign', lead: 'greenkiller56', logo: 'community' },
    { id: 'creative', lead: 'Balthazar', logo: 'creative' },
    { id: 'devops', lead: 'Brutus5000', logo: 'devops' },
    { id: 'faflive', lead: 'Syndicus', logo: 'game' },
    { id: 'matchmaking', lead: 'Archsimkat', logo: 'matchmaking' },
    { id: 'moderation', lead: 'Giebmasse', logo: 'moderation' },
    { id: 'promotions', lead: 'Fichom', logo: 'promo' },
    { id: 'tournament', lead: 'hybrid_', logo: 'tournament' },
    { id: 'trainer', lead: 'Strydxr', logo: 'trainer' },
] as const

export const BOARD = {
    since: { year: 2026, month: 3 },
    president: 'Strydxr',
    members: ['Deribus', 'Fichom', 'Giebmasse', 'Magge', 'Nuggets', 'Tagada'],
}
