# Sent-message editing

`chat-ui` supports inline editing of already-sent user messages as an opt-in interaction primitive. The core boundary is deliberate:

- the **view** owns only the ephemeral editor UI and emits user intent;
- the **host** owns transcript mutation, downstream-turn removal, cancellation, provider-state reconciliation, persistence, and regeneration.

The view never truncates the transcript itself. Visible rollback must not imply that provider context, tool execution, files, cost records, or application side effects were rolled back.

## Enabling

```ts
const view = createChatView(el, {
  transport: {
    send,
    editMessage(edit) {
      // Apply the host-owned rewrite and regeneration.
    },
  },
  features: { messageEditing: true },
});
```

`editMessage` receives:

```ts
{
  id,           // original message id
  domKey,       // stable update key when present
  text,         // replacement raw prompt
  previousText, // raw prompt before editing
  message,      // complete original ChatMessage
}
```

## Eligibility

Editing renders only for `role: 'user'` messages that are not queued or streaming. Raw source text is resolved in this order:

1. `meta.editableText`, when the host supplies a string;
2. exactly one `text` part;
3. otherwise not editable.

The explicit metadata path is important for hosts that render prompts as sanitized HTML, markdown, or application-specific mixed parts. Attachments are not editable through the built-in editor; a host that can safely preserve them may still opt in through `meta.editableText` and use the original `message` object in the edit payload.

## Host operation

The expected host sequence is:

1. cancel or invalidate any active/stale generation when necessary;
2. replace the edited interaction in authoritative conversation state;
3. remove interactions after that turn;
4. push `updateMessage`/`removeMessage` changes to the view;
5. start regeneration and push the new assistant interaction;
6. set `meta.editedAt` on the rewritten interaction when the change is applied.

`meta.editedAt` does not preserve versions or branches; it only renders a small `edited` transparency marker.

## Editing UI contract

- Save means **Save & regenerate**; there is no save-only mutation in v1.
- Save is disabled while the text is unchanged or blank.
- `Esc` cancels and returns focus to the Edit button.
- `Ctrl/Cmd+Enter` saves outside IME composition.
- Only one edit session is open at a time.
- Editing is disabled while the host reports processing.

The warning copy is intentional and should not be hidden by host themes: saving replaces the message and removes later turns.
