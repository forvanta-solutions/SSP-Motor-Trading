<script setup lang="ts">
import type { NotificationItem } from '~/utils/notification-display'

const { data, status } = await useFetch<{ notifications: NotificationItem[] }>('/api/notifications', {
  key: 'dashboard-recent-notifications', query: { page: 1 }, server: false,
})
const notices = computed(() => (data.value?.notifications ?? []).slice(0, 5))
const iconFor = (notice: NotificationItem) => notice.eventType.includes('payment') ? 'payment' : notice.eventType.includes('handover') ? 'handover' : notice.eventType.includes('reservation') ? 'calendar' : notice.eventType.includes('approval') ? 'document' : 'bell'
const time = (value: number) => new Intl.DateTimeFormat('en-LK', { timeStyle: 'short', timeZone: 'Asia/Colombo' }).format(new Date(value))
</script>

<template>
  <section class="role-panel role-activity-panel">
    <div class="role-panel-heading">
      <div>
        <p class="role-eyebrow">YOUR WORK QUEUE</p>
        <h3>Recent Activity</h3>
        <span>Updates assigned to your account</span>
      </div>
      <NuxtLink to="/notifications">View all <b aria-hidden="true">→</b></NuxtLink>
    </div>
    <div v-if="notices.length" class="role-activity-list">
      <article v-for="notice in notices" :key="notice.id">
        <span class="role-activity-icon"><V1Icon :name="iconFor(notice)" /></span>
        <div>
          <strong>{{ notificationTitle(notice) }}</strong>
          <p>{{ notice.readAt ? 'Read' : 'Unread' }}</p>
          <NuxtLink :to="notificationLink(notice)">Open related work <b aria-hidden="true">→</b></NuxtLink>
        </div>
        <time :datetime="new Date(notice.createdAt).toISOString()">{{ time(notice.createdAt) }}</time>
      </article>
    </div>
    <div v-else class="role-empty-inline">
      <span class="role-empty-icon"><V1Icon name="bell" /></span>
      <strong>{{ status === 'error' ? 'Activity is unavailable' : status === 'pending' ? 'Loading activity…' : 'No recent activity' }}</strong>
      <span>{{ status === 'error' ? 'You can open notifications and retry later.' : 'New updates assigned to you will appear here.' }}</span>
    </div>
  </section>
</template>
