import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { attachRoom } from "./server/room.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Runs the online room inside Vite, on the same address as the site.
const onlineRoom = () => ({
  name: "hbtv-online-room",
  configureServer: (server: any) => { if (server.httpServer) attachRoom(server.httpServer); },
  configurePreviewServer: (server: any) => { attachRoom(server.httpServer); },
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), onlineRoom()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
