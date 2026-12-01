import { beforeEach, describe, expect, it } from 'vitest'
import { captureConsole, useSiteCwd } from '@nera-static/test-utils'
import * as plugin from '../index.js'

const SAMPLE_PAGES = [
    { meta: { href: '/index.html' }, content: '<h1>Welcome</h1>\nIndex content' },
    {
        meta: {
            href: '/service.html',
            add_to_page: '/index.html',
            add_to_page_order: 2,
            anchor_id: 'service',
            content_wrapper_tag: 'section',
            content_wrapper_attributes: [{ attribute: 'class', value: 'section-service' }],
        },
        content: '<h1>Service</h1>\nService content',
    },
    {
        meta: { href: '/about.html', add_to_page: '/index.html', add_to_page_order: 1, content_wrapper_tag: 'div' },
        content: '<h1>About Us</h1>\nAbout content',
    },
]

const site = (yaml) => useSiteCwd({ 'config/one-page.yaml': yaml })

// The index page of a build with one more page, whose frontmatter is `meta`.
const indexWith = (meta, content = '<h1>X</h1>') => plugin.getMetaData({
    pagesData: [
        { meta: { href: '/index.html' }, content: 'Main' },
        { meta: { href: '/x.html', ...meta }, content },
    ],
})[0]

let warnings

// Every test starts in a site without config/one-page.yaml: the file is optional.
beforeEach(() => {
    warnings = captureConsole('warn')
    useSiteCwd()
})

describe('plugin hooks', () => {
    it('exports the hook and nothing else', () => {
        expect(Object.keys(plugin)).toEqual(['getMetaData'])
    })

    it('exports a synchronous hook, as core expects', () => {
        expect(plugin.getMetaData.constructor.name).toBe('Function')
    })

    it('returns an array when called without arguments or without pages', () => {
        expect(plugin.getMetaData()).toEqual([])
        expect(plugin.getMetaData({ app: {} })).toEqual([])
    })

    // Regression (2.0.2): a pagesData that is no array threw.
    it('returns an empty array when pagesData is no array', () => {
        expect(plugin.getMetaData({ pagesData: 'nope' })).toEqual([])
        expect(plugin.getMetaData({ pagesData: null })).toEqual([])
        expect(warnings()).toEqual([])
    })
})

describe('getMetaData', () => {
    it('merges the sections into their target, in order, after its own content', () => {
        const result = plugin.getMetaData({ pagesData: SAMPLE_PAGES })

        expect(result[0]).toEqual({
            meta: { href: '/index.html' },
            content: [
                '<h1>Welcome</h1>',
                'Index content',
                '',
                '<div>',
                '<a id="about-us"></a>',
                '<h1>About Us</h1>',
                'About content',
                '</div>',
                '',
                '<section class="section-service">',
                '<a id="service"></a>',
                '<h1>Service</h1>',
                'Service content',
                '</section>',
            ].join('\n'),
        })
        expect(warnings()).toEqual([])
    })

    it('leaves the pages that are no merge target untouched', () => {
        const result = plugin.getMetaData({ pagesData: SAMPLE_PAGES })

        expect(result).toHaveLength(3)
        expect(result[1]).toBe(SAMPLE_PAGES[1])
        expect(result[2]).toBe(SAMPLE_PAGES[2])
    })

    it('wraps a section in <section> and derives the anchor from its h1 by default', () => {
        expect(indexWith({ add_to_page: '/index.html' }, '<h1>Foo</h1>\nFoo content').content)
            .toBe('Main\n\n<section>\n<a id="foo"></a>\n<h1>Foo</h1>\nFoo content\n</section>')
    })

    it('writes no anchor without anchor_id and h1', () => {
        expect(indexWith({ add_to_page: '/index.html' }, 'This has no h1 at all.').content)
            .toBe('Main\n\n<section>\nThis has no h1 at all.\n</section>')
    })

    it('takes an explicit anchor_id as it stands', () => {
        expect(indexWith({ add_to_page: '/index.html', anchor_id: 'Über_uns' }).content)
            .toContain('<a id="Über_uns"></a>')
    })

    it('takes wrapper attributes written as a mapping and escapes their values', () => {
        const meta = {
            add_to_page: '/index.html',
            content_wrapper_attributes: { class: 'hero', title: 'a "quoted" value' },
        }

        expect(indexWith(meta).content).toContain('<section class="hero" title="a &quot;quoted&quot; value">')
        expect(warnings()).toEqual([])
    })

    it('warns about wrapper attributes of an unusable type, naming the page, and wraps without them', () => {
        const { content } = indexWith({ add_to_page: '/index.html', content_wrapper_attributes: 'class=hero' })

        expect(content).toContain('<section>\n')
        expect(warnings()).toEqual([
            '⚠️ plugin-one-page: /x.html: ignoring content_wrapper_attributes of type string ' +
                '— expected a list or a mapping',
        ])
    })

    it('warns when no page has the targeted href and merges nothing', () => {
        // No leading slash: the most likely mistake.
        expect(indexWith({ add_to_page: 'index.html' }).content).toBe('Main')
        expect(warnings()).toEqual([
            '⚠️ plugin-one-page: no page has href "index.html" — 1 section(s) targeting it were not merged. ' +
                '`add_to_page` must match a page\'s href exactly, e.g. "/index.html" for pages/index.md',
        ])
    })
})

