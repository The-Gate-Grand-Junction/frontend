<script setup>
import { computed } from 'vue';
const props = defineProps({ section: { type: Object, default: null } });
const features = computed(() => props.section?.items || []);
</script>

<template>
  <section v-if="section?.heading || features.length" class="reveal py-14 px-6 bg-[var(--color-bg)]">
    <div v-if="section?.heading" class="max-w-5xl mx-auto text-center">
      <span class="section-rule mx-auto" aria-hidden="true"></span>
      <h2 class="section-heading mb-10">{{ section.heading }}</h2>
    </div>
    <!-- Flex rather than grid: an uneven last row (5 cards in rows of 3) stays centred -->
    <ul v-if="features.length" class="feature-grid reveal-stagger max-w-5xl mx-auto">
      <li v-for="(feature, i) in features" :key="i" class="feature-card">
        <!-- Decorative: the title beside it says what the card is about -->
        <div v-if="feature.icon?.svg" class="feature-card__icon" aria-hidden="true" v-html="feature.icon.svg"></div>
        <h3 class="feature-card__title">{{ feature.title }}</h3>
        <p v-if="feature.description" class="feature-card__text">{{ feature.description }}</p>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.feature-grid {
  list-style: none;
  margin: 0 auto;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1.5rem;
}

.feature-card {
  flex: 1 1 18rem;
  max-width: calc((100% - 3rem) / 3);
  padding: 1.75rem;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-top: 3px solid var(--color-primary);
}

.feature-card__icon :deep(svg) {
  width: 2.25rem;
  height: 2.25rem;
  margin-bottom: 1rem;
  color: var(--color-primary);
}

.feature-card__title {
  margin: 0 0 0.625rem;
  font-size: 1.75rem;
  font-weight: 400;
  line-height: 1.05;
  letter-spacing: 0.02em;
  color: var(--color-text);
}

.feature-card__text {
  margin: 0;
  line-height: 1.6;
  color: var(--color-text-secondary);
}

@media (max-width: 900px) {
  .feature-card { max-width: calc((100% - 1.5rem) / 2); }
}

@media (max-width: 600px) {
  .feature-card { max-width: 100%; }
}
</style>
