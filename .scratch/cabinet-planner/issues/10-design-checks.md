# 10: Design checks

Status: ready-for-agent
Blocked by: 04, 06

## Goal

Stop designs that cannot be built from reaching the workshop, and point out risky ones.

## Scope

- All errors and warnings in plan section 5, in one list
- Clicking an entry selects the cabinet or panel it is about
- Errors disable the exports and say why
- An editable shelf span limit

Checks for templates that do not exist yet are added with that template.

## Done when

- [ ] Each error and warning has a test with a design that triggers it
- [ ] Hole collisions are found between holes drilled from opposite faces of a panel
- [ ] Every default template passes with no errors
- [ ] Warnings never block an export
