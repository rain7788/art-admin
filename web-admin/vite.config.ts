import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import vueDevTools from 'vite-plugin-vue-devtools'
import viteCompression from 'vite-plugin-compression'
import Components from 'unplugin-vue-components/vite'
import AutoImport from 'unplugin-auto-import/vite'
import ElementPlus from 'unplugin-element-plus/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import tailwindcss from '@tailwindcss/vite'
// import { visualizer } from 'rollup-plugin-visualizer'

/**
 * 样式中的 px 统一转为 rem（含 Element Plus），使字号、控件与间距随根字号等比放大
 * 1px 及以下保留为发丝线；媒体查询条件不转换
 */
const pxToRem = {
  postcssPlugin: 'art-px-to-rem',
  Declaration(decl: { value: string }) {
    if (!decl.value.includes('px')) return
    const next = decl.value.replace(
      /(url\([^)]*\)|"[^"]*"|'[^']*')|(?<![\w-])(-?\d*\.?\d+)px\b/g,
      (raw, skip, num) => (skip || Math.abs(num) <= 1 ? raw : `${+(num / 16).toFixed(4)}rem`)
    )
    if (next !== decl.value) decl.value = next
  }
}

/**
 * 虚拟模块 virtual:used-icons：从 Remix Icon 全集中挑出 src 里写到的 `ri:` 图标，随首包加载
 * 其余图标（如后台自选的菜单图标）由 iconify-loader 按需加载全集
 */
const usedIcons = {
  name: 'art-used-icons',
  resolveId: (id: string) => (id === 'virtual:used-icons' ? `\0${id}` : undefined),
  load(id: string) {
    if (id !== '\0virtual:used-icons') return
    const names = new Set<string>()
    for (const file of fs.readdirSync(resolvePath('src'), { recursive: true }) as string[]) {
      if (!/\.(vue|ts)$/.test(file)) continue
      const code = fs.readFileSync(resolvePath(`src/${file}`), 'utf8')
      for (const [, name] of code.matchAll(/\bri:([a-z0-9-]+)/g)) names.add(name)
    }
    const { prefix, width, height, icons } = JSON.parse(
      fs.readFileSync(resolvePath('node_modules/@iconify-json/ri/icons.json'), 'utf8')
    )
    const picked = Object.fromEntries(
      [...names]
        .filter((name) => icons[name])
        .sort()
        .map((name) => [name, icons[name]])
    )
    return `export default ${JSON.stringify({ prefix, width, height, icons: picked })}`
  }
}

export default ({ mode, command }: { mode: string; command: string }) => {
  const root = process.cwd()
  const env = loadEnv(mode, root)
  const { VITE_VERSION, VITE_PORT, VITE_BASE_URL, VITE_API_URL, VITE_API_PROXY_URL } = env
  const buildId = command === 'build' ? `${VITE_VERSION}-${Date.now().toString(36)}` : 'dev'

  console.log(`🚀 API_URL = ${VITE_API_URL}`)
  console.log(`🚀 VERSION = ${VITE_VERSION}`)

  return defineConfig({
    define: {
      __APP_VERSION__: JSON.stringify(VITE_VERSION),
      __APP_BUILD_ID__: JSON.stringify(buildId)
    },
    base: VITE_BASE_URL,
    server: {
      port: Number(VITE_PORT),
      proxy: {
        '/api': {
          target: VITE_API_PROXY_URL,
          changeOrigin: true
        }
      },
      host: true
    },
    // 路径别名
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@views': resolvePath('src/views'),
        '@imgs': resolvePath('src/assets/images'),
        '@icons': resolvePath('src/assets/icons'),
        '@utils': resolvePath('src/utils'),
        '@stores': resolvePath('src/store'),
        '@styles': resolvePath('src/assets/styles')
      }
    },
    build: {
      target: 'es2015',
      outDir: 'dist',
      chunkSizeWarningLimit: 2000,
      minify: 'terser',
      terserOptions: {
        compress: {
          // 生产环境去除 console
          drop_console: true,
          // 生产环境去除 debugger
          drop_debugger: true
        }
      },
      dynamicImportVarsOptions: {
        warnOnError: true,
        exclude: [],
        include: ['src/views/**/*.vue']
      }
    },
    plugins: [
      vue(),
      tailwindcss(),
      usedIcons,
      // 自动按需导入 API
      AutoImport({
        imports: ['vue', 'vue-router', 'pinia', '@vueuse/core'],
        dts: 'src/types/import/auto-imports.d.ts',
        resolvers: [ElementPlusResolver()],
        eslintrc: {
          enabled: true,
          filepath: './.auto-import.json',
          globalsPropValue: true
        }
      }),
      // 自动按需导入组件
      Components({
        dts: 'src/types/import/components.d.ts',
        resolvers: [ElementPlusResolver()]
      }),
      // 按需定制主题配置
      ElementPlus({
        useSource: true
      }),
      // 压缩
      viteCompression({
        verbose: false, // 是否在控制台输出压缩结果
        disable: false, // 是否禁用
        algorithm: 'gzip', // 压缩算法
        ext: '.gz', // 压缩后的文件名后缀
        threshold: 10240, // 只有大小大于该值的资源会被处理 10240B = 10KB
        deleteOriginFile: false // 压缩后是否删除原文件
      }),
      vueDevTools(),
      // 生产构建产出 version.json，供未刷新页面的旧标签页检测新版本发布
      {
        name: 'art-emit-version-manifest',
        apply: 'build',
        generateBundle() {
          this.emitFile({
            type: 'asset',
            fileName: 'version.json',
            source: JSON.stringify({
              version: VITE_VERSION,
              buildId
            })
          })
        }
      }
      // 打包分析
      // visualizer({
      //   open: true,
      //   gzipSize: true,
      //   brotliSize: true,
      //   filename: 'dist/stats.html' // 分析图生成的文件名及路径
      // }),
    ],
    // 依赖预构建：避免运行时重复请求与转换，提升首次加载速度
    optimizeDeps: {
      include: [
        'element-plus/es',
        'element-plus/es/components/*/style/css',
        'element-plus/es/components/*/style/index'
      ]
    },
    css: {
      preprocessorOptions: {
        // sass variable and mixin
        scss: {
          additionalData: `
            @use "@styles/core/el-light.scss" as *; 
            @use "@styles/core/mixin.scss" as *;
          `
        }
      },
      postcss: {
        plugins: [
          pxToRem,
          {
            postcssPlugin: 'internal:charset-removal',
            AtRule: {
              charset: (atRule) => {
                if (atRule.name === 'charset') {
                  atRule.remove()
                }
              }
            }
          }
        ]
      }
    }
  })
}

function resolvePath(paths: string) {
  return path.resolve(__dirname, paths)
}
