<script setup lang="ts">
defineProps<{ links: { title: string, description: string, to: string, icon: string }[] }>()
</script>

<template>
  <section class="role-quick-section">
    <div class="role-section-heading">
      <div>
        <p class="role-eyebrow">WORKSPACE SHORTCUTS</p>
        <h3>Operations</h3>
        <span>Access the workflows available to your account.</span>
      </div>
    </div>
    <div class="role-quick-grid">
      <NuxtLink v-for="item in links" :key="item.to" class="role-quick-card" :to="item.to">
        <span class="role-quick-icon"><V1Icon :name="item.icon" /></span>
        <strong>{{ item.title }}</strong>
        <span>{{ item.description }}</span>
        <b>Open {{ item.title.toLowerCase() }} <i aria-hidden="true">→</i></b>
      </NuxtLink>
    </div>
  </section>
</template>
