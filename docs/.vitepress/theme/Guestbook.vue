<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { commentsOrigin } from "./services";
import "@waline/client/waline.css";

const container = ref<HTMLElement>();
const failed = ref(false);
let instance: { destroy(): void } | undefined;
let disposed = false;

onMounted(async () => {
  if (!commentsOrigin) return;
  try {
    const { init } = await import("@waline/client");
    if (disposed || !container.value) return;
    instance = init({
      el: container.value,
      serverURL: commentsOrigin,
      path: "/remember-desktop/guestbook",
      lang: "zh-CN",
      dark: "html.dark",
      meta: ["nick", "mail"],
      requiredMeta: ["nick"],
      login: "disable",
      imageUploader: false,
      search: false,
      emoji: false,
      texRenderer: false,
      highlighter: false,
      wordLimit: [1, 2000],
      pageSize: 10,
      locale: {
        placeholder: "说说你的使用体验，或留下建议。请勿填写密码等私密信息。",
      },
    });
  } catch {
    failed.value = true;
  }
});
onUnmounted(() => {
  disposed = true;
  instance?.destroy();
});
</script>

<template>
  <p v-if="!commentsOrigin" class="guestbook-status">
    这里的留言服务尚未开放。你可以先到
    <a href="https://msfpswlai.cn/#guestbook">主站留言板</a>
    提交建议或问题。
  </p>
  <p v-else-if="failed" role="alert">留言板暂时无法加载，请稍后重试。</p>
  <div v-else ref="container" class="guestbook" />
</template>

<style>
.guestbook {
  --waline-theme-color: var(--vp-c-brand-1);
  --waline-active-color: var(--vp-c-brand-2);
  --waline-font-size: 15px;
  margin-top: 24px;
}
.guestbook input,
.guestbook textarea {
  box-sizing: border-box;
}
</style>
