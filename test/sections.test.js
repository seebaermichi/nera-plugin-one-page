import { describe, expect, it, vi } from 'vitest'
import { defaults } from '../src/config.js'
import { collectSections, groupByTarget, mergeSections, wrapperAttributes } from '../src/sections.js'

const config = defaults()
const entry = (meta, content = '') => ({ meta, content })

describe('wrapperAttributes', () => {
    it('takes the list form', () => {
        expect(wrapperAttributes([{ attribute: 'class', value: 'hero' }, { attribute: 'id', value: 'top' }])).toEqual([
            { attribute: 'class', value: 'hero' },
            { attribute: 'id', value: 'top' },
        ])
    })

    // Regression (2.0.2): the mapping form threw `attrs.map is not a function`.
    it('takes the mapping form', () => {
        expect(wrapperAttributes({ class: 'hero', 'data-role': 'banner' })).toEqual([
            { attribute: 'class', value: 'hero' },
            { attribute: 'data-role', value: 'banner' },
        ])
    })

    it('gives no attributes for a missing value', () => {
        expect(wrapperAttributes(undefined)).toEqual([])
        expect(wrapperAttributes(null)).toEqual([])
    })

    it('skips list entries without an attribute name', () => {
        const list = [{ value: 'orphan' }, null, 'class', { attribute: null }, { attribute: 'id', value: 'kept' }]

        expect(wrapperAttributes(list)).toEqual([{ attribute: 'id', value: 'kept' }])
    })

    it('gives a missing value as the empty string and the name as text', () => {
        expect(wrapperAttributes([{ attribute: 5 }])).toEqual([{ attribute: '5', value: '' }])
        expect(wrapperAttributes({ hidden: null })).toEqual([{ attribute: 'hidden', value: '' }])
    })

    it('reports a value that is neither a list nor a mapping, with its type', () => {
        const invalid = vi.fn()

        expect(wrapperAttributes('class=hero', invalid)).toEqual([])
        expect(wrapperAttributes(3, invalid)).toEqual([])
        expect(wrapperAttributes(true, invalid)).toEqual([])
        expect(wrapperAttributes(new Date(0), invalid)).toEqual([])
        expect(invalid.mock.calls).toEqual([['string'], ['number'], ['boolean'], ['date']])
    })

    it('reports nothing for a valid value', () => {
        const invalid = vi.fn()

        wrapperAttributes([], invalid)
        wrapperAttributes({}, invalid)
        wrapperAttributes(null, invalid)
        expect(invalid).not.toHaveBeenCalled()
    })
})

describe('collectSections', () => {
    it('gives one section per page that names a target, with the defaults', () => {
        const pagesData = [
            entry({ href: '/index.html' }, 'Main'),
            entry({ href: '/a.html', add_to_page: '/index.html' }, 'A'),
        ]

        expect(collectSections(pagesData, config)).toEqual([
            { target: '/index.html', order: 1, anchorId: null, wrapperTag: 'section', wrapperAttrs: [], content: 'A' },
        ])
    })

    it('reads order, anchor, wrapper tag and attributes from the frontmatter', () => {
        const meta = {
            href: '/a.html',
            add_to_page: '/index.html',
            add_to_page_order: 3,
            anchor_id: 'custom',
            content_wrapper_tag: '',
            content_wrapper_attributes: { class: 'hero' },
        }

        expect(collectSections([entry(meta, 'A')], config)).toEqual([{
            target: '/index.html',
            order: 3,
            anchorId: 'custom',
            wrapperTag: '',
            wrapperAttrs: [{ attribute: 'class', value: 'hero' }],
            content: 'A',
        }])
    })

    it('reads the properties under the names the config gives them', () => {
        const renamed = {
            property_name: 'merge_into',
            order_property: 'merge_order',
            anchor_id_property: 'slug',
            content_wrapper_tag_property: 'wrapper',
            content_wrapper_attributes_property: 'wrapper_attrs',
        }
        const meta = {
            href: '/a.html',
            merge_into: '/index.html',
            merge_order: 2,
            slug: 's',
            wrapper: 'article',
            wrapper_attrs: { id: 'x' },
        }
        const pagesData = [entry(meta, 'A'), entry({ href: '/b.html', add_to_page: '/index.html' }, 'B')]

        expect(collectSections(pagesData, renamed)).toEqual([{
            target: '/index.html',
            order: 2,
            anchorId: 's',
            wrapperTag: 'article',
            wrapperAttrs: [{ attribute: 'id', value: 'x' }],
            content: 'A',
        }])
    })

    it('skips pages without frontmatter or with an empty target', () => {
        const pagesData = [entry(undefined, 'X'), entry({ href: '/a.html', add_to_page: '' }, 'A'), entry({}, 'B')]

        expect(collectSections(pagesData, config)).toEqual([])
    })

    it('reports unusable wrapper attributes with the page and the property', () => {
        const page = vi.fn()
        const meta = { href: '/s.html', add_to_page: '/index.html', content_wrapper_attributes: 'class=hero' }

        expect(collectSections([entry(meta)], config, { page })[0].wrapperAttrs).toEqual([])
        expect(page.mock.calls).toEqual([
            ['/s.html', 'ignoring content_wrapper_attributes of type string', 'expected a list or a mapping'],
        ])
    })
})

