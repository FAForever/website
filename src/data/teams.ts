/**
 * Who leads the FAF teams and sits on the association's board. The source is
 * the wiki (Infrastructure/FAF-Teams and Association); update both together.
 * Each team's emblem is public/img/teams/<id>.svg.
 */
export const TEAMS = [
    { id: 'balance', lead: 'Nomander' },
    { id: 'campaign', lead: 'greenkiller56' },
    { id: 'creative', lead: 'Balthazar' },
    { id: 'devops', lead: 'Brutus5000' },
    { id: 'faflive', lead: 'Syndicus' },
    { id: 'game', lead: 'BlackYps' },
    { id: 'matchmaking', lead: 'Vindex' },
    { id: 'moderation', lead: 'Giebmasse' },
    { id: 'promotions', lead: 'Fichom' },
    { id: 'tournament', lead: 'hybrid_' },
    { id: 'trainer', lead: 'Strydxr' },
] as const

export const BOARD = {
    since: { year: 2026, month: 3 },
    president: 'Strydxr',
    members: ['Deribus', 'Fichom', 'Giebmasse', 'Magge', 'Nuggets', 'Tagada'],
}
