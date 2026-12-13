# Evently design

Refined in M5.2. This section covers authenticated discovery at `/discover`. Impeccable mode is **Operate**. Eventbrite informs search prominence and scanability. Evently uses its own editorial composition and typography.

## Hierarchy

1. **Header.** Keep Evently branding and the existing account navigation.
2. **Search.** Put visible “Event name” and “Venue” labels, their inputs, and one “Search” button directly below the header. Submit either field alone or both together. Keep the entered values visible when a category changes or a search fails. Below search, show a compact date and price toolbar with active values and a “Clear filters” action. The date popover offers UTC presets and custom bounds, and the price popover accepts minimum and maximum values. Escape dismisses either popover and returns focus to its trigger.
3. **Compact heading.** Place “Discover events” between search and category navigation. Keep the first listings close to the filters.
4. **Categories.** Use flat text controls above the results, starting with “All events.” Derive category labels from the unfiltered upcoming list, deduplicated case-insensitively, and send the selected label as the API’s exact category filter. Mark the selection with an underline and a programmatic pressed state.
5. **Listings.** Use “Upcoming events” by default and “Search results” when filters are active. Set the date first in burnt orange, then the event title, local time, venue, price, and availability or booking action. Keep the event title and decision-making details easy to scan across columns. Use whitespace and alignment for grouping, with no outer card border or shadow. Booking actions enter the approved booking interface.

## Type, colour, and spacing

- **Type.** Proposed pairing is Baskervville for the homepage heading and event titles, and Source Sans 3 for navigation, search, and metadata. Use a system serif and system sans as fallbacks. Aim for a 36–56 px page heading, 22–26 px event titles, and 16 px body text. Reserve serif styling for headings so controls and dates scan quickly.
- **Colour.** Warm ivory `#F8F1E7` for the page, ink `#272019` for primary text, muted ink `#66584E` for metadata, and burnt orange `#9E381D` for the main action and date emphasis. Use `#78311E` for focus and `#8A786A` where a control boundary needs contrast. The proposed orange and both text colours meet 4.5:1 against ivory.
- **Spacing.** Use a 4 px base with 8, 16, 24, 32, and 48 px steps. Share the main left edge across search, category navigation, and results. Use a three-column grid on wide screens, two on medium screens, and one on phones. Stack search fields on narrow screens and let categories wrap. Long titles and venues wrap without hiding prices or actions.
- **Surfaces.** Use flat fills and minimal rounding on controls. Leave out gradients, glass effects, decorative badges, and nested cards.

## Imagery

Reuse the original Evently ticket motifs as decorative category artwork. Keep API-supplied facts in text and show an unillustrated listing for unmatched categories. At phone widths, artwork sits beside the event facts as a compact thumbnail. The public landing photographs remain on the landing page.

## Behavior and states

- On entry, request `GET /api/events`. Submitted name, venue, and category filters use `GET /api/events/search` with only populated fields. The two search inputs apply together as AND filters. Clearing filters returns to the upcoming list. Existing authenticated access applies.
- Render names, dates, venues, prices, and availability from the current response. Display times in the visitor’s local timezone. A zero-seat event reads “Sold out.” If a visible event reaches its start time, show “Started” and remove the booking action. The booking API remains authoritative when inventory changes between browsing and booking.
- Preserve the form through loading, empty results, and errors. Announce result updates in a polite live region without moving keyboard focus. Provide “Clear filters” for no matches, separate copy when no upcoming events exist, a retry action for failed loads, and the existing sign-in flow for an expired session.
- Use semantic landmarks, labelled form controls, keyboard-operable category buttons, and visible focus. Use text for state alongside colour, keep action targets at least 44 px tall, and avoid motion that delays reading or interaction.

## Build acceptance after approval

Check the homepage at 390, 768, and 1440 px with real API responses and a keyboard. Verify search is directly below the header, search and category filters combine correctly, long content wraps, every availability state reads clearly, and loading or missing artwork never blocks browsing. Confirm that discovery hands off to event details and restores applied filters on return.


## M5.1 public landing and authentication

The public root implements the supplied `evently-reference/index.html`, `style.css`, and `tickets.js` composition. It uses Baskervville and Source Sans 3, the original ivory and rust palette, “Your ticket to what's next.”, five original SVG tickets, the three-photo editorial section, and the dark footer.

The ticket entrance runs for 850 ms with 120, 200, 280, 360, and 440 ms delays. Hover lifts and scales the selected ticket over 450 ms with the original easing and transforms. The entrance releases the transform when it finishes so hover can take over. Reduced motion preserves the resting fan and disables entrance and hover movement.

Login and registration share an ivory form panel, branding that links home, the same validation and submission logic, and a password visibility button inside the input boundary. Both brand panels stack below the form on phones.

- **Login.** “Welcome back.” sits opposite a forest-green `#344B3E` panel. The original CULTURE ticket sits behind at −14° and the original LIVE ticket in front at +12°. “See you out there.” appears in warm ivory underneath.
- **Registration.** “Make your next plan.” and a short description introduce the form. The burnt-orange `#9E381D` panel uses the small EVENTLY. mark and Baskervville arranged vertically as “Good / things / happen / live.” The copy uses ivory `#F8F1E7`, with “happen” in italic ochre `#D8AC72`. A dashed line and decorative barcode finish the panel.

The landing still uses the original photography. Its ticket artwork, text category row, and photo sections now use semantic category links with keyboard focus. All shortcuts route to `/discover?category=…` and retain that destination through authentication. CULTURE maps to Culture, SPORT to Sports, LIVE to Music, TECH to Technology, and COMEDY to Comedy. The Listen, Play, and Discover photo links use Music, Sports, and Culture. [Asset credits](frontend/ASSETS.md)


## M5.2 booking and organizer

Event details pair the event facts with quantity selection and an estimated total. The confirmation and My Bookings reuse a ticket record with a perforation, status, quantity, and the total returned by the server. Upcoming, Past, and Cancelled partition the existing history. Sold-out event details state their availability and omit purchase controls.

**Organize an event** opens sign-in with Event Organizer selected. The organizer workspace uses a forest-green header and an ivory sidebar with **Manage events** and **Create event**. At narrower widths the sidebar becomes a navigation row. The management table keeps event details and row actions together when it reflows on phones. Its summary counts only upcoming and sold-out events in the current API response.

The route determines the workspace. Staff use **Switch to customer view** to leave `/admin` and **Switch to Organizer** in the customer account controls to return. The organizer header and navigation appear only in the staff workspace. The reference patterns are a dedicated event workspace, a distinct organizer entry, and an event list with creation and management actions. [Eventbrite Workspaces](https://www.eventbrite.com/blog/eventbrite-workspaces-navigation/) · [BookMyShow Event Management](https://in.bookmyshow.com/event-management/) · [Ticket Tailor dashboard guide](https://help.tickettailor.com/en/articles/16860588-where-can-i-find-settings-in-ticket-tailor)
