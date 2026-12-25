import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { review } from "./scripts/review.mjs";
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), "VNPT_"), ...process.env };
  function install(server) {
    server.middlewares.use("/api/review", review(env));
  }
  return {
    plugins: [
      react(),
      {
        name: "vnpt-review",
        configureServer: install,
        configurePreviewServer: install,
      },
    ],
    server: {
      fs: {
        deny: [
          ".env",
          ".env.*",
          "*.{crt,pem}",
          "**/.git/**",
          "**/submission/**",
          "**/.work/**",
        ],
      },
    },
  };
});
