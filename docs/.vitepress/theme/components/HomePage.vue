<script setup lang="ts">
import { computed } from 'vue'
import { homeContent, type LocaleKey } from '../data/homeContent'
import HomeHero from './HomeHero.vue'
import HomeRules from './HomeRules.vue'
import HomeLayers from './HomeLayers.vue'
import HomeInfra from './HomeInfra.vue'
import HomeChoices from './HomeChoices.vue'
import HomeStart from './HomeStart.vue'
import HomeFinal from './HomeFinal.vue'
import { useSmoothWheel } from '../composables/useSmoothWheel'

const props = defineProps<{ locale: LocaleKey }>()
const content = computed(() => homeContent[props.locale])

useSmoothWheel()
</script>

<template>
  <div class="lp" :class="`lp-${locale}`">
    <HomeHero :content="content" />
    <HomeRules :content="content.rules" />
    <HomeLayers :content="content.layers" />
    <HomeInfra :content="content.infra" />
    <HomeChoices :content="content.choices" />
    <HomeStart :content="content.start" />
    <HomeFinal :content="content" />
  </div>
</template>
