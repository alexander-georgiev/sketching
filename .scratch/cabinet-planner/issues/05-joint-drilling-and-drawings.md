# 05: Joint drilling and panel drawings

Status: ready-for-agent
Blocked by: 03

## Goal

Click a panel and see a dimensioned drawing with every joint and shelf-pin hole.

## Scope

- Holes on panels: position, diameter, depth, and the face or edge they are drilled into
- Minifix and dowel holes (plan section 4.5)
- Shelf-pin holes (plan section 4.6)
- A shared 2D drawing structure, shown as SVG and later reused by the PDF
- Marking unconfirmed values on drawings, with a setting to confirm each one

## Done when

- [ ] When two panels are assembled, their matching Minifix and dowel holes line up. A test checks this from the panels' 3D positions
- [ ] Every hole is dimensioned from the same two finished edges, and the drilled face is named
- [ ] Left and right sides are mirrored correctly
- [ ] The bolt hole depth shows as unconfirmed until confirmed
