// @nera-static/plugin-one-page — several Markdown pages merged into one
// output page.
//
// `getMetaData` reads config/one-page.yaml from the site (the names of the
// frontmatter properties, all optional) and appends every page that names a
// target page in its frontmatter to that page's content, as a section with
// an anchor and a wrapper element.
import { createLogger } from '@nera-static/plugin-utils/log'
import { loadConfig } from './src/config.js'
import { mergeSections } from './src/sections.js'

const log = createLogger('plugin-one-page')

export function getMetaData({ app = {}, pagesData = [] } = {}) {
    if (!Array.isArray(pagesData)) return []

    const config = loadConfig({ app, warn: log.warn })
    return mergeSections(pagesData, config, log)
}
