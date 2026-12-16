# Agent task template

Copy this into the task description when assigning work to an AI coding
agent. Tasks missing any of these sections are under-specified.

## 1. Context and problem

What exists today, and what is wrong or missing. Link the relevant files.

## 2. Scope and non-goals

What this task covers — and, explicitly, what it must not touch.

## 3. Relevant interfaces

The contracts the change must satisfy: `SignalCollector`, `SignalResult`,
`AssessmentRule`, `TransportOptions`, etc. Quote signatures.

## 4. Acceptance criteria

Checkable statements, e.g. "a collector that throws SecurityError produces
status `denied` with errorCode `ERR_DENIED`".

## 5. Failure cases

The paths that must degrade gracefully and the status each must produce.

## 6. Tests to add or update

Named files and named cases.

## 7. Documentation changes

Which docs move with the code (dictionary, catalogue, README, CHANGELOG).

## 8. Security and privacy considerations

Data minimisation check, transmission check, trust-boundary check.
