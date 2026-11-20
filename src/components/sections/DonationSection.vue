<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useId } from 'vue';
import { AlertCircle, CheckCircle2, Lock } from 'lucide-vue-next';

// Donations through Stripe Checkout on the organization's own account,
// one-time or monthly. Stripe takes the card; donation-webhook.ts sends the
// receipt and files the gift once it's paid.
const props = withDefaults(defineProps<{
  section: {
    eyebrow?: string;
    heading?: string;
    intro?: string;
    amounts?: number[];
    defaultAmount?: number;
    allowMonthly?: boolean;
    buttonLabel?: string;
    note?: string;
    thankYouMessage?: string;
    otherWaysHeading?: string;
    otherWays?: { _key?: string; title?: string; details?: string }[];
  } | null;
  /** 1 when this section opens the page (PageSections decides): the form then leads, no hero above it */
  headingLevel?: number;
}>(), { headingLevel: 2 });

const otherWays = computed(() => (props.section?.otherWays ?? []).filter((w) => w?.title || w?.details));

const ENDPOINT = '/api/donate';
const uid = `dn${useId()}`;

const amounts = computed(() => {
  const list = (props.section?.amounts ?? []).filter((n) => Number.isInteger(n) && n > 0);
  return list.length ? list : [25, 50, 100, 250];
});
const allowMonthly = computed(() => props.section?.allowMonthly !== false);

// The editor's pick when it's one of the buttons, else the second (a middling gift)
const startAt = amounts.value.find((n) => n === props.section?.defaultAmount) ?? amounts.value[1] ?? amounts.value[0] ?? 'other';
const choice = ref<number | 'other'>(startAt);
const other = ref('');
const monthly = ref(false);
const honeypot = ref('');
const token = ref('');
const limits = ref({ min: 5, max: 10_000 });
const status = ref<'idle' | 'submitting' | 'thanks' | 'error'>('idle');
const error = ref('');
const errorEl = ref<HTMLElement | null>(null);
const otherEl = ref<HTMLInputElement | null>(null);

const dollars = computed(() => (choice.value === 'other' ? Number(other.value.replace(/[$,\s]/g, '')) : choice.value));
const money = (n: number) => `$${n.toLocaleString('en-US')}`;
const buttonText = computed(() => {
  if (status.value === 'submitting') return 'Opening secure checkout…';
  if (props.section?.buttonLabel) return props.section.buttonLabel;
  const amount = Number.isInteger(dollars.value) && dollars.value > 0 ? ` ${money(dollars.value)}` : '';
  return monthly.value ? `Give${amount} monthly` : `Give${amount}`;
});

async function fetchToken() {
  try {
    const res = await fetch(ENDPOINT, { cache: 'no-store' });
    const data = res.ok ? await res.json() : {};
    token.value = data.token ?? '';
    if (data.min && data.max) limits.value = { min: data.min, max: data.max };
  } catch {
    token.value = '';
  }
}

onMounted(() => {
  // Back from Stripe after giving
  const url = new URL(window.location.href);
  if (url.searchParams.get('donation') === 'thanks') {
    status.value = 'thanks';
    url.searchParams.delete('donation');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    return;
  }
  fetchToken();
});

async function pickOther() {
  choice.value = 'other';
  await nextTick();
  otherEl.value?.focus();
}

async function onSubmit() {
  if (status.value === 'submitting') return;
  error.value = '';
  const n = dollars.value;
  if (!Number.isInteger(n) || n < limits.value.min || n > limits.value.max) {
    error.value = `Please enter a whole-dollar amount from ${money(limits.value.min)} to ${money(limits.value.max)}.`;
  } else {
    status.value = 'submitting';
    try {
      if (!token.value) await fetchToken();
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: n, monthly: monthly.value, pagePath: window.location.pathname, token: token.value, website: honeypot.value }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || 'Something went wrong. Please try again.');
      window.location.assign(data.url);
      return;
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      void fetchToken();
    }
  }
  status.value = 'error';
  await nextTick();
  errorEl.value?.focus();
}

</script>

