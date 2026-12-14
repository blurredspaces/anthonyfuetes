// Tour dates, shared by the homepage tour list and the /dash link report.
// Edit this list; shows drop off the homepage the day after their last night.
// Ticket urls go straight to the venue. The homepage adds UTM tags and click tracking on its own (assets/track.js).
const SHOWS = [
  { start: '2026-12-17', venue: 'Comedy Works South', city: 'Denver, CO', tickets: [{ url: 'https://comedyworks.com/comedians/anthony-fuentes' }] },
  { start: '2026-12-18', venue: 'Catacombs Cabaret', city: 'Toronto, ON', tickets: [{ url: 'https://www.eventbrite.com/e/anthony-fuentes-tickets-1993710717425' }] },
  { start: '2027-01-06', special: 'Anthony Fuentes Special Event', venue: 'Zanies Rosemont', city: 'Rosemont, IL', tickets: [{ url: 'https://www.etix.com/ticket/p/69366210/anthony-fuentes-special-event-rosemont-zanies-rosemont' }] },
  { start: '2027-01-14', end: '2027-01-15', venue: 'Hilarities 4th Street Theatre', city: 'Cleveland, OH', note: 'Thu 7pm, Fri 6:30pm and 9:15pm', tickets: [{ url: 'https://hilarities.com/events/147960' }] },
  { start: '2027-01-22', end: '2027-01-23', venue: 'The Port Comedy Club', city: 'Baltimore, MD', note: 'Fri 7:30pm and 9:45pm, Sat 7pm and 9:30pm', tickets: [{ url: 'https://portcomedy.com/comedians/anthony-fuentes' }] },
  { start: '2027-01-30', venue: 'Silverthorn Wine & Grill', city: 'Spring Hill, FL', tickets: [{ url: 'https://events.ticketleap.com/tickets/losentertainmentinc/comedy-all-stars-starring-anthony-fuentes' }] },
  { start: '2027-02-04', venue: 'Funny Bone Comedy Club', city: 'Hartford, CT', tickets: [{ url: 'https://www.etix.com/ticket/p/77594146/anthony-fuentes-manchester-funny-bone-comedy-club-hartford?partner_id=100' }] },
  { start: '2027-02-20', venue: 'Stress Factory', city: 'New Brunswick, NJ', note: '7pm', tickets: [{ url: 'https://newbrunswick.stressfactory.com/shows/397986' }] },
  { start: '2027-02-26', end: '2027-02-27', venue: 'The Comedy Bar', city: 'Fort Lauderdale, FL', note: 'Fri and Sat, 7:30pm', tickets: [{ url: 'https://www.eventbrite.com/e/friday-february-26-anthony-fuentes-tickets-2006555987975', label: 'Fri Feb 26' }, { url: 'https://www.eventbrite.com/e/saturday-february-27-anthony-fuentes-tickets-2006557686054', label: 'Sat Feb 27' }] },
  { start: '2027-03-05', venue: 'Mic Drop Comedy', city: 'Detroit, MI', note: '7pm and 9:30pm', tickets: [{ url: 'https://www.micdropcomedydetroit.com/events/147599' }] },
  { start: '2027-03-12', end: '2027-03-13', venue: 'Elephant & Castle', city: 'Boston, MA', tickets: [{ url: 'https://www.eventbrite.com/e/anthony-fuentes-live-in-boston-stand-up-comedy-elephant-castle-tickets-2005661550689?aff=oddtdtcreator' }] },
  { start: '2027-03-19', end: '2027-03-20', venue: 'Stress Factory Valley Forge', city: 'King of Prussia, PA', note: 'Fri and Sat, 7pm and 9:30pm', tickets: [{ url: 'https://valleyforge.stressfactory.com/events/148353' }] },
  { start: '2027-04-09', end: '2027-04-10', venue: 'Stress Factory Bridgeport', city: 'Bridgeport, CT', note: 'Fri and Sat, 7pm and 9:30pm', tickets: [{ url: 'https://bridgeport.stressfactory.com/events/148358' }] },
];
