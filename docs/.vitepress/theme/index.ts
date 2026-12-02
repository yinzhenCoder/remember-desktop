import DefaultTheme from "vitepress/theme";
import { h } from "vue";
import EntryIntro from "./EntryIntro.vue";
import LandingHome from "./LandingHome.vue";
import SiteActivity from "./SiteActivity.vue";
import Guestbook from "./Guestbook.vue";
import "./site.css";

export default {
  extends: DefaultTheme,
  Layout() {
    return h(DefaultTheme.Layout, null, {
      "layout-top": () => h(EntryIntro),
      "layout-bottom": () => h(SiteActivity),
    });
  },
  enhanceApp({ app }) {
    app.component("LandingHome", LandingHome);
    app.component("Guestbook", Guestbook);
  },
};
