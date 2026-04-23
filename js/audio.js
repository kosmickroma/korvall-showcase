/**
 * @file audio.js
 * @description Showcase audio — click and response sounds only.
 *              Files served from korvall.com. No booking sound.
 */

const BASE = 'https://korvall.com/audio';

function play(src) {
    const audio = new Audio(src);
    audio.volume = 0.35;
    audio.play().catch(() => {});
}

export const playClick    = () => play(`${BASE}/click.mp3`);
export const playResponse = () => play(`${BASE}/response.mp3`);
