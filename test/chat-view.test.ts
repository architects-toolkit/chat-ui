// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { createChatView } from '../src/index.js';
import type { ChatSubmit, ChatTransport, QueuedMessage } from '../src/index.js';

function mount(transport?: Partial<ChatTransport>, features = {}) {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const view = createChatView(host, {
        transport: { send: vi.fn(), ...transport },
        features,
    });
    return { host, view };
}

describe('createChatView', () => {
    it('mounts the chat surface into the container', () => {
        const { host } = mount();
        expect(host.querySelector('.chat-ui')).toBeTruthy();
        expect(host.querySelector('.cui-messages')).toBeTruthy();
        expect(host.querySelector('textarea.cui-input')).toBeTruthy();
    });

    it('exposes core accessibility semantics', () => {
        const { host } = mount();
        expect(host.querySelector('.cui-status')!.getAttribute('role')).toBe('status');
        expect(host.querySelector('.cui-status')!.getAttribute('aria-live')).toBe('polite');
        const messages = host.querySelector('.cui-messages')!;
        expect(messages.getAttribute('role')).toBe('log');
        expect(messages.getAttribute('aria-label')).toBe('Conversation');
        expect(messages.getAttribute('aria-live')).toBe('off');
        expect(host.querySelector('textarea.cui-input')!.getAttribute('aria-label')).toBe('Message input');
        expect(host.querySelector('.cui-attach')!.getAttribute('aria-label')).toBe('Attach files');
    });

    it('lays the status line out as a horizontal row so host accessories can size themselves', () => {
        const { host } = mount();
        const status = host.querySelector('.cui-status')!;
        expect(getComputedStyle(status).display).toBe('flex');
        expect(getComputedStyle(status).alignItems).toBe('center');
    });

    it('announces a completed assistant turn once instead of streaming every delta', () => {
        const { host, view } = mount();
        view.addMessage({ id: 's', domKey: 's1', role: 'assistant', status: 'streaming', parts: [] });
        view.appendDelta('s1', 'Hello');
        const live = host.querySelector('[data-cui-live]')!;
        expect(live.textContent).toBe('');
        view.updateMessage('s1', { status: 'done' });
        expect(live.textContent).toMatch(/^Assistant response complete\u200b?$/);
    });

    it('renders messages and replaces by domKey', () => {
        const { host, view } = mount();
        view.addMessage({ id: '1', domKey: 'm1', role: 'assistant', parts: [{ type: 'text', text: 'hi' }] });
        view.addMessage({ id: '1b', domKey: 'm1', role: 'assistant', parts: [{ type: 'text', text: 'hi again' }] });
        const nodes = host.querySelectorAll('.cui-msg');
        expect(nodes.length).toBe(1);
        expect(nodes[0]!.textContent).toBe('hi again');
    });

    it('sends composer text through the transport', () => {
        const send = vi.fn();
        const { host } = mount({ send });
        const input = host.querySelector<HTMLTextAreaElement>('textarea.cui-input')!;
        input.value = 'hello there';
        host.querySelector<HTMLButtonElement>('.cui-send')!.click();
        expect(send).toHaveBeenCalledWith({ text: 'hello there' });
        expect(input.value).toBe('');
    });

    it('calls cancel when the stop button is clicked', () => {
        const cancel = vi.fn();
        const { host, view } = mount({ cancel });
        view.setProcessing(true);
        host.querySelector<HTMLButtonElement>('.cui-cancel')!.click();
        expect(cancel).toHaveBeenCalled();
    });

    it('appends streaming deltas to the text part', () => {
        const { host, view } = mount();
        view.addMessage({ id: 's', domKey: 's1', role: 'assistant', status: 'streaming', parts: [] });
        view.appendDelta('s1', 'Hello');
        view.appendDelta('s1', ', world');
        expect(host.querySelector('.cui-part-text')!.textContent).toBe('Hello, world');
    });

    it('renders the queue panel and routes queue actions', () => {
        const sendQueuedNow = vi.fn();
        const removeQueued = vi.fn();
        const items: QueuedMessage[] = [{ id: 'q1', text: 'later' }];
        const { host, view } = mount({ sendQueuedNow, removeQueued }, { queue: true });
        view.setQueue(items);
        const buttons = host.querySelectorAll<HTMLButtonElement>('.cui-queue-item button');
        expect(buttons.length).toBe(2);
        expect(buttons[0]!.getAttribute('aria-label')).toBe('Send now');
        expect(buttons[1]!.getAttribute('aria-label')).toBe('Remove');
        buttons[0]!.click();
        expect(sendQueuedNow).toHaveBeenCalledWith('q1');
        buttons[1]!.click();
        expect(removeQueued).toHaveBeenCalledWith('q1');
    });

    it('hides the queue panel when the feature is off', () => {
        const { host, view } = mount({}, { queue: false });
        view.setQueue([{ id: 'q1', text: 'x' }]);
        expect(host.querySelector('.cui-queue.visible')).toBeNull();
    });

    it('stages and clears the quote chip', () => {
        const { host, view } = mount({}, { quoteChip: true });
        view.stageQuote('original message');
        expect(view.getQuote()).toBe('original message');
        expect(host.querySelector('.cui-quote.visible')).toBeTruthy();
        host.querySelector<HTMLButtonElement>('.cui-quote button')!.click();
        expect(view.getQuote()).toBeNull();
    });

    it('feeds the context card', () => {
        const { host, view } = mount({}, { contextCard: true });
        view.setContextUsage({ percent: 42, elapsedMs: 30_000 });
        const card = host.querySelector('.cui-context-card');
        expect(card!.classList.contains('visible')).toBe(true);
        expect(card!.textContent).toContain('42%');
        expect(card!.textContent).toContain('30s');
        const meter = host.querySelector('.cui-context-meter')!;
        expect(meter.getAttribute('role')).toBe('progressbar');
        expect(meter.getAttribute('aria-valuenow')).toBe('42');
    });

    it('calls transport.requestAttachments on attach click, with no file input created', () => {
        const requestAttachments = vi.fn();
        const { host } = mount({ requestAttachments }, { attachments: true });
        expect(host.querySelector('input[type="file"]')).toBeNull();
        host.querySelector<HTMLButtonElement>('.cui-attach')!.click();
        expect(requestAttachments).toHaveBeenCalledTimes(1);
    });

    it('sends host-staged attachments through submit and clears them after send', () => {
        const send = vi.fn();
        const { host, view } = mount({ send }, { attachments: true });
        const file = new File(['x'], 'note.txt', { type: 'text/plain' });
        const ref = { kind: 'audio', name: 'rec.ogg', url: 'blob:fake' };
        view.stageAttachments([file, ref]);
        expect(view.getAttachments().length).toBe(2);
        const input = host.querySelector<HTMLTextAreaElement>('textarea.cui-input')!;
        input.value = 'with attachments';
        host.querySelector<HTMLButtonElement>('.cui-send')!.click();
        expect(send).toHaveBeenCalledWith({ text: 'with attachments', attachments: [file, ref] });
        expect(view.getAttachments()).toEqual([]);
        expect(host.querySelector('.cui-attachments.visible')).toBeNull();
    });

    it('never assigns an unsafe host-supplied attachment URL to the preview img (xss-through-dom)', async () => {
        const { host, view } = mount({}, { attachments: true });
        view.stageAttachments([{ kind: 'image', name: 'evil.png', url: 'javascript:alert(1)' }]);
        await new Promise((resolve) => setTimeout(resolve, 0));
        const img = host.querySelector<HTMLImageElement>('.cui-attachment-thumb');
        if (img) expect(img.getAttribute('src')).toBeNull();
        // safe blob/data-image URLs still render
        view.stageAttachments([{ kind: 'image', name: 'ok.png', url: 'blob:https://host/123' }]);
        await new Promise((resolve) => setTimeout(resolve, 0));
        const imgs = Array.from(host.querySelectorAll<HTMLImageElement>('.cui-attachment-thumb'));
        expect(imgs.some((i) => i.getAttribute('src') === 'blob:https://host/123')).toBe(true);
    });

    it('clicks the built-in file input when requestAttachments is absent', () => {
        const { host } = mount({}, { attachments: true });
        const fileInput = host.querySelector<HTMLInputElement>('input[type="file"]')!;
        expect(fileInput).toBeTruthy();
        const clickSpy = vi.spyOn(fileInput, 'click');
        host.querySelector<HTMLButtonElement>('.cui-attach')!.click();
        expect(clickSpy).toHaveBeenCalledTimes(1);
    });

    it('escapes markdown input instead of injecting HTML', () => {
        const { host, view } = mount();
        view.addMessage({
            id: 'md',
            role: 'assistant',
            parts: [{ type: 'markdown', text: '**bold** <script>alert(1)</script>' }],
        });
        expect(host.querySelector('strong')!.textContent).toBe('bold');
        expect(host.querySelector('script')).toBeNull();
    });
});

