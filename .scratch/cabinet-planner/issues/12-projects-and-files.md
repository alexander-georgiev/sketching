# 12: Projects and files

Status: resolved
Blocked by: 02

## Goal

Keep several projects in the browser, and move them between computers as files.

## Scope

- A project list: create, open, rename, duplicate and delete
- Saving a project to a file and opening one from a file
- A format version in saved projects

## Done when

- [x] Changes to one project never affect another
- [x] A project saved to a file and opened again is identical
- [x] Opening a file adds a project and never overwrites one
- [x] A damaged or unrelated file gives a clear message and changes nothing
- [x] Deleting a project asks for confirmation

## Comments

- Rename, duplicate, save and delete act on the current project. A new, duplicated or opened project becomes the current one.
- Deleting the current project opens the one used before it. Deleting the last one opens a new, empty project.
- Opening a file keeps the project's name, even if another project already has it.
- Each project has its own key in browser storage, so tabs with different projects do not affect each other. Tabs with the same project follow each other's changes. If both change it at the same moment, the last change wins.
- Saved data that cannot be read is left in browser storage, and a message says so.
- The project saved by the earlier version is moved to the new storage, and removed from the old place only once the copy is saved.
- Missing fields get their defaults, unknown fields are kept, and cabinet dimensions must be within the template's limits. Narrowing those limits later would make some saved projects unreadable, so that needs a new format version and a conversion.
