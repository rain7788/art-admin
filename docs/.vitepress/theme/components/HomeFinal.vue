<!-- 收尾：星星从文字四周散开，悬停主按钮时加速向前 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import type { HomeLocaleContent } from '../data/homeContent'
import type { SkyScene } from '../utils/starfield'
import HomeActions from './HomeActions.vue'
import HomeSky from './HomeSky.vue'

defineProps<{ content: HomeLocaleContent }>()

const boost = ref(false)
const scene = computed<SkyScene>(() => ({ speed: boost.value ? 5 : 0.6, origin: [0.5, 0.5], fadeTop: 220 }))
</script>

<template>
  <section class="final">
    <HomeSky :scene="scene" />
    <div class="final-copy">
      <h2>{{ content.final.title }}</h2>
      <p>{{ content.final.lead }}</p>
      <HomeActions :content="content.hero" @boost="boost = $event" />
    </div>
  </section>
</template>

<style scoped>
.final {
  position: relative;
  display: grid;
  align-items: center;
  height: min(82svh, 50rem);
  min-height: 34rem;
  margin-top: clamp(4.5rem, 7.5vw, 8.5rem);
}

.final-copy {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 var(--lp-gutter);
  text-align: center;
}

.final h2 {
  font-size: clamp(2.75rem, 5vw, 6rem);
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.04em;
  color: var(--lp-text-1);
}

.final p {
  margin: 1rem 0 2rem;
  font-size: 1.1875rem;
  line-height: 1.7;
  color: var(--lp-text-2);
}
</style>
