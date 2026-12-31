# 06: Doors, hinges and handles

Status: ready-for-agent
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

- [ ] A 3 mm door gap on 18 mm sides puts the cup centre 21 from the door edge
- [ ] Cup and plate holes sit at the same height once assembled, including the `G/2` offset
- [ ] A 717 × 397 door gets 2 hinges and a 2097 × 597 door gets 4
- [ ] A gap that puts `K` outside 3-7 is reported as an error
- [ ] Switching the hinge side moves both the hinge and handle holes
