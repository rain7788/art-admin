<!-- AGENTS.md 规则与真实代码的对应关系：选中一条规则，右侧高亮落点 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { ROUTER_CODE, SERVICE_CODE, type HomeLocaleContent } from '../data/homeContent'
import { highlightCSharp } from '../utils/highlight'

const props = defineProps<{ content: HomeLocaleContent['rules'] }>()

const FILES = [
  { id: 'router', name: 'SysRoleRouter.cs', lines: highlightCSharp(ROUTER_CODE) },
  { id: 'service', name: 'SysRoleService.cs', lines: highlightCSharp(SERVICE_CODE) },
] as const

const active = ref(0)
const rule = computed(() => props.content.items[active.value])
const isHit = (file: string, line: number) => rule.value.file === file && rule.value.lines.includes(line)
</script>

<template>
  <section class="lp-section rules">
    <header>
      <h2>{{ content.title }}</h2>
      <p class="lp-lead">{{ content.lead }}</p>
    </header>
    <div class="rules-text">
      <ol>
        <li v-for="(item, i) in content.items" :key="item.text">
          <button
            type="button"
            :aria-pressed="i === active"
            @click="active = i"
            @focus="active = i"
            @pointerenter="active = i"
          >
            {{ item.text }}
          </button>
        </li>
      </ol>
      <p class="rules-source">
        {{ content.source }}
        <a class="lp-link" :href="content.link.link">{{ content.link.text }}</a>
      </p>
    </div>

    <div class="code">
      <figure v-for="file in FILES" :key="file.id" :class="{ 'is-quiet': rule.file !== file.id }">
        <figcaption>{{ file.name }}</figcaption>
        <pre><code><span
          v-for="(line, i) in file.lines"
          :key="i"
          class="line"
          :class="{ 'is-hit': isHit(file.id, i + 1) }"
          v-html="line"
        /></code></pre>
      </figure>
    </div>
  </section>
</template>

<style scoped>
.rules {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 8fr);
  gap: clamp(2rem, 4vw, 5rem);
  align-items: start;
}

.rules header {
  grid-column: 1 / -1;
}

.rules ol {
  margin: 0;
  border-top: 1px solid var(--lp-line);
}

.rules li {
  border-bottom: 1px solid var(--lp-line);
}

.rules button {
  position: relative;
  width: 100%;
  padding: 1rem 0;
  font-size: 1.0625rem;
  line-height: 1.6;
  color: var(--lp-text-3);
  text-align: left;
  text-wrap: balance;
  transition: color 0.25s ease;
}

/* 指向右侧代码的引线 */
.rules button::after {
  position: absolute;
  bottom: -1px;
  left: 0;
  width: 100%;
  height: 1px;
  content: '';
  background: linear-gradient(90deg, transparent, var(--lp-accent));
  transform: scaleX(0);
  transform-origin: 0 50%;
  transition: transform 0.45s cubic-bezier(0.16, 1, 0.3, 1);
}

.rules button[aria-pressed='true'] {
  color: var(--lp-text-1);
}

.rules button[aria-pressed='true']::after {
  transform: scaleX(1);
}

.rules-source {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.5rem;
  margin-top: 1.5rem;
  font-size: 0.9375rem;
  color: var(--lp-text-3);
}

.code {
  overflow: hidden;
  background: var(--lp-code);
  border: 1px solid var(--lp-line);
  border-radius: 0.5rem;
}

.code figure {
  margin: 0;
  transition: opacity 0.35s ease;
}

.code figure + figure {
  border-top: 1px solid var(--lp-line);
}

.code figure.is-quiet {
  opacity: 0.42;
}

.code figcaption {
  padding: 0.875rem 1.5rem 0;
  font-family: var(--vp-font-family-mono);
  font-size: 0.8125rem;
  color: var(--lp-text-3);
}

.code pre {
  margin: 0;
  padding: 0.625rem 0 1rem;
  overflow-x: auto;
}

.code code {
  display: block;
  width: max-content;
  min-width: 100%;
  font-family: var(--vp-font-family-mono);
  font-size: 0.8125rem;
  line-height: 1.72;
  color: var(--lp-text-2);
}

.line {
  display: block;
  padding: 0 1.5rem;
  white-space: pre;
  transition: background-color 0.35s ease;
}

.line.is-hit {
  background: var(--lp-tint);
  box-shadow: inset 2px 0 var(--lp-accent);
}

@media (max-width: 960px) {
  .rules {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
