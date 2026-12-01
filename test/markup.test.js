import { describe, expect, it } from 'vitest'
import { anchorId, mergeContent, wrapper } from '../src/markup.js'

describe('anchorId', () => {
    it.each([
        ['<h1>About Our Company</h1>', 'about-our-company'],
        ['<h1>Über uns</h1>', 'uber-uns'],
        ['<h1>Qué hacemos</h1>', 'que-hacemos'],
        ['<h1>Straße</h1>', 'strasse'],
        ['<h1>About Us!</h1>', 'about-us'],
        ['<h1>  Spaced  Out  </h1>', 'spaced-out'],
        ['<h1>A <em>fine</em> title</h1>', 'a-fine-title'],
    ])('slugifies the first h1 of %s to %s', (content, expected) => {
        expect(anchorId(content)).toBe(expected)
    })

    // Regression (3.0.0): `[^\w]+` → `-` gave `-ber-uns` for "Über uns", an
    // id that is no valid CSS identifier.
    it('never gives an id that starts or ends with a hyphen', () => {
        for (const heading of ['Über uns', '!!!Hallo!!!', '— Dash —']) {
            expect(anchorId(`<h1>${heading}</h1>`)).toMatch(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/)
        }
    })

    it('gives null when the heading slugifies to nothing', () => {
        expect(anchorId('<h1>!!!</h1>')).toBeNull()
        expect(anchorId('<h1>日本語</h1>')).toBeNull()
        expect(anchorId('<h1>  </h1>')).toBeNull()
    })

    it('gives null without an h1, and ignores the headings below it', () => {
        expect(anchorId('This has no h1 at all.')).toBeNull()
        expect(anchorId('<h2>Just an H2</h2>')).toBeNull()
        expect(anchorId('<h2>Sub</h2><h1>Real Title</h1>')).toBe('real-title')
    })

    it('uses the first of several h1', () => {
        expect(anchorId('<h1>One</h1><h1>Two</h1>')).toBe('one')
    })

    it('prefers an explicit id and takes it as it stands', () => {
        expect(anchorId('<h1>Ignored</h1>', 'Über_uns')).toBe('Über_uns')
    })

    it('falls back to the heading for an empty explicit id', () => {
        expect(anchorId('<h1>Title</h1>', '')).toBe('title')
        expect(anchorId('<h1>Title</h1>', null)).toBe('title')
    })
})

describe('wrapper', () => {
    it('gives the bare element without attributes', () => {
        expect(wrapper('section')).toEqual({ open: '<section>', close: '</section>' })
        expect(wrapper('div', [])).toEqual({ open: '<div>', close: '</div>' })
    })

    it('writes the attributes in the order given', () => {
        const attributes = [
            { attribute: 'class', value: 'hero' },
            { attribute: 'data-role', value: 'banner' },
        ]

        expect(wrapper('article', attributes)).toEqual({
            open: '<article class="hero" data-role="banner">',
            close: '</article>',
        })
    })

    it('gives no wrapper for an empty tag', () => {
        expect(wrapper('', [{ attribute: 'class', value: 'hero' }])).toEqual({ open: '', close: '' })
        expect(wrapper(null)).toEqual({ open: '', close: '' })
    })

    it('escapes the attribute values, so none breaks out of its attribute', () => {
        const attributes = [{ attribute: 'title', value: 'a "quoted" <b> & it\'s' }]

        expect(wrapper('section', attributes).open)
            .toBe('<section title="a &quot;quoted&quot; &lt;b&gt; &amp; it&#39;s">')
    })

    it('writes a value that is no string as its text, and a missing one as empty', () => {
        const attributes = [
            { attribute: 'data-count', value: 3 },
            { attribute: 'hidden', value: '' },
            { attribute: 'data-none', value: null },
        ]

        expect(wrapper('div', attributes).open).toBe('<div data-count="3" hidden="" data-none="">')
    })
})

describe('mergeContent', () => {
    const section = (overrides = {}) => ({
        content: '<h1>About Us</h1>\nAbout content',
        anchorId: null,
        wrapperTag: 'section',
        wrapperAttrs: [],
        ...overrides,
    })

    it('appends a section after the page content, with its anchor inside the wrapper', () => {
        expect(mergeContent('Main', [section()])).toBe(
            'Main\n\n<section>\n<a id="about-us"></a>\n<h1>About Us</h1>\nAbout content\n</section>',
        )
    })

    it('separates the sections by a blank line and keeps their order', () => {
        const sections = [
            section({ anchorId: 'one', content: 'One' }),
            section({ anchorId: 'two', content: 'Two', wrapperTag: 'div' }),
        ]

        expect(mergeContent('Main', sections)).toBe(
            'Main\n\n<section>\n<a id="one"></a>\nOne\n</section>\n\n<div>\n<a id="two"></a>\nTwo\n</div>',
        )
    })

    it('writes no anchor for a section without id and h1', () => {
        expect(mergeContent('Main', [section({ content: 'Plain' })])).toBe('Main\n\n<section>\nPlain\n</section>')
    })

    it('writes the section without wrapper for an empty tag', () => {
        expect(mergeContent('Main', [section({ wrapperTag: '', anchorId: 'a', content: 'Plain' })]))
            .toBe('Main\n\n\n<a id="a"></a>\nPlain\n')
    })
})
