import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
	plugins: [svelte()],
	resolve: {
		conditions: ['browser', 'svelte']
	},
	test: {
		environment: 'happy-dom',
		include: ['tests/**/*.test.ts'],
		globals: true,
		server: {
			deps: {
				inline: [/@testing-library\/svelte/, /svelte/]
			}
		}
	}
});
