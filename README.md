# RideShare

RideShare helps people in Bengaluru find a carpool or offer empty seats on a trip they already plan to make. Guests can try the search controls on sample rides. Signing in with Google switches the board to live trips from Firestore.

## Features

- Search by pickup and destination, swap stops, choose a date and filter by departure time, fare or seat availability.
- Offer a trip with a departure time, passenger capacity, fare per seat and contact number.
- Reserve one seat, cancel a booking or adjust the number of seats you offer. Availability updates across open sessions.
- Review trips as a driver or passenger in **My rides**. Upcoming, completed and cancelled trips have separate tabs.
- Access the driver's phone number after booking and before departure. Passengers settle fares directly with the driver.
- Use the responsive interface in light or dark mode. The browser remembers the theme.

All trip times use India Standard Time. A trip moves to Completed at its scheduled departure because RideShare does not track arrivals.

## Technology

React 19 and CSS handle the interface. Firebase Authentication manages Google sign-in and restores the browser session. Cloud Firestore stores trips, streams changes and runs booking transactions. The project uses Create React App, Jest and React Testing Library.

## Install and run

Use Node.js 22.12 or newer with npm. Download and extract the repository or clone it, then open a terminal in the directory containing `package.json`.

```sh
npm ci
```

Copy `.env.example` to `.env.local`. On Windows PowerShell use `Copy-Item .env.example .env.local`. On macOS or Linux use `cp .env.example .env.local`.

Choose either the Firebase project setup or the local emulator setup below. Start the development server with the following command.

```sh
npm start
```

Open [localhost:3000](http://localhost:3000) or the address printed in the terminal. Restart the server whenever you edit `.env.local`.

## Firebase project setup

1. Open [Firebase Console](https://console.firebase.google.com/) and select a project you manage. Under **Project settings → General → Your apps**, select the web app or register one.
2. Copy the web configuration into `.env.local` using the mapping below. Leave `REACT_APP_EMULATORS=false` for a live connection.
3. In **Authentication → Sign-in method**, enable Google, choose a support email and save. Add the development and deployment hostnames you use under **Authentication → Settings → Authorized domains**. For local development these may include `localhost` and `127.0.0.1`.
4. Open **Firestore Database** and ensure the default database exists. For a new database, choose production mode. The app creates documents on the first ride, so no manual seed data is required.
5. Review `firestore.rules` and publish the rules in **Firestore Database → Rules**. If other apps share the project, merge their required paths carefully. These rules deny unmatched paths, and a broad existing grant can bypass the protections.

| Web configuration field | Variable in .env.local |
| --- | --- |
| apiKey | REACT_APP_FIREBASE_API_KEY |
| authDomain | REACT_APP_FIREBASE_AUTH_DOMAIN |
| projectId | REACT_APP_FIREBASE_PROJECT_ID |
| appId | REACT_APP_FIREBASE_APP_ID |
| storageBucket | REACT_APP_FIREBASE_STORAGE_BUCKET |
| messagingSenderId | REACT_APP_FIREBASE_MESSAGING_SENDER_ID |
| measurementId | REACT_APP_FIREBASE_MEASUREMENT_ID |

The first four values are required. The remaining fields can be left blank if unavailable. Storage, messaging and analytics are not used. Firebase web settings are embedded in the browser build. Never put service account keys, private tokens or OAuth client secrets in this file. Keep local configuration and database exports out of Git.

## Local emulator setup

To work without a live database, install the Firebase CLI with `npm install -g firebase-tools` and make Java 21 or newer available on your PATH. Set `REACT_APP_EMULATORS=true` in `.env.local`. No actual Firebase credentials are needed for this development mode.

```sh
firebase emulators:start --project demo-rideshare --only auth,firestore
```

Keep this terminal open and run `npm start` in another terminal. Use separate browser profiles to sign in as different simulated Google users. The emulators use ports 9099 and 8080. The first run needs internet access to download the emulator binaries. Production builds always use the configured web project.

## Tests and production build

| Command | Purpose |
| --- | --- |
| `npm test -- --watchAll=false --runInBand` | Run component and unit tests with mocked Firebase calls, including simultaneous attempts to book the last seat. |
| `npm run test:firebase` | Start temporary emulators and exercise authentication, Firestore rules, concurrent bookings, contact privacy and deletion. Stop any interactive emulators first. |
| `npm run build` | Generate a static site in `build/`. Set the web variables before building and serve the output from the site root over HTTPS. |

To check a live deployment, sign in from two browser profiles. Publish a one-seat ride in the first profile and book it in the second. Confirm the first profile shows no seats left, cancel the booking and check that the seat returns. Reload to check session persistence, then sign out and confirm that the sample board returns.

## How bookings work

The interface lives in `src/App.js` and `src/Views.js`. The Firebase adapter in `src/firebase.js` reads the current trip in a transaction and applies the changes calculated in `src/rides.js`. Firestore retries the transaction if another user changes the same document.

- **scheduledRides/{id}** contains the route, departure, fare, capacity, driver identity, passenger IDs and cancellation state. Seats left equal capacity minus confirmed passengers. Drivers cannot reduce capacity below existing bookings.
- **contacts/{id}** holds the driver’s phone number. The driver and confirmed passengers of an active future ride can read it. A ride and its contact are created and deleted together.
- A driver can cancel a booked trip to preserve passenger history. Only trips with no current passengers can be permanently deleted. Deletion removes that trip from all histories.

All signed-in Google users can read the ride board, including membership IDs. The current listener loads the whole collection for local filtering. Larger deployments should plan for retention and paginated queries. Legacy undated records in `Rides` are untouched and do not appear on the scheduled board.
