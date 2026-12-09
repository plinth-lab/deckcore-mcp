/**
 * Manifest Store for `@plinth-lab/deckcore-mcp`.
 *
 * Loads `data/deckcore-manifest.json` and provides fast exact/fuzzy component lookup,
 * theme & token queries, Grid API queries, Page Schema reference retrieval, taskd API
 * lookup, full-text guide documentation search, and MCP resource rendering.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const DEFAULT_MANIFEST_PATH = path.resolve(__dirname, '../data/deckcore-manifest.json')
const WORKSPACE_LLMS_PATH = path.resolve(__dirname, '../../../website/docs/public/llms.txt')

/**
 * Normalize identifiers so `fd-virtual-select`, `FdVirtualSelect`, and `virtualselect` match cleanly.
 *
 * @param {string} value
 */
function normalizeKey(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '')
}

/**
 * Build a concise Vue 3 usage example for a given component descriptor.
 *
 * @param {object} component
 */
function buildComponentExample(component) {
  const pkg = component.packages[0] || '@plinth-lab/deckcore-ui'
  const styleImport = pkg === '@plinth-lab/deckcore-grid'
    ? "import '@plinth-lab/deckcore-grid/style.css'"
    : "import '@plinth-lab/deckcore-ui/style.css'"

  if (component.name === 'ExcelPreviewGrid') {
    return [
      '<script setup lang="ts">',
      styleImport,
      "import { ExcelPreviewGrid, configureExcelRuntimeLoader } from '@plinth-lab/deckcore-grid'",
      '',
      "configureExcelRuntimeLoader({ loader: () => import('xlsx') })",
      "const columns = ['ID', 'Channel', 'Spend', 'ROI']",
      "const rows = [[1, 'Meta', 1280.5, '142.3%'], [2, 'Google', 960.0, '118.6%']]",
      '</script>',
      '',
      '<template>',
      '  <div style="height: 420px">',
      '    <ExcelPreviewGrid :columns="columns" :rows="rows" :total-rows="rows.length" export-filename="report" />',
      '  </div>',
      '</template>'
    ].join('\n')
  }

  if (component.name === 'FdVirtualSelect') {
    return [
      '<script setup lang="ts">',
      "import { ref } from 'vue'",
      styleImport,
      `import { FdVirtualSelect } from '${pkg}'`,
      '',
      "const selected = ref<string>('')",
      "const options = Array.from({ length: 10000 }, (_, i) => ({ value: `opt_${i}`, label: `Option #${i + 1}` }))",
      '</script>',
      '',
      '<template>',
      '  <FdVirtualSelect v-model="selected" :options="options" filterable clearable placeholder="Search 10,000 items..." />',
      '</template>'
    ].join('\n')
  }

  const hasModelValue = component.props.some((p) => p.name === 'modelValue')
  const requiredProps = component.props.filter((p) => p.required && p.name !== 'modelValue')
  const attrParts = []
  const sampleDecls = []
  if (hasModelValue) {
    attrParts.push('v-model="value"')
    sampleDecls.push('const value = ref()')
  }
  for (const prop of requiredProps) {
    attrParts.push(`:${prop.name}="${prop.name}"`)
    const lowerType = (prop.type || '').toLowerCase()
    const sampleVal = lowerType.includes('[]') || lowerType.startsWith('array<') || lowerType.startsWith('readonly ')
      ? '[]'
      : lowerType.includes('boolean')
        ? 'false'
        : lowerType.includes('number')
          ? '0'
          : lowerType.includes('string')
            ? "''"
            : '{}'
    sampleDecls.push(`const ${prop.name}: ${prop.type || 'unknown'} = ${sampleVal} as any`)
  }
  const attrs = attrParts.length > 0 ? ` ${attrParts.join(' ')}` : ''
  const hasDefaultSlot = component.slots.some((s) => s.name === 'default')

  return [
    '<script setup lang="ts">',
    ...(hasModelValue ? ["import { ref } from 'vue'"] : []),
    styleImport,
    `import { ${component.name} } from '${pkg}'`,
    ...(sampleDecls.length > 0 ? ['', ...sampleDecls] : []),
    '</script>',
    '',
    '<template>',
    hasDefaultSlot
      ? `  <${component.name}${attrs}>Content</${component.name}>`
      : `  <${component.name}${attrs} />`,
    '</template>'
  ].join('\n')
}

/**
 * Create a queryable ManifestStore backed by `deckcore-manifest.json`.
 *
 * @param {string} [manifestPath]
 */
