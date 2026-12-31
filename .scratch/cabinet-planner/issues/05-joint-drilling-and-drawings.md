# 05: Joint drilling and panel drawings

Status: resolved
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

- [x] When two panels are assembled, their matching Minifix and dowel holes line up. A test checks this from the panels' 3D positions
- [x] Every hole is dimensioned from the same two finished edges, and the drilled face is named
- [x] Left and right sides are mirrored correctly
- [x] The bolt hole depth shows as unconfirmed until confirmed

## Comments

- **Measuring edges:** every hole is measured from the panel's front edge and its left or bottom end, whichever it has. Holes in an end are also measured from the panel's lower, left or front face. Joint positions are whole mm from the front, so any rounding in the cut size falls at the rear.
- **Shelf pins:** the shelf rests on the pins, so they are centred 2.5 below its underside: 348.5 up by default. This assumes plain Ø5 pins. For pins with a different support, the shelf only sits slightly higher or lower, because all four holes are level.
- A spare set of pin holes is left out if the shelf or its pins would not fit there. This does not happen at any size the template allows with 18 mm boards: the lowest cabinet (200) has pins at 56.5, 88.5 and 120.5, clear of the joints at 9 and 191.
- **Views:** each drilled face is a separate view, never mirrored, with the front edge at the bottom. Nothing is shown through the panel. Drilled ends are strips beside it. The left side therefore has its bottom end on the right, and the right side has it on the left.
- Dimensions are running dimensions from the thick edges. Holes drilled the same way share a letter, explained below the views.
- **Opening a drawing:** the first click in 3D selects the cabinet, and a click on a panel of the selected cabinet opens its drawing. In the panel list, each panel is a button.
- **Unconfirmed values** are saved with the project. Changing one makes it unconfirmed again. A bolt hole depth over 16 is refused, because it would nearly go through an 18 mm side.
- Side and door drawings are incomplete until issue 06 adds hinge and handle holes.
- **For the owner:** the bottom's cam holes are 52 from the cabinet's outer side and 50 from its front and rear. The 3D view puts the legs at 60 and 60, so they would cover the cams. The plan gives no leg positions. Fit the legs further in, or after tightening the cams.
- **For issue 09:** two holes 12 deep drilled from opposite faces of an 18 mm divider meet if they are at the same place.
