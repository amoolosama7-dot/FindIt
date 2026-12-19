<script setup lang="ts">
import type { Item, ItemFilters, ItemStats } from '#shared/types/item'
import { ApiClientError } from '~/composables/useItemsApi'

const { t, locale } = useI18n()
const { fetchStats, fetchItems } = useItemsApi()

const isAr = computed(() => locale.value === 'ar')

const filters = ref<ItemFilters>({})
const stats = ref<ItemStats>({ total: 0, lost: 0, found: 0, resolved: 0 })
const items = ref<Item[]>([])
const isLoading = ref(false)
const errorMessage = ref('')

let searchTimer: ReturnType<typeof setTimeout> | null = null
let latestRequestId = 0

function formatError(error: unknown): string {
  if (error instanceof ApiClientError && error.message) {
    return error.message
  }
  return isAr.value
    ? 'تعذّر تحميل البيانات. يرجى المحاولة مرة أخرى.'
    : 'Failed to load data. Please try again.'
}

const { data: initialData, error: initialError } = await useAsyncData(
  'home-initial-data',
  async () => {
    const [statsData, itemsData] = await Promise.all([
      fetchStats(),
      fetchItems({})
    ])
    return { stats: statsData, items: itemsData }
  }
)

if (initialData.value) {
  stats.value = initialData.value.stats
  items.value = initialData.value.items
}
if (initialError.value) {
  errorMessage.value = formatError(initialError.value)
}

async function loadItems(currentFilters: ItemFilters) {
  const requestId = ++latestRequestId
  isLoading.value = true
  errorMessage.value = ''

  try {
    const result = await fetchItems(currentFilters)
    if (requestId === latestRequestId) {
      items.value = result
    }
  } catch (error) {
    if (requestId === latestRequestId) {
      errorMessage.value = formatError(error)
    }
  } finally {
    if (requestId === latestRequestId) {
      isLoading.value = false
    }
  }
}

async function retryAll() {
  const requestId = ++latestRequestId
  isLoading.value = true
  errorMessage.value = ''

  try {
    const [statsData, itemsData] = await Promise.all([
      fetchStats(),
      fetchItems(filters.value)
    ])
    if (requestId === latestRequestId) {
      stats.value = statsData
      items.value = itemsData
    }
  } catch (error) {
    if (requestId === latestRequestId) {
      errorMessage.value = formatError(error)
    }
  } finally {
    if (requestId === latestRequestId) {
      isLoading.value = false
    }
  }
}

function handleFiltersUpdate(nextFilters: ItemFilters) {
  const prevQ = filters.value.q ?? ''
  const nextQ = nextFilters.q ?? ''
  filters.value = nextFilters

  if (searchTimer) {
    clearTimeout(searchTimer)
    searchTimer = null
  }

  if (prevQ !== nextQ) {
    searchTimer = setTimeout(() => {
      loadItems(filters.value)
    }, 250)
  } else {
    loadItems(filters.value)
  }
}

function handleFiltersClear() {
  if (searchTimer) {
    clearTimeout(searchTimer)
    searchTimer = null
  }
  filters.value = {}
  loadItems({})
}

onBeforeUnmount(() => {
  if (searchTimer) {
    clearTimeout(searchTimer)
  }
})
</script>

<template>
  <div class="home-stack">
    <section class="hero-panel">
      <div class="page-header__top">
        <h1 class="hero-panel__title">{{ t('app.welcomeTitle') }}</h1>
        <NuxtLink to="/items/new" class="btn btn--primary">
          {{ t('nav.newReport') }}
        </NuxtLink>
      </div>
      <p class="hero-panel__subtitle">{{ t('app.welcomeSubtitle') }}</p>
    </section>

    <StatsBar :stats="stats" />

    <ItemFilters
      :model-value="filters"
      @update:model-value="handleFiltersUpdate"
      @clear="handleFiltersClear"
    />

    <section class="home-results" aria-live="polite">
      <div v-if="isLoading" class="card state-box">
        <p class="state-box__text">
          {{ isAr ? 'جارٍ تحميل البلاغات...' : 'Loading reports...' }}
        </p>
      </div>

      <div v-else-if="errorMessage" class="alert alert--error state-error" role="alert">
        <p>{{ errorMessage }}</p>
        <button type="button" class="btn btn--outline" @click="retryAll">
          {{ isAr ? 'إعادة المحاولة' : 'Retry' }}
        </button>
      </div>

      <div v-else-if="items.length === 0" class="card state-box">
        <p class="state-box__text">
          {{
            isAr
              ? 'لا توجد بلاغات مطابقة لمعايير البحث الحالية.'
              : 'No reports match your current search criteria.'
          }}
        </p>
      </div>

      <div v-else class="grid-cards">
        <ItemCard v-for="item in items" :key="item.id" :item="item" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.home-stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.home-results {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.state-box {
  text-align: center;
  padding-block: var(--space-8);
}

.state-box__text {
  color: var(--color-text-muted);
  font-size: var(--text-base);
}

.state-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  flex-wrap: wrap;
}
</style>
