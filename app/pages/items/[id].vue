<script setup lang="ts">
import { setResponseStatus } from 'h3'
import type { ItemDetails, ItemStatus } from '#shared/types/item'
import { ApiClientError, normalizeApiError } from '~/composables/useItemsApi'

const NOTE_MAX_LENGTH = 500

const ALLOWED_TRANSITIONS: Record<ItemStatus, readonly ItemStatus[]> = {
  open: ['in_progress', 'resolved', 'closed'],
  in_progress: ['open', 'resolved', 'closed'],
  resolved: [],
  closed: []
}

const route = useRoute()
const { t, locale } = useI18n()
const { fetchItemDetails, updateItemStatus } = useItemsApi()

const identifier = computed(() => {
  const raw = route.params.id
  return (Array.isArray(raw) ? raw[0] : raw) ?? ''
})

const details = ref<ItemDetails | null>(null)
const isNotFound = ref(false)
const loadError = ref('')

const { data, error, refresh } = await useAsyncData<ItemDetails>(
  () => `item-details-${identifier.value}`,
  () => fetchItemDetails(identifier.value)
)

function applyLoadResult() {
  if (data.value) {
    details.value = data.value
    isNotFound.value = false
    loadError.value = ''
    return
  }

  if (error.value) {
    const normalized = normalizeApiError(error.value)
    if (normalized.statusCode === 404) {
      isNotFound.value = true
      loadError.value = ''
      if (import.meta.server) {
        const event = useRequestEvent()
        if (event) {
          setResponseStatus(event, 404)
        }
      }
    } else {
      isNotFound.value = false
      loadError.value = t('details.loadError')
    }
  }
}

applyLoadResult()

watch([data, error], () => {
  applyLoadResult()
})

const allowedNextStatuses = computed<readonly ItemStatus[]>(() => {
  if (!details.value) return []
  return ALLOWED_TRANSITIONS[details.value.item.status]
})

const isTerminalStatus = computed(() => {
  return Boolean(details.value && allowedNextStatuses.value.length === 0)
})

const selectedStatus = ref<ItemStatus | ''>('')
const manageToken = ref('')
const note = ref('')
const isUpdating = ref(false)
const updateError = ref('')
const updateSuccess = ref(false)

function formatDateTime(isoString: string): string {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) {
    return isoString
  }

  return new Intl.DateTimeFormat(locale.value === 'ar' ? 'ar-SA' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date)
}

function mapUpdateError(err: unknown): string {
  if (err instanceof ApiClientError) {
    if (err.statusCode === 400) return t('statusUpdate.errors.badRequest')
    if (err.statusCode === 403) return t('statusUpdate.errors.forbidden')
    if (err.statusCode === 404) return t('statusUpdate.errors.notFound')
    if (err.statusCode === 409) return t('statusUpdate.errors.conflict')
  }
  return t('statusUpdate.errors.generic')
}

async function handleStatusUpdate() {
  if (!details.value || isUpdating.value || isTerminalStatus.value) return

  updateError.value = ''
  updateSuccess.value = false

  if (!selectedStatus.value || !allowedNextStatuses.value.includes(selectedStatus.value)) {
    updateError.value = t('statusUpdate.errors.statusRequired')
    return
  }

  const trimmedToken = manageToken.value.trim()
  if (!trimmedToken) {
    updateError.value = t('statusUpdate.errors.tokenRequired')
    return
  }

  const trimmedNote = note.value.trim()
  if (trimmedNote.length > NOTE_MAX_LENGTH) {
    updateError.value = t('statusUpdate.errors.noteTooLong')
    return
  }

  isUpdating.value = true
  try {
    const updated = await updateItemStatus(details.value.item.reference_code, {
      status: selectedStatus.value,
      manage_token: trimmedToken,
      note: trimmedNote || null
    })

    details.value = updated
    selectedStatus.value = ''
    manageToken.value = ''
    note.value = ''
    updateSuccess.value = true
  } catch (err) {
    updateError.value = mapUpdateError(err)
  } finally {
    isUpdating.value = false
  }
}

async function handleRetry() {
  await refresh()
}
</script>

