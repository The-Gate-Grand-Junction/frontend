<script setup>
import { computed } from 'vue';
import { sectionMap } from '@/composables/useSections';

const props = defineProps({ page: { type: Object, default: null } });

// Exactly one h1 per page, ahead of every section's h2: the opening section's
// heading when it can lead a page (a hero, or the donation form so it sits
// at the top of Give), otherwise the page title. Further down they use h2.
const OPENERS = new Set(['heroSection', 'donationSection']);
const sections = computed(() => (props.page?.sections || []).filter((s) => sectionMap[s._type]));
const opensWithHero = computed(() => OPENERS.has(sections.value[0]?._type));
</script>

<template>
  <header v-if="page?.title && !opensWithHero" class="page-title pt-16 pb-2 px-6 bg-[var(--color-bg)]">
    <div class="max-w-6xl mx-auto">
      <h1 class="text-4xl font-extrabold leading-tight text-[var(--color-text)]">{{ page.title }}</h1>
    </div>
  </header>
  <component
    :is="sectionMap[section._type]"
    v-for="(section, i) in sections"
    :key="section._key"
    :section="section"
    v-bind="OPENERS.has(section._type) ? { headingLevel: i === 0 ? 1 : 2 } : {}"
  />
</template>
