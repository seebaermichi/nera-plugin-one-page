import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadYaml } from '@nera-static/test-utils'
import { defaults, normalizeConfig } from '../src/config.js'

// `nera add one-page` copies this file into a site that has none, so it must
// change nothing: it lists every key with its default.
const shipped = path.join(import.meta.dirname, '../config/one-page.yaml')

describe('config/one-page.yaml', () => {
    it('lists every key with its default', () => {
        expect(loadYaml(shipped)).toEqual(defaults())
    })

    it('reads without a warning', () => {
        const warnings = []
        expect(normalizeConfig(loadYaml(shipped), { warn: (msg) => warnings.push(msg) })).toEqual(defaults())
        expect(warnings).toEqual([])
    })
})

describe('package.json files', () => {
    // index.js imports src/, so a tarball without it fails on import.
    it('ships the config, the entry point and src/', () => {
        const pkg = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../package.json'), 'utf-8'))
        expect(pkg.files).toEqual(expect.arrayContaining(['config', 'index.js', 'src']))
    })
})
