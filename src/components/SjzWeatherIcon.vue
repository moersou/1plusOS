<script setup lang="ts">
defineProps<{ kind: string }>()
</script>

<template>
  <svg class="glyph" viewBox="0 0 32 32" aria-hidden="true">
    <template v-if="kind === 'clear'">
      <circle cx="16" cy="16" r="6" />
      <path d="M16 3v4M16 25v4M3 16h4M25 16h4M7 7l3 3M22 22l3 3M25 7l-3 3M10 22l-3 3" />
    </template>
    <path v-else-if="kind === 'moon'" d="M20 5a11 11 0 1 0 7 17A9 9 0 0 1 20 5z" />
    <template v-else>
      <path d="M9 21h15a5 5 0 0 0 0-10 7 7 0 0 0-13-1 5.5 5.5 0 0 0-2 11z" />
      <path v-if="kind === 'rain'" d="M11 24l-2 4M17 24l-2 4M23 24l-2 4" />
      <path v-else-if="kind === 'snow'" d="M11 25v1M17 27v1M23 25v1" />
      <path v-else-if="kind === 'storm'" d="M17 22l-3 5h4l-2 4" />
      <path v-else-if="kind === 'fog'" d="M6 25h20M9 28h14" />
    </template>
  </svg>
</template>
