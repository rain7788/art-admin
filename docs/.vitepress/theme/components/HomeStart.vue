<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import type { HomeLocaleContent } from '../data/homeContent'

defineProps<{ content: HomeLocaleContent['start'] }>()

const copied = ref(-1)
let timer: ReturnType<typeof setTimeout> | undefined

const copy = async (command: string, index: number) => {
  try {
    await navigator.clipboard.writeText(command)
  } catch {
    return
  }
  copied.value = index
  clearTimeout(timer)
  timer = setTimeout(() => (copied.value = -1), 2000)
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <section class="lp-section start">
    <header>
      <h2>{{ content.title }}</h2>
      <p class="lp-lead">{{ content.lead }}</p>
    </header>
    <ol>
      <li v-for="(step, i) in content.steps" :key="step.title">
        <div>
          <h3>{{ i + 1 }}. {{ step.title }}</h3>
          <p>{{ step.note }}</p>
        </div>
        <div class="command">
          <pre><code>{{ step.command }}</code></pre>
          <button type="button" class="lp-chip" @click="copy(step.command, i)">
            {{ copied === i ? content.copied : content.copy }}
          </button>
        </div>
      </li>
    </ol>
    <a class="lp-link" :href="content.link.link">{{ content.link.text }}</a>

    <dl>
      <div v-for="group in content.stack" :key="group.name">
        <dt>{{ group.name }}</dt>
        <dd v-for="item in group.items" :key="item">{{ item }}</dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.start ol {
  margin: 3.5rem 0 2rem;
  border-top: 1px solid var(--lp-line-strong);
}

.start li {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
  gap: 1rem 3rem;
  padding: 2rem 0;
  border-bottom: 1px solid var(--lp-line);
}

.start h3 {
  font-size: 1.375rem;
  font-weight: 600;
  line-height: 1.4;
  color: var(--lp-text-1);
}

.start li p {
  margin: 0.5rem 0 0;
  font-size: 1rem;
  line-height: 1.7;
  color: var(--lp-text-2);
}

.command {
  display: flex;
  gap: 1rem;
  align-items: flex-start;
  min-width: 0;
  padding: 1rem 1rem 1rem 1.25rem;
  background: var(--lp-code);
  border: 1px solid var(--lp-line);
  border-radius: 0.5rem;
}

.command pre {
  flex: 1;
  min-width: 0;
  margin: 0;
}

.command code {
  font-family: var(--vp-font-family-mono);
  font-size: 0.875rem;
  line-height: 1.8;
  color: var(--lp-text-1);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.start dl {
  display: grid;
  gap: 0.75rem;
  margin: 5rem 0 0;
}

.start dl > div {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem 1.75rem;
  align-items: baseline;
}

.start dt {
  flex: 0 0 5rem;
  font-size: 1rem;
  color: var(--lp-text-3);
}

.start dd {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 500;
  line-height: 1.7;
  color: var(--lp-text-1);
}

@media (max-width: 860px) {
  .start li {
    grid-template-columns: minmax(0, 1fr);
  }

  .command {
    flex-direction: column-reverse;
    align-items: stretch;
    padding: 0.75rem 1rem 1rem;
  }

  .command pre {
    overflow-x: auto;
  }

  .command code {
    font-size: 0.8125rem;
    white-space: pre;
  }

  .command button {
    align-self: flex-end;
  }

  .start dt {
    flex-basis: 100%;
  }
}
</style>