describe('groupByTarget', () => {
    const section = (target, order, content) => ({ target, order, content })

    it('groups the sections by target and sorts each group by order', () => {
        const groups = groupByTarget([
            section('/index.html', 2, 'B'),
            section('/de/index.html', 1, 'X'),
            section('/index.html', 1, 'A'),
        ])

        expect([...groups.keys()]).toEqual(['/index.html', '/de/index.html'])
        expect(groups.get('/index.html').map((s) => s.content)).toEqual(['A', 'B'])
        expect(groups.get('/de/index.html').map((s) => s.content)).toEqual(['X'])
    })

    it('keeps the page order for sections with the same order', () => {
        const groups = groupByTarget([section('/i', 1, 'first'), section('/i', 1, 'second'), section('/i', 0, 'zero')])

        expect(groups.get('/i').map((s) => s.content)).toEqual(['zero', 'first', 'second'])
    })

    it('takes a target named like something every object inherits', () => {
        const groups = groupByTarget([section('constructor', 1, 'A'), section('__proto__', 1, 'B')])

        expect([...groups.keys()]).toEqual(['constructor', '__proto__'])
    })
})

describe('mergeSections', () => {
    it('appends the sections to their target and hands back every other page as it is', () => {
        const pagesData = [
            entry({ href: '/index.html' }, 'Main'),
            entry({ href: '/b.html', add_to_page: '/index.html', add_to_page_order: 2, anchor_id: 'b' }, 'B'),
            entry({ href: '/a.html', add_to_page: '/index.html', add_to_page_order: 1, anchor_id: 'a' }, 'A'),
        ]

        const result = mergeSections(pagesData, config)

        expect(result[0]).toEqual(entry(
            { href: '/index.html' },
            'Main\n\n<section>\n<a id="a"></a>\nA\n</section>\n\n<section>\n<a id="b"></a>\nB\n</section>',
        ))
        expect(result[1]).toBe(pagesData[1])
        expect(result[2]).toBe(pagesData[2])
        expect(pagesData[0].content).toBe('Main')
    })

    it('keeps the other keys of a target page', () => {
        const meta = { href: '/index.html' }
        const pagesData = [
            { meta, content: 'Main', extra: 1 },
            entry({ href: '/a.html', add_to_page: '/index.html' }, 'A'),
        ]

        const [target] = mergeSections(pagesData, config)

        expect(target.meta).toBe(meta)
        expect(target.extra).toBe(1)
    })

    it('merges into several targets independently', () => {
        const pagesData = [
            entry({ href: '/index.html' }, 'EN'),
            entry({ href: '/de/index.html' }, 'DE'),
            entry({ href: '/a.html', add_to_page: '/index.html', anchor_id: 'a' }, 'A'),
            entry({ href: '/de/a.html', add_to_page: '/de/index.html', anchor_id: 'a' }, 'A-de'),
        ]

        const result = mergeSections(pagesData, config)

        expect(result[0].content).toBe('EN\n\n<section>\n<a id="a"></a>\nA\n</section>')
        expect(result[1].content).toBe('DE\n\n<section>\n<a id="a"></a>\nA-de\n</section>')
    })

    it('lets a target be a section of another page, with its own content only', () => {
        const pagesData = [
            entry({ href: '/index.html' }, 'Main'),
            entry({ href: '/a.html', add_to_page: '/index.html', anchor_id: 'a' }, 'A'),
            entry({ href: '/b.html', add_to_page: '/a.html', anchor_id: 'b' }, 'B'),
        ]

        const result = mergeSections(pagesData, config)

        expect(result[0].content).toBe('Main\n\n<section>\n<a id="a"></a>\nA\n</section>')
        expect(result[1].content).toBe('A\n\n<section>\n<a id="b"></a>\nB\n</section>')
    })

    it('warns about a target no page has as href, once per target', () => {
        const warn = vi.fn()
        const pagesData = [
            entry({ href: '/index.html' }, 'Main'),
            // No leading slash: the most likely mistake.
            entry({ href: '/a.html', add_to_page: 'index.html' }, 'A'),
            entry({ href: '/b.html', add_to_page: 'index.html' }, 'B'),
        ]

        expect(mergeSections(pagesData, config, { warn })).toEqual(pagesData)
        expect(warn.mock.calls).toEqual([[
            'no page has href "index.html" — 2 section(s) targeting it were not merged. ' +
                '`add_to_page` must match a page\'s href exactly, e.g. "/index.html" for pages/index.md',
        ]])
    })

    it('names the configured property in that warning', () => {
        const warn = vi.fn()
        const renamed = { ...config, property_name: 'merge_into' }

        mergeSections([entry({ href: '/a.html', merge_into: '/nope.html' }, 'A')], renamed, { warn })

        expect(warn.mock.calls[0][0]).toContain('`merge_into` must match')
    })

    it('does not warn when every target resolves, and works without a logger', () => {
        const warn = vi.fn()
        const pagesData = [
            entry({ href: '/index.html' }, 'Main'),
            entry({ href: '/a.html', add_to_page: '/index.html' }, 'A'),
        ]

        mergeSections(pagesData, config, { warn })

        expect(warn).not.toHaveBeenCalled()
        expect(() => mergeSections([entry({ add_to_page: '/nope.html' }, 'A')], config)).not.toThrow()
    })

    it('hands back an empty list for no pages', () => {
        expect(mergeSections([], config)).toEqual([])
    })
})
