import { Cached } from '../lib/cached.ts'
import {
    ApiError,
    rsql,
    type Document,
    type FafApi,
    type Resource,
} from '../lib/faf-api.ts'

/** Also the public shape of /data/clans.json. */
export interface ClanSummary {
    id: number
    leaderName: string
    name: string
    tag: string
    createTime: string
    description: string | null
    population: number
}

export interface Member {
    id: number
    name: string
    membershipId: number | undefined
    joinedAt: string | undefined
}

export interface Clan {
    id: number
    name: string
    tag: string
    description: string | null
    createTime: string
    requiresInvitation: boolean
    leader: Member | undefined
    founderName: string | undefined
    /** The leader first, then by the date they joined. */
    members: Member[]
}

const reference = (item: Resource, name: string): string | undefined => {
    const data = item.relationships?.[name]?.data
    return data && !Array.isArray(data) ? data.id : undefined
}

export function mapClan({ data, included = [] }: Document<Resource>): Clan {
    const memberships = new Map<string, Resource>()
    for (const item of included) {
        const playerId = reference(item, 'player')
        if (item.type === 'clanMembership' && playerId)
            memberships.set(playerId, item)
    }

    const leaderId = reference(data, 'leader')
    const members = included
        .filter((item) => item.type === 'player' && memberships.has(item.id))
        .map((player): Member => {
            const membership = memberships.get(player.id)!
            return {
                id: Number(player.id),
                name: player.attributes.login,
                membershipId: Number(membership.id),
                joinedAt: membership.attributes.createTime,
            }
        })
        .sort(
            (a, b) =>
                Number(String(b.id) === leaderId) -
                    Number(String(a.id) === leaderId) ||
                (a.joinedAt ?? '').localeCompare(b.joinedAt ?? '')
        )

    const founderId = reference(data, 'founder')
    return {
        id: Number(data.id),
        name: data.attributes.name,
        tag: data.attributes.tag,
        description: data.attributes.description,
        createTime: data.attributes.createTime,
        requiresInvitation: Boolean(data.attributes.requiresInvitation),
        leader: members.find((member) => String(member.id) === leaderId),
        founderName: included.find(
            (item) => item.type === 'player' && item.id === founderId
        )?.attributes.login,
        members,
    }
}

/** Public clan data, read as the website itself. */
export class Clans {
    readonly #api: FafApi
    readonly #all: Cached<ClanSummary[]>

    constructor(api: FafApi) {
        this.#api = api
        this.#all = new Cached('clans', () => this.#fetchAll(), {
            ttlMs: 60 * 60_000,
        })
    }

    /** All clans, largest first. */
    all() {
        return this.#all.get()
    }

    peek() {
        return this.#all.peek()
    }

    refresh() {
        // Failures are logged by the cache; the old list stays available.
        this.#all.refresh().catch(() => {})
    }

    async find(id: number): Promise<Clan | undefined> {
        try {
            return mapClan(
                await this.#api.get<Document<Resource>>(`/data/clan/${id}`, {
                    include: 'memberships.player',
                })
            )
        } catch (error) {
            if (error instanceof ApiError && error.status === 404)
                return undefined
            throw error
        }
    }

    async #fetchAll(): Promise<ClanSummary[]> {
        const { data, included } = await this.#api.getAll('/data/clan', {
            include: 'leader',
            'fields[clan]':
                'name,tag,description,leader,memberships,createTime',
            'fields[player]': 'login',
        })
        const names = new Map(
            included.map((item) => [item.id, String(item.attributes.login)])
        )
        return data
            .map((item) => {
                const members = item.relationships?.memberships?.data
                return {
                    id: Number(item.id),
                    leaderName:
                        names.get(reference(item, 'leader') ?? '') ?? '-',
                    name: item.attributes.name,
                    tag: item.attributes.tag,
                    createTime: item.attributes.createTime,
                    description: item.attributes.description,
                    population: Array.isArray(members) ? members.length : 0,
                }
            })
            .sort((a, b) => b.population - a.population)
    }
}

/** Finds a player by their exact name, ignoring upper and lower case. */
export async function findPlayer(
    api: FafApi,
    name: string
): Promise<{ id: string; name: string } | undefined> {
    const { data } = await api.get<Document>('/data/player', {
        filter: `login==${rsql(name)}`,
        'fields[player]': 'login',
        'page[size]': 1,
    })
    const player = data.find(
        (item) => item.attributes.login.toLowerCase() === name.toLowerCase()
    )
    return player && { id: player.id, name: player.attributes.login }
}

/** Changes to clans, made in the name of the logged-in visitor. */
export const clanActions = (api: FafApi) => {
    const update = (id: number, changes: object) =>
        api.request('PATCH', `/data/clan/${id}`, {
            json: { data: { type: 'clan', id: String(id), ...changes } },
        })

    return {
        create: (clan: { tag: string; name: string; description: string }) =>
            api.request('POST', '/clans/create', { query: clan }),
        update: (
            id: number,
            attributes: { tag: string; name: string; description: string }
        ) => update(id, { attributes }),
        transfer: (id: number, playerId: number) =>
            update(id, {
                relationships: {
                    leader: { data: { type: 'player', id: String(playerId) } },
                },
            }),
        remove: (id: number) => api.request('DELETE', `/data/clan/${id}`),
        removeMembership: (id: number) =>
            api.request('DELETE', `/data/clanMembership/${id}`),
        invite: async (clanId: number, playerId: string) => {
            const { jwtToken } = await api.get<{ jwtToken: string }>(
                '/clans/generateInvitationLink',
                { clanId, playerId }
            )
            return jwtToken
        },
        join: (token: string) =>
            api.request('POST', '/clans/joinClan', { query: { token } }),
    }
}
