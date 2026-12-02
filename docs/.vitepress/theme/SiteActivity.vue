<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute, withBase } from "vitepress";
import { statsOrigin } from "./services";

const route = useRoute();
const count = ref("");
const unavailable = ref(false);
let script: HTMLScriptElement | undefined;
let controller: AbortController | undefined;
let stop: (() => void) | undefined;
let previous = "";
let lastPath = "";
let disposed = false;
const tracker = () => (window as any).goatcounter;

function record() {
  const path = new URL(location.href).pathname;
  if (disposed || path === lastPath || !tracker()?.count) return;
  tracker().count({
    path,
    title: document.title,
    referrer: previous || document.referrer,
  });
  lastPath = path;
  previous = location.href;
}

onMounted(async () => {
  if (!statsOrigin) return;
  (window as any).goatcounter = { no_onload: true };
  script = document.createElement("script");
  script.async = true;
  script.src = `${statsOrigin}/count.js`;
  script.dataset.goatcounter = `${statsOrigin}/count`;
  script.onload = record;
  document.head.appendChild(script);
  stop = watch(() => route.path, record, { flush: "post" });
  controller = new AbortController();
  const timeout = window.setTimeout(() => controller?.abort(), 8000);
  try {
    const response = await fetch(`${statsOrigin}/counter/TOTAL.json`, {
      signal: controller.signal,
    });
    if (!response.ok) throw new Error("Counter unavailable");
    const data = await response.json();
    const value = String(data.count ?? "");
    if (!value || value.length > 40) throw new Error("Invalid count");
    if (!disposed) count.value = value;
  } catch {
    if (!disposed) unavailable.value = true;
  } finally {
    clearTimeout(timeout);
  }
});

onUnmounted(() => {
  disposed = true;
  controller?.abort();
  stop?.();
  script?.remove();
});
</script>

<template>
  <aside class="site-activity" aria-label="访问统计与留言">
    <span v-if="statsOrigin" role="status">
      <template v-if="count">累计访问 {{ count }} 次</template>
      <template v-else-if="unavailable">访问统计暂不可用</template>
      <template v-else>正在读取访问统计…</template>
    </span>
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
