/// <reference types="vite/client" />

declare module 'nprogress'

// 构建时从 src 中挑出的图标数据，见 vite.config.ts 的 usedIcons
declare module 'virtual:used-icons' {
  const icons: import('@iconify/vue').IconifyJSON
  export default icons
}

// 全局变量声明
declare const __APP_VERSION__: string // 版本号
declare const __APP_BUILD_ID__: string // 构建唯一标识（用于检测前端发版更新）
