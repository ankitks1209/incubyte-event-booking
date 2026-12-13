# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Customers looking for a specific event or venue, or browsing upcoming events by category. They need to compare dates, venues, prices, and seat availability before booking.
- Customers returning to review their own bookings or cancel an eligible booking.
- Staff entering through organizer sign-in to create, edit, delete, or add seats to events in the administrator workspace.

## Product Purpose

Evently helps people find upcoming events, choose tickets, and manage their bookings. In authenticated discovery, success means a customer can search or scan upcoming events, understand whether an event can be booked, and reach the existing booking interface.

## Capabilities and Constraints

- Discovery uses the authenticated Django event list and search APIs. All displayed event names, dates, venues, categories, prices, and availability come from those APIs. The server decides whether a booking or cancellation is eligible.
- Preserve the approved search-first homepage layout, Evently branding, booking interface, and administrator workspace. Keep authenticated discovery separate from the public landing and account screens.
- Discovery adapts the original ticket artwork to illustrate categories. The public landing carries licensed editorial photographs. There is no event-image field, and the design requires neither a database change nor a remote image service.
- Current API, account, and session behavior is documented in [README.md](README.md) and [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md).

## Brand Commitments

Evently uses plain language grounded in real browsing and booking tasks. Eventbrite is a reference for discoverability and scanning. The approved visual direction is warm ivory, burnt orange, editorial typography, and authentic photography.

## Product Principles

- Put event and venue search where customers can find it immediately.
- Make the facts that determine attendance easy to compare.
- Show availability and account state clearly and honor the server’s decisions.

## Accessibility & Inclusion

Support mobile and desktop browsing, keyboard operation, visible focus, assistive technology, and understandable empty, error, and availability states.


## Public entry

The public landing page lives at `/`. Event discovery and live event data remain behind authentication at `/discover`. Sign-in and registration retain the intended destination, including search filters and fragments. The brand experience introduces Evently while discovery, booking, and staff workflows retain their existing behavior. Landing photography illustrates categories and makes no claim about current listings.
