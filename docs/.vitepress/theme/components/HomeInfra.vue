<script setup lang="ts">
import type { HomeLocaleContent } from '../data/homeContent'
import DemoLock from './DemoLock.vue'
import DemoDelay from './DemoDelay.vue'
import DemoQueue from './DemoQueue.vue'
import DemoId from './DemoId.vue'
import DemoTask from './DemoTask.vue'
import DemoLog from './DemoLog.vue'

defineProps<{ content: HomeLocaleContent['infra'] }>()

const LARGE = [
  { key: 'lock', demo: DemoLock },
  { key: 'delay', demo: DemoDelay },
] as const
const SMALL = [
  { key: 'queue', demo: DemoQueue },
  { key: 'id', demo: DemoId },
  { key: 'task', demo: DemoTask },
  { key: 'log', demo: DemoLog },
] as const
</script>

<template>
  <section class="lp-section infra">
    <header>
      <h2>{{ content.title }}</h2>
      <p class="lp-lead">{{ content.lead }}</p>
    </header>

    <div class="large">
      <article v-for="{ key, demo } in LARGE" :key="key">
        <h3>
          <a :href="content[key].link">{{ content[key].title }}</a>
        </h3>
        <p>{{ content[key].text }}</p>
        <component :is="demo" :content="content[key] as never" />
      </article>
    </div>
    <div class="small">
      <article v-for="{ key, demo } in SMALL" :key="key">
        <h3>
          <a :href="content[key].link">{{ content[key].title }}</a>
        </h3>
        <p>{{ content[key].text }}</p>
        <component :is="demo" :content="content[key] as never" />
      </article>
    </div>

    <h3 class="more-title">{{ content.moreTitle }}</h3>
    <ul class="more">
      <li v-for="item in content.more" :key="item.name">
        <a :href="item.link">
          <strong>{{ item.name }}</strong>
          <span>{{ item.text }}</span>
        </a>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.large,
.small {
  display: grid;
  border-top: 1px solid var(--lp-line-strong);
}

.large {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin-top: 4rem;
}

.small {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

article {
  display: flex;
  flex-direction: column;
  padding: 2.25rem 2rem 2.5rem;
  border-left: 1px solid var(--lp-line);
}

.large article {
  padding: 2.5rem 3rem 3rem;
}

article:first-child {
  padding-left: 0 !important;
  border-left: 0;
}

article:last-child {
  padding-right: 0 !important;
}

article > h3 {
  font-size: 1.25rem;
  font-weight: 600;
  line-height: 1.4;
  color: var(--lp-text-1);
}

.large article > h3 {
  font-size: clamp(1.375rem, 1.5vw, 1.75rem);
  letter-spacing: -0.02em;
}

article > h3 a {
  transition: color 0.2s ease;
}

article > h3 a:hover {
  color: var(--lp-accent);
}

article > p {
  flex: 1;
  max-width: 34rem;
  margin: 0.5rem 0 1.75rem;
  font-size: 1rem;
  line-height: 1.7;
  color: var(--lp-text-2);
}

.small article > p {
  font-size: 0.9375rem;
}

.more-title {
  padding-top: 3.5rem;
  margin-bottom: 1.25rem;
  font-size: 1.25rem;
  font-weight: 600;
  line-height: 1.4;
  color: var(--lp-text-1);
  border-top: 1px solid var(--lp-line-strong);
}

.more {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  column-gap: 3rem;
}

.more a {
  display: block;
  padding: 1.125rem 0;
  line-height: 1.6;
  border-bottom: 1px solid var(--lp-line);
  transition: border-color 0.2s ease;
}

.more a:hover {
  border-color: var(--lp-accent);
}

.more strong {
  display: block;
  font-size: 1.0625rem;
  font-weight: 600;
  color: var(--lp-text-1);
}

.more span {
  font-size: 0.9375rem;
  color: var(--lp-text-3);
}

@media (max-width: 1100px) {
  .small {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .small article:nth-child(odd) {
    padding-left: 0;
    border-left: 0;
  }

  .small article:nth-child(even) {
    padding-right: 0;
  }

  .small article:nth-child(n + 3) {
    border-top: 1px solid var(--lp-line);
  }

  .more {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .large {
    grid-template-columns: minmax(0, 1fr);
    margin-top: 2.5rem;
  }

  .large article {
    padding: 2rem 0 2.5rem !important;
    border-left: 0;
  }

  .large article + article {
    border-top: 1px solid var(--lp-line);
  }
}

@media (max-width: 640px) {
  .small,
  .more {
    grid-template-columns: minmax(0, 1fr);
  }

  .small article {
    padding: 2rem 0 !important;
    border-left: 0;
  }

  .small article + article {
    border-top: 1px solid var(--lp-line);
  }
}
</style>
