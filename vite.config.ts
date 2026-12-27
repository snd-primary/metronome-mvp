import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { devHttps } from "./dev-https";

// https://vite.dev/config/
export default defineConfig({
	plugins: [
		react({
			babel: {
				plugins: [["babel-plugin-react-compiler"]],
			},
		}),
		devHttps(),
	],
});
