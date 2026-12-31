# 06: Doors, hinges and handles

Status: resolved
Blocked by: 05

## Goal

Doors come with correct hinge and handle holes, worked out from the door gap alone.

## Scope

- Hinge profiles, with Samet Master as the default (plan section 4.4)
- Hinge count from door height and weight
- Cup and screw holes on doors, plate holes on sides
- Handle size per project with a per-cabinet override, and handle holes (plan section 4.8)
- The one-door base template, hinged left or right
- A control that opens and closes the doors in 3D

## Done when

- [x] A 3 mm door gap on 18 mm sides puts the cup centre 21 from the door edge
- [x] Cup and plate holes sit at the same height once assembled, including the `G/2` offset
- [x] A 717 × 397 door gets 2 hinges and a 2097 × 597 door gets 4
- [x] A gap that puts `K` outside 3-7 is reported as an error
- [x] Switching the hinge side moves both the hinge and handle holes

## Comments

- **For the owner, before drilling:** ten values are now unconfirmed. The new ones are the diameter and depth of the screw holes for the hinge cup and for the mounting plate. No source gives them, so they are assumed to be small pilot holes, Ø2.5 × 10 deep, which can be enlarged. The supplier's drawing confirms the Ø35 cup, 12.5 deep, with screws 48 apart and 6 further from the door's edge.
- **The plan contradicts itself above 753 high:** such a door gets a third hinge in its middle, exactly where the plan puts the shelf. The holes are drilled as planned, but the cabinet and the drawings of the door and side get a warning. The same happens from 263 to 280 high. Solving it needs a rule for moving the shelf or the hinge.
- **Hole collisions:** none in the default cabinets. In base cabinets 263-265, 269-283 and 315-329 high, shelf-pin and plate holes run into each other. Issue 10 has to report these.
- **Rounding:** the first and last hinge are exactly 100 from the door's ends. Hinges between them are rounded to whole mm from the door's bottom end. The side gets the same heights plus half the door gap, so its positions end in .5 with a 3 mm gap.
- **Errors:** a door gap the hinge cannot achieve, a door beyond the hinge limits, a door too low for its hinges, and a handle that does not fit. The holes in question are left out, and the drawings of the panels involved say not to drill from them. A hinge is taken as 60 long, scaled from the supplier's photo, so a door needs to be at least 260 high. A handle needs 15 beyond its farther hole.
- **Doors are measured from their left and bottom edges**, like other panels. The cut size is rounded, so a door can be up to 0.5 off its finished size. The key to the drawing therefore also gives the cup's distance from the hinged edge: measure from there.
- **Handle holes** are drilled from the front and shown in both faces, marked "through".
- **Hinge profile:** Samet Master 110° is the only one, so there is no choice in the app.
- The door gap can be set from 0 to 10 in the sidebar. The default hinge and plate allow up to 4.
- **3D:** doors turn 80° about their outer front edge, which is close to how a concealed hinge moves. This keeps neighbouring open doors apart.
