<script setup lang="ts">
import type { HomeLocaleContent } from '../data/homeContent'

defineProps<{ content: HomeLocaleContent['choices'] }>()
</script>

<template>
  <section class="lp-section choices">
    <h2>{{ content.title }}</h2>
    <dl>
      <div v-for="item in content.items" :key="item.title">
        <dt>{{ item.title }}</dt>
        <dd>{{ item.text }}</dd>
      </div>
    </dl>
    <a class="lp-link" :href="content.link.link">{{ content.link.text }}</a>
  </section>
</template>

<style scoped>
.choices dl {
  margin: 3rem 0 2rem;
  border-top: 1px solid var(--lp-line-strong);
}

.choices dl > div {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 1rem 3rem;
  align-items: baseline;
  padding: 2.25rem 0;
  border-bottom: 1px solid var(--lp-line);
}

.choices dt {
  font-size: clamp(1.375rem, 1.6vw, 1.875rem);
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.025em;
  color: var(--lp-text-1);
  text-wrap: balance;
}

.choices dd {
  margin: 0;
  font-size: 1.0625rem;
  line-height: 1.75;
  color: var(--lp-text-2);
}

@media (max-width: 860px) {
  .choices dl > div {
    grid-template-columns: minmax(0, 1fr);
    padding: 1.75rem 0;
  }
}
</style>
