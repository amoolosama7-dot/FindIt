<script setup lang="ts">
const { t } = useI18n()
</script>

<template>
  <section>
    <div class="page-header">
      <div class="page-header__top">
        <h1 class="page-header__title">{{ t('newReport.title') }}</h1>
        <NuxtLink to="/" class="btn btn--outline">
          {{ t('newReport.backHome') }}
        </NuxtLink>
      </div>
      <p class="page-header__subtitle">{{ t('newReport.subtitle') }}</p>
    </div>

    <ItemForm />
  </section>
</template>
