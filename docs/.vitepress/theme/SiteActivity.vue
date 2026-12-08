<script setup lang="ts">
import { withBase } from "vitepress";
</script>

<template>
  <aside class="site-activity" aria-label="访问统计与留言">
    <a :href="withBase('/guestbook')">留言板</a>
    <a :href="withBase('/privacy')">隐私说明</a>
  </aside>
</template>

<style scoped>
.site-activity {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 12px 24px;
  padding: 24px;
  color: var(--vp-c-text-2);
  font-size: 13px;
  border-top: 1px solid var(--vp-c-divider);
}
.site-activity a:hover {
  color: var(--vp-c-brand-1);
}
</style>
