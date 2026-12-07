# Recon map: the top 5 wedding planning apps (iOS + web)

Scope: the features that most of the top five couple apps share, mapped against what Sixpence already does, so the overlapping ones can be rebuilt Sixpence's way.
For: Sixpence, the free couple-first wedding planner (this repo).
Date: 2026-12-07

This is a clean-room study. It uses public App Store listings, the apps' own marketing and help pages, and earlier research in the project folder. No accounts were used, nothing was scraped, and no code, copy, names or art was taken. `replica/screens/` is empty on purpose: no screenshots of the originals were saved.

## Which five, and why

Ranked by the number of US App Store ratings, the best public signal of how many people use each app (Similarweb and Sensor Tower hide download counts behind accounts).

| # | App | Owner | US App Store rating | Ratings | Model |
| --- | --- | --- | --- | --- | --- |
| 1 | The Knot Wedding Planner | The Knot Worldwide | 4.9 | 224K | Vendor ads, registry, paper |
| 2 | Zola Wedding Planner | Zola | 4.9 | 100K | Registry margin, paper, vendor ads |
| 3 | Wedding Planner by WeddingWire | The Knot Worldwide | 4.8 | 46K | Vendor ads |
| 4 | Joy: Wedding App & Website | Joy (WithJoy) | 4.8 | 8.7K | Registry, paper |
| 5 | Bridebook | Bridebook (UK's largest) | 4.8 (UK store) | ~10K UK | Venue and supplier marketing |

Close runners-up: Appy Couple (paid, $99 a year) and Honeyfund (cash registry only). Both are single-job tools rather than planners.

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | The Knot, App Store listing | https://apps.apple.com/US/app/id457941553 | 4.9, 224K ratings; features list |
| 2 | The Knot, planner app page | https://www.theknot.com/wedding-planning-app | checklist, vendor messaging, website, registry, day-of timeline |
| 3 | The Knot on Similarweb | https://www.similarweb.com/app/apple/457941553/ | store rank, similar apps |
| 4 | Zola, App Store listing | https://apps.apple.com/us/app/-/id852691916 | 4.9, 100K ratings; contact collector, seating PDF, budget reminders |
| 5 | Zola, app page | https://www.zola.com/wedding-planning/app | vendor messaging, SMS to guests, Gift Tracker |
| 6 | WeddingWire, App Store listing | https://apps.apple.com/US/app/id316565575 | 4.8, 46K ratings; 360 tours, community |
| 7 | Joy, App Store listing | https://apps.apple.com/app/id994411720 | 4.8, 8.7K ratings; guest schedules, travel, ride share |
| 8 | Joy, guest app page | https://withjoy.com/app | photo sharing, guest book, hotel blocks, contact collector |
| 9 | Bridebook, App Store listing (US and UK) | https://apps.apple.com/app/id1200853011 | partner linking, venue deals, destination search |
| 10 | Project market study | /mnt/project-files/market-research/wedding-saas-market-study.md | business models, pain points |
| 11 | Project app catalog | /mnt/project-files/inspiration/wedding-apps-and-games-catalog.md | the wider App Store sweep |

## Core loop

All five share one loop: set a date and a budget, get a dated checklist, build a guest list, find and book vendors, then send guests to a website where they RSVP and find the registry. The website and registry are where the incumbents make money, so every one of them pushes couples there.

## Screens (the shared set)

Screen IDs are the common screens across the five, not one app's.

| ID | screen | how you reach it | purpose | key components | states seen | in Sixpence |
| --- | --- | --- | --- | --- | --- | --- |
| S01 | Home with countdown | app open | "how long, what's next" | countdown, next tasks, progress | new couple, mid-plan | Home |
| S02 | Checklist | tab | dated tasks | grouped list, due date, check, add | empty (generated), overdue | Plan > To-do |
| S03 | Budget | tab | plan vs spent | category rows, totals, add expense, reminders | no budget yet, over plan | Plan > Budget |
| S04 | Guest list | tab | who's invited, RSVPs | household rows, filters, counts, export | empty, partial replies | Plan > Guests |
| S05 | Contact collector | link sent to guests | guests type their own address | public form, thank-you | open, closed | **new**: /collect/[slug] |
| S06 | Seating chart | from guest list | guests at tables | table cards, unseated list, drag, PDF export | empty, overfull table | **new**: Guests > Seating |
| S07 | Vendor search | tab | find vendors nearby | category chips, map/list, filters | no results | Explore > Vendors & venues |
| S08 | Vendor profile and message | from search | contact a vendor | photos, reviews, message box | | Vendor page + **new** inquiry note |
| S09 | My vendors | tab | booked and shortlisted | status per category | | Plan > Vendors |
| S10 | Website editor | tab | build the guest site | sections, design, preview, publish | draft, live | **new**: Plan > Website |
| S11 | Public website | link | guests read details | hero, countdown, schedule, travel, registry, FAQ, RSVP | password, unpublished | **new**: /site/[slug] |
| S12 | Registry | tab or site | gifts and cash funds | store links, fund cards with goal | empty | **new**: in the website editor |
| S13 | RSVP (guest) | site or link | reply for a household | name lookup, per-guest yes/no, meal | not found, closed | /rsvp/[token] + **new** name lookup |
| S14 | Save-the-date | tab | announce the date | card, design, send | | **new**: website > Save-the-date |
| S15 | Inspiration | tab | browse and save | galleries, boards, quiz | | Explore > Ideas, Saved |
| S16 | Partner invite | settings | plan together | invite link, roles | | People |
| S17 | Day-of timeline | tab | run of show | time rows, owners | | Plan > The Day |

## Flows

```
F01 Collect guest addresses (Zola, Joy, Knot)
    S04 guest list -> copy collector link -> guest opens S05 -> submits -> S04 "replies to confirm" -> accept
    happy path clicks (couple): 3 (copy link, open review, accept)
    edge: guest already on the list (match by name), duplicate submissions, link off, spam

F02 Seat the guests (Knot, Zola, Joy)
    S04 -> S06 -> add tables -> pick a guest -> pick a table -> print
    happy path clicks: 2 per guest
    edge: table over capacity, guest declines after seating, household split across tables

F03 Build and publish the website (Knot, Zola, WeddingWire, Joy)
    S10 -> fill sections (story, schedule from events, travel, registry, FAQ) -> preview S11 -> publish
    happy path clicks: about 6 with defaults filled from the plan
    edge: no date yet, no events yet, not published, sending turned off

F04 Guest RSVPs from the website (Knot, WeddingWire, Joy)
    S11 -> RSVP -> type name -> pick household -> S13 -> submit
    happy path clicks: 4
    edge: name not found, two households match, RSVPs closed

F05 Give to a cash fund (Zola, Knot, Joy)
    S11 registry -> fund card -> the couple's Venmo / PayPal / Zelle
    edge: no handle given, goal reached

F06 Write to a vendor (Knot, Zola, WeddingWire)
    S09 vendor -> "Write to them" -> note filled with date, guests, budget -> copy or open email
    edge: no vendor email, no date yet
```

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| Countdown | big (site hero), small (home) | no date, past | S01, S11 |
| Section card (editor) | text, list, links | empty, filled | S10 |
| Fund card | with goal, no goal | no handle | S11, S12 |
| Table card | round, long | empty, full, over | S06 |
| Guest chip | seated, unseated, child, plus-one | selected | S06 |
| Public form | collector, name lookup | sent, error, closed | S05, S11 |
| Copy-link field | | copied | S04, S10 |

## Inferred data model (the parts Sixpence lacks)

```
WebsiteSettings  wedding_id, slug, published, headline, story, faq [{q,a}],
                 travel_note, hotels [{name,url,code,book_by,note}],
                 registries [{store,url}], funds [{title,note,goal,venmo,paypal,zelle}]
                 evidence: S10, S11, S12 on Knot, Zola, Joy
                 confidence: high (shape), guess (exact fields)

SeatingTable     id, wedding_id, name, seats, shape (round|long), sort
Guest.table_id   which table a guest sits at
                 evidence: Zola "drag-and-drop seating that pulls names from the guest list and exports to PDF"
                 confidence: high

AddressReply     id, wedding_id, names, email, address, note, household_id (match), status (new|accepted|dismissed)
                 evidence: Zola Contact Collector, Joy Contact Collector
                 confidence: medium (they write straight to the list; Sixpence stages it so the couple confirms)
```

Relationships: Wedding 1-1 WebsiteSettings, Wedding 1-n SeatingTable 1-n Guest, Wedding 1-n AddressReply 0-1 Household.

## Feature matrix

See `features.csv`. 31 rows. Must 14, should 9, could 8. Seven are `skip`.

## Out of scope (cannot or should not be cloned)

- Vendor review networks (Knot, WeddingWire: 3M+ reviews) and the vendor network itself.
- The registry store, drop-shipping, gift returns: retail partnerships. Sixpence links to the couple's own registries and payment handles instead.
- Paper shops and print partners.
- The Knot's Peace of Mind rebooking guarantee: an insurance-style program.
- SMS to guests: costs money, and outbound messages stay off by project rule.
- WeddingWire's community forum: the users are the product.

## Size

Screens 17 (8 already in Sixpence, 9 new or extended), flows 6, new entities 3. Hard parts: keeping public pages safe (all of them stay off until the couple turns sending on, in production only), matching guest replies to the right household without guessing, and a seating chart that works by tap on a phone. Size: M.
