<!-- 首屏：缓缓向前的星空，标题落在安静的一侧，真实后台界面从星空里升上来 -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import type { HomeLocaleContent } from '../data/homeContent'
import type { SkyScene } from '../utils/starfield'
import HomeActions from './HomeActions.vue'
import HomeSky from './HomeSky.vue'

const props = defineProps<{ content: HomeLocaleContent }>()

const screens = computed(() => props.content.stage.screens)
const active = ref(screens.value[0].id)
/** 看过的界面保留在页面里，切回时不再闪烁 */
const loaded = reactive(new Set<string>([active.value]))
/** 悬停主按钮时星空加速 */
const boost = ref(false)
/** 窄屏上文字占满整行，整片星空都安静一些 */
const narrow = ref(false)
onMounted(() => {
  const query = matchMedia('(max-width: 640px)')
  const sync = () => (narrow.value = query.matches)
  sync()
  query.addEventListener('change', sync)
  onBeforeUnmount(() => query.removeEventListener('change', sync))
})

const scene = computed<SkyScene>(() => ({
  speed: boost.value ? 3 : 0.5,
  origin: narrow.value ? [0.5, 0.6] : [0.7, 0.44],
  quiet: narrow.value ? [2, -0.8] : [0.52, 0.1],
  fade: 220,
}))

const select = (id: typeof active.value) => {
  loaded.add(id)
  active.value = id
}
</script>

<template>
  <section class="hero">
    <div class="wall">
      <HomeSky :scene="scene" />
    </div>
    <div class="hero-copy">
      <h1>
        <span>{{ content.hero.title[0] }}</span>
        <span>{{ content.hero.title[1] }}</span>
      </h1>
      <p class="hero-lead">{{ content.hero.lead }}</p>
      <HomeActions :content="content.hero" @boost="boost = $event" />
    </div>

    <div class="stage">
      <div class="window">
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
  --wall: clamp(44rem, 100svh, 80rem);

  position: relative;
}

/* 延伸到导航栏下方，铺满第一屏 */
.wall {
  position: absolute;
  top: calc(var(--vp-nav-height) * -1);
  right: 0;
  left: 0;
  height: var(--wall);
}

.hero-copy {
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: center;
  height: calc(var(--wall) - var(--vp-nav-height) - 9rem);
  padding: 0 var(--lp-inset);
}

.hero h1 {
  font-size: clamp(2.5rem, 5vw, 6rem);
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.04em;
  color: var(--lp-text-1);
}

.lp-en .hero h1 {
  font-size: clamp(2.375rem, 4.5vw, 5.5rem);
  line-height: 1.06;
}

.hero h1 span {
  display: block;
}

.hero-lead {
  max-width: 34rem;
  margin: 1.5rem 0 2rem;
  font-size: 1.1875rem;
  line-height: 1.75;
  color: var(--lp-text-2);
}

.hero-copy :deep(.actions) {
  justify-content: flex-start;
}

.stage {
  position: relative;
  width: min(var(--lp-width), calc(100vw - 2 * var(--lp-gutter)));
  margin: 0 auto;
}

.window {
  overflow: hidden;
  background: var(--lp-ground);
  border: 1px solid var(--lp-window-line);
  border-radius: 0.875rem;
  box-shadow: var(--lp-window-shadow);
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
  border-top: 1px solid var(--lp-line);
}

.tabs button {
  position: relative;
  padding: 1.25rem 1.5rem 1.375rem;
  text-align: left;
}

/* 选中项：顶边亮起一段主色 */
.tabs button::before {
  position: absolute;
  top: -1px;
  right: 0;
  left: 0;
  height: 2px;
  content: '';
  background: var(--lp-accent);
  transform: scaleX(0);
  transform-origin: 0 50%;
  transition: transform 0.5s cubic-bezier(0.16, 1, 0.3, 1);
}

.tabs [aria-selected='true']::before {
  transform: none;
}

.tabs strong {
  display: block;
  font-size: 1.0625rem;
  font-weight: 600;
  line-height: 1.5;
  color: var(--lp-text-3);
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

/* 界面随滚动从星空里升起并放大到位 */
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .window {
      animation: window-rise linear both;
      animation-timeline: view();
      animation-range: entry 0% entry 62%;
    }
  }
}

@keyframes window-rise {
  from {
    transform: scale(0.88);
  }
}

@media (max-width: 860px) {
  .tabs {
    grid-template-columns: repeat(2, 1fr);
  }

  .tabs button:nth-child(-n + 2) {
    border-bottom: 1px solid var(--lp-line);
  }
}

@media (max-width: 640px) {
  .hero {
    --wall: clamp(40rem, 100svh, 56rem);
  }

  .hero-copy {
    justify-content: flex-start;
    height: calc(var(--wall) - var(--vp-nav-height) - 4rem);
    padding-top: 2rem;
  }

  .hero-lead {
    margin: 1.25rem 0 1.5rem;
    font-size: 1.0625rem;
  }

  .screens {
    aspect-ratio: 0.82;
  }

  .tabs button {
    padding: 0.875rem 1rem;
  }

  .tabs span {
    font-size: 0.875rem;
  }
}
</style>
