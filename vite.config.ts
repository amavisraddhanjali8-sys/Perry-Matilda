import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const disableHmr = process.env.DISABLE_HMR === 'true'

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  root: path.resolve(__dirname, 'frontend'),
  publicDir: path.resolve(__dirname, 'public'),
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      react: path.resolve(__dirname, 'node_modules/react'),
      'react-dom': path.resolve(__dirname, 'node_modules/react-dom'),
      '@': path.resolve(__dirname, 'frontend/src'),
    },
  },
  optimizeDeps: {
    include: [
      'react',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      'react-dom',
      'react-dom/client',
      'react-router-dom',
      'antd',
      '@ant-design/icons',
      '@ant-design/v5-patch-for-react-19',
      'framer-motion',
      'motion',
      'gsap',
      'gsap/ScrollTrigger',
      '@gsap/react',
      '@react-spring/web',
      '@use-gesture/react',
      'swiper',
      'swiper/react',
      'swiper/modules',
      'react-icons/fi',
      'react-icons/fa',
      'react-icons/fa6',
      'react-icons/md',
      'react-icons/ai',
      'react-icons/si',
      'react-countup',
      'three',
      'three/addons/controls/OrbitControls.js',
      'three/addons/environments/RoomEnvironment.js',
      'three/addons/loaders/GLTFLoader.js',
      'three/addons/loaders/OBJLoader.js',
      'axios',
      'dayjs',
      'file-saver',
      'xlsx',
      'lenis',
      'styled-components',
      'tailwind-merge',
      'clsx',
      'firebase/app',
      'firebase/auth',
      'firebase/firestore',
    ],
  },
  build: {
    outDir: path.resolve(__dirname, 'dist'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-antd': ['antd', '@ant-design/icons', '@ant-design/v5-patch-for-react-19'],
          'vendor-three': ['three'],
          'vendor-motion': ['framer-motion', 'motion'],
          'vendor-gsap': ['gsap', '@gsap/react'],
          'vendor-swiper': ['swiper'],
          'vendor-firebase': ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          'vendor-xlsx': ['xlsx', 'file-saver'],
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    hmr: disableHmr ? false : undefined,
  }
})
