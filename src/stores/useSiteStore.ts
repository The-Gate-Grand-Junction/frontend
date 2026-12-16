import { defineStore } from 'pinia';
import type { SiteConfig } from '@/types/site';

export const useSiteStore = defineStore('site', {
  state: (): SiteConfig => ({
    name: 'The Gate: A Meeting Venue',
    logo: '',
    darkLogo: '',
    shareImage: '',
    tagline: '',
    // Public address only (forwards to the owners); never the personal inbox
    contactEmail: 'info@thegategj.com',
    contactPhone: '',
    address: '2825 North Ave, Grand Junction, CO 81501',
    ctaLabel: '',
    ctaUrl: '/contact',
    // Footer band shows only when Site Settings fills these in
    ctaHeadline: '',
    ctaSubtext: '',
    ctaFooterLabel: '',
    ctaFooterUrl: '',
    copyrightText: '',
    // The nonprofit behind the site (Site Settings → Legal line); shown until Studio's loads
    legalNotice: 'The Gate is a ministry of Valley Gate Ministries, Inc., a 501\u2060(c)\u2060(3) nonprofit · EIN 27-3960288',
    // Shown until Studio's Main menu loads (Studio's menu wins once it arrives)
    primaryNav: [
      { label: 'Home', to: '/' },
      { label: 'About', to: '/about' },
      { label: 'Contact', to: '/contact' },
      { label: 'Donate', to: '/donate' },
    ],
    footerNav: [

    ],
    legalNav: [
      { label: 'Privacy Policy', to: '/privacy-policy' },
      { label: 'Terms & Conditions', to: '/terms-and-conditions' },
      { label: 'Accessibility Statement', to: '/accessibility' },
    ],
    socialLinks: [],
    darkMode: false,
    // Utility Bar / Announcement headers fill these from Site Settings
    headerHours: '',
    announcement: null,
    footerNewsletter: { heading: '', text: '' },
  }),
});
