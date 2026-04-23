/**
 * @file chat.js
 * @description Showcase chat widget. Same conversation flow as the main site
 *              but with no booking panel. When the visitor is ready to work
 *              together the AI directs them to Upwork.
 *
 * @requires ./audio.js — playClick, playResponse
 */

import { playClick, playResponse } from './audio.js';

const API_URL = 'https://korvall.com/api/chat';

const OPENING_QUESTION = "You're using one of our tools right now. Tell me about your business and I'll show you what we could build for yours.";

let softWarningShown = false;

const sessionId = sessionStorage.getItem('korvall_session') || crypto.randomUUID();
sessionStorage.setItem('korvall_session', sessionId);

const messages = [];

const chatContainer = document.getElementById('chat-container');
const chatMessages  = document.getElementById('chat-messages');
const chatInput     = document.getElementById('chat-input');
const sendBtn       = document.getElementById('send-btn');
const panel         = document.getElementById('panel');
const panelClose    = document.getElementById('panel-close');

const isMobile = () => window.matchMedia('(max-width: 768px)').matches;

// ── Mobile overlay ────────────────────────────────────────────────────────────
let overlayOpen = false;
let chatOriginalParent = null;
let chatTapTarget = null;

const mobileOverlay = document.createElement('div');
mobileOverlay.id = 'mobile-chat-overlay';
mobileOverlay.innerHTML = `
    <div id="mobile-overlay-header">
        <span id="mobile-overlay-title">KORVALL</span>
        <button id="mobile-overlay-close" aria-label="Close chat">&#x2715;</button>
    </div>
`;
document.body.appendChild(mobileOverlay);

function freezeBody() {
    const scrollY = window.scrollY || 0;
    document.body.dataset.scrollY = scrollY;
    document.body.style.position = 'fixed';
    document.body.style.top      = `-${scrollY}px`;
    document.body.style.left     = '0';
    document.body.style.right    = '0';
    document.body.style.width    = '100%';
}

function unfreezeBody() {
    const scrollY = parseInt(document.body.dataset.scrollY || '0');
    document.body.style.position = '';
    document.body.style.top      = '';
    document.body.style.left     = '';
    document.body.style.right    = '';
    document.body.style.width    = '';
    delete document.body.dataset.scrollY;
    window.scrollTo(0, scrollY);
}

function openMobileOverlay() {
    if (overlayOpen) return;
    overlayOpen = true;
    if (chatTapTarget) chatTapTarget.style.display = 'none';
    chatOriginalParent = chatContainer.parentElement;
    mobileOverlay.appendChild(chatContainer);
    mobileOverlay.classList.add('open');
    freezeBody();
    setTimeout(() => { chatInput.focus(); scrollToBottom(); }, 50);
    document.getElementById('mobile-overlay-close')
        .addEventListener('click', closeMobileOverlay, { once: true });
}

function closeMobileOverlay() {
    if (!overlayOpen) return;
    overlayOpen = false;
    panel.classList.remove('panel-visible');
    unfreezeBody();
    chatOriginalParent.appendChild(chatContainer);
    mobileOverlay.classList.remove('open');
    if (chatTapTarget) chatTapTarget.style.display = '';
}

function onOverlayViewportResize() {
    if (!overlayOpen) return;
    if (window.visualViewport) {
        const vh = window.visualViewport.height;
        if (vh < window.innerHeight * 0.9) {
            mobileOverlay.style.height = vh + 'px';
        } else {
            mobileOverlay.style.height = '';
        }
    }
    scrollToBottom();
}

const backdrop = document.createElement('div');
backdrop.id = 'panel-backdrop';
document.body.appendChild(backdrop);

// ── initChat ──────────────────────────────────────────────────────────────────
export function initChat() {
    const bubble = createBubble('ai');
    bubble.textContent = OPENING_QUESTION;
    scrollToBottom();
    enableInput();
    setTimeout(() => chatContainer.classList.add('state-waiting'), 5000);
}

function autoResize() {
    chatInput.style.height = 'auto';
    if (chatInput.scrollHeight > 120) {
        chatInput.style.height    = '120px';
        chatInput.style.overflowY = 'auto';
    } else {
        chatInput.style.height    = chatInput.scrollHeight + 'px';
        chatInput.style.overflowY = 'hidden';
    }
}

