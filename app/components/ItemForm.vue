<script setup lang="ts">
import {
  ITEM_CATEGORIES,
  ITEM_TYPES,
  type CreateItemInput,
  type CreateItemResponse,
  type ItemCategory,
  type ItemType
} from '#shared/types/item'
import { ApiClientError } from '~/composables/useItemsApi'

const LIMITS = {
  title: 120,
  description: 2000,
  location: 150
} as const

const { t } = useI18n()
const { createItem } = useItemsApi()

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10)
}

const form = reactive<{
  type: ItemType
  title: string
  category: ItemCategory | ''
  description: string
  location: string
  event_date: string
  reporter_name: string
  contact_info: string
}>({
  type: 'lost',
  title: '',
  category: '',
  description: '',
  location: '',
  event_date: todayIsoDate(),
  reporter_name: '',
  contact_info: ''
})

const fieldErrors = ref<Record<string, string>>({})
const submitError = ref('')
const isSubmitting = ref(false)
const createdResult = ref<CreateItemResponse | null>(null)
const copyStatus = ref<'idle' | 'copied' | 'failed'>('idle')

function isValidCalendarDate(dateStr: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr)
  if (!match) return false

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return false

  const utcDate = new Date(Date.UTC(year, month - 1, day))
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  )
}

function validateForm(): boolean {
  const errors: Record<string, string> = {}

  if (!ITEM_TYPES.includes(form.type)) {
    errors.type = t('form.requiredError')
  }

  const title = form.title.trim()
  if (!title) {
    errors.title = t('form.requiredError')
  } else if (title.length > LIMITS.title) {
    errors.title = t('form.maxLengthError')
  }

  if (!form.category || !ITEM_CATEGORIES.includes(form.category)) {
    errors.category = t('form.requiredError')
  }

  const description = form.description.trim()
  if (!description) {
    errors.description = t('form.requiredError')
  } else if (description.length > LIMITS.description) {
    errors.description = t('form.maxLengthError')
  }

  const location = form.location.trim()
  if (!location) {
    errors.location = t('form.requiredError')
  } else if (location.length > LIMITS.location) {
    errors.location = t('form.maxLengthError')
  }

  const eventDate = form.event_date.trim()
  if (!eventDate) {
    errors.event_date = t('form.requiredError')
  } else if (!isValidCalendarDate(eventDate)) {
    errors.event_date = t('form.invalidDateError')
  }

  if (!form.reporter_name.trim()) {
    errors.reporter_name = t('form.requiredError')
  }

  if (!form.contact_info.trim()) {
    errors.contact_info = t('form.requiredError')
  }

  fieldErrors.value = errors
  return Object.keys(errors).length === 0
}

async function handleSubmit() {
  if (isSubmitting.value) return

  submitError.value = ''
  if (!validateForm()) return

  isSubmitting.value = true
  try {
    const payload: CreateItemInput = {
      type: form.type,
      title: form.title.trim(),
      category: form.category as ItemCategory,
      description: form.description.trim(),
      location: form.location.trim(),
      event_date: form.event_date.trim(),
      reporter_name: form.reporter_name.trim(),
      contact_info: form.contact_info.trim()
    }

    const result = await createItem(payload)
    createdResult.value = result
    copyStatus.value = 'idle'
    fieldErrors.value = {}
  } catch (error) {
    if (error instanceof ApiClientError) {
      if (error.fields) {
        fieldErrors.value = error.fields
      }
      submitError.value = error.message || t('form.submitError')
    } else {
      submitError.value = t('form.submitError')
    }
  } finally {
    isSubmitting.value = false
  }
}

async function copyManageToken() {
  const token = createdResult.value?.manage_token
  if (!token) return

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(token)
      copyStatus.value = 'copied'
      return
    }
    copyStatus.value = 'failed'
  } catch {
    copyStatus.value = 'failed'
  }
}

function resetForNewReport() {
  createdResult.value = null
  copyStatus.value = 'idle'
  submitError.value = ''
  fieldErrors.value = {}
  form.type = 'lost'
  form.title = ''
  form.category = ''
  form.description = ''
  form.location = ''
  form.event_date = todayIsoDate()
  form.reporter_name = ''
  form.contact_info = ''
}
</script>

