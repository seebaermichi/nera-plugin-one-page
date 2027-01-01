// The markup of a merged section: an optional anchor, then the section's
// content, inside an optional wrapper element. Anchor ids and wrapper markup
// are the plugin's public contract: visitors link to the anchors and sites
// style the wrappers.
import { slugify } from '@nera-static/plugin-utils'
import { elementsIn, parseFragment, textContentOf } from '@nera-static/plugin-utils/dom'
import { escapeHtml } from '@nera-static/plugin-utils/html'

/**
 * The id of a section's anchor: `explicit` as it stands when the page sets
 * one, else the slug of the first `<h1>` in `content`. Headings below `<h1>`
 * do not count.
 * @param {string} content the section's rendered HTML
 * @param {unknown} [explicit] the page's `anchor_id`
 * @returns {unknown} null when there is neither, or when the heading
 *   slugifies to nothing (only punctuation or non-Latin script): an
 *   `<a id="">` would be worse than no anchor
 */
export function anchorId(content, explicit) {
    if (explicit) return explicit

    const heading = elementsIn(parseFragment(content)).find((element) => element.tagName === 'h1')
    const text = heading ? textContentOf(heading).trim() : ''
    if (!text) return null

    return slugify(text) || null
}

/**
 * The wrapper element's opening and closing tag. Attribute values are
 * HTML-escaped, so a value cannot break out of its attribute.
 * @param {unknown} tag the element name; a falsy one means no wrapper
 * @param {Array<{ attribute: string, value: unknown }>} [attributes]
 * @returns {{ open: string, close: string }} two empty strings without a tag
 */
export function wrapper(tag, attributes = []) {
    if (!tag) return { open: '', close: '' }

    const attrs = attributes.map(({ attribute, value }) => `${attribute}="${escapeHtml(value)}"`).join(' ')
    return { open: attrs ? `<${tag} ${attrs}>` : `<${tag}>`, close: `</${tag}>` }
}

/**
 * A target page's content with its sections appended, in the order given.
 * @param {string} content the target page's own rendered HTML
 * @param {Array<{ content: string, anchorId: unknown, wrapperTag: unknown, wrapperAttrs: Array<object> }>} sections
 * @returns {string}
 */
export function mergeContent(content, sections) {
    const merged = sections.map((section) => {
        const id = anchorId(section.content, section.anchorId)
        const anchor = id ? `<a id="${id}"></a>\n` : ''
        const { open, close } = wrapper(section.wrapperTag, section.wrapperAttrs)

        return `${open}\n${anchor}${section.content}\n${close}`
    })

    return `${content}\n\n${merged.join('\n\n')}`
}
