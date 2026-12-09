/**
 * MCP Tool Registry for `@plinth-lab/deckcore-mcp`.
 *
 * Declares the 11 DeckCore tools with JSON Schema input definitions and dispatches
 * tool invocations against a `ManifestStore`.
 */

import {
  getProposalStatus,
  listExtensionContext,
  previewExtensionField,
  proposeExtensionField
} from './liveBridge.mjs'

export const MCP_RESOURCES = [
  {
    uri: 'deckcore://llms.txt',
    name: 'DeckCore llms.txt Index',
    description: 'Concise llmstxt.org index of Plinth DeckCore packages, MCP tools, and documentation.',
    mimeType: 'text/markdown'
  },
  {
    uri: 'deckcore://manifest.json',
    name: 'DeckCore Full AI Manifest',
    description: 'Complete structured JSON manifest of components, themes, Grid APIs, Page Schema, taskd API, and docs.',
    mimeType: 'application/json'
  }
]

export const MCP_TOOLS = [
  {
    name: 'list_components',
    description: 'List Plinth DeckCore Vue 3 components with package ownership, prop/emit/slot counts, and summaries.',
    inputSchema: {
      type: 'object',
      properties: {
        package: {
          type: 'string',
          enum: ['all', 'deckcore-ui', 'deckcore-grid'],
          description: 'Filter components by npm package (default: "all").'
        },
        query: {
          type: 'string',
          description: 'Optional keyword filter matching component name, description, prop names, or types.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'get_component',
    description: 'Get full contract for a DeckCore Vue 3 component: props (type/required/default), emits, slots, exported types, install command, and Vue 3 example.',
    inputSchema: {
      type: 'object',
      required: ['name'],
      properties: {
        name: {
          type: 'string',
          description: 'Component name, e.g. "FdVirtualSelect", "ExcelPreviewGrid", "FdDataGrid", or "FdButton".'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'list_theme_presets',
    description: 'List the 14 built-in DeckCore theme presets (7 light + 7 dark), theme helpers, and optionally semantic --fd-* CSS tokens.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          enum: ['all', 'light', 'dark'],
          description: 'Filter theme presets by color mode (default: "all").'
        },
        includeTokens: {
          type: 'boolean',
          description: 'Include grouped semantic CSS custom properties (--fd-bg-*, --fd-text-*, etc.).'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'list_grid_apis',
    description: 'List @plinth-lab/deckcore-grid components, TypedArray multi-column sorting engines, SheetJS runtime loader APIs, and shared theme APIs.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Optional keyword filter for grid components, sorting functions, or types.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'get_schema_reference',
    description: 'Get DeckCore Page Schema TypeScript interfaces grouped by section (options, filters, columns, form, actions, report, page).',
    inputSchema: {
      type: 'object',
      properties: {
        section: {
          type: 'string',
          enum: ['all', 'filters', 'columns', 'form', 'actions', 'report', 'options', 'page'],
          description: 'Schema section to retrieve (default: "all").'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'get_taskd_api',
    description: 'Get Plinth taskd HTTP API reference, 2D pipeline orchestration rules, X-Taskd-Token auth, and file/mysql/redis storage drivers.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          enum: ['all', 'jobs', 'pipeline', 'auth', 'drivers'],
          description: 'Specific taskd topic to inspect (default: "all").'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'search_docs',
    description: 'Search Plinth DeckCore guide documentation by keyword and return ranked pages with headings, URLs, and matched snippets.',
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: {
        query: {
          type: 'string',
          description: 'Search query in Chinese or English, e.g. "RBAC", "taskd", "Schema", "SSO", "虚拟滚动".'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          description: 'Maximum number of results to return (default: 5).'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'list_extension_context',
    description: 'Read-only: fetch available JSON containers, form groups, components, and existing extension fields from a live DeckCore admin (requires DECKCORE_ADMIN_URL).',
    inputSchema: {
      type: 'object',
      properties: {
        resource: {
          type: 'string',
          description: 'Optional resource key (e.g. "flowadmin.app" or "orders").'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'preview_extension_field',
    description: 'Read-only dry-run: validate a proposed extension field/parameter draft against a live DeckCore admin and return Before -> After diff & preview_token without writing.',
    inputSchema: {
      type: 'object',
      required: ['draft'],
      properties: {
        resource: { type: 'string', description: 'Optional resource key.' },
        draft: {
          type: 'object',
          description: 'Extension field draft object (field_code, field_label, component, json_field, section_key, option_config, validation_rules, etc.).'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'propose_extension_field',
    description: 'Submit a human-reviewable extension field/parameter change proposal (status=pending_approval). Never writes directly to production config; returns proposal_id and approval_url for a human administrator to approve.',
    inputSchema: {
      type: 'object',
      required: ['draft'],
      properties: {
        resource: { type: 'string', description: 'Optional resource key.' },
        draft: {
          type: 'object',
          description: 'Extension field draft object (field_code, field_label, component, json_field, section_key, option_config, validation_rules, etc.).'
        },
        reason: { type: 'string', description: 'Business reason for this change (shown to the human approver).' },
        proposer: { type: 'string', description: 'Optional proposer label (default: "ai_mcp").' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'get_proposal_status',
    description: 'Read-only: check whether a human administrator has approved or rejected a submitted proposal ID (or list pending proposals).',
    inputSchema: {
      type: 'object',
      properties: {
        proposal_id: { type: 'string', description: 'Proposal ID returned by propose_extension_field.' },
        status: { type: 'string', enum: ['pending_approval', 'approved', 'rejected'], description: 'Optional status filter when listing proposals.' }
      },
      additionalProperties: false
    }
  }
]

/**
 * Execute a named MCP tool against the ManifestStore (or live admin proposal bridge).
 *
 * @param {ReturnType<import('./manifestStore.mjs').createManifestStore>} store
 * @param {string} toolName
 * @param {Record<string, unknown>} [args]
 * @returns {Promise<{ data: unknown, isError: boolean, mcpResult: { content: Array<{ type: 'text', text: string }>, isError?: boolean } }>}
 */
export async function executeTool(store, toolName, args = {}) {
  const safeArgs = (args && typeof args === 'object' && !Array.isArray(args)) ? args : {}
  let data = null
  let isError = false

  switch (toolName) {
    case 'list_components':
      data = {
        components: store.listComponents(safeArgs)
      }
      break

    case 'get_component': {
      const name = typeof safeArgs.name === 'string' ? safeArgs.name.trim() : ''
      if (!name) {
        isError = true
        data = { error: 'Parameter "name" is required for get_component.' }
      } else {
        const lookup = store.getComponent(name)
        if (!lookup.found) {
          isError = true
          data = {
            error: `Component "${name}" not found.`,
            suggestions: lookup.suggestions
          }
        } else {
          data = lookup.component
        }
      }
      break
    }

    case 'list_theme_presets':
      data = store.listThemePresets(safeArgs)
      break

    case 'list_grid_apis':
      data = store.listGridApis(safeArgs)
      break

    case 'get_schema_reference':
      data = store.getSchemaReference(safeArgs)
      if (data.error) isError = true
      break

    case 'get_taskd_api':
      data = store.getTaskdApi(safeArgs)
      break

    case 'search_docs': {
      const query = typeof safeArgs.query === 'string' ? safeArgs.query.trim() : ''
      if (!query) {
        isError = true
        data = { error: 'Parameter "query" is required for search_docs.' }
      } else {
        data = store.searchDocs({ query, limit: safeArgs.limit })
      }
      break
    }

    case 'list_extension_context': {
      const res = await listExtensionContext(safeArgs)
      data = res.data
      isError = res.isError
      break
    }

    case 'preview_extension_field': {
      const res = await previewExtensionField(safeArgs)
      data = res.data
      isError = res.isError
      break
    }

    case 'propose_extension_field': {
      const res = await proposeExtensionField(safeArgs)
      data = res.data
      isError = res.isError
      break
    }

    case 'get_proposal_status': {
      const res = await getProposalStatus(safeArgs)
      data = res.data
      isError = res.isError
      break
    }

    default:
      isError = true
      data = {
        error: `Unknown tool "${toolName}". Available tools: ${MCP_TOOLS.map((t) => t.name).join(', ')}`
      }
  }

  return {
    data,
    isError,
    mcpResult: {
      content: [
        {
          type: 'text',
          text: JSON.stringify(data, null, 2)
        }
      ],
      ...(isError ? { isError: true } : {})
    }
  }
}