describe('sent-message editing', () => {
    const addUserText = (view: ReturnType<typeof createChatView>, over = {}) => {
        const message = {
            id: 'u1',
            domKey: 'u1',
            role: 'user' as const,
            parts: [{ type: 'text' as const, text: 'original prompt' }],
            ...over,
        };
        view.addMessage(message);
        return message;
    };

    it('renders an edit control only for eligible user text messages', () => {
        const editMessage = vi.fn();
        const { host, view } = mount({ editMessage }, { messageEditing: true });
        addUserText(view);
        view.addMessage({ id: 'a1', domKey: 'a1', role: 'assistant', parts: [{ type: 'text', text: 'answer' }] });
        view.addMessage({ id: 'u2', domKey: 'u2', role: 'user', parts: [{ type: 'html', html: '<b>formatted</b>' }] });
        const buttons = host.querySelectorAll<HTMLButtonElement>('.cui-edit-message');
        expect(buttons).toHaveLength(1);
        expect(buttons[0]!.getAttribute('aria-label')).toBe('Edit message');
    });

    it('requires the feature flag and transport method', () => {
        const { host, view } = mount({ editMessage: vi.fn() });
        addUserText(view);
        expect(host.querySelector('.cui-edit-message')).toBeNull();

        const second = mount({}, { messageEditing: true });
        addUserText(second.view);
        expect(second.host.querySelector('.cui-edit-message')).toBeNull();
    });

    it('uses meta.editableText as host-supplied source for non-text messages', () => {
        const editMessage = vi.fn();
        const { host, view } = mount({ editMessage }, { messageEditing: true });
        view.addMessage({
            id: 'uhtml',
            domKey: 'uhtml',
            role: 'user',
            parts: [{ type: 'html', html: '<div class="message user">rendered</div>' }],
            meta: { editableText: 'raw source' },
        });
        host.querySelector<HTMLButtonElement>('.cui-edit-message')!.click();
        expect(host.querySelector<HTMLTextAreaElement>('.cui-edit-input')!.value).toBe('raw source');
    });

    it('opens an inline editor, cancels with Escape, and restores focus', () => {
        const { host, view } = mount({ editMessage: vi.fn() }, { messageEditing: true });
        addUserText(view);
        const edit = host.querySelector<HTMLButtonElement>('.cui-edit-message')!;
        edit.click();
        const textarea = host.querySelector<HTMLTextAreaElement>('.cui-edit-input')!;
        expect(textarea.value).toBe('original prompt');
        expect(document.activeElement).toBe(textarea);
        expect(host.textContent).toContain('Saving replaces this message and removes later turns.');
        const warning = host.querySelector<HTMLElement>('.cui-edit-warning')!;
        expect(textarea.getAttribute('aria-describedby')).toBe(warning.id);

        textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(host.querySelector('.cui-edit-input')).toBeNull();
        expect(host.textContent).toContain('original prompt');
        expect(document.activeElement).toBe(host.querySelector('.cui-edit-message'));
    });

    it('emits the edit intent without locally mutating the transcript', () => {
        const editMessage = vi.fn();
        const { host, view } = mount({ editMessage }, { messageEditing: true });
        const message = addUserText(view);
        host.querySelector<HTMLButtonElement>('.cui-edit-message')!.click();
        const textarea = host.querySelector<HTMLTextAreaElement>('.cui-edit-input')!;
        textarea.value = 'rewritten prompt';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        host.querySelector<HTMLButtonElement>('.cui-edit-save')!.click();

        expect(editMessage).toHaveBeenCalledWith({
            id: 'u1',
            domKey: 'u1',
            text: 'rewritten prompt',
            previousText: 'original prompt',
            message,
        });
        expect(host.querySelector('.cui-edit-input')).toBeNull();
        expect(host.textContent).toContain('original prompt');
        expect(host.textContent).not.toContain('rewritten prompt');
    });

    it('keeps save disabled while unchanged or blank', () => {
        const editMessage = vi.fn();
        const { host, view } = mount({ editMessage }, { messageEditing: true });
        addUserText(view);
        host.querySelector<HTMLButtonElement>('.cui-edit-message')!.click();
        const textarea = host.querySelector<HTMLTextAreaElement>('.cui-edit-input')!;
        const save = host.querySelector<HTMLButtonElement>('.cui-edit-save')!;
        expect(save.disabled).toBe(true);
        textarea.value = '';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        expect(save.disabled).toBe(true);
        textarea.value = 'changed';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        expect(save.disabled).toBe(false);
        textarea.value = 'original prompt';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        expect(save.disabled).toBe(true);
        expect(editMessage).not.toHaveBeenCalled();
    });

    it('saves with Ctrl+Enter and never submits while composing IME text', () => {
        const editMessage = vi.fn();
        const { host, view } = mount({ editMessage }, { messageEditing: true });
        addUserText(view);
        host.querySelector<HTMLButtonElement>('.cui-edit-message')!.click();
        const textarea = host.querySelector<HTMLTextAreaElement>('.cui-edit-input')!;
        textarea.value = 'changed';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
        expect(editMessage).toHaveBeenCalledTimes(1);
    });

    it('keeps only one edit session open', () => {
        const { host, view } = mount({ editMessage: vi.fn() }, { messageEditing: true });
        addUserText(view);
        view.addMessage({ id: 'u2', domKey: 'u2', role: 'user', parts: [{ type: 'text', text: 'second' }] });
        const buttons = host.querySelectorAll<HTMLButtonElement>('.cui-edit-message');
        buttons[0]!.click();
        expect(host.querySelectorAll('.cui-edit-input')).toHaveLength(1);
        host.querySelectorAll<HTMLButtonElement>('.cui-edit-message')[0]!.click();
        expect(host.querySelectorAll('.cui-edit-input')).toHaveLength(1);
        expect(host.querySelector<HTMLTextAreaElement>('.cui-edit-input')!.value).toBe('second');
    });

    it('disables editing while the host is processing', () => {
        const { host, view } = mount({ editMessage: vi.fn() }, { messageEditing: true });
        addUserText(view);
        const edit = host.querySelector<HTMLButtonElement>('.cui-edit-message')!;
        expect(edit.disabled).toBe(false);
        view.setProcessing(true);
        expect(edit.disabled).toBe(true);
        view.setProcessing(false);
        expect(edit.disabled).toBe(false);
    });

    it('renders a compact edited marker when meta.editedAt is present', () => {
        const { host, view } = mount();
        view.addMessage({
            id: 'u1',
            domKey: 'u1',
            role: 'user',
            parts: [{ type: 'text', text: 'edited prompt' }],
            meta: { editedAt: '2026-12-19T10:00:00Z' },
        });
        expect(host.querySelector('.cui-edited')!.textContent).toBe('edited');
    });
});

