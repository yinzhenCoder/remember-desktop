function serviceOrigin(value: string | undefined) {
  if (!value) return "";
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw new Error("网站服务地址必须是 HTTPS 域名，不含路径或凭据。");
  return url.origin;
}

export const statsOrigin = serviceOrigin(import.meta.env.VITE_STATS_ORIGIN);
// Keep the pending integration offline until the upstream preview sanitizer is fixed.
if (import.meta.env.VITE_COMMENTS_ORIGIN)
  throw new Error(
    "Waline 留言集成暂未通过安全验收，请清空 VITE_COMMENTS_ORIGIN；现有主站留言不受影响。",
  );
export const commentsOrigin = "";
export const downloadOrigin = serviceOrigin(
  import.meta.env.VITE_DOWNLOAD_ORIGIN || "https://downloads.msfpswlai.cn",
);
