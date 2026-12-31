# RideShare

RideShare helps people in Bengaluru find a carpool or offer spare seats on a trip they already plan to make. Guests can explore sample rides. Signing in with Google opens the live ride board.

## Application preview

![RideShare homepage with Bengaluru pickup and destination search, fares and available seats](docs/screenshots/homepage.png)

<table>
  <tr>
    <th width="43%">Ride search and Google sign-in</th>
    <th width="35%">Offer a ride</th>
    <th width="22%">Mobile</th>
  </tr>
  <tr>
    <td valign="top">
      <img src="docs/screenshots/ride-search.png" alt="Dark mode showing two matching rides to Whitefield">
      <br><br>
      <img src="docs/screenshots/google-sign-in.png" alt="RideShare dialog with the Continue with Google button">
    </td>
    <td valign="top"><img src="docs/screenshots/create-ride.png" alt="Offering three seats from Indiranagar Metro to ITPL at ₹80 per seat"></td>
    <td valign="top"><img src="docs/screenshots/mobile.png" alt="Mobile search form and a ride with two seats left"></td>
  </tr>
</table>

*The screenshots use fictional trips and driver profiles.*

## Features

- Search by route and date, filter by departure time, fare or availability, and sort the results.
- Offer a ride, adjust capacity or cancel a trip. Available seats update in real time.
- Book one seat or release it. Confirmed passengers can see the driver’s number before departure.
- Review upcoming, completed and cancelled trips in **My rides**. Switch between light and dark modes on desktop or mobile.

Times use India Standard Time. Trips move to Completed at departure. Riders settle fares directly with drivers.

## Run locally

RideShare uses React 19, CSS, Firebase Authentication and Cloud Firestore. Install Node.js 22.12 or newer and npm, then run `npm ci` in the project directory.

Copy `.env.example` to `.env.local` with `cp .env.example .env.local` or, in PowerShell, `Copy-Item .env.example .env.local`. Choose one of the setups below, then run `npm start`. Open [localhost:3000](http://localhost:3000) or the URL printed in the terminal. Restart the server after changing environment variables.

### Firebase project

1. Select a project in [Firebase Console](https://console.firebase.google.com/). Under **Project settings → General → Your apps**, open or register a web app.
2. Fill in the matching fields in `.env.local`. The API key, auth domain, project ID and app ID are required. Leave `REACT_APP_EMULATORS=false`. Browser builds include web settings, so never add private keys, service accounts or OAuth secrets.
3. Enable Google under **Authentication → Sign-in method** and select a support email. Add the hostnames you use under **Authentication → Settings → Authorized domains**, including `localhost` or `127.0.0.1` for local testing.
4. Create the default Firestore database if needed. Review and publish [firestore.rules](firestore.rules) in **Firestore Database → Rules**. For shared projects, preserve rules for other apps and check for overlapping permissions.

### Local emulators

Install Java 21 or newer and the Firebase CLI with `npm install -g firebase-tools`. Set `REACT_APP_EMULATORS=true` in `.env.local`. Start the emulators in a separate terminal before running React.

```sh
firebase emulators:start --project demo-rideshare --only auth,firestore
```

Use separate browser profiles to try booking as two simulated users. The emulators use ports 9099 and 8080. Production builds use the configured web project.

## Booking and privacy

[Booking logic](src/rides.js) calculates availability from capacity and confirmed passengers. [Firestore transactions](src/firebase.js) recheck the latest trip when two riders compete for the last seat. Drivers can cancel booked trips, but only rides without current passengers can be deleted.

Signed-in users can read the `scheduledRides` board, including membership IDs. Phone numbers live in separate `contacts` documents. Only the driver and confirmed passengers on an active future trip can read them. Legacy undated records in `Rides` stay separate.

## Tests and build

| Command | Purpose |
| --- | --- |
| `npm test -- --watchAll=false --runInBand` | Run React and booking tests with mocked Firebase calls. |
| `npm run test:firebase` | Test authentication, rules and concurrent bookings in temporary emulators. Stop interactive emulators first. |
| `npm run build` | Generate the production site in `build/` for hosting at the site root over HTTPS. |
