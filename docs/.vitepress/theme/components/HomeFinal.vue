<!-- 收尾：星星从文字四周散开，悬停主按钮时加速向前 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import type { HomeLocaleContent } from '../data/homeContent'
import type { SkyScene } from '../utils/starfield'
import HomeActions from './HomeActions.vue'
import HomeSky from './HomeSky.vue'

defineProps<{ content: HomeLocaleContent }>()

const boost = ref(false)
const scene = computed<SkyScene>(() => ({ speed: boost.value ? 5 : 0.6, origin: [0.5, 0.36], fadeTop: 220 }))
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
  height: min(100svh, 68rem);
  min-height: 42rem;
  margin-top: clamp(4.5rem, 9vw, 9.5rem);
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
  font-size: clamp(3.25rem, 9vw, 10.5rem);
  font-weight: 600;
  line-height: 1.08;
  letter-spacing: -0.045em;
  color: var(--lp-text-1);
}

.final p {
  margin: 1.25rem 0 2.25rem;
  font-size: 1.25rem;
  line-height: 1.7;
  color: var(--lp-text-2);
}
</style>
