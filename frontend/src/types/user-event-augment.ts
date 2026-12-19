// Type-only augmentation: works around a type regression in
// `@testing-library/user-event`. The installed 14.x release accepts a
// per-call `delay` option at runtime exactly as earlier 14.x releases did
// (it is simply ignored when a caller manages its own timing, e.g. passing
// `delay: null` to opt out of the default inter-keystroke `setTimeout`), but
// the published `typeOptions` interface for `userEvent.type()` no longer
// lists it -- only `skipClick`, `skipAutoClose`, `initialSelectionStart` and
// `initialSelectionEnd` remain declared. Calling `.type(el, text, { delay:
// null })`, a long-standing and still-supported pattern for keeping fast,
// deterministic tests, is then rejected by the type checker even though it
// matches real `userEvent` behaviour exactly.
//
// Re-declaring the `typeOptions` interface for the exact module instance
// that the library's own `setup`/`api` call chain resolves to (forced below
// by instantiating `Parameters<UserEvent["type"]>` in the same file as the
// augmentation) adds the missing member back via normal TypeScript
// declaration merging. It adds no runtime behaviour: `_typeOptionsSample`
// is never imported or read by any other file.
import type { UserEvent } from "@testing-library/user-event";

declare module "@testing-library/user-event/dist/cjs/utility/type.js" {
  interface typeOptions {
    delay?: number | null;
  }
}

type TypeOptions = Parameters<UserEvent["type"]>[2];
const _typeOptionsSample: TypeOptions = { delay: null };
void _typeOptionsSample;
