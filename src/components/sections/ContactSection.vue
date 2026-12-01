<script setup>
import { computed, nextTick, onMounted, ref } from 'vue';
import { Mail, Phone, MapPin, Clock, CheckCircle2 } from 'lucide-vue-next';
import { useSiteStore } from '@/stores/useSiteStore';
import FooterSocial from '@/components/layout/footer-parts/FooterSocial.vue';
const props = defineProps({ section: { type: Object, default: null } });
const site = useSiteStore();
const contactForm = ref({ name: '', email: '', message: '', website: '' });
const contactSent = ref(false);
const contactError = ref('');
const submitting = ref(false);
const errorEl = ref(null);
const sentEl = ref(null);
// Signed when the form appears and checked on submit (netlify/lib/formGuard.ts)
let token = null;

const ENDPOINT = '/api/send-message';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function fetchToken() {
  try {
    const res = await fetch(ENDPOINT, { cache: 'no-store' });
    token = res.ok ? (await res.json()).token : null;
  } catch {
    token = null;
  }
}

onMounted(fetchToken);

async function showError(message) {
  contactError.value = message;
  await nextTick();
  errorEl.value?.focus();
}

async function sendContact() {
  const { name, email, message, website } = contactForm.value;
  if (!name.trim() || !email.trim() || !message.trim()) {
    await showError('Please fill in your name, email, and message.');
    return;
  }
  if (!EMAIL.test(email.trim())) {
    await showError('Please enter a valid email address.');
    return;
  }
  contactError.value = '';
  submitting.value = true;
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, message, website, token }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 429) throw new Error('Too many attempts. Please wait a minute and try again.');
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    contactSent.value = true;
    // Move focus to the confirmation so screen readers announce it
    await nextTick();
    sentEl.value?.focus();
  } catch (err) {
    // A fresh token, so the next attempt isn't refused as expired
    void fetchToken();
    await showError(err instanceof Error ? err.message : 'Failed to send. Please try again.');
  } finally {
    submitting.value = false;
  }
}

