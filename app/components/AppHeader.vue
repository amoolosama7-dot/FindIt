<script setup lang="ts">
const { t, toggleLocale } = useI18n()
</script>

<template>
  <header class="app-header">
    <div class="container app-header__inner">
      <NuxtLink to="/" class="app-header__brand" :aria-label="t('app.name')">
        <img
          :src="'/brand/findit-logo.svg'"
          :alt="t('app.name')"
          class="app-header__logo"
        >
      </NuxtLink>

      <nav class="app-header__nav" :aria-label="t('app.tagline')">
        <NuxtLink to="/" class="btn btn--ghost">
          {{ t('nav.home') }}
        </NuxtLink>

        <NuxtLink to="/items/new" class="btn btn--primary">
          {{ t('nav.newReport') }}
        </NuxtLink>

        <button
          type="button"
          class="btn btn--outline"
          :aria-label="t('nav.switchLanguageAria')"
          @click="toggleLocale"
        >
          {{ t('nav.switchLanguage') }}
        </button>
      </nav>
    </div>
  </header>
</template>
