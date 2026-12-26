---
title: Core transitions and composition
description: Events, immutable state, ordered commands, and controlled ownership.
---

# Core transitions and composition

A Core component is an immutable state machine:

```text
State × Event → Result<next State × ordered Commands>
```

The same state and event produce the same result. Host effects such as focus, announcement, and activation are returned as commands instead of running inside Core. A host brings the item that a `focus` command names into view.

## Update loop

1. Construct state from explicit input.
2. Send one semantic event.
3. Commit the returned state atomically.
4. Show the accepted state. `follow(listener)` of a controller runs the listener at this point.
5. Execute returned commands in order at the host boundary, and tell the application of each.
6. Publish the accepted revision.

Controlled ownership may reconcile a proposal with application state, but it must preserve internal transient progress required by the component contract. Revisions make stale parent updates observable.

A callback of the application may send the next event. A controller then first tells what is left of the running event, reduces the next one from the state that follows, tells it completely, and returns its result to the callback. [Changes from inside a callback](../../guides/state-ownership.md#changes-from-inside-a-callback) describes what this asks of an application. A sender that decided from a state it read earlier passes that `revision` with its event and is refused with `stale-revision` when the state has moved on.

## Composition

Components combine the same smaller models. A Calendar uses grid movement plus Temporal date arithmetic. A virtualized Listbox keeps the full Core sequence and selection state while Virtual decides which item parts are rendered.

Read [Transitions](../../theory/transitions.md) for the laws and [Composition](../../theory/composition.md) for the component mapping.
