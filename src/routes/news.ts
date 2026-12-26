import { Hono } from 'hono'
import { send, type Env } from '../http.ts'
import { articlePage, newshubPage, newsPage } from '../views/news.ts'
import { createView } from '../views/view.ts'
import { orUndefined } from './pages.ts'

export const newsRoutes = new Hono<Env>()
    .get('/news', async (c) => {
        const { wordpress } = c.var.services
        const [items, articles] = await Promise.all([
            orUndefined(wordpress.newshub),
            orUndefined(wordpress.news),
        ])
        return send(c, newsPage(createView(c), items, articles))
    })
    .get('/news/:slug', async (c) => {
        const articles = await c.var.services.wordpress.news.get()
        const slug = c.req.param('slug')
        const article = articles.find((item) => item.slug === slug)
        if (article) return send(c, articlePage(createView(c), article))

        const old = articles.find((item) => item.bcSlug === slug)
        return old ? c.redirect(`/news/${old.slug}`, 301) : c.redirect('/news')
    })
    .get('/newshub', async (c) => {
        const { wordpress } = c.var.services
        const [items, events] = await Promise.all([
            orUndefined(wordpress.newshub),
            orUndefined(wordpress.tournaments),
        ])
        return send(c, newshubPage(createView(c), items ?? [], events?.[0]))
    })
