/**
 * 离线图标加载器
 *
 * 图标数据全部来自本站，不请求 Iconify 的在线接口，内网环境可用：
 * - 代码中写到的 `ri:` 图标在构建时挑出，随首包加载（见 vite.config.ts 的 usedIcons）
 * - 其余图标（如后台自选的菜单图标）首次用到时再加载完整图标集
 *
 * 使用方式：<ArtSvgIcon icon="ri:home-line" />，仅支持 Remix Icon（`ri:` 前缀）
 *
 * @module utils/ui/iconify-loader
 * @author Art Admin Team
 */

import { addCollection, setCustomIconsLoader } from '@iconify/vue'
import usedIcons from 'virtual:used-icons'

addCollection(usedIcons)

setCustomIconsLoader(async () => (await import('@iconify-json/ri/icons.json')).default, 'ri')