<template>
  <div class="details-stack">
    <div class="page-header">
      <div class="page-header__top">
        <h1 class="page-header__title">
          {{ details ? details.item.title : t('details.notFoundTitle') }}
        </h1>
        <NuxtLink to="/" class="btn btn--outline">
          {{ t('details.backHome') }}
        </NuxtLink>
      </div>
    </div>

    <section v-if="isNotFound" class="card state-panel">
      <h2 class="state-panel__title">{{ t('details.notFoundTitle') }}</h2>
      <p class="state-panel__text">{{ t('details.notFoundMessage') }}</p>
      <div>
        <NuxtLink to="/" class="btn btn--primary">
          {{ t('details.backHome') }}
        </NuxtLink>
      </div>
    </section>

    <section v-else-if="loadError" class="alert alert--error state-error" role="alert">
      <p>{{ loadError }}</p>
      <button type="button" class="btn btn--outline" @click="handleRetry">
        {{ t('details.retry') }}
      </button>
    </section>

    <template v-else-if="details">
      <section class="card details-card">
        <div class="details-card__header">
          <div class="item-card__badges">
            <StatusBadge variant="type" :value="details.item.type" />
            <StatusBadge variant="status" :value="details.item.status" />
          </div>
          <span class="item-card__ref">
            {{ t('details.referenceCode') }}: {{ details.item.reference_code }}
          </span>
        </div>

        <p class="details-card__description">{{ details.item.description }}</p>

        <dl class="details-grid">
          <div class="details-field">
            <dt class="details-field__label">{{ t('details.category') }}</dt>
            <dd class="details-field__value">{{ t(`categories.${details.item.category}`) }}</dd>
          </div>

          <div class="details-field">
            <dt class="details-field__label">{{ t('details.location') }}</dt>
            <dd class="details-field__value">{{ details.item.location }}</dd>
          </div>

          <div class="details-field">
            <dt class="details-field__label">{{ t('details.eventDate') }}</dt>
            <dd class="details-field__value">{{ details.item.event_date }}</dd>
          </div>

          <div class="details-field">
            <dt class="details-field__label">{{ t('details.reporterName') }}</dt>
            <dd class="details-field__value">{{ details.item.reporter_name }}</dd>
          </div>

          <div class="details-field">
            <dt class="details-field__label">{{ t('details.contactInfo') }}</dt>
            <dd class="details-field__value">{{ details.item.contact_info }}</dd>
          </div>

          <div class="details-field">
            <dt class="details-field__label">{{ t('details.createdAt') }}</dt>
            <dd class="details-field__value">{{ formatDateTime(details.item.created_at) }}</dd>
          </div>

          <div class="details-field">
            <dt class="details-field__label">{{ t('details.updatedAt') }}</dt>
            <dd class="details-field__value">{{ formatDateTime(details.item.updated_at) }}</dd>
          </div>
        </dl>
      </section>

      <section class="card form-card">
        <div>
          <h2 class="timeline__title">{{ t('statusUpdate.title') }}</h2>
          <p class="page-header__subtitle">{{ t('statusUpdate.subtitle') }}</p>
        </div>

        <div v-if="updateSuccess" class="alert alert--info" role="status">
          {{ t('statusUpdate.success') }}
        </div>

        <div v-if="isTerminalStatus" class="alert alert--info">
          <strong>{{ t('statusUpdate.terminalTitle') }}:</strong>
          {{ t('statusUpdate.terminalMessage') }}
        </div>

        <form v-else class="form-card" novalidate @submit.prevent="handleStatusUpdate">
          <div v-if="updateError" class="alert alert--error" role="alert">
            {{ updateError }}
          </div>

          <div class="form-grid">
            <div class="field">
              <label for="update-status" class="field__label">
                {{ t('statusUpdate.newStatus') }}
              </label>
              <select
                id="update-status"
                v-model="selectedStatus"
                class="field__select"
                required
              >
                <option value="" disabled>{{ t('statusUpdate.selectStatus') }}</option>
                <option
                  v-for="statusOption in allowedNextStatuses"
                  :key="statusOption"
                  :value="statusOption"
                >
                  {{ t(`statuses.${statusOption}`) }}
                </option>
              </select>
            </div>

            <div class="field">
              <label for="update-manage-token" class="field__label">
                {{ t('statusUpdate.manageToken') }}
              </label>
              <input
                id="update-manage-token"
                v-model="manageToken"
                type="password"
                autocomplete="off"
                class="field__input"
                :placeholder="t('statusUpdate.manageTokenPlaceholder')"
                required
              >
            </div>

            <div class="field form-grid__full">
              <label for="update-note" class="field__label">{{ t('statusUpdate.note') }}</label>
              <textarea
                id="update-note"
                v-model="note"
                rows="3"
                :maxlength="NOTE_MAX_LENGTH"
                class="field__textarea"
                :placeholder="t('statusUpdate.notePlaceholder')"
              />
            </div>
          </div>

          <div class="form-actions">
            <button type="submit" class="btn btn--primary" :disabled="isUpdating">
              {{ isUpdating ? t('statusUpdate.submitting') : t('statusUpdate.submit') }}
            </button>
          </div>
        </form>
      </section>

      <StatusTimeline :history="details.history" />
    </template>
  </div>
</template>

<style scoped>
.details-stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.details-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.details-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  flex-wrap: wrap;
}

.details-card__description {
  font-size: var(--text-base);
  color: var(--color-text);
  white-space: pre-line;
}

.details-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--space-3);
  margin: 0;
  padding-block-start: var(--space-3);
  border-block-start: 1px solid var(--color-border);
}

.details-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.details-field__label {
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--color-text-muted);
}

.details-field__value {
  margin: 0;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-navy);
}

.state-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  align-items: flex-start;
}

.state-panel__title {
  font-size: var(--text-xl);
  font-weight: 700;
  color: var(--color-navy);
}

.state-panel__text {
  color: var(--color-text-muted);
}

.state-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  flex-wrap: wrap;
}

@media (min-width: 640px) {
  .details-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  .details-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
