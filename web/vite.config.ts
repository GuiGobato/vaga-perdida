import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // tudo que começa com /api vai para o servidor Node
  server: { port: 5173, strictPort: true, proxy: { "/api": "http://127.0.0.1:3001" } },
});
