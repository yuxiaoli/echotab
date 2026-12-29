import path from "path";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";

// Preserve each size's existing edge pixels instead of resampling the 128 px icon.
const icons = {
  16: "icons/16.png",
  32: "icons/32.png",
  48: "icons/48.png",
  128: "icons/128.png",
};

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: "EchoTab CLI Bridge",
    icons,
    // Install alongside stock EchoTab, with separate data and a stable native host allowlist.
    key: "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAtuq9D3QAH5oLL/dpuK8ja47DpZK/qgDBm7j8uUJXgKSAMf1D2Thn0pifqlBICC2i0On8gvS8RoHewZUaDXjfQ7/0i4ozUoqhYBX+bzNriVfVU8f4Qoisg/Vnx/AZAEeOcuI7U4SKHCPMqYONjVakXo/SZmThKyp7DRyh9IV0gs9rtoIRMoj31hqy1VzireN6u9mHQBZFKRXVnqA1Z70bYQsBrwHDSZSUONFMkBgrJOhMs1Ek1F1p628Gf8BramasbjTnc8T1Dp/O9K8ZnG3NbcXBpTiBlB57smbHCANCjje2WbbkjKw/hPvPllyjk6gCWycBsNrfKx3q59l0CWrIhQIDAQAB",
    permissions: [
      "tabs",
      "storage",
      "unlimitedStorage",
      "bookmarks",
      "favicon",
      "activeTab",
      "contextMenus",
      "alarms",
      "nativeMessaging",
      "sessions",
      "tabGroups",
    ],
    optional_permissions: ["history", "downloads", "scripting"],
    host_permissions: ["<all_urls>"],
    web_accessible_resources: [
      {
        resources: ["home.html"],
        matches: ["<all_urls>"],
      },
    ],
    externally_connectable: {
      matches: ["<all_urls>"],
    },
    action: {
      default_title: "EchoTab",
      default_icon: icons,
    },
  },
  react: {
    vite: {
      babel: {
        plugins: ["babel-plugin-react-compiler"],
      },
    },
  },
  vite: () => ({
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        "~": path.resolve(__dirname, "./src"),
      },
    },
  }),
  srcDir: "src",
});
