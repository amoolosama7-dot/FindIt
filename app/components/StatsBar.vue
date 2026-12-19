<script setup lang="ts">
import type { ItemStats } from '#shared/types/item'

defineProps<{
  stats: ItemStats
}>()

const { t } = useI18n()
</script>

<template>
  <section class="grid-stats" :aria-label="t('stats.total')">
    <article class="stat-card stat-card--navy">
      <span class="stat-card__label">{{ t('stats.total') }}</span>
      <strong class="stat-card__value">{{ stats.total }}</strong>
    </article>

    <article class="stat-card">
      <span class="stat-card__label">{{ t('stats.lost') }}</span>
      <strong class="stat-card__value">{{ stats.lost }}</strong>
    </article>

    <article class="stat-card stat-card--ice">
      <span class="stat-card__label">{{ t('stats.found') }}</span>
      <strong class="stat-card__value">{{ stats.found }}</strong>
    </article>

    <article class="stat-card stat-card--navy">
      <span class="stat-card__label">{{ t('stats.resolved') }}</span>
      <strong class="stat-card__value">{{ stats.resolved }}</strong>
    </article>
  </section>
</template>
