# IR-04: Space Admin Fields screen loads no fields for any entity

| | |
| --- | --- |
| **Status** | Open |
| **Component** | OpenText Core Software Delivery Platform 27.1: Space Admin › Entities › Fields |
| **First seen** | 2026-12-14 |
| **Last updated** | 2026-12-14 |
| **SDP defect** | #20017 |
| **Workaround** | None. Fields can still be read by querying entities through the REST API |

## Summary

The Fields screen in space settings shows no fields for any entity, and list values don't load. Fields and
list values can't be viewed or added in the UI.

## What happened

Opening **Space Admin › Entities**, selecting any entity and opening **Fields** shows an empty field
list, with **Show all fields** selected. List values are also broken.

The same screens work as expected on an on-premise SDP instance.

## What we expected

The Fields screen lists each entity's built-in and user-defined fields, and an admin can add a field.

## Steps to reproduce

1. Sign in as a space admin.
2. Open Space Admin › Entities and select an entity, for example User Story.
3. Open **Fields** and select **Show all fields**.

## Evidence

- No fields are shown for any entity.
- Field metadata requests through the REST API have returned no fields for any entity type during
  recent work. Querying entities with named fields still works, for example reading a story's
  `story_points`, `description` and `phase`.

## Root cause (our analysis)

The UI screen and the field metadata API both fail, while entity data reads correctly, so the failure looks
like it is in loading field metadata for the space, not in the data. It may be related to
[IR-02](IR-02-workspace-lists-tab-waste-category-error.md), where the workspace Lists tab fails to resolve a
field reference. To be confirmed by OpenText.

## Workaround

None in the UI. Field names can be confirmed by requesting them on an entity query. We are not adding
fields or list values until the tenant is healthy, so the Story Readiness option to read acceptance criteria
from a dedicated field is on hold. Reading them from the description still works.

## Suggested fix

Let the Fields screen and the metadata endpoint return the fields that resolve when one fails, and report
which field failed.

## Notes

- **2026-12-14**: Report created.
