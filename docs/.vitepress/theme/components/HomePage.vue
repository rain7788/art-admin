<script setup lang="ts">
import { computed, ref } from 'vue'
import { useData } from 'vitepress'
import { homeContent, type LocaleKey } from '../data/homeContent'
import HomeSky from './HomeSky.vue'
import HomeHero from './HomeHero.vue'
import HomeRules from './HomeRules.vue'
import HomeLayers from './HomeLayers.vue'
import HomeInfra from './HomeInfra.vue'
import HomeChoices from './HomeChoices.vue'
import HomeStart from './HomeStart.vue'
import HomeActions from './HomeActions.vue'

const props = defineProps<{ locale: LocaleKey }>()
const { isDark } = useData()
const content = computed(() => homeContent[props.locale])

/** 悬停主按钮时星空加速 */
const boost = ref(false)
</script>

<template>
  <div class="lp" :class="`lp-${locale}`">
    <HomeSky :key="String(isDark)" :day="!isDark" :boost="boost" />
    <HomeHero :content="content" @boost="boost = $event" />
    <div class="lp-ground">
      <HomeRules :content="content.rules" />
      <HomeLayers :content="content.layers" />
      <HomeInfra :content="content.infra" />
      <HomeChoices :content="content.choices" />
      <HomeStart :content="content.start" />
    </div>
    <section class="lp-final" data-sky>
      <h2>{{ content.final.title }}</h2>
      <p>{{ content.final.lead }}</p>
      <HomeActions :content="content.hero" @boost="boost = $event" />
    </section>
  </div>
</template>

<style scoped>
.lp-final {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 74vh;
  padding: 8rem var(--lp-gutter) 6rem;
  text-align: center;
}

.lp-final h2 {
  font-size: clamp(2.75rem, 6vw, 6.25rem);
  font-weight: 600;
  line-height: 1.1;
  letter-spacing: -0.03em;
  color: var(--lp-text-1);
}

.lp-final p {
  margin: 1.25rem 0 2.25rem;
  font-size: 1.1875rem;
  line-height: 1.7;
  color: var(--lp-text-2);
  text-wrap: balance;
}
</style>
