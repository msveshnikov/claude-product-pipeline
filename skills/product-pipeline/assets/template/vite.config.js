import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
    plugins: [
        react(),
        VitePWA({
            registerType: 'autoUpdate',
            workbox: { navigateFallbackDenylist: [/^\/api\//, /^\/app\//, /^\/\.well-known\//, /\.\w+$/] },
            manifest: {
                name: '__APP_NAME__',
                short_name: '__APP_NAME__',
                start_url: '/',
                display: 'standalone',
                background_color: '#F7F5FF',
                theme_color: '#2A1490',
                icons: [
                    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
                    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
                    { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
                ]
            }
        })
    ],
    server: { proxy: { '/api': 'http://127.0.0.1:3000' } }
});