export function createManifestStore(manifestPath = DEFAULT_MANIFEST_PATH) {
  if (!fs.existsSync(manifestPath)) {
    throw new Error(
      `DeckCore manifest not found at ${manifestPath}. Run "node scripts/ai/build-ai-artifacts.mjs" first.`
    )
  }

  const rawManifestText = fs.readFileSync(manifestPath, 'utf8')
  const manifest = JSON.parse(rawManifestText)

  return {
    manifestPath,
    manifest,

    getSummary() {
      return {
        schemaVersion: manifest.schemaVersion,
        project: manifest.project.name,
        manifestPath,
        ...manifest.stats
      }
    },

    /**
     * List components filtered by package and optional keyword query.
     *
     * @param {{ package?: string, query?: string }} [params]
     */
    listComponents(params = {}) {
      const pkgFilter = String(params.package || 'all').toLowerCase()
      const query = String(params.query || '').trim().toLowerCase()

      return manifest.components
        .filter((comp) => {
          if (pkgFilter === 'deckcore-ui' || pkgFilter === '@plinth-lab/deckcore-ui') {
            if (!comp.packages.includes('@plinth-lab/deckcore-ui')) return false
          } else if (pkgFilter === 'deckcore-grid' || pkgFilter === '@plinth-lab/deckcore-grid') {
            if (!comp.packages.includes('@plinth-lab/deckcore-grid')) return false
          }
          if (!query) return true
          const haystack = [
            comp.name,
            comp.description,
            ...comp.props.map((p) => p.name),
            ...comp.exportedTypes
          ].join(' ').toLowerCase()
          return haystack.includes(query)
        })
        .map((comp) => ({
          name: comp.name,
          packages: comp.packages,
          description: comp.description,
          propCount: comp.props.length,
          emitCount: comp.emits.length,
          slotCount: comp.slots.length,
          exportedTypes: comp.exportedTypes
        }))
    },

    /**
     * Retrieve full component contract (props, emits, slots, install, and Vue 3 example).
     *
     * @param {string} name
     */
    getComponent(name) {
      const target = normalizeKey(name)
      if (!target) return { found: false, suggestions: [] }

      let match = manifest.components.find((c) => normalizeKey(c.name) === target)
      if (!match) {
        match = manifest.components.find((c) => normalizeKey(c.name) === normalizeKey(`Fd${name}`))
      }
      if (!match) {
        const partials = manifest.components.filter((c) => normalizeKey(c.name).includes(target))
        if (partials.length === 1) {
          match = partials[0]
        } else if (partials.length > 1) {
          return {
            found: false,
            suggestions: partials.map((c) => c.name)
          }
        }
      }

      if (!match) {
        return {
          found: false,
          suggestions: manifest.components.slice(0, 8).map((c) => c.name)
        }
      }

      const primaryPkg = match.packages[0] || '@plinth-lab/deckcore-ui'
      const pkgMeta = manifest.project.packages[primaryPkg] || {}

      return {
        found: true,
        component: {
          ...match,
          install: pkgMeta.install || `npm install ${primaryPkg}`,
          styleImport: pkgMeta.styleImport || `import '${primaryPkg}/style.css'`,
          example: buildComponentExample(match)
        }
      }
    },

    /**
     * List built-in theme presets and optional semantic CSS tokens.
     *
     * @param {{ mode?: string, includeTokens?: boolean }} [params]
     */
    listThemePresets(params = {}) {
      const mode = String(params.mode || 'all').toLowerCase()
      const includeTokens = Boolean(params.includeTokens)

      const presets = manifest.themes.presets.filter((preset) => (
        mode === 'all' ? true : preset.mode === mode
      ))

      return {
        count: presets.length,
        presets,
        themeHelpers: manifest.helpers.theme,
        ...(includeTokens ? { tokens: manifest.themes.tokens } : {})
      }
    },

    /**
     * List `@plinth-lab/deckcore-grid` sorting, SheetJS loader, theme, and grid component APIs.
     *
     * @param {{ query?: string }} [params]
     */
    listGridApis(params = {}) {
      const query = String(params.query || '').trim().toLowerCase()
      const gridComponents = manifest.components
        .filter((c) => c.packages.includes('@plinth-lab/deckcore-grid'))
        .map((c) => ({
          name: c.name,
          description: c.description,
          propCount: c.props.length
        }))

      const filterGroups = (groups) => {
        if (!query) return groups
        return groups
          .map((group) => ({
            ...group,
            exports: group.exports.filter((sym) => sym.toLowerCase().includes(query)),
            types: group.types.filter((sym) => sym.toLowerCase().includes(query))
          }))
          .filter((group) => group.exports.length > 0 || group.types.length > 0 || group.source.toLowerCase().includes(query))
      }

      return {
        package: '@plinth-lab/deckcore-grid',
        install: manifest.project.packages['@plinth-lab/deckcore-grid'].install,
        components: query
          ? gridComponents.filter((c) => `${c.name} ${c.description}`.toLowerCase().includes(query))
          : gridComponents,
        sorting: filterGroups(manifest.helpers.grid.sorting || []),
        excelLoader: filterGroups(manifest.helpers.grid.excelLoader || []),
        theme: filterGroups(manifest.helpers.grid.theme || [])
      }
    },

    /**
     * Retrieve Page Schema TypeScript interfaces by section.
     *
     * @param {{ section?: string }} [params]
     */
    getSchemaReference(params = {}) {
      const section = String(params.section || 'all').toLowerCase()
      if (section === 'all') {
        return {
          section: 'all',
          sections: manifest.schema
        }
      }
      const list = manifest.schema[section]
      if (!list) {
        return {
          section,
          error: `Unknown schema section "${section}". Valid sections: all, options, filters, columns, form, actions, report, page.`
        }
      }
      return {
        section,
        interfaces: list
      }
    },

    /**
     * Retrieve Plinth taskd HTTP API, pipeline, auth, or driver details.
     *
     * @param {{ topic?: string }} [params]
     */
    getTaskdApi(params = {}) {
      const topic = String(params.topic || 'all').toLowerCase()
      const { taskd } = manifest

      if (topic === 'jobs') {
        return {
          topic,
          endpoints: taskd.endpoints,
          reliability: taskd.reliability,
          affinity: taskd.affinity
        }
      }
      if (topic === 'pipeline') {
        return {
          topic,
          pipeline: taskd.pipeline,
          executors: taskd.executors
        }
      }
      if (topic === 'auth') {
        return {
          topic,
          auth: taskd.auth
        }
      }
      if (topic === 'drivers') {
        return {
          topic,
          drivers: taskd.drivers,
          affinity: taskd.affinity
        }
      }
      return {
        topic: 'all',
        ...taskd
      }
    },

    /**
     * Search guide documentation by keywords and return ranked matches with snippets.
     *
     * @param {{ query: string, limit?: number }} params
     */
    searchDocs(params) {
      const rawQuery = String(params.query || '').trim()
      const limit = Math.max(1, Math.min(20, Number(params.limit) || 5))
      if (!rawQuery) {
        return {
          query: '',
          results: manifest.docs.slice(0, limit).map((doc) => ({
            slug: doc.slug,
            title: doc.title,
            url: doc.url,
            summary: doc.summary,
            headings: doc.headings.slice(0, 6)
          }))
        }
      }

      const terms = rawQuery.toLowerCase().split(/\s+/).filter(Boolean)
      const scored = []

      for (const doc of manifest.docs) {
        const titleLower = doc.title.toLowerCase()
        const slugLower = doc.slug.toLowerCase()
        const headingsLower = doc.headings.join(' ').toLowerCase()
        const contentLower = doc.content.toLowerCase()

        let score = 0
        for (const term of terms) {
          if (titleLower.includes(term)) score += 10
          if (slugLower.includes(term)) score += 8
          if (headingsLower.includes(term)) score += 5
          if (contentLower.includes(term)) score += 2
        }

        if (score > 0) {
          const firstTerm = terms.find((t) => contentLower.includes(t)) || terms[0]
          const hitIndex = contentLower.indexOf(firstTerm)
          let snippet = doc.summary
          if (hitIndex >= 0) {
            const start = Math.max(0, hitIndex - 80)
            const end = Math.min(doc.content.length, hitIndex + 220)
            snippet = doc.content.slice(start, end).replace(/\s+/g, ' ').trim()
          }
          scored.push({
            score,
            slug: doc.slug,
            title: doc.title,
            url: doc.url,
            headings: doc.headings.slice(0, 8),
            snippet
          })
        }
      }

      scored.sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug))
      return {
        query: rawQuery,
        totalMatches: scored.length,
        results: scored.slice(0, limit)
      }
    },

    /**
     * Read MCP resource payloads (`deckcore://llms.txt` and `deckcore://manifest.json`).
     *
     * @param {string} uri
     */
    readResource(uri) {
      if (uri === 'deckcore://manifest.json') {
        return {
          uri,
          mimeType: 'application/json',
          text: rawManifestText
        }
      }
      if (uri === 'deckcore://llms.txt') {
        if (fs.existsSync(WORKSPACE_LLMS_PATH)) {
          return {
            uri,
            mimeType: 'text/markdown',
            text: fs.readFileSync(WORKSPACE_LLMS_PATH, 'utf8')
          }
        }
        const fallback = [
          `# ${manifest.project.name}`,
          '',
          `> ${manifest.project.description}`,
          '',
          ...manifest.docs.map((d) => `- [${d.title}](${d.url}): ${d.summary}`)
        ].join('\n')
        return {
          uri,
          mimeType: 'text/markdown',
          text: fallback
        }
      }
      return null
    }
  }
}
