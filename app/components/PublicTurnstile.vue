<script setup lang="ts">
const props = defineProps<{ siteKey: string }>()
const emit = defineEmits<{ token: [value: string] }>()
const container = ref<HTMLElement | null>(null)
type Widget = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string
  remove: (id: string) => void
}
type WidgetWindow = Window & { turnstile?: Widget }
let widgetId: string | null = null

function renderWidget() {
  if (!container.value || !props.siteKey || widgetId) return
  const widget = (window as WidgetWindow).turnstile
  if (!widget) return
  widgetId = widget.render(container.value, {
    sitekey: props.siteKey,
    theme: 'light',
    callback: (value: string) => emit('token', value),
    'expired-callback': () => emit('token', ''),
    'error-callback': () => emit('token', ''),
  })
}

onMounted(() => {
  const existing = document.querySelector<HTMLScriptElement>('script[data-ssp-turnstile]')
  if (existing) existing.addEventListener('load', renderWidget, { once: true })
  else {
    const script = document.createElement('script')
    script.dataset.sspTurnstile = 'true'
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.addEventListener('load', renderWidget, { once: true })
    document.head.append(script)
  }
  renderWidget()
})
watch(() => props.siteKey, renderWidget)
onBeforeUnmount(() => {
  if (widgetId) (window as WidgetWindow).turnstile?.remove(widgetId)
  emit('token', '')
})
</script>

<template>
  <div ref="container" aria-label="Human verification" />
</template>
