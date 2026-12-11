import { defineComponent, h, onMounted, ref, watch } from 'vue'
import type Markdown from 'markdown-it'
import type { Plugin } from '@fe/context'
import { DOM_ATTR_NAME } from '@fe/support/args'
import { fetchHttp } from '@fe/support/api'

const GraphvizDiagram = defineComponent({
  name: 'graphviz-diagram',
  props: {
    code: { type: String, required: true },
    attrs: Object,
    idx: Number,
  },
  setup (props) {
    const svgDataUrl = ref('')
    const errorMsg = ref('')
    const loading = ref(false)

    async function renderDiagram (source: string) {
      if (!source.trim()) {
        svgDataUrl.value = ''
        errorMsg.value = ''
        return
      }

      loading.value = true
      errorMsg.value = ''
      try {
        const res = await fetchHttp('/api/community/graphviz', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: source }),
        })
        const svg = typeof res?.data?.svg === 'string' ? res.data.svg : ''
        if (svg) {
          // Render as data URI img so SVG scripts cannot execute inside preview iframe
          svgDataUrl.value = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
        } else {
          errorMsg.value = 'Empty SVG output from Graphviz'
        }
      } catch (err: any) {
        svgDataUrl.value = ''
        errorMsg.value = err?.message || 'Graphviz (dot) is not available locally.'
      } finally {
        loading.value = false
      }
    }

    onMounted(() => renderDiagram(props.code))
    watch(() => props.code, code => renderDiagram(code))

    return () => h('div', {
      ...props.attrs,
      class: 'ce-graphviz-block',
      [DOM_ATTR_NAME.TOKEN_IDX]: props.idx,
      style: 'margin: 0.8em 0;',
    }, [
      loading.value
        ? h('div', { style: 'font-size: 12px; opacity: 0.7;' }, 'Rendering Graphviz...')
        : errorMsg.value
          ? h('div', {
            style: 'padding: 10px 12px; border: 1px dashed #888; border-radius: 6px; font-size: 13px;'
          }, [
            h('div', { style: 'font-weight: 600; margin-bottom: 4px;' }, 'Graphviz Offline Renderer'),
            h('div', { style: 'opacity: 0.85;' }, errorMsg.value),
          ])
          : svgDataUrl.value
            ? h('img', {
              src: svgDataUrl.value,
              alt: 'graphviz diagram',
              [DOM_ATTR_NAME.ONLY_CHILD]: true,
              style: 'max-width: 100%; height: auto;',
            })
            : null
    ])
  },
})

function graphvizPlugin (md: Markdown) {
  const defaultFence = md.renderer.rules.fence!.bind(md.renderer.rules)
  md.renderer.rules.fence = (tokens, idx, options, env, slf) => {
    const token = tokens[idx]
    const info = (token.info || '').trim().toLowerCase()
    if (info !== 'graphviz' && info !== 'dot') {
      return defaultFence(tokens, idx, options, env, slf)
    }

    return h(GraphvizDiagram, {
      code: token.content,
      attrs: token.meta?.attrs,
      idx,
    }) as any
  }
}

export default {
  name: 'markdown-graphviz',
  register: ctx => {
    ctx.markdown.registerPlugin(graphvizPlugin)

    ctx.editor.tapSimpleCompletionItems(items => {
      /* eslint-disable no-template-curly-in-string */
      items.push({
        language: 'markdown',
        label: '/ ``` Graphviz',
        insertText: '```graphviz\ndigraph G {\n  ${1:A -> B;}\n}\n```\n',
        block: true,
      })
    })
  },
} as Plugin
