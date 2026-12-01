import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { $, buildSite, listFiles, makeSite, readPublic } from '@nera-static/test-utils'

// End to end through core's real pipeline: a throwaway site loads this
// repo's index.js as a local plugin and `run()` builds it. The site is the
// example of the README's Usage section, and the README's Generated Output
// block must be what the build writes.

const ROOT = path.resolve(import.meta.dirname, '..')
const ENTRY = path.join(ROOT, 'index.js')
const README = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf-8')

const PAGES = {
    'pages/index.md': [
        '---',
        'title: Home',
        'layout: layout.pug',
        '---',
        '',
        'Welcome to our company.',
        '',
    ].join('\n'),
    'pages/service.md': [
        '---',
        'title: Service',
        'add_to_page: /index.html',
        'add_to_page_order: 1',
        'anchor_id: service-section',
        '---',
        '',
        'Content for service',
        '',
    ].join('\n'),
    'pages/prices.md': [
        '---',
        'title: Prices',
        'add_to_page: /index.html',
        'add_to_page_order: 2',
        'anchor_id: prices',
        'content_wrapper_tag: div',
        'content_wrapper_attributes:',
        '  class: price-wrapper',
        '---',
        '',
        'Prices content',
        '',
    ].join('\n'),
    'pages/about-us.md': [
        '---',
        'title: About Us',
        'add_to_page: /index.html',
        'add_to_page_order: 3',
        'content_wrapper_attributes:',
        '  style: \'background-color: red;\'',
        '---',
        '',
        '# About Our Company',
        '',
        'About content goes here.',
        '',
    ].join('\n'),
}

// Core tidies the HTML it writes, so the layout hands the page's content
// over as JSON: the string the plugin returned, as a template receives it.
const LAYOUT = 'script(type="application/json")!= JSON.stringify(content)\n'

const makeOnePageSite = (files = {}) => makeSite({
    plugins: { 'one-page': ENTRY },
    files: { 'views/layout.pug': LAYOUT, ...PAGES, ...files },
})

const content = (root, file = 'index.html') => JSON.parse($(readPublic(root, file))('script').text())

// The first ```html block after `heading` in the README.
const readmeBlock = (heading) => README.split(heading)[1].match(/```html\n([\s\S]*?)```/)[1]

describe('the site of the README example', () => {
    let root
    let warnings

    beforeAll(async () => {
        root = makeOnePageSite()
        warnings = (await buildSite(root)).warnings
    }, 60_000)

    it('builds without warnings', () => {
        expect(warnings).toEqual([])
    })

    it('writes the page the README shows under Generated Output', () => {
        expect(`${content(root)}\n`).toBe(readmeBlock('## 📊 Generated Output'))
    })

    it('renders only the target: the merged pages have no layout', () => {
        expect(listFiles(path.join(root, 'public'), ['.html'])).toEqual(['index.html'])
    })
})

describe('a site whose merged pages have a layout and whose config renames a property', () => {
    let root
    let warnings

    beforeAll(async () => {
        root = makeOnePageSite({
            'config/one-page.yaml': 'property_name: merge_into\n',
            'pages/service.md': [
                '---',
                'layout: layout.pug',
                'merge_into: /index.html',
                '---',
                '',
                '# Our Service',
                '',
            ].join('\n'),
        })
        warnings = (await buildSite(root)).warnings
    }, 60_000)

    it('merges by the renamed property only', () => {
        expect(warnings).toEqual([])
        expect(content(root)).toBe([
            '<p>Welcome to our company.</p>',
            '',
            '',
            '<section>',
            '<a id="our-service"></a>',
            '<h1>Our Service</h1>',
            '',
            '</section>',
        ].join('\n'))
    })

    it('still renders the merged page on its own', () => {
        expect(content(root, 'service.html')).toBe('<h1>Our Service</h1>\n')
    })
})

describe('a site with mistakes', () => {
    let root
    let warnings

    beforeAll(async () => {
        root = makeOnePageSite({
            'config/one-page.yaml': 'order_property: 3\nanchor: slug\n',
            'pages/service.md': [
                '---',
                'add_to_page: index.html',
                'content_wrapper_attributes: class=hero',
                '---',
                '',
                'Content for service',
                '',
            ].join('\n'),
        })
        warnings = (await buildSite(root)).warnings
    }, 60_000)

    it('names each one and merges the rest', () => {
        expect(warnings).toEqual([
            '⚠️ plugin-one-page: config/one-page.yaml: invalid order_property 3, using "add_to_page_order"',
            '⚠️ plugin-one-page: config/one-page.yaml: ignoring unknown key "anchor"',
            '⚠️ plugin-one-page: /service.html: ignoring content_wrapper_attributes of type string ' +
                '— expected a list or a mapping',
            '⚠️ plugin-one-page: no page has href "index.html" — 1 section(s) targeting it were not merged. ' +
                '`add_to_page` must match a page\'s href exactly, e.g. "/index.html" for pages/index.md',
        ])
        expect(content(root)).toContain('<div class="price-wrapper">\n<a id="prices"></a>')
        expect(content(root)).not.toContain('Content for service')
    })
})
