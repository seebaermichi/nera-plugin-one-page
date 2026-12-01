import { beforeEach, describe, expect, it } from 'vitest'
import { createLogger } from '@nera-static/plugin-utils/log'
import { captureConsole, tempDir, writeFiles } from '@nera-static/test-utils'
import { defaults, loadConfig, normalizeConfig } from '../src/config.js'

// The plugin's own logger, so the warnings read exactly as a build prints them.
const { warn } = createLogger('plugin-one-page')
const normalize = (raw) => normalizeConfig(raw, { warn })

const PREFIX = '⚠️ plugin-one-page: config/one-page.yaml: '

const KEYS = [
    ['property_name', 'add_to_page'],
    ['order_property', 'add_to_page_order'],
    ['anchor_id_property', 'anchor_id'],
    ['content_wrapper_tag_property', 'content_wrapper_tag'],
    ['content_wrapper_attributes_property', 'content_wrapper_attributes'],
]

let warnings

beforeEach(() => {
    warnings = captureConsole('warn')
})

describe('normalizeConfig', () => {
    it('returns the defaults for an empty or missing config', () => {
        expect(normalize({})).toEqual(defaults())
        expect(normalize(null)).toEqual(defaults())
        expect(normalize(undefined)).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('names the documented frontmatter properties by default', () => {
        expect(defaults()).toEqual(Object.fromEntries(KEYS))
    })

    it.each(KEYS)('takes another property name for %s', (key) => {
        expect(normalize({ [key]: 'merge_into' })).toEqual({ ...defaults(), [key]: 'merge_into' })
        expect(warnings()).toEqual([])
    })

    it('trims a property name', () => {
        expect(normalize({ property_name: ' merge_into ' }).property_name).toBe('merge_into')
        expect(warnings()).toEqual([])
    })

    it.each(KEYS)('treats %s present but empty like an absent key', (key) => {
        expect(normalize({ [key]: null })).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it.each(KEYS)('warns about %s that is no text and keeps the default %s', (key, fallback) => {
        for (const value of [5, true, false, '', '  ', ['a'], { a: 1 }]) {
            expect(normalize({ [key]: value })).toEqual(defaults())
        }
        expect(warnings()).toEqual([
            `${PREFIX}invalid ${key} 5, using "${fallback}"`,
            `${PREFIX}invalid ${key} true, using "${fallback}"`,
            `${PREFIX}invalid ${key} false, using "${fallback}"`,
            `${PREFIX}invalid ${key} "", using "${fallback}"`,
            `${PREFIX}invalid ${key} "  ", using "${fallback}"`,
            `${PREFIX}invalid ${key} ["a"], using "${fallback}"`,
            `${PREFIX}invalid ${key} {"a":1}, using "${fallback}"`,
        ])
    })

    it('warns about unknown keys and a non-mapping top level', () => {
        expect(normalize({ property: 'merge_into' })).toEqual(defaults())
        expect(warnings()).toEqual([`${PREFIX}ignoring unknown key "property"`])
        expect(normalize(['add_to_page'])).toEqual(defaults())
        expect(normalize('add_to_page')).toEqual(defaults())
        expect(warnings()).toHaveLength(3)
        expect(warnings()[1]).toBe(`${PREFIX}expected a mapping at the top level, using defaults`)
        expect(warnings()[2]).toBe(`${PREFIX}expected a mapping at the top level, using defaults`)
    })

    it('warns about keys every object inherits, such as constructor, as unknown', () => {
        expect(normalize({ constructor: 'x', toString: 'y' })).toEqual(defaults())
        expect(warnings()).toEqual([
            `${PREFIX}ignoring unknown key "constructor"`,
            `${PREFIX}ignoring unknown key "toString"`,
        ])
    })

    it('hands out a fresh default config on every call', () => {
        defaults().property_name = 'changed'
        expect(defaults().property_name).toBe('add_to_page')
        expect(normalize({}).property_name).toBe('add_to_page')
    })
})

describe('loadConfig', () => {
    it('yields the defaults when the site has no config file', () => {
        expect(loadConfig({ cwd: tempDir('nera-one-page-'), warn })).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('yields the defaults for a file that holds only comments', () => {
        const cwd = tempDir('nera-one-page-')
        writeFiles(cwd, { 'config/one-page.yaml': '# property_name: merge_into\n' })
        expect(loadConfig({ cwd, warn })).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('reads config/one-page.yaml from the site root', () => {
        const cwd = tempDir('nera-one-page-')
        writeFiles(cwd, { 'config/one-page.yaml': 'property_name: merge_into\n' })
        expect(loadConfig({ cwd, warn })).toEqual({ ...defaults(), property_name: 'merge_into' })
    })

    it('honours app.folders.config, and reads no file left in config/ then', () => {
        const cwd = tempDir('nera-one-page-')
        writeFiles(cwd, {
            'settings/one-page.yaml': 'order_property: position\n',
            'config/one-page.yaml': 'property_name: merge_into\n',
        })
        expect(loadConfig({ cwd, app: { folders: { config: 'settings' } }, warn }))
            .toEqual({ ...defaults(), order_property: 'position' })
    })
})
