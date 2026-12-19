<script setup lang="ts">
const { t } = useI18n()
</script>

<template>
  <section class="hero-panel">
    <h1 class="hero-panel__title">{{ t('app.welcomeTitle') }}</h1>
    <p class="hero-panel__subtitle">{{ t('app.welcomeSubtitle') }}</p>
  </section>
</template>
