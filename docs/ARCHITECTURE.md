# Architecture

Allocation Balance maintains committed records and a separate candidate draft. The selected category's desired share is clamped to the available budget after pins. Unpinned peers divide what is left proportionally, then receive any remaining points according to their fractional remainder.

```mermaid
flowchart LR
  API[Silent programmatic setWeight] --> A[Normalize and balance]
  Range[Native range] --> A
  Pointer[Captured pointer on rail] --> A
  A --> P[Pin-preserving draft / 100%]
  P --> V[Tray, brass pans and textual weights]
  P -->|Release or change| C[Commit and announce]
  P -->|Pointer cancellation| R[Restore prior allocation]
```

The graphic is original decorative SVG independent of its accessible inputs. It receives only integer percentage state. Draft rendering never mutates the prior committed records; the real native widgets and the strip use the identical redistribution code.

Specimen Tally stores independent counters. Each local addition is recorded as one outcome in a bounded stack; Undo reverses that exact entry and never guesses from display order. Decorative motions are finite and do not alter counts.

Tolerance Gauge converts normalized millimeters to integer hundredths before calculating the nominal interval and deviation. It derives the same visible status, event payload and caliper markers from that result. The rail scales independently of the text precision so no boundary test is performed on pixel values.