const directionsUrl = computed(() =>
  props.section?.address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(props.section.address.replace(/\s*\n\s*/g, ', '))}`
    : null,
);

function formatPhone(raw) {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 11 && digits[0] === '1') return formatPhone(digits.slice(1));
  if (digits.length === 10) return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  return raw;
}
</script>

<template>
  <section class="py-14 px-6 bg-[var(--color-bg)]">
    <div class="contact max-w-5xl mx-auto">
      <!-- Details -->
      <div class="contact__details">
        <template v-if="section?.heading">
          <span class="section-rule" aria-hidden="true"></span>
          <h2 class="section-heading">{{ section.heading }}</h2>
        </template>
        <p v-if="section?.preferenceNotes" class="contact__intro">{{ section.preferenceNotes }}</p>

        <dl class="contact__list">
          <div v-if="section?.email || site.contactEmail" class="contact__item">
            <dt><Mail :size="20" aria-hidden="true" class="contact__icon" /><span>Email</span></dt>
            <dd><a :href="'mailto:' + (section?.email || site.contactEmail)" class="contact__link">{{ section?.email || site.contactEmail }}</a></dd>
          </div>
          <div v-if="section?.showPhone !== false && (section?.phone || site.contactPhone)" class="contact__item">
            <dt><Phone :size="20" aria-hidden="true" class="contact__icon" /><span>Phone</span></dt>
            <dd><a :href="'tel:' + (section?.phone || site.contactPhone)" class="contact__link">{{ formatPhone(section?.phone || site.contactPhone) }}</a></dd>
          </div>
          <div v-if="section?.address" class="contact__item">
            <dt><MapPin :size="20" aria-hidden="true" class="contact__icon" /><span>Address</span></dt>
            <dd>
              <address class="not-italic whitespace-pre-line">{{ section.address }}</address>
              <p v-if="section.addressNote" class="contact__address-note">{{ section.addressNote }}</p>
              <a :href="directionsUrl" class="contact__link contact__directions">Get directions<span class="sr-only"> in Google Maps</span></a>
            </dd>
          </div>
          <div v-if="section?.hours" class="contact__item">
            <dt><Clock :size="20" aria-hidden="true" class="contact__icon" /><span>Hours</span></dt>
            <dd class="whitespace-pre-line">{{ section.hours }}</dd>
          </div>
        </dl>

        <div v-if="site.socialLinks.length" class="contact__social">
          <p class="contact__label">Follow for upcoming gatherings</p>
          <FooterSocial circle />
        </div>

        <p v-if="section?.responseTime" class="contact__note">{{ section.responseTime }}</p>
      </div>

      <!-- Form -->
      <div class="info-panel contact__panel">
        <form v-if="!contactSent" novalidate class="contact__form" @submit.prevent="sendContact">
          <h3 class="contact__form-title">Send a Message</h3>
          <p class="contact__required-note">All fields are required.</p>
          <div>
            <label for="contact-name" class="contact__field-label">Name</label>
            <input id="contact-name" v-model="contactForm.name" type="text" autocomplete="name" required :aria-describedby="contactError ? 'contact-error' : undefined" class="contact__input" />
          </div>
          <div>
            <label for="contact-email" class="contact__field-label">Email</label>
            <input id="contact-email" v-model="contactForm.email" type="email" autocomplete="email" required :aria-describedby="contactError ? 'contact-error' : undefined" class="contact__input" />
          </div>
          <div>
            <label for="contact-message" class="contact__field-label">Message</label>
            <textarea id="contact-message" v-model="contactForm.message" rows="5" required :aria-describedby="contactError ? 'contact-error' : undefined" class="contact__input contact__input--area"></textarea>
          </div>
          <!-- Honeypot: hidden from people and screen readers; bots that fill it are dropped -->
          <div class="absolute -left-[9999px] w-px h-px overflow-hidden" aria-hidden="true">
            <label for="contact-website">Website</label>
            <input id="contact-website" v-model="contactForm.website" type="text" name="website" tabindex="-1" autocomplete="off" />
          </div>
          <p v-if="contactError" id="contact-error" ref="errorEl" role="alert" tabindex="-1" class="contact__error">{{ contactError }}</p>
          <button type="submit" :disabled="submitting" class="contact__submit">{{ submitting ? 'Sending…' : 'Send Message' }}</button>
        </form>

        <div v-else ref="sentEl" tabindex="-1" role="status" class="contact__sent">
          <CheckCircle2 :size="44" aria-hidden="true" class="contact__sent-icon" />
          <p class="contact__sent-title">Thank you!</p>
          <p class="contact__sent-text">Your message is on its way. We'll be in touch soon.</p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.contact {
  display: grid;
  grid-template-columns: 1fr;
  gap: 3rem;
}

@media (min-width: 860px) {
  .contact { grid-template-columns: 5fr 6fr; align-items: start; }
}

.contact__intro {
  margin: 0 0 2rem;
  font-size: 1.125rem;
  line-height: 1.65;
  color: var(--color-text-secondary);
}

.contact__list {
  margin: 0;
  display: grid;
  gap: 1.25rem;
}

.contact__item dt {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.25rem;
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}

.contact__icon { color: var(--color-primary); flex: none; }

.contact__item dd {
  margin: 0 0 0 1.75rem;
  font-size: 1.0625rem;
  color: var(--color-text);
}

.contact__link {
  color: var(--color-primary-ink);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.contact__link:focus-visible {
  outline: 3px dashed var(--color-primary-ink);
  outline-offset: 2px;
}

.contact__directions {
  display: inline-block;
  margin-top: 0.375rem;
  font-size: 0.9375rem;
}

.contact__social { margin-top: 2rem; }

.contact__label {
  margin: 0 0 0.75rem;
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}

.contact__note {
  margin: 2rem 0 0;
  color: var(--color-text-secondary);
}

.contact__panel { margin: 0; }

.contact__form {
  display: grid;
  gap: 1.125rem;
}

.contact__form-title {
  margin: 0;
  font-size: 2rem;
  font-weight: 400;
  line-height: 1;
  letter-spacing: 0.02em;
  color: var(--color-text);
}

.contact__required-note {
  margin: -0.5rem 0 0.25rem;
  font-size: 0.875rem;
  color: var(--color-text-secondary);
}

.contact__field-label {
  display: block;
  margin-bottom: 0.375rem;
  font-size: 0.9375rem;
  font-weight: 500;
  color: var(--color-text);
}

.contact__input {
  width: 100%;
  padding: 0.75rem 0.875rem;
  background-color: var(--color-bg);
  border: 1px solid #4a4a4a;
  border-radius: var(--border-radius);
  color: var(--color-text);
  font-size: 1rem;
  transition: border-color 0.2s ease;
}

.contact__input:hover { border-color: #6b6b6b; }

.contact__input:focus {
  outline: 2px solid var(--color-primary);
  outline-offset: 0;
  border-color: var(--color-primary);
}

.contact__input--area { resize: vertical; min-height: 8rem; }

.contact__error {
  margin: 0;
  padding: 0.75rem 0.875rem;
  background-color: var(--color-danger-light);
  border-left: 3px solid var(--color-danger);
  color: var(--color-danger);
  font-size: 0.9375rem;
}

.contact__error:focus { outline: none; }

.contact__submit {
  width: 100%;
  padding: 0.95rem 1.5rem;
  background-color: var(--color-primary);
  color: var(--color-on-primary);
  border: none;
  border-radius: var(--border-radius);
  font-weight: 600;
  font-size: 1rem;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: filter 0.2s ease;
}

.contact__submit:hover { filter: brightness(1.08); }

.contact__submit:focus-visible {
  outline: 3px dashed #ffffff;
  outline-offset: 3px;
}

.contact__submit:disabled { opacity: 0.6; cursor: not-allowed; }

.contact__sent {
  min-height: 18rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.contact__sent:focus { outline: none; }

.contact__sent-icon { color: var(--color-primary); margin-bottom: 1rem; }

.contact__sent-title {
  margin: 0 0 0.5rem;
  font-family: var(--font-heading);
  font-size: 2.25rem;
  line-height: 1;
  color: var(--color-text);
}

.contact__sent-text {
  margin: 0;
  color: var(--color-text-secondary);
}
.contact__address-note {
  margin-top: 0.25rem;
  font-size: 0.875rem;
  color: var(--color-text-secondary);
}
</style>