<template>
  <section v-if="createdResult" class="card success-panel">
    <div>
      <h2 class="page-header__title">{{ t('form.successTitle') }}</h2>
      <p class="page-header__subtitle">{{ t('form.successSubtitle') }}</p>
    </div>

    <div class="token-box">
      <span class="token-box__label">{{ t('form.referenceCodeLabel') }}</span>
      <div class="token-box__row">
        <code class="token-box__value">{{ createdResult.item.reference_code }}</code>
        <StatusBadge variant="type" :value="createdResult.item.type" />
      </div>
    </div>

    <div class="token-box">
      <span class="token-box__label">{{ t('form.manageTokenLabel') }}</span>
      <div class="token-box__row">
        <code class="token-box__value">{{ createdResult.manage_token }}</code>
        <button type="button" class="btn btn--outline" @click="copyManageToken">
          {{ copyStatus === 'copied' ? t('form.copiedToken') : t('form.copyToken') }}
        </button>
      </div>
      <p v-if="copyStatus === 'failed'" class="field__error">
        {{ t('form.copyFailed') }}
      </p>
    </div>

    <div class="alert alert--warning" role="alert">
      {{ t('form.manageTokenWarning') }}
    </div>

    <div class="form-actions">
      <button type="button" class="btn btn--outline" @click="resetForNewReport">
        {{ t('form.createAnother') }}
      </button>
      <NuxtLink :to="`/items/${createdResult.item.reference_code}`" class="btn btn--primary">
        {{ t('form.viewReport') }}
      </NuxtLink>
    </div>
  </section>

  <form v-else class="card form-card" novalidate @submit.prevent="handleSubmit">
    <div v-if="submitError" class="alert alert--error" role="alert">
      {{ submitError }}
    </div>

    <div class="form-grid">
      <div class="field form-grid__full">
        <span class="field__label">{{ t('form.type') }}</span>
        <div class="type-selector">
          <label
            v-for="itemType in ITEM_TYPES"
            :key="itemType"
            class="type-option"
            :class="{ 'type-option--active': form.type === itemType }"
          >
            <input
              v-model="form.type"
              type="radio"
              name="type"
              :value="itemType"
              class="type-option__input"
            >
            <span>{{ t(`types.${itemType}`) }}</span>
          </label>
        </div>
        <span v-if="fieldErrors.type" class="field__error">{{ fieldErrors.type }}</span>
      </div>

      <div class="field">
        <label for="item-title" class="field__label">{{ t('form.title') }}</label>
        <input
          id="item-title"
          v-model="form.title"
          type="text"
          :maxlength="LIMITS.title"
          class="field__input"
          :class="{ 'field__input--invalid': Boolean(fieldErrors.title) }"
          :placeholder="t('form.titlePlaceholder')"
          required
        >
        <span v-if="fieldErrors.title" class="field__error">{{ fieldErrors.title }}</span>
      </div>

      <div class="field">
        <label for="item-category" class="field__label">{{ t('form.category') }}</label>
        <select
          id="item-category"
          v-model="form.category"
          class="field__select"
          :class="{ 'field__select--invalid': Boolean(fieldErrors.category) }"
          required
        >
          <option value="" disabled>{{ t('form.selectCategory') }}</option>
          <option v-for="category in ITEM_CATEGORIES" :key="category" :value="category">
            {{ t(`categories.${category}`) }}
          </option>
        </select>
        <span v-if="fieldErrors.category" class="field__error">{{ fieldErrors.category }}</span>
      </div>

      <div class="field">
        <label for="item-location" class="field__label">{{ t('form.location') }}</label>
        <input
          id="item-location"
          v-model="form.location"
          type="text"
          :maxlength="LIMITS.location"
          class="field__input"
          :class="{ 'field__input--invalid': Boolean(fieldErrors.location) }"
          :placeholder="t('form.locationPlaceholder')"
          required
        >
        <span v-if="fieldErrors.location" class="field__error">{{ fieldErrors.location }}</span>
      </div>

      <div class="field">
        <label for="item-event-date" class="field__label">{{ t('form.eventDate') }}</label>
        <input
          id="item-event-date"
          v-model="form.event_date"
          type="date"
          class="field__input"
          :class="{ 'field__input--invalid': Boolean(fieldErrors.event_date) }"
          required
        >
        <span v-if="fieldErrors.event_date" class="field__error">{{ fieldErrors.event_date }}</span>
      </div>

      <div class="field form-grid__full">
        <label for="item-description" class="field__label">{{ t('form.description') }}</label>
        <textarea
          id="item-description"
          v-model="form.description"
          rows="4"
          :maxlength="LIMITS.description"
          class="field__textarea"
          :class="{ 'field__textarea--invalid': Boolean(fieldErrors.description) }"
          :placeholder="t('form.descriptionPlaceholder')"
          required
        />
        <span v-if="fieldErrors.description" class="field__error">{{ fieldErrors.description }}</span>
      </div>

      <div class="field">
        <label for="item-reporter-name" class="field__label">{{ t('form.reporterName') }}</label>
        <input
          id="item-reporter-name"
          v-model="form.reporter_name"
          type="text"
          class="field__input"
          :class="{ 'field__input--invalid': Boolean(fieldErrors.reporter_name) }"
          :placeholder="t('form.reporterNamePlaceholder')"
          required
        >
        <span v-if="fieldErrors.reporter_name" class="field__error">
          {{ fieldErrors.reporter_name }}
        </span>
      </div>

      <div class="field">
        <label for="item-contact-info" class="field__label">{{ t('form.contactInfo') }}</label>
        <input
          id="item-contact-info"
          v-model="form.contact_info"
          type="text"
          class="field__input"
          :class="{ 'field__input--invalid': Boolean(fieldErrors.contact_info) }"
          :placeholder="t('form.contactInfoPlaceholder')"
          required
        >
        <span v-if="fieldErrors.contact_info" class="field__error">
          {{ fieldErrors.contact_info }}
        </span>
      </div>
    </div>

    <div class="form-actions">
      <button type="submit" class="btn btn--primary" :disabled="isSubmitting">
        {{ isSubmitting ? t('form.submitting') : t('form.submit') }}
      </button>
    </div>
  </form>
</template>
