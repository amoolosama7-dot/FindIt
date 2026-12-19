<script setup lang="ts">
import {
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  ITEM_TYPES,
  type ItemCategory,
  type ItemFilters,
  type ItemStatus,
  type ItemType
} from '#shared/types/item'

const props = defineProps<{
  modelValue: ItemFilters
}>()

const emit = defineEmits<{
  'update:modelValue': [value: ItemFilters]
  clear: []
}>()

const { t } = useI18n()

function updateFilter<K extends keyof ItemFilters>(key: K, rawValue: string) {
  const trimmed = rawValue.trim()
  const next: ItemFilters = { ...props.modelValue }

  if (!trimmed) {
    delete next[key]
  } else {
    next[key] = trimmed as ItemFilters[K]
  }

  emit('update:modelValue', next)
}

function handleClear() {
  emit('update:modelValue', {})
  emit('clear')
}

const hasActiveFilters = computed(() => {
  return Boolean(
    props.modelValue.q?.trim() ||
      props.modelValue.type ||
      props.modelValue.category ||
      props.modelValue.status
  )
})
</script>

<template>
  <section class="card filters-panel">
    <div class="filters-grid">
      <div class="field">
        <label for="filter-search" class="field__label">{{ t('filters.searchLabel') }}</label>
        <input
          id="filter-search"
          type="search"
          class="field__input"
          :value="modelValue.q ?? ''"
          :placeholder="t('filters.searchPlaceholder')"
          @input="updateFilter('q', ($event.target as HTMLInputElement).value)"
        >
      </div>

      <div class="field">
        <label for="filter-type" class="field__label">{{ t('filters.typeLabel') }}</label>
        <select
          id="filter-type"
          class="field__select"
          :value="modelValue.type ?? ''"
          @change="updateFilter('type', ($event.target as HTMLSelectElement).value as ItemType | '')"
        >
          <option value="">{{ t('filters.allTypes') }}</option>
          <option v-for="itemType in ITEM_TYPES" :key="itemType" :value="itemType">
            {{ t(`types.${itemType}`) }}
          </option>
        </select>
      </div>

      <div class="field">
        <label for="filter-category" class="field__label">{{ t('filters.categoryLabel') }}</label>
        <select
          id="filter-category"
          class="field__select"
          :value="modelValue.category ?? ''"
          @change="
            updateFilter('category', ($event.target as HTMLSelectElement).value as ItemCategory | '')
          "
        >
          <option value="">{{ t('filters.allCategories') }}</option>
          <option v-for="category in ITEM_CATEGORIES" :key="category" :value="category">
            {{ t(`categories.${category}`) }}
          </option>
        </select>
      </div>

      <div class="field">
        <label for="filter-status" class="field__label">{{ t('filters.statusLabel') }}</label>
        <select
          id="filter-status"
          class="field__select"
          :value="modelValue.status ?? ''"
          @change="
            updateFilter('status', ($event.target as HTMLSelectElement).value as ItemStatus | '')
          "
        >
          <option value="">{{ t('filters.allStatuses') }}</option>
          <option v-for="status in ITEM_STATUSES" :key="status" :value="status">
            {{ t(`statuses.${status}`) }}
          </option>
        </select>
      </div>
    </div>

    <div v-if="hasActiveFilters" class="filters-actions">
      <button type="button" class="btn btn--outline" @click="handleClear">
        {{ t('filters.clear') }}
      </button>
    </div>
  </section>
</template>
