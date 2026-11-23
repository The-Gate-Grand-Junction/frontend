<script setup>
import { computed } from 'vue';
import { sanityImage, imageAlt } from '@/composables/useSanityImage';
const props = defineProps({ section: { type: Object, default: null } });
const members = computed(() => (props.section?.members || []).filter((m) => m?.name));

const initials = (name) => name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
const firstName = (name) => name.split(/\s+/)[0];
// Bios written in their own words run several paragraphs: then each person
// gets a full-width row (photo beside the words) instead of a narrow card
const profiles = computed(() => members.value.some((m) => m.bio));
const paragraphs = (text) => text.split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean);
</script>

<template>
  <section v-if="members.length" class="reveal py-14 px-6 bg-[var(--color-bg)]">
    <div class="max-w-5xl mx-auto">
      <div v-if="section?.heading || section?.intro" class="text-center max-w-2xl mx-auto mb-10">
        <template v-if="section?.heading">
          <span class="section-rule mx-auto" aria-hidden="true"></span>
          <h2 class="section-heading">{{ section.heading }}</h2>
        </template>
        <p v-if="section?.intro" class="text-[var(--color-text-secondary)] leading-relaxed">{{ section.intro }}</p>
      </div>
      <!-- Flex, centred: two people (or five) sit in the middle, not stranded on the left -->
      <ul class="team reveal-stagger" :class="{ 'team--profiles': profiles }" role="list">
        <li v-for="(m, i) in members" :key="m._key || i" class="team__member">
          <!-- The name is printed below, so a photo without its own description is decorative -->
          <img
            v-if="m.photo?.asset"
            :src="sanityImage(m.photo).width(480).height(480).fit('crop').auto('format').url()"
            :alt="imageAlt(m.photo)"
            width="240"
            height="240"
            loading="lazy"
            decoding="async"
            class="team__photo"
          />
          <!-- Until a photo arrives: gold initials on charcoal -->
          <div v-else aria-hidden="true" class="team__photo team__photo--initials">{{ initials(m.name) }}</div>
          <div class="team__text">
            <h3 class="team__name">{{ m.name }}</h3>
            <p v-if="m.role" class="team__role">{{ m.role }}</p>
            <div v-if="m.bio" class="team__bio">
              <p v-for="(para, j) in paragraphs(m.bio)" :key="j">{{ para }}</p>
            </div>
            <a v-if="m.email" :href="`mailto:${m.email}`" class="focus-ring team__email">Email {{ firstName(m.name) }}</a>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.team {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 2.5rem;
}

.team__member {
  flex: 0 1 18rem;
  text-align: center;
}

.team__photo {
  display: block;
  width: 15rem;
  height: 15rem;
  max-width: 100%;
  margin: 0 auto 1.25rem;
  object-fit: cover;
  border-bottom: 3px solid var(--color-primary);
}

.team__photo--initials {
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-bottom: 3px solid var(--color-primary);
  color: var(--color-primary);
  font-family: var(--font-heading);
  font-size: 4.5rem;
  letter-spacing: 0.04em;
}

.team__name {
  margin: 0;
  font-size: 1.875rem;
  font-weight: 400;
  line-height: 1.05;
  letter-spacing: 0.02em;
  color: var(--color-text);
}

.team__role {
  margin: 0.375rem 0 0;
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--color-primary-ink);
}

.team__bio {
  margin: 0.875rem 0 0;
  line-height: 1.7;
  text-align: left;
  color: var(--color-text-secondary);
}

.team__bio p { margin: 0 0 1rem; }
.team__bio p:last-child { margin-bottom: 0; }

/* Profiles: one person per row, photo beside the bio on wider screens */
.team--profiles {
  flex-direction: column;
  align-items: stretch;
  gap: 3.5rem;
  max-width: 54rem;
  margin: 0 auto;
}

.team--profiles .team__member { flex: none; }

@media (min-width: 720px) {
  .team--profiles .team__member {
    display: grid;
    grid-template-columns: 15rem 1fr;
    column-gap: 2.75rem;
    align-items: start;
    text-align: left;
  }
  .team--profiles .team__photo { margin: 0; }
}

.team__email {
  display: inline-block;
  margin-top: 0.75rem;
  font-weight: 600;
  color: var(--color-primary-ink);
  text-decoration: underline;
}
</style>