function enableInput() {
    chatInput.disabled = false;
    sendBtn.disabled   = false;
    chatInput.focus();

    chatInput.addEventListener('input', autoResize);

    chatInput.addEventListener('focus', () => {
        if (!isMobile()) {
            chatInput.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    });

    chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            playClick();
            handleSend();
        }
    });

    sendBtn.addEventListener('click', () => {
        playClick();
        handleSend();
    });

    panelClose.addEventListener('click', closePanel);
    backdrop.addEventListener('click', closePanel);

    if (isMobile()) {
        chatTapTarget = document.createElement('div');
        chatTapTarget.id = 'chat-tap-target';
        chatTapTarget.style.cssText = 'position:absolute;inset:0;z-index:5;cursor:pointer;';
        chatTapTarget.addEventListener('click', openMobileOverlay);
        chatContainer.style.position = 'relative';
        chatContainer.appendChild(chatTapTarget);
    }

    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', onOverlayViewportResize);
        window.visualViewport.addEventListener('scroll', onOverlayViewportResize);
    }
}

async function handleSend() {
    const text = chatInput.value.trim();
    if (!text) return;

    chatInput.value           = '';
    chatInput.style.height    = 'auto';
    chatInput.style.overflowY = 'hidden';
    setInputState(false);
    chatInput.placeholder = 'Message Korvall...';
    chatContainer.classList.remove('state-waiting');

    createBubble('user').textContent = text;
    scrollToBottom();
    messages.push({ role: 'user', parts: [{ text }] });
    setGlowState('thinking');

    try {
        const response = await fetch(API_URL, {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                messages,
                sessionId,
                entryUrl: window.location.href
            })
        });

        const data = await response.json();
        if (!response.ok || data.error) throw new Error(data.error || 'Request failed');

        setGlowState('response');
        playResponse();
        setTimeout(() => setGlowState('idle'), 600);

        if (data.panelData) {
            setTimeout(() => showPanel(data.panelData), 900);
        }

        messages.push({ role: 'model', parts: [{ text: data.reply }] });

        const bubble = createBubble('ai');
        await typeText(bubble, data.reply);

        if (data.softWarning && !softWarningShown) {
            softWarningShown = true;
            const notice = document.createElement('div');
            notice.id = 'session-notice';
            notice.textContent = 'This session is nearing its limit.';
            document.getElementById('chat-input-row').insertAdjacentElement('beforebegin', notice);
        }

        if (data.sessionLimitReached) {
            setInputState(false);
            chatInput.placeholder = 'Session ended.';
            document.getElementById('session-notice')?.remove();
        }

    } catch (err) {
        setGlowState('idle');
        createBubble('ai').textContent = "Something went wrong on my end. Try again in a moment.";
        console.error('[chat]', err);
    }

    scrollToBottom();
    setInputState(true);
    chatInput.focus();
}

async function typeText(element, text, speed = 18) {
    for (const char of text) {
        element.textContent += char;
        scrollToBottom();
        await sleep(speed);
    }
}

function setGlowState(state) {
    chatContainer.classList.remove('state-thinking', 'state-response');
    if (state !== 'idle') chatContainer.classList.add(`state-${state}`);
}

function createBubble(role) {
    const div = document.createElement('div');
    div.className = `message ${role}`;
    chatMessages.appendChild(div);
    return div;
}

function setInputState(enabled) {
    chatInput.disabled = !enabled;
    sendBtn.disabled   = !enabled;
}

function scrollToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function showPanel(data) {
    document.getElementById('panel-headline').textContent = data.headline || '';

    const statsContainer = document.getElementById('panel-stats');
    statsContainer.innerHTML = '';

    (data.stats || []).forEach(stat => {
        const card = document.createElement('div');
        card.className = 'panel-stat';
        card.innerHTML = `
            <div class="panel-stat-value">${stat.value}</div>
            <div class="panel-stat-label">${stat.label}</div>
        `;
        statsContainer.appendChild(card);
    });

    document.getElementById('panel-insight').textContent  = '';
    document.getElementById('panel-searched').textContent = data.searched
        ? `Searched: ${data.searched}`
        : '';

    panel.classList.add('panel-visible');
    if (isMobile()) {
        backdrop.classList.add('active');
        freezeBody();
    }
}

function closePanel() {
    panel.classList.remove('panel-visible');
    backdrop.classList.remove('active');
    if (isMobile() && !overlayOpen) unfreezeBody();
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
