/**
 * @file main.js
 * @description Showcase frontend entry point. Initializes chat, nav, demo
 *              lightbox, and FAQ. No audio hook on the showcase page.
 */

import { initChat } from './chat.js';

document.addEventListener('DOMContentLoaded', () => {
    initChat();
    initSectionNav();
    initDemoPlayers();
    initFaq();
});

function initDemoPlayers() {
    const lightbox = document.getElementById('demo-lightbox');
    const backdrop = document.getElementById('lightbox-backdrop');
    const closeBtn = document.getElementById('lightbox-close');
    const lbVideo  = document.getElementById('lightbox-video');
    if (!lightbox || !lbVideo) return;

    function openLightbox(src) {
        lbVideo.src = src;
        lightbox.hidden = false;
        document.body.style.overflow = 'hidden';
        lbVideo.play();
    }

    function closeLightbox() {
        lbVideo.pause();
        lbVideo.src = '';
        lightbox.hidden = true;
        document.body.style.overflow = '';
    }

    document.querySelectorAll('.demo-expand-btn').forEach((btn) => {
        btn.addEventListener('click', () => openLightbox(btn.dataset.src));
    });

    backdrop.addEventListener('click', closeLightbox);
    closeBtn.addEventListener('click', closeLightbox);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !lightbox.hidden) closeLightbox();
    });
}

function initFaq() {
    document.querySelectorAll('.faq-question').forEach((btn) => {
        btn.addEventListener('click', () => {
            const item   = btn.closest('.faq-item');
            const isOpen = item.classList.contains('open');
            document.querySelectorAll('.faq-item.open').forEach((open) => {
                open.classList.remove('open');
                open.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
            });
            if (!isOpen) {
                item.classList.add('open');
                btn.setAttribute('aria-expanded', 'true');
            }
        });
    });
}

function initSectionNav() {
    const navLinks = Array.from(document.querySelectorAll('.nav-links a'));
    if (!navLinks.length) return;

    const idToLink = new Map(
        navLinks
            .map((link) => [link.getAttribute('href')?.replace('#', ''), link])
            .filter(([id]) => Boolean(id))
    );

    const sections = Array.from(idToLink.keys())
        .map((id) => document.getElementById(id))
        .filter(Boolean);

    const setActive = (id) => {
        navLinks.forEach((link) => {
            link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
        });
    };

    if (sections.length) setActive(sections[0].id);

    const observer = new IntersectionObserver(
        (entries) => {
            const visible = entries
                .filter((e) => e.isIntersecting)
                .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
            if (!visible.length) return;
            setActive(visible[0].target.id);
        },
        { rootMargin: '-20% 0px -55% 0px', threshold: 0 }
    );

    sections.forEach((section) => observer.observe(section));
}
