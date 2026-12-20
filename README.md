# H&F Hotel: office and boardroom booking (demo)

**H&F Hotel** is a booking app for a law firm's shared spaces: hotel offices (drop-in private offices), boardrooms and loaner laptops. Staff pick a day, see what's free on a list or on the office floor plan, and book it. Admins see everyone's bookings on a calendar and can book or cancel for others.

It's a React Native app built with Expo, so one codebase runs on the web and on phones. In the firm it runs as a website and as a Microsoft Teams tab, with Supabase providing sign-in, the database and live updates.

This is a demo copy. Harbour & Finch LLP, its staff, the room names and the floor plan labels are all made up. The Supabase backend is replaced by sample data that lives only in the browser tab.

## The problem it solves

Hotel offices and boardrooms were booked through shared Outlook mailboxes and by asking at Reception:

- **No single view.** To find a free room you had to open each mailbox calendar, or ask around.
- **Double bookings.** The shared mailboxes accepted overlapping bookings, so two people could turn up for the same room.
- **Repeat meetings were fiddly.** Monthly meetings such as "first Thursday of the month" had to be entered by hand, and holidays checked one by one.
- **No overview for admins.** There was no easy way to see who had booked what, to book for someone else, or to report on how much the rooms were used.

## Before and after

| | Before | With H&F Hotel |
|---|---|---|
| Finding a free room | Open each shared mailbox calendar, or ask Reception | One page lists every hotel office, boardroom and laptop for the day, with free or booked times. An office map shows the same on the floor plan |
| Double bookings | Possible | Blocked. The database refuses overlapping bookings of one room, and the booking form greys out taken times |
| Repeating bookings | Entered by hand | Repeat every week, or every month on the nth or last weekday (Outlook-style). BC and federal statutory holidays are skipped automatically. An **Extend** button continues a series that's about to end |
| Changing a booking | Cancel and rebook | **Change** a single date or all upcoming dates of a series. A clash is skipped and listed, not silently lost |
| Getting it into Outlook | Typed in again | **Add to Outlook** downloads a calendar file: shown as Free, with a 30-minute reminder, and a series stays one series |
| Admin overview | None | A week or month **Calendar** of everyone's bookings, **Book for** someone else, cancel any booking, a monthly **usage report** (CSV for Excel), and the admin list managed in the app |
| Meeting details | In an email | A subject (required for boardrooms) and notes. A Zoom or Teams link in the notes gets an **Open link** button |

## How to run the demo

**Live demo:** https://jamneria.github.io/hotel-booking-demo/ (no install needed)

1. On the sign-in screen, under **Demo: sign in as**, click **Casey Lin** (staff). Any password also works for the sample accounts.
2. **Rooms:** pick a day and switch between Hotel offices, Boardrooms and Laptops. Click **Book** on a free room, choose times, and try **Repeat**. Afterwards, **Add to Outlook calendar** downloads the calendar file.
3. **Office map:** the same rooms on the floor plan, outlined in green (free), red (booked) or purple (your booking). Click a room to see and book it.
4. **My bookings:** change, extend or cancel bookings. Casey has a weekly team meeting with a meeting link.
5. Reload the page, then sign in as **Morgan Price** (admin) to see the **Calendar**, usage report, staff accounts and admin list.

**On your computer:** run the app from the source.

```sh
npm ci
npx expo start --web
```

## What's different from the real app

- **No server.** `lib/supabase.ts` is a stand-in for the Supabase client. It answers the app's queries from sample data in memory, with the same rule against overlapping bookings. Everything else in the app is the working code.
- **Nothing is saved.** A reload starts over with fresh sample bookings, placed on the coming workdays so the demo never looks out of date. Sign-in isn't kept across reloads either.
- **No emails.** Password reset links, which the real app sends by email, are not sent.
- **Made-up names.** The firm, staff, emails (`@harbourfinch.example`), boardroom names (Cedar, Maple, Birch) and every name on the floor plan are fictional.

## Files

- `app/`, `components/`, `hooks/`, `lib/`: the app source (Expo Router screens, shared components, data hooks, and helpers for availability, holidays, repeats and calendar files)
- `lib/*.test.ts`: self-checks for the helpers. Run one with `node --experimental-strip-types lib/holidays.test.ts`
- `docs/`: the built website that GitHub Pages serves (made with `npx expo export -p web`)
- `assets/images/floorplan.png`: the office floor plan with made-up labels

---

2026 © Created for Harbour & Finch LLP by [Jana Angela Neria](https://www.linkedin.com/in/jamneria)