describe('getMetaData with config/one-page.yaml', () => {
    it('reads the properties under the names the file gives them', () => {
        site([
            'property_name: merge_into',
            'order_property: merge_order',
            'anchor_id_property: slug',
            'content_wrapper_tag_property: wrapper',
            'content_wrapper_attributes_property: wrapper_attrs',
        ].join('\n'))

        const { content } = indexWith({
            merge_into: '/index.html',
            merge_order: 1,
            slug: 'custom-anchor',
            wrapper: 'article',
            wrapper_attrs: [{ attribute: 'class', value: 'custom' }],
        }, '<h1>Custom</h1>')

        expect(content).toBe(
            'Main\n\n<article class="custom">\n<a id="custom-anchor"></a>\n<h1>Custom</h1>\n</article>',
        )
        expect(warnings()).toEqual([])
    })

    it('ignores a default property name once the file renames it', () => {
        site('property_name: merge_into\n')

        expect(indexWith({ add_to_page: '/index.html' }).content).toBe('Main')
    })

    it('names the renamed properties in its warnings', () => {
        site('property_name: merge_into\ncontent_wrapper_attributes_property: wrapper_attrs\n')

        indexWith({ merge_into: '/nope.html', wrapper_attrs: 3 })

        expect(warnings()).toEqual([
            '⚠️ plugin-one-page: /x.html: ignoring wrapper_attrs of type number — expected a list or a mapping',
            '⚠️ plugin-one-page: no page has href "/nope.html" — 1 section(s) targeting it were not merged. ' +
                '`merge_into` must match a page\'s href exactly, e.g. "/index.html" for pages/index.md',
        ])
    })

    it('reads the file on every call, so an edit needs no restart', () => {
        site('property_name: add_to_page\n')
        expect(indexWith({ add_to_page: '/index.html' }).content).toContain('<h1>X</h1>')

        site('property_name: something_else\n')
        expect(indexWith({ add_to_page: '/index.html' }).content).toBe('Main')
    })

    it('warns about a mistake in the file and goes on with the default', () => {
        site('property_name: 5\nproperty: merge_into\n')

        expect(indexWith({ add_to_page: '/index.html' }).content).toContain('<section>')
        expect(warnings()).toEqual([
            '⚠️ plugin-one-page: config/one-page.yaml: invalid property_name 5, using "add_to_page"',
            '⚠️ plugin-one-page: config/one-page.yaml: ignoring unknown key "property"',
        ])
    })

    it('reads the file from app.folders.config', () => {
        useSiteCwd({ 'settings/one-page.yaml': 'property_name: merge_into\n' })

        const [index] = plugin.getMetaData({
            app: { folders: { config: 'settings' } },
            pagesData: [
                { meta: { href: '/index.html' }, content: 'Main' },
                { meta: { href: '/x.html', merge_into: '/index.html', anchor_id: 'x' }, content: 'X' },
            ],
        })

        expect(index.content).toBe('Main\n\n<section>\n<a id="x"></a>\nX\n</section>')
    })
})
