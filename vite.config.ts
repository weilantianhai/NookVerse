import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const proxy = { "/functions/v1/app": "http://127.0.0.1:8000" };

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  server: { host: "127.0.0.1", proxy },
  preview: { host: "127.0.0.1", proxy },
  build: {
    outDir: "dist",
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "react-vendor",
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler|zustand)[\\/]/,
              priority: 35,
            },
            {
              name: "three-core",
              test: /[\\/]node_modules[\\/]three[\\/]/,
              priority: 30,
            },
            {
              name: "r3f-drei",
              test: /[\\/]node_modules[\\/](@react-three|three-stdlib|troika|suspend-react|maath|camera-controls)[\\/]/,
              priority: 25,
            },
            {
              name: "ui-vendor",
              test: /[\\/]node_modules[\\/](lucide-react|radix-ui|@base-ui|sonner|zod)[\\/]/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
});