<template>
  <!-- Opening the page it skips the scroll reveal, so the form is there at once -->
  <section class="px-6 bg-[var(--color-bg)]" :class="headingLevel === 1 ? 'give--opening' : 'reveal py-14'">
    <div class="give">
      <div class="give__lead">
        <p v-if="section?.eyebrow" class="give__eyebrow">{{ section.eyebrow }}</p>
        <span v-else class="section-rule" aria-hidden="true"></span>
        <component :is="headingLevel === 1 ? 'h1' : 'h2'" class="section-heading" :class="{ give__title: headingLevel === 1 }">{{ section?.heading || 'Support our work' }}</component>
        <p v-if="section?.intro" class="give__intro">{{ section.intro }}</p>
      </div>

      <div class="info-panel give__panel">
        <div v-if="status === 'thanks'" role="status" class="give__thanks">
          <CheckCircle2 :size="44" class="give__thanks-icon" aria-hidden="true" />
          <p class="give__thanks-title">Thank you!</p>
          <p class="give__thanks-text">{{ section?.thankYouMessage || 'Thank you for your gift! A receipt is on its way to your email.' }}</p>
          <!-- Bank (ACH) gifts are only receipted once Stripe says they cleared -->
          <p class="give__thanks-bank">Gave by bank transfer? Your receipt will arrive once it clears, usually within a few business days.</p>
        </div>

        <form v-else novalidate @submit.prevent="onSubmit">
          <div class="absolute -left-[9999px] w-px h-px overflow-hidden" aria-hidden="true">
            <label :for="`${uid}-website`">Do not fill this out</label>
            <input :id="`${uid}-website`" v-model="honeypot" type="text" name="website" tabindex="-1" autocomplete="off" />
          </div>

          <fieldset v-if="allowMonthly" class="give__group">
            <legend class="give__legend">How often</legend>
            <div class="give__options give__options--two">
              <label class="give__option"><input v-model="monthly" type="radio" name="frequency" :value="false" class="sr-only" />One-time</label>
              <label class="give__option"><input v-model="monthly" type="radio" name="frequency" :value="true" class="sr-only" />Monthly</label>
            </div>
          </fieldset>

          <fieldset class="give__group">
            <legend class="give__legend">Amount</legend>
            <div class="give__options">
              <label v-for="n in amounts" :key="n" class="give__option">
                <input v-model="choice" type="radio" name="amount" :value="n" class="sr-only" />{{ money(n) }}
              </label>
              <label class="give__option give__option--wide" @click="pickOther">
                <input v-model="choice" type="radio" name="amount" value="other" class="sr-only" />Other amount
              </label>
            </div>
          </fieldset>

          <div v-if="choice === 'other'" class="give__other">
            <label :for="`${uid}-other`" class="give__legend">Your amount (USD)</label>
            <div class="relative">
              <span class="give__dollar" aria-hidden="true">$</span>
              <input
                :id="`${uid}-other`"
                ref="otherEl"
                v-model="other"
                inputmode="numeric"
                autocomplete="off"
                :aria-invalid="Boolean(error)"
                :aria-describedby="error ? `${uid}-error` : undefined"
                class="give__input"
              />
            </div>
          </div>

          <p v-if="error" :id="`${uid}-error`" ref="errorEl" tabindex="-1" role="alert" class="give__error">
            <AlertCircle :size="18" class="shrink-0" aria-hidden="true" />{{ error }}
          </p>

          <button type="submit" :disabled="status === 'submitting'" class="give__submit">{{ buttonText }}</button>
          <p class="give__secure"><Lock :size="14" class="shrink-0" aria-hidden="true" /> Secure payment by Stripe. You'll get a receipt by email.</p>
          <p v-if="section?.note" class="give__note">{{ section.note }}</p>
        </form>
      </div>

      <div v-if="otherWays.length" class="give__other-ways">
        <h2 class="give__other-heading">{{ section?.otherWaysHeading || 'Other ways to give' }}</h2>
        <dl class="give__ways">
          <div v-for="(w, i) in otherWays" :key="w._key || i">
            <dt>{{ w.title }}</dt>
            <dd>{{ w.details }}</dd>
          </div>
        </dl>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Phones: heading, form, then other ways. Wide screens: words on the left,
   the form on the right, so it's in view without scrolling. */
.give {
  display: grid;
  grid-template-areas: 'lead' 'form' 'other';
  gap: 2rem;
  max-width: 36rem;
  margin: 0 auto;
}

@media (min-width: 900px) {
  .give {
    max-width: 64rem;
    grid-template-columns: 5fr 6fr;
    grid-template-rows: auto 1fr;
    grid-template-areas: 'lead form' 'other form';
    column-gap: 4rem;
    row-gap: 2.5rem;
    align-items: start;
  }
}

.give--opening { padding-top: clamp(2rem, 5vw, 4rem); padding-bottom: 4rem; }

.give__lead { grid-area: lead; }
.give__panel { grid-area: form; margin: 0; padding: 2rem; }
.give__other-ways { grid-area: other; }

