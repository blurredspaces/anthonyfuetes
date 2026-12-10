// Tour dates, shared by the homepage tour list and the /dash link report.
// Edit this list; shows drop off the homepage the day after their last night.
const SHOWS = [
  { start: '2026-12-10', end: '2026-12-12', venue: 'DC Comedy Loft', city: 'Washington, DC', tickets: [
    { label: 'Dec 10, 7:30pm', url: 'https://dub.sh/HYZo7ni' },
    { label: 'Dec 11, 7:30pm', url: 'https://dub.sh/HYZo7ni-copy' },
    { label: 'Dec 11, 9:45pm', url: 'https://dub.sh/AF-DCA-11-914' },
    { label: 'Dec 12, 6:00pm', url: 'https://dub.sh/AF-DC-12' },
    { label: 'Dec 12, 8:30pm', url: 'https://dub.sh/UPkZyVD' } ] },
  // Sold out: the button becomes a waiting list link.
  { start: '2026-12-13', venue: 'Comedy Connection', city: 'East Providence, RI', soldOut: true, tickets: [{ url: 'https://links.theanthonyfuentes.com/af-prov-dec13' }] },
  { start: '2026-12-17', venue: 'Comedy Works South', city: 'Denver, CO', tickets: [{ url: 'https://links.theanthonyfuentes.com/af-dev-dec17' }] },
  { start: '2026-12-18', venue: 'Catacombs Cabaret', city: 'Toronto, ON', tickets: [{ url: 'https://www.eventbrite.com/e/anthony-fuentes-tickets-1993710717425' }] },
  { start: '2027-01-06', special: 'Anthony Fuentes Special Event', venue: 'Zanies Rosemont', city: 'Rosemont, IL', tickets: [{ url: 'https://dub.sh/qByeJVA' }] },
  { start: '2027-01-14', end: '2027-01-15', venue: 'Hilarities 4th Street Theatre', city: 'Cleveland, OH', note: 'Thu 7pm, Fri 6:30pm and 9:15pm', tickets: [{ url: 'https://links.theanthonyfuentes.com/af-cle-jan14' }] },
  { start: '2027-01-22', end: '2027-01-23', venue: 'The Port Comedy Club', city: 'Baltimore, MD', note: 'Fri 7:30pm and 9:45pm, Sat 7pm and 9:30pm', tickets: [{ url: 'https://links.theanthonyfuentes.com/md22' }] },
  { start: '2027-01-30', venue: 'Silverthorn Wine & Grill', city: 'Spring Hill, FL', tickets: [{ url: 'https://dub.sh/ItQUTTt' }] },
  { start: '2027-02-04', venue: 'Funny Bone Comedy Club', city: 'Hartford, CT', tickets: [{ url: 'https://dub.sh/lgJX9yG' }] },
  { start: '2027-02-20', venue: 'Stress Factory', city: 'New Brunswick, NJ', note: '7pm', tickets: [{ url: 'https://links.theanthonyfuentes.com/afnjfeb20' }] },
  { start: '2027-03-05', venue: 'Mic Drop Comedy', city: 'Detroit, MI', note: '7pm and 9:30pm', tickets: [{ url: 'https://links.theanthonyfuentes.com/afdetmar5' }] },
  { start: '2027-03-12', end: '2027-03-13', venue: 'Elephant & Castle', city: 'Boston, MA', tickets: [{ url: 'https://dub.sh/YEMr3qe' }] },
  { start: '2027-03-19', end: '2027-03-20', venue: 'Stress Factory Valley Forge', city: 'King of Prussia, PA', note: 'Fri and Sat, 7pm and 9:30pm', tickets: [{ url: 'https://links.theanthonyfuentes.com/I95NV39' }] },
  { start: '2027-04-09', end: '2027-04-10', venue: 'Stress Factory Bridgeport', city: 'Bridgeport, CT', note: 'Fri and Sat, 7pm and 9:30pm', tickets: [{ url: 'https://links.theanthonyfuentes.com/afctapr910' }] },
];
