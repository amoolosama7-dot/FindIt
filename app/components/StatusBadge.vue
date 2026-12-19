<script setup lang="ts">
import type { ItemStatus, ItemType } from '#shared/types/item'

const props = defineProps<{
  variant: 'type' | 'status'
  value: ItemType | ItemStatus
}>()

const { t } = useI18n()

const badgeClass = computed(() => {
  const normalized = props.value === 'in_progress' ? 'in-progress' : props.value
  return `badge badge--${normalized}`
})

const label = computed(() => {
  return props.variant === 'type' ? t(`types.${props.value}`) : t(`statuses.${props.value}`)
})
</script>

<template>
  <span :class="badgeClass">
    {{ label }}
  </span>
</template>