@media (max-width: 479px) {
  .give__panel { padding: 1.5rem 1.25rem; }
  .give__intro { font-size: 1.0625rem; }
}

.give__eyebrow {
  margin: 0 0 0.75rem;
  color: var(--color-primary);
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}

.give__title {
  margin-bottom: 1rem;
  font-size: clamp(3rem, 4.5vw, 4rem);
  line-height: 0.95;
}

.give__intro {
  margin: 0;
  font-size: 1.125rem;
  line-height: 1.65;
  color: var(--color-text-secondary);
  white-space: pre-line;
}

.give__other-heading {
  margin: 0 0 1rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--color-border);
  font-size: 1.75rem;
  font-weight: 400;
  line-height: 1;
  letter-spacing: 0.02em;
  color: var(--color-text);
}

.give__ways { margin: 0; display: grid; gap: 1rem; }

.give__ways dt {
  margin-bottom: 0.25rem;
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--color-primary-ink);
}

.give__ways dd {
  margin: 0;
  line-height: 1.6;
  color: var(--color-text-secondary);
  white-space: pre-line;
}

.give__group {
  margin: 0 0 1.5rem;
  padding: 0;
  border: 0;
}

.give__legend {
  display: block;
  margin-bottom: 0.625rem;
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}

.give__options {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.5rem;
}

@media (min-width: 480px) {
  .give__options:not(.give__options--two) { grid-template-columns: repeat(4, 1fr); }
  .give__option--wide { grid-column: 1 / -1; }
}

.give__option--wide { grid-column: 1 / -1; }

/* Square choice buttons; the chosen one turns solid gold */
.give__option {
  display: block;
  padding: 0.75rem 0.5rem;
  text-align: center;
  font-weight: 600;
  cursor: pointer;
  background-color: var(--color-bg);
  border: 1px solid #4a4a4a;
  border-radius: var(--border-radius);
  color: var(--color-text);
  transition: border-color 0.2s ease, background-color 0.2s ease, color 0.2s ease;
}

.give__option:hover { border-color: var(--color-primary); }

.give__option:has(:checked) {
  background-color: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-on-primary);
}

.give__option:has(:focus-visible) {
  outline: 3px dashed var(--color-primary-ink);
  outline-offset: 2px;
}

.give__other { margin: -0.5rem 0 1.5rem; }

.give__dollar {
  position: absolute;
  left: 0.875rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--color-text-secondary);
  pointer-events: none;
}

.give__input {
  width: 100%;
  padding: 0.75rem 0.875rem 0.75rem 1.75rem;
  background-color: var(--color-bg);
  border: 1px solid #4a4a4a;
  border-radius: var(--border-radius);
  color: var(--color-text);
  font-size: 1rem;
}

.give__input:focus {
  outline: 2px solid var(--color-primary);
  outline-offset: 0;
  border-color: var(--color-primary);
}

.give__error {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  margin: 0 0 1rem;
  padding: 0.75rem 0.875rem;
  background-color: var(--color-danger-light);
  border-left: 3px solid var(--color-danger);
  color: var(--color-danger);
  font-size: 0.9375rem;
}

.give__error:focus { outline: none; }

.give__submit {
  width: 100%;
  padding: 0.95rem 1.5rem;
  background-color: var(--color-primary);
  color: var(--color-on-primary);
  border: none;
  border-radius: var(--border-radius);
  font-weight: 600;
  font-size: 1.0625rem;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: filter 0.2s ease;
}

.give__submit:hover { filter: brightness(1.08); }

.give__submit:focus-visible {
  outline: 3px dashed #ffffff;
  outline-offset: 3px;
}

.give__submit:disabled { opacity: 0.6; cursor: not-allowed; }

.give__secure {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  margin: 0.875rem 0 0;
  font-size: 0.875rem;
  color: var(--color-text-secondary);
}

.give__note {
  margin: 0.5rem 0 0;
  text-align: center;
  font-size: 0.875rem;
  color: var(--color-text-secondary);
}

.give__thanks {
  min-height: 14rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.give__thanks-icon { color: var(--color-primary); margin-bottom: 1rem; }

.give__thanks-title {
  margin: 0 0 0.5rem;
  font-family: var(--font-heading);
  font-size: 2.25rem;
  line-height: 1;
  color: var(--color-text);
}

.give__thanks-text { margin: 0; color: var(--color-text-secondary); }

.give__thanks-bank {
  margin: 1rem 0 0;
  font-size: 0.875rem;
  color: var(--color-text-secondary);
}
</style>
