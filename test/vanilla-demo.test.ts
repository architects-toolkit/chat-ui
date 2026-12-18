// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createChatView, interactionToMessage } from '../src/index.js';
import html from '../examples/vanilla/index.html?raw';

const moduleSource = html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];
if (!moduleSource) throw new Error('vanilla demo module script not found');
const executableSource = moduleSource.replace(
    /\s*import\s*\{[^}]+\}\s*from\s*['"][^'"]+['"];?/,
    '',
);

const mountDemo = (): HTMLElement => {
    document.body.innerHTML = '<div id="app"></div>';
    new Function('createChatView', 'interactionToMessage', executableSource)(
        createChatView,
        interactionToMessage,
    );
    return document.getElementById('app')!;
};

const statusText = (host: HTMLElement): string =>
    host.querySelector('.cui-status')?.textContent ?? '';

describe('vanilla demo transport', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.clearAllTimers();
        vi.useRealTimers();
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('edits and sends the seeded queue entry through the same backing queue', () => {
        const host = mountDemo();
        expect(host.querySelector('.cui-queue-text')!.textContent).toBe('Tell me about context cards');

        vi.spyOn(window, 'prompt').mockReturnValue('Edited context question');
        host.querySelector<HTMLButtonElement>('.cui-queue-item button[aria-label="Edit"]')!.click();
        expect(host.querySelector('.cui-queue-text')!.textContent).toBe('Edited context question');

        host.querySelector<HTMLButtonElement>('.cui-queue-item button[aria-label="Send now"]')!.click();
        expect(host.querySelector('.cui-queue-item')).toBeNull();
        expect(host.textContent).toContain('Edited context question');

        host.querySelector<HTMLButtonElement>('.cui-cancel')!.click();
    });

    it('removes the seeded queue entry through the same backing queue', () => {
        const host = mountDemo();
        host.querySelector<HTMLButtonElement>('.cui-queue-item button[aria-label="Remove"]')!.click();
        expect(host.querySelector('.cui-queue-item')).toBeNull();
        expect(host.querySelector('.cui-msg[data-role="user"]')).toBeNull();
    });

    it('stops the pending mock stream when cancelled', () => {
        const host = mountDemo();
        const input = host.querySelector<HTMLTextAreaElement>('textarea.cui-input')!;
        input.value = 'hello';
        host.querySelector<HTMLButtonElement>('.cui-send')!.click();
        expect(statusText(host)).toBe('Thinking…');

        const messages = host.querySelector('.cui-messages')!;
        host.querySelector<HTMLButtonElement>('.cui-cancel')!.click();
        expect(statusText(host)).toBe('Cancelled');
        const textAtCancel = messages.textContent;

        vi.advanceTimersByTime(5_000);
        expect(statusText(host)).toBe('Cancelled');
        expect(messages.textContent).toBe(textAtCancel);
        expect(messages.textContent).not.toContain('And a table');
        expect(host.querySelector('[data-cui-live]')!.textContent).toBe('');
    });
});