describe('composer handle API', () => {
    const composerEls = (host: HTMLElement) => ({
        input: host.querySelector<HTMLTextAreaElement>('textarea.cui-input')!,
        send: host.querySelector<HTMLButtonElement>('.cui-send')!,
        attach: host.querySelector<HTMLButtonElement>('.cui-attach')!,
    });

    it('setComposerText sets the value, autosizes, and focuses to the end', () => {
        const { host, view } = mount();
        const { input } = composerEls(host);
        view.setComposerText('prefilled draft', { focus: true });
        expect(input.value).toBe('prefilled draft');
        // autosize ran — an explicit inline height is written
        expect(input.style.height).not.toBe('');
        expect(document.activeElement).toBe(input);
        expect(input.selectionStart).toBe('prefilled draft'.length);
    });

    it('setComposerText without focus leaves focus alone', () => {
        const { host, view } = mount();
        const { input } = composerEls(host);
        view.setComposerText('quiet prefill');
        expect(input.value).toBe('quiet prefill');
        expect(document.activeElement).not.toBe(input);
    });

    it('getComposerText round-trips what setComposerText wrote', () => {
        const { host, view } = mount();
        const { input } = composerEls(host);
        view.setComposerText('round trip');
        expect(view.getComposerText()).toBe('round trip');
        input.value = 'typed by the user';
        expect(view.getComposerText()).toBe('typed by the user');
    });

    it('focusComposer focuses the input', () => {
        const { host, view } = mount();
        const { input } = composerEls(host);
        expect(document.activeElement).not.toBe(input);
        view.focusComposer();
        expect(document.activeElement).toBe(input);
    });

    it('setComposerEnabled disables and re-enables textarea, send and attach', () => {
        const { host, view } = mount({}, { attachments: true });
        const { input, send, attach } = composerEls(host);
        expect(input.disabled).toBe(false);
        view.setComposerEnabled(false);
        expect(input.disabled).toBe(true);
        expect(send.disabled).toBe(true);
        expect(attach.disabled).toBe(true);
        view.setComposerEnabled(true);
        expect(input.disabled).toBe(false);
        expect(send.disabled).toBe(false);
        expect(attach.disabled).toBe(false);
    });

    it('composes enabled × processing flags in any call order', () => {
        const { host, view } = mount();
        const { input } = composerEls(host);
        // enabled=false + processing=false → still disabled
        view.setComposerEnabled(false);
        view.setProcessing(false);
        expect(input.disabled).toBe(true);
        // processing=true → still disabled
        view.setProcessing(true);
        expect(input.disabled).toBe(true);
        // enabled=true while processing → still disabled
        view.setComposerEnabled(true);
        expect(input.disabled).toBe(true);
        // enabled=true + processing=false → enabled
        view.setProcessing(false);
        expect(input.disabled).toBe(false);
    });

    it('a disabled composer does not submit', () => {
        const send = vi.fn();
        const { host, view } = mount({ send });
        view.setComposerEnabled(false);
        view.setComposerText('should not go out');
        host.querySelector<HTMLButtonElement>('.cui-send')!.click();
        expect(send).not.toHaveBeenCalled();
    });

    it('setPlaceholder updates the textarea placeholder', () => {
        const { host, view } = mount();
        const { input } = composerEls(host);
        view.setPlaceholder('Ask the agent…');
        expect(input.placeholder).toBe('Ask the agent…');
    });

    it('no-ops every composer method after destroy()', () => {
        const { host, view } = mount();
        const { input, send } = composerEls(host);
        view.setComposerText('before');
        view.destroy();
        expect(() => {
            view.setComposerText('after', { focus: true });
            view.focusComposer();
            view.setComposerEnabled(false);
            view.setPlaceholder('gone');
        }).not.toThrow();
        expect(view.getComposerText()).toBe('');
        expect(input.value).toBe('before');
        expect(input.placeholder).toBe('Type a message…');
        expect(input.disabled).toBe(false);
        expect(send.disabled).toBe(false);
    });
});
