<script setup lang="ts">
const { t } = useI18n()
</script>

<template>
  <div class="app-shell">
    <AppHeader />

    <main class="app-main">
      <div class="container">
        <slot />
      </div>
    </main>

    <footer class="app-footer">
      <div class="container app-footer__inner">
        <span>{{ t('app.footer') }}</span>
        <span>{{ t('app.tagline') }}</span>
      </div>
    </footer>
  </div>
</template>
