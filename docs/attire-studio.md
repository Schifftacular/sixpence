# Attire Studio

Four 3D fitting rooms in Explore → Tools. Play in Explore, keep in Plan: a look is a draft on the device until the couple adds it to their plan.

Quality bar: a dress-up game you'd find on Steam. Game-quality light, motion and sound, not a form. All art, characters and names are original and generated in code (no downloaded models or textures).

## Rooms

| Room | Set | Signature |
|---|---|---|
| The gown (`/attire/gown`) | Atelier: daylight windows, marble pedestal, chandelier | Twirl (the skirt flares and settles), drag the waistline, drag the train along the floor, cinematic reveal |
| The suit (`/attire/suit`) | Tailor's shop: wall of cloth bolts, paneled walls | Tap a bolt on the shelves to try that cloth; rent / buy / made to measure changes the price and the to-dos |
| Bridesmaids (`/attire/bridesmaids`) | Lineup studio, backdrop tinted by the party color | Party of 1–10, "Everyone / Just Maya" switch, color story (all matching, ombre down the line, mixed palette), drag the hem to snap the length, match the bride's bouquet |
| Groomsmen (`/attire/groomsmen`) | Lineup studio | Start from the groom's suit ("same as the groom", "groom stands out", black tie, relaxed), ties as a color story, formations |

The hub (`/attire`) shows four arched doors with each room's current look.

## Interaction

- The figure is the menu: hotspots on the figure jump to the step that changes that part.
- Every option card previews the choice (a drawn dress, suit, neckline or fabric sample).
- "Everyone / Just this one" (party rooms): an Everyone change clears one-off changes to the same field only. This is a core mode, as in the Table Studio.
- Undo/redo (Cmd-Z), autosave to the wedding (`studio_draft`, studio `attire:<kind>`) so both partners see the same look, with a copy in `localStorage` key `sixpence.attire.<weddingId>.<kind>`. See "Shared studio drafts" in docs/architecture.md.
- Sound is synthesized (WebAudio, no files) and can be turned off; it's remembered per device. Short haptics where the phone allows.
- Price chip always in view. It pulses when the range moves and shows "Over plan" in brass, never red.
- Reveal: cinema bars, a camera sweep (with a twirl in the atelier), photos as JPEG downloads, cost breakdown, attire budget comparison and "Add these to my plan".

## Plan and budget

`addAttireToPlan` (src/actions/attire.ts) re-makes the to-dos on the server from the draft (`planTasks`), dated back from the wedding date (never in the past), category `attire`, `template_key = attire:<key>` so adding twice doesn't duplicate. It writes an activity row. It never changes the budget; the reveal shows the attire line's target and what's booked next to the look's range. Party attire is usually paid by the party, so the couple's share there is the flowers.

To-dos from a fitting room link back to it (task-help).

## Code

- `src/lib/attire/model.ts`: pure model (looks, party rules, costs, plan tasks, history). Tests: `src/lib/__tests__/attire.test.ts`.
- `src/components/attire/engine/`: three.js (body, gown, suit, materials, stage with rooms, camera, twirl, reveal, drag helpers).
- `src/components/attire/steps.tsx`: the steps of each room. `attire-room.tsx`: the room shell. `attire-hub.tsx`: the doors.
- Dev preview without sign-in: `/dev/attire/room?kind=gown` (not in production builds).

## Not yet

- Saving named versions to the account (drafts are per device for now).
- Real shop links for the look.
- Performance tuning of the twirl on older phones (rebuilds the skirt ~30 times a second for 2 seconds; respects reduced motion).
