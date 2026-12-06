import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Where your PHP backend lives. Pick ONE:
//  - XAMPP:   http://localhost/clems-inventory/backend   (copy the project into htdocs)
//  - PHP CLI: http://localhost:8000   (run: php -S localhost:8000 backend/api/index.php)
const PHP_BACKEND = 'http://localhost/clems-inventory/backend';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': { target: PHP_BACKEND, changeOrigin: true } } },
});
