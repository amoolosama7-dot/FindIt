<script setup lang="ts">
import type { Item } from '#shared/types/item'

defineProps<{
  item: Item
}>()

const { t } = useI18n()
</script>

<template>
  <article class="card item-card">
    <div class="item-card__header">
      <div class="item-card__badges">
        <StatusBadge variant="type" :value="item.type" />
        <StatusBadge variant="status" :value="item.status" />
      </div>
      <span class="item-card__ref" :aria-label="t('card.reference')">
        {{ item.reference_code }}
      </span>
    </div>

    <h2 class="item-card__title">
      {{ item.title }}
    </h2>

    <div class="item-card__meta">
      <div class="item-card__meta-row">
        <span class="item-card__meta-label">{{ t('card.category') }}:</span>
        <span>{{ t(`categories.${item.category}`) }}</span>
      </div>
      <div class="item-card__meta-row">
        <span class="item-card__meta-label">{{ t('card.location') }}:</span>
        <span>{{ item.location }}</span>
      </div>
      <div class="item-card__meta-row">
        <span class="item-card__meta-label">{{ t('card.eventDate') }}:</span>
        <span>{{ item.event_date }}</span>
      </div>
    </div>

    <div class="item-card__footer">
      <NuxtLink :to="`/items/${item.reference_code}`" class="btn btn--outline">
        {{ t('card.viewDetails') }}
      </NuxtLink>
    </div>
  </article>
</template>
