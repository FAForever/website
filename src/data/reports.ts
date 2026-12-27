import type { Document, FafApi, Resource } from '../lib/faf-api.ts'
import type { Report } from '../views/account.ts'

const MAX_DESCRIPTION = 80

export function mapReports({
    data,
    included = [],
}: Document<Resource[]>): Report[] {
    const names = new Map(
        included
            .filter((item) => item.type === 'player')
            .map((item) => [item.id, String(item.attributes.login)])
    )
    return data.map((report) => {
        const { attributes, relationships } = report
        const single = (name: string) => {
            const ref = relationships?.[name]?.data
            return ref && !Array.isArray(ref) ? ref.id : undefined
        }
        const users = relationships?.reportedUsers?.data
        const game = single('game')
        const description = String(attributes.reportDescription ?? '')
        return {
            id: report.id,
            created: attributes.createTime,
            offenders: (Array.isArray(users) ? users : []).flatMap(
                ({ id }) => names.get(id) ?? []
            ),
            game: game && `#${game}`,
            description:
                description.length > MAX_DESCRIPTION
                    ? `${description.slice(0, MAX_DESCRIPTION)}…`
                    : description,
            moderator: names.get(single('lastModerator') ?? ''),
            notice: attributes.moderatorNotice,
            status: attributes.reportStatus,
        }
    })
}

/** The visitor's own reports; the API returns no others. */
export const fetchReports = async (api: FafApi) =>
    mapReports(
        await api.getAll('/data/moderationReport', {
            include: 'reportedUsers,lastModerator',
            sort: '-createTime',
        })
    )

export async function gameExists(api: FafApi, id: string): Promise<boolean> {
    const { data } = await api.get<Document>('/data/game', {
        filter: `id==${id}`,
    })
    return data.length > 0
}

export const submitReport = (
    api: FafApi,
    report: {
        playerId: string
        gameId: string
        time: string
        description: string
    }
) =>
    api.request('POST', '/data/moderationReport', {
        json: {
            data: [
                {
                    type: 'moderationReport',
                    attributes: {
                        gameIncidentTimecode: report.time || null,
                        reportDescription: report.description,
                    },
                    relationships: {
                        reportedUsers: {
                            data: [{ type: 'player', id: report.playerId }],
                        },
                        ...(report.gameId && {
                            game: { data: { type: 'game', id: report.gameId } },
                        }),
                    },
                },
            ],
        },
    })
