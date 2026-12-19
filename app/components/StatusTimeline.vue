<script setup lang="ts">
import type { StatusHistoryEntry } from '#shared/types/item'

defineProps<{
  history: StatusHistoryEntry[]
}>()

const { t, locale } = useI18n()

function formatDate(isoString: string): string {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) {
    return isoString
  }

  return new Intl.DateTimeFormat(locale.value === 'ar' ? 'ar-SA' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date)
}
</script>

<template>
  <section class="card timeline">
    <h2 class="timeline__title">{{ t('timeline.title') }}</h2>

    <p v-if="history.length === 0" class="timeline__empty">
      {{ t('timeline.empty') }}
    </p>

    <ol v-else class="timeline__list">
      <li v-for="entry in history" :key="entry.id" class="timeline__item">
        <span class="timeline__marker" aria-hidden="true" />

        <div class="timeline__content">
          <div class="timeline__header">
            <div class="timeline__transition">
              <template v-if="entry.from_status">
                <StatusBadge variant="status" :value="entry.from_status" />
                <span class="timeline__arrow">{{ t('timeline.changedTo') }}</span>
              </template>
              <span v-else class="timeline__initial">{{ t('timeline.initialStatus') }}:</span>

              <StatusBadge variant="status" :value="entry.to_status" />
            </div>

            <time class="timeline__date" :datetime="entry.created_at">
              {{ formatDate(entry.created_at) }}
            </time>
          </div>

          <p v-if="entry.note" class="timeline__note">
            <strong>{{ t('timeline.noteLabel') }}:</strong> {{ entry.note }}
          </p>
        </div>
      </li>
    </ol>
  </section>
</template>
