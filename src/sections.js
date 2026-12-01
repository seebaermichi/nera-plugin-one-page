// The feature: every page whose frontmatter names a target page
// (`add_to_page`) becomes a section of that page. The sections are appended
// to the target's content in `add_to_page_order` order; the source pages stay
// in the page list as they are.
import { isPlainObject } from '@nera-static/plugin-utils/values'
import { mergeContent } from './markup.js'

/**
 * A page's wrapper attributes as a list of `{ attribute, value }`, from
 * either shape they can be written in:
 *
 *     content_wrapper_attributes:        content_wrapper_attributes:
 *         - attribute: class                 class: hero
 *           value: hero
 *
 * List entries without an `attribute` are skipped. A value that is neither a
 * list nor a mapping is reported through `invalid` and gives no attributes.
 * @param {unknown} value the frontmatter value
 * @param {(type: string) => void} [invalid] called with the value's type
 * @returns {Array<{ attribute: string, value: unknown }>}
 */
export function wrapperAttributes(value, invalid = () => {}) {
    if (value === null || value === undefined) return []

    if (Array.isArray(value)) {
        return value
            .filter((entry) => entry && entry.attribute !== null && entry.attribute !== undefined)
            .map((entry) => ({ attribute: String(entry.attribute), value: entry.value ?? '' }))
    }

    if (isPlainObject(value)) {
        return Object.entries(value).map(([attribute, entry]) => ({ attribute, value: entry ?? '' }))
    }

    invalid(value instanceof Date ? 'date' : typeof value)
    return []
}

/**
 * The sections among `pagesData`: one per page whose frontmatter sets the
 * target property, with the defaults for what the page leaves out.
 * @param {Array<{ meta?: object, content: string }>} pagesData
 * @param {ReturnType<import('./config.js').normalizeConfig>} config
 * @param {{ page?: (page: string, what: string, todo: string) => void }} [log]
 * @returns {Array<{ target: string, order: unknown, anchorId: unknown, wrapperTag: unknown,
 *   wrapperAttrs: Array<object>, content: string }>}
 */
export function collectSections(pagesData, config, { page = () => {} } = {}) {
    const attributesKey = config.content_wrapper_attributes_property

    return pagesData
        .filter(({ meta }) => meta?.[config.property_name])
        .map(({ meta, content }) => ({
            target: String(meta[config.property_name]),
            order: meta[config.order_property] ?? 1,
            anchorId: meta[config.anchor_id_property] ?? null,
            wrapperTag: meta[config.content_wrapper_tag_property] ?? 'section',
            wrapperAttrs: wrapperAttributes(meta[attributesKey], (type) => page(
                String(meta.href ?? 'a page without href'),
                `ignoring ${attributesKey} of type ${type}`,
                'expected a list or a mapping',
            )),
            content,
        }))
}

/**
 * The sections per target href, each group sorted by `order` (sections with
 * the same order keep the order of the page list).
 * @param {ReturnType<typeof collectSections>} sections
 * @returns {Map<string, ReturnType<typeof collectSections>>}
 */
export function groupByTarget(sections) {
    const groups = new Map()
    for (const section of sections) {
        if (!groups.has(section.target)) groups.set(section.target, [])
        groups.get(section.target).push(section)
    }
    for (const group of groups.values()) group.sort((a, b) => a.order - b.order)
    return groups
}

/**
 * `pagesData` with every target page's content followed by its sections. A
 * page nothing is merged into is handed back as it is. A target no page has
 * as `href` gets a warning: the comparison is exact, so `index.html` without
 * the leading slash, or a typo, would otherwise merge nothing in silence.
 * @param {Array<{ meta?: object, content: string }>} pagesData
 * @param {ReturnType<import('./config.js').normalizeConfig>} config
 * @param {{ warn?: (message: string) => void, page?: (page: string, what: string, todo: string) => void }} [log]
 * @returns {Array<{ meta?: object, content: string }>}
 */
export function mergeSections(pagesData, config, { warn = () => {}, page } = {}) {
    const groups = groupByTarget(collectSections(pagesData, config, { page }))
    const hrefs = new Set(pagesData.map(({ meta }) => meta?.href).filter(Boolean).map(String))

    for (const [target, sections] of groups) {
        if (hrefs.has(target)) continue
        warn(
            `no page has href "${target}" — ${sections.length} section(s) targeting it were not merged. ` +
                `\`${config.property_name}\` must match a page's href exactly, e.g. "/index.html" for pages/index.md`,
        )
    }

    return pagesData.map((entry) => {
        const sections = entry.meta?.href ? groups.get(String(entry.meta.href)) : undefined
        return sections ? { ...entry, content: mergeContent(entry.content, sections) } : entry
    })
}
