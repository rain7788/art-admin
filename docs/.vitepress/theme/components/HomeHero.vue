<!-- 首屏：标题与真实后台界面。滚动时界面从星空深处放平，深浅色跟随站点主题 -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import type { HomeLocaleContent } from '../data/homeContent'
import HomeActions from './HomeActions.vue'

const props = defineProps<{ content: HomeLocaleContent }>()
const emit = defineEmits<{ boost: [active: boolean] }>()

const stageRef = ref<HTMLElement>()
const windowRef = ref<HTMLElement>()
const screens = computed(() => props.content.stage.screens)
const active = ref(screens.value[0].id)
/** 看过的界面保留在页面里，切回时不再闪烁 */
const loaded = reactive(new Set<string>([active.value]))
/** 界面顶部到达窗口此高度时完全放平，正好位于导航栏下方 */
const FLAT_TOP = 80
let progress = 0
let raf = 0

const select = (id: typeof active.value) => {
  loaded.add(id)
  active.value = id
}

const apply = () => {
  const eased = progress * progress * (3 - 2 * progress)
  windowRef.value?.style.setProperty('--p', eased.toFixed(4))
}

const target = () => {
  if (!stageRef.value) return 1
  const distance = stageRef.value.getBoundingClientRect().top + scrollY - FLAT_TOP
  return Math.min(1, scrollY / Math.max(1, distance))
}

const step = () => {
  const next = target()
  progress += (next - progress) * 0.16
  if (Math.abs(next - progress) < 0.0008) progress = next
  apply()
  raf = progress === next ? 0 : requestAnimationFrame(step)
}
const onScroll = () => {
  if (!raf) raf = requestAnimationFrame(step)
}

onMounted(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  progress = target()
  apply()
  addEventListener('scroll', onScroll, { passive: true })
  addEventListener('resize', onScroll)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  removeEventListener('scroll', onScroll)
  removeEventListener('resize', onScroll)
})
</script>

<template>
  <section class="hero" data-sky>
    <div class="hero-copy">
      <h1>
        <span>{{ content.hero.title[0] }}</span>
        <span>{{ content.hero.title[1] }}</span>
      </h1>
      <p class="hero-lead">{{ content.hero.lead }}</p>
      <HomeActions :content="content.hero" @boost="emit('boost', $event)" />
    </div>

    <div ref="stageRef" class="stage">
      <div ref="windowRef" class="window">
        <div class="screens">
          <div
            v-for="screen in screens"
            v-show="screen.id === active"
            :id="`screen-${screen.id}`"
            :key="screen.id"
            class="screen"
            role="tabpanel"
          >
            <template v-if="loaded.has(screen.id)">
              <picture v-for="theme in ['dark', 'light']" :key="theme" :class="`is-${theme}`">
                <source media="(max-width: 640px)" :srcset="`/images/home/${screen.id}-${theme}-m.webp`" />
                <img
                  :src="`/images/home/${screen.id}-${theme}.webp`"
                  :alt="screen.alt"
                  :loading="theme === 'dark' ? 'eager' : 'lazy'"
                  width="2400"
                  height="1500"
                />
              </picture>
            </template>
          </div>
        </div>

        <div class="tabs" role="tablist">
          <button
            v-for="screen in screens"
            :key="screen.id"
            type="button"
            role="tab"
            :aria-selected="screen.id === active"
            :aria-controls="`screen-${screen.id}`"
            @pointerenter="loaded.add(screen.id)"
            @click="select(screen.id)"
          >
            <strong>{{ screen.name }}</strong>
            <span>{{ screen.text }}</span>
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero {
  --stage-width: min(
    var(--lp-width),
    calc(100vw - 2 * var(--lp-gutter)),
    calc((100svh - 80px - 7.5rem) * 1.6)
  );

  position: relative;
  z-index: 1;
  padding: clamp(2.5rem, 7.5vh, 6.5rem) var(--lp-gutter) 7rem;
}

.hero-copy {
  text-align: center;
  animation: arrive 1.3s cubic-bezier(0.16, 1, 0.3, 1) both;
}

.hero h1 {
  font-size: clamp(2.375rem, 6.3vw, 9rem);
  font-weight: 600;
  line-height: 1.12;
  letter-spacing: -0.035em;
  color: var(--lp-text-1);
}

.lp-en .hero h1 {
  font-size: clamp(2.125rem, 5.8vw, 8.25rem);
  line-height: 1.04;
}

.hero h1 span {
  display: block;
}

.hero-lead {
  max-width: 39rem;
  margin: 1.5rem auto 2rem;
  font-size: 1.1875rem;
  line-height: 1.75;
  color: var(--lp-text-2);
  text-wrap: balance;
}

/* 界面连同下方标签刚好放进一屏 */
.stage {
  width: var(--stage-width);
  margin: clamp(2.25rem, 5vh, 4rem) auto 0;
  perspective: 1700px;
  perspective-origin: 50% -10%;
  animation: rise-in 1.6s 0.15s cubic-bezier(0.16, 1, 0.3, 1) both;
}

.window {
  --p: 0;
  overflow: hidden;
  background: var(--lp-ground);
  border: 1px solid var(--lp-window-line);
  border-radius: 0.75rem;
  box-shadow: var(--lp-window-shadow);
  transform: rotateX(calc((1 - var(--p)) * 44deg)) scale(calc(0.9 + var(--p) * 0.1));
  transform-origin: 50% 0;
}

.screens {
  position: relative;
  aspect-ratio: 1.6;
}

.screen,
.screen picture {
  position: absolute;
  inset: 0;
}

.screen img {
  width: 100%;
  max-width: none;
  height: 100%;
  object-fit: cover;
  object-position: top;
}

.is-dark,
.dark .is-light {
  display: none;
}

.dark .is-dark {
  display: block;
}

.tabs {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  border-top: 1px solid var(--lp-line-strong);
}

.tabs button {
  display: flex;
  flex-direction: column;
  padding: 1rem 1.25rem 1.125rem;
  text-align: left;
  box-shadow: inset 1px 0 var(--lp-line);
  transition: background-color 0.25s ease;
}

.tabs strong {
  display: block;
  font-size: 1.125rem;
  font-weight: 600;
  line-height: 1.5;
  color: var(--lp-text-2);
  transition: color 0.25s ease;
}

.tabs span {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.9375rem;
  line-height: 1.6;
  color: var(--lp-text-3);
  text-wrap: balance;
}

.tabs button:hover strong,
.tabs [aria-selected='true'] strong {
  color: var(--lp-text-1);
}

.tabs [aria-selected='true'] {
  background: var(--lp-tint);
}

@keyframes arrive {
  from {
    opacity: 0;
    transform: scale(0.88);
  }
}

@keyframes rise-in {
  from {
    opacity: 0;
    transform: translateY(5rem);
  }
}

@media (max-width: 860px) {
  .tabs {
    grid-template-columns: repeat(2, 1fr);
  }

  .tabs button {
    border-bottom: 1px solid var(--lp-line);
  }
}

@media (max-width: 640px) {
  .hero {
    padding-top: 2.5rem;
    padding-bottom: 4rem;
  }

  .hero-lead {
    font-size: 1.0625rem;
  }

  .screens {
    aspect-ratio: 0.82;
  }

  .tabs button {
    padding: 0.75rem 0.875rem;
  }

  .tabs span {
    font-size: 0.875rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-copy,
  .stage {
    animation: none;
  }

  .window {
    --p: 1;
  }
}
</style>
