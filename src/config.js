// The plugin's config: config/one-page.yaml in the site, every key optional.
// Each key renames one of the frontmatter properties the plugin reads. The
// readers of @nera-static/plugin-utils/config merge the file over defaults()
// key by key and warn about an unknown key or a bad value, which then keeps
// its default rather than failing the build.
import { createConfigReader, loadPluginConfig } from '@nera-static/plugin-utils/config'
import { isText } from '@nera-static/plugin-utils/values'

/** The config file's name in the site's config folder, without `.yaml`. */
export const CONFIG_NAME = 'one-page'

/** The config file as the site owner knows it, the prefix of every config warning. */
export const CONFIG_FILE = `config/${CONFIG_NAME}.yaml`

// The frontmatter properties, under the names the shipped config/one-page.yaml lists.
const DEFAULTS = Object.freeze({
    property_name: 'add_to_page',
    order_property: 'add_to_page_order',
    anchor_id_property: 'anchor_id',
    content_wrapper_tag_property: 'content_wrapper_tag',
    content_wrapper_attributes_property: 'content_wrapper_attributes',
})

// Every key holds the name of a frontmatter property: a text, trimmed.
const readPropertyName = (key) => (value, current, reader) => (
    isText(value) ? value.trim() : reader.bad(key, value, current)
)

const READERS = Object.fromEntries(Object.keys(DEFAULTS).map((key) => [key, readPropertyName(key)]))

/** The full default config, a fresh copy on every call. */
export function defaults() {
    return structuredClone(DEFAULTS)
}

/**
 * The config from a parsed config/one-page.yaml: defaults() with every valid
 * key of `raw` over it. Pure apart from warnings; `normalizeConfig({})` is the
 * full default config.
 * @param {unknown} raw the parsed file (`{}` when it is missing)
 * @param {{ warn?: (message: string) => void }} [options] where warnings go
 * @returns {{
 *     property_name: string,
 *     order_property: string,
 *     anchor_id_property: string,
 *     content_wrapper_tag_property: string,
 *     content_wrapper_attributes_property: string,
 * }}
 */
export function normalizeConfig(raw, { warn } = {}) {
    return createConfigReader({ file: CONFIG_FILE, defaults: DEFAULTS, readers: READERS, warn }).normalize(raw)
}

/**
 * The site's config: config/one-page.yaml below `cwd`, in `app.folders.config`
 * when the build uses another config folder. Called inside the hook, not at
 * module scope, so each build (and each test) sees the current file.
 * @param {{ cwd?: string, app?: object, warn?: (message: string) => void }} [options]
 * @returns {ReturnType<typeof normalizeConfig>}
 */
export function loadConfig({ cwd = process.cwd(), app, warn } = {}) {
    return normalizeConfig(loadPluginConfig(CONFIG_NAME, { cwd, app }), { warn })
}
