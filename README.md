# @nera-static/plugin-one-page

[![Test](https://github.com/seebaermichi/nera-plugin-one-page/actions/workflows/test.yml/badge.svg)](https://github.com/seebaermichi/nera-plugin-one-page/actions/workflows/test.yml)
[![npm version](https://img.shields.io/npm/v/@nera-static/plugin-one-page)](https://www.npmjs.com/package/@nera-static/plugin-one-page)

A plugin for the [Nera](https://github.com/seebaermichi/nera) static site generator that merges the content of several Markdown pages into one output page. Ideal for landing pages and long-form content.

📖 **Documentation:** [nera.js.org](https://nera.js.org)

## ✨ Features

-   Merge content from multiple `.md` files into one HTML page
-   Define content order and anchor IDs per section
-   Auto-generate an anchor from a section's first `<h1>` when none is given
-   Optional tag and attribute wrappers for each section
-   Configured in the frontmatter; `config/one-page.yaml` is optional and only renames the frontmatter keys
-   No templates to publish

## 🚀 Installation

```bash
nera add one-page
```

`nera add` installs the package and copies `config/one-page.yaml` into your site when it has none. By hand:

```bash
npm install @nera-static/plugin-one-page
```

Nera detects the plugin and applies it during `nera build`. The config file is optional: without it the defaults under [Configuration](#️-configuration) apply, and the copied file holds exactly those.

## 🧩 Usage

Give every page you want to merge into another page an `add_to_page` in its frontmatter, with the `href` of the target page. There is nothing to include in a template: the target's `content` already holds the sections.

```
pages/
├── index.md
├── service.md
├── prices.md
└── about-us.md
```

### `index.md`, the target page

```markdown
---
title: Home
layout: pages/default.pug
---

Welcome to our company.
```

`pages/default.pug` is the page template `nera new` scaffolds, at `theme/views/pages/default.pug`; use whichever template your site has.

### `service.md`

```markdown
---
title: Service
add_to_page: /index.html
add_to_page_order: 1
anchor_id: service-section
---

Content for service
```

### `prices.md`

```markdown
---
title: Prices
add_to_page: /index.html
add_to_page_order: 2
anchor_id: prices
content_wrapper_tag: div
content_wrapper_attributes:
  class: price-wrapper
---

Prices content
```

### `about-us.md`

```markdown
---
title: About Us
add_to_page: /index.html
add_to_page_order: 3
content_wrapper_attributes:
  style: 'background-color: red;'
---

# About Our Company

About content goes here.
```

What the build makes of these four pages is under [Generated Output](#-generated-output).

## ⚙️ Configuration

### Frontmatter keys

Set these in the frontmatter of the pages you want to **merge into** another page:

| Key | Required | Default | Purpose |
| --- | --- | --- | --- |
| `add_to_page` | **yes** | none | `href` of the page to merge this content into |
| `add_to_page_order` | no | `1` | Sort position within the target page |
| `anchor_id` | no | slug of the first `<h1>` | `id` of the anchor placed before the section |
| `content_wrapper_tag` | no | `section` | Element wrapping the section; `''` emits no wrapper |
| `content_wrapper_attributes` | no | none | Attributes set on the wrapper element |

`content_wrapper_attributes` is a mapping of attribute names to values, or a list:

```yaml
content_wrapper_attributes:
  class: section-class
  data-role: banner
```

```yaml
content_wrapper_attributes:
  - attribute: class
    value: section-class
```

Attribute values are HTML-escaped (`&`, `<`, `>`, `"` and `'`), so a value containing quotes cannot break out of the attribute. A value that is neither a list nor a mapping is ignored with a [warning](#️-warnings) rather than failing the build, and list entries without an `attribute` key are skipped.

> **Quote any value containing a colon.** `value: background-color: red;` is invalid YAML: the build logs `❌ Failed to process page` and **drops that page entirely**, exiting 0. Write `value: 'background-color: red;'`.

### `config/one-page.yaml`

The file renames the frontmatter keys the plugin looks for, and it is only needed for that. The package ships it with the defaults (`node_modules/@nera-static/plugin-one-page/config/one-page.yaml`, the file `nera add one-page` copies); Nera reads the copy in your site and never merges the two.

```yaml
property_name: add_to_page
order_property: add_to_page_order
anchor_id_property: anchor_id
content_wrapper_tag_property: content_wrapper_tag
content_wrapper_attributes_property: content_wrapper_attributes
```

| Key | Type | Default | Invalid value |
| --- | --- | --- | --- |
| `property_name` | string | `add_to_page` | not a string, or an empty or blank one → warning, default used |
| `order_property` | string | `add_to_page_order` | as above |
| `anchor_id_property` | string | `anchor_id` | as above |
| `content_wrapper_tag_property` | string | `content_wrapper_tag` | as above |
| `content_wrapper_attributes_property` | string | `content_wrapper_attributes` | as above |

A key left empty (`property_name:`) keeps its default. An unknown key prints a warning and is ignored. The file is read from the site's config folder as Nera passes it to the plugin (`app.folders.config`), `config/` by default, and only there. It is read on every build, so a change takes effect during `nera dev` without a restart.

## `add_to_page` must match the target's `href` exactly

The value is compared literally against the target page's `meta.href`, which Nera builds as a root-relative path with a leading `/` and an `.html` extension:

| Source file | `href` to target |
| --- | --- |
| `pages/index.md` | `/index.html` |
| `pages/de/index.md` | `/de/index.html` |

`index.html` without the leading slash, or a typo, merges nothing. The build then prints a [warning](#️-warnings) naming the target.

## Anchor IDs

When `anchor_id` is not set, the anchor is derived from the section's **first `<h1>`**. Headings below `<h1>` are ignored, and a section with no `<h1>` gets no anchor at all.

The slug rule is `slugify()` from [`@nera-static/plugin-utils`](https://www.npmjs.com/package/@nera-static/plugin-utils), shared with `@nera-static/plugin-tags` so tag slugs and anchors agree. It lowercases, expands `ß` to `ss`, strips diacritics, replaces every remaining run of non-alphanumerics with a single `-`, and trims leading and trailing hyphens:

| Heading | Anchor |
| --- | --- |
| `About Our Company` | `about-our-company` |
| `Über uns` | `uber-uns` |
| `Qué hacemos` | `que-hacemos` |
| `Straße` | `strasse` |

A heading that contains no Latin letters or digits (`日本語`, `!!!`) slugifies to nothing, so no anchor is emitted; set `anchor_id` explicitly for those. An explicit `anchor_id` is written as it stands and never slugified.

**Anchor IDs are a public contract.** Visitors bookmark them and your own CSS and scripts select them, so this rule only changes in a major version.

## Merged pages still render on their own

This plugin adds content to the target page; it does not remove the source pages. A merged page keeps rendering as its own page **if it defines `layout`** in its frontmatter (Nera skips any page without one). The examples under [Usage](#-usage) omit `layout` from `service.md`, `prices.md` and `about-us.md`, which is what makes them merge-only. Add `layout` if you also want them reachable at their own URL.

## 📊 Generated Output

The plugin writes no `app.*` or `meta.*` key. It replaces the `content` of every target page: merged sections are **appended after the target page's own content**, in `add_to_page_order` order (sections with the same position keep the order of the page list). Every other page passes through untouched.

Markdown is already rendered to HTML before this plugin runs, so section bodies arrive wrapped in `<p>`, and any heading in the source, including the `<h1>` an anchor was derived from, is part of the merged content.

`content` of `/index.html` for the example under [Usage](#-usage), verbatim:

```html
<p>Welcome to our company.</p>


<section>
<a id="service-section"></a>
<p>Content for service</p>

</section>

<div class="price-wrapper">
<a id="prices"></a>
<p>Prices content</p>

</div>

<section style="background-color: red;">
<a id="about-our-company"></a>
<h1>About Our Company</h1>
<p>About content goes here.</p>

</section>
```

The wrapper element, its attributes and the anchor are a public contract like the anchor IDs: sites style and select them.

## ⚠️ Warnings

Each problem prints one line and the build goes on:

```text
⚠️ plugin-one-page: no page has href "index.html" — 1 section(s) targeting it were not merged. `add_to_page` must match a page's href exactly, e.g. "/index.html" for pages/index.md
⚠️ plugin-one-page: /service.html: ignoring content_wrapper_attributes of type string — expected a list or a mapping
⚠️ plugin-one-page: config/one-page.yaml: invalid order_property 3, using "add_to_page_order"
⚠️ plugin-one-page: config/one-page.yaml: ignoring unknown key "anchor"
⚠️ plugin-one-page: config/one-page.yaml: expected a mapping at the top level, using defaults
```

The first names a target no page has (see [above](#add_to_page-must-match-the-targets-href-exactly)); the second names the page whose wrapper attributes are neither a list nor a mapping, so its section is wrapped without attributes.

## Known limitations

-   `content_wrapper_tag`, the attribute names and an explicit `anchor_id` are written into the markup as they stand; only attribute values are escaped. A tag or name that is no valid HTML name gives broken markup.
-   A section is appended to its target only. A page that is itself merged into another page brings its own content there, not the sections merged into it.
-   Sections always come after the target's own content; there is no placeholder to put them elsewhere.

## 🧩 Compatibility

-   **Nera**: 4.x. The plugin uses the `getMetaData` hook only and ships no templates, so it needs no particular 4.x release.
-   **Node.js**: 22.12.0 or later, which `@nera-static/core` requires since 4.17.0.
-   **`@nera-static/plugin-utils`**: `^1.20.0`, which brings the shared config reader, logger, escaping and HTML helpers, and `slugify()`, the anchor slug rule.
-   **Plugin order**: plugins run in the order `start:` → alphabetical → `end:` from `config/plugin-order.yaml`. The sections are merged with the content they have when this plugin runs.

## 🧪 Development

```bash
npm install
npm test
npm run lint
```

`npm test` runs the suite once, `npm run test:watch` in watch mode. `npm run lint` runs [`nera-stan`](https://www.npmjs.com/package/@nera-static/stan), the Nera style check. The integration tests build throwaway sites with the real `@nera-static/core` in a temp directory, and one of them compares the block under [Generated Output](#-generated-output) with what the build writes.

## 🤝 Contributing

See the [Nera contributing guide](https://github.com/seebaermichi/nera/blob/main/CONTRIBUTING.md) and the [style guide](https://nera.js.org/docs/style-guide/). For this repo: bump the version and update `CHANGELOG.md` in the same commit as the change, and treat the anchor IDs and the wrapper markup the plugin emits as public contract, so changing what either produces is a major release. Releases publish from CI on a pushed `v*` tag.

## 📦 License

MIT, see [LICENSE](LICENSE).
