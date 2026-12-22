# OpportunityHub

A local-first opportunity discovery and tracking web app built with Node.js, SQLite, HTML, CSS and JavaScript. It brings competitions, hackathons, internships, scholarships, funding, government schemes, conferences, workshops, jobs and research listings into one searchable interface.

## Run in VS Code

1. Install Node.js 24 or later. This deployment package targets Node.js 24.
2. Extract the ZIP and open the **opportunity-hub-node** folder in VS Code.
3. Open **Terminal → New Terminal**.
4. Run the following commands.

~~~sh
npm install
npm run dev
~~~

5. Open **http://127.0.0.1:3000** in your browser.

Run npm install to install the libSQL client. No API keys are needed for local use. Use **Ctrl+C** to stop the server. After editing frontend files, refresh the browser. The development command restarts the backend when its source changes.

## What works

- Responsive homepage with original SVG illustrations, category navigation, search, filters, sorting, and grid/list views.
- Opportunity detail pages, source links for submitted listings, bookmarks and comparison of up to four opportunities.
- Account creation, sign-in and sign-out, profile editing, and profile-based recommendations using matching keywords.
- Application stages and notes, a deadline calendar, and in-app alerts for saved or tracked opportunities closing within seven days.
- Team creation, join requests and owner approval.
- Organizer submissions and editing. New or edited submissions enter the review queue.
- Administrator review, optional source-check marking, CSV import, sample removal, and authorized JSON feed management.
- SQLite persistence in **data/hub.sqlite**, created on first launch.

The initial 51 listings are **fictional samples**. They are labeled throughout the interface and have no external application links or verification badges. Their dates are relative to the first launch. Use the administrator tools to remove samples before publishing real listings.

## Create an administrator

In the VS Code terminal, run

~~~sh
npm run admin -- admin@example.com
~~~

For a new account, enter a password of at least 10 characters when prompted. If the email already exists, the command promotes that account to administrator. Only promote an account whose ownership you have confirmed. Sign in using that account, then open **Profile → Review queue**.

Administrators can review organizer submissions, import CSV files, remove samples and manage feeds. Check the original source and all details before selecting the verification checkbox. Approval without that checkbox publishes the listing as a community listing.

## Add opportunities

A signed-in user can open **Host a listing**, enter the official application URL and submit the listing for review. The owner can edit it later. Editing a published listing returns it to review and temporarily removes it from discovery. An administrator approves or rejects it in the review queue.

For bulk entry, an administrator can choose **Import CSV** in the review queue and download the column template. Fill in one row per listing. Up to 50 rows can be imported at a time. Quote fields containing commas or newlines. Imports are validated and enter the review queue.

The required fields are title, organization, category, domain, location, country, format, deadline, fee, education, description and url. Optional fields are reward, teamSize and funding.

Use these exact category and format values.

- Categories are Competitions, Hackathons, Internships, Scholarships, Startup funding, Government schemes, Conferences, Workshops, Jobs and Research.
- Formats are Online, Offline and Hybrid.
- Funding values are Not specified, Fully funded, Partially funded and Unfunded.
- Dates use YYYY-MM-DD. Fees are nonnegative numbers in INR.

## Scheduled authorized JSON feeds

The app can import an explicitly configured public HTTPS JSON feed. Locally it checks configured feeds every six hours, with a scheduler check every 15 minutes. On Vercel, select Run now manually. Automated scheduling on Vercel requires a separate scheduled job. An administrator can also run a feed immediately. There are no preconfigured third-party integrations.

Only configure feeds you have permission to access and use. The feed must return either an array or an object with an **opportunities** array, containing up to 100 records. Each record should have a stable **id**. When absent, the application URL is used as the key.

Example format below is illustrative only. Replace every value with verified information from an authorized source.

~~~json
{
  "opportunities": [
    {
      "id": "event-123",
      "title": "Example Design Challenge",
      "organization": "Example Organization",
      "category": "Competitions",
      "domain": "Mechanical design",
      "location": "Bengaluru",
      "country": "India",
      "format": "Online",
      "deadline": "2099-12-31",
      "fee": 0,
      "reward": "Not specified",
      "education": "Undergraduate",
      "teamSize": "Individual",
      "description": "Replace this example with the source description.",
      "funding": "Not specified",
      "url": "https://example.org/official-application"
    }
  ]
}
~~~

To enable feeds, copy **.env.example** to **.env** and set FEED_ALLOWED_HOSTS to a comma-separated list of exact, permitted hostnames. For example

~~~text
FEED_ALLOWED_HOSTS=feeds.example.org
~~~

Restart the server, sign in as an administrator and open **Sources**. Add the full HTTPS feed URL and select **Run now**. Imported listings go to review. Changes to an imported record return it to review and clear its verification flag. Identical records are skipped. Invalid records are counted in the source status. Missing feed records are left in place. Removing a source leaves its existing listings in place.

The feed client permits only configured hostnames on HTTPS port 443, rejects redirects, pins a public IPv4 address and limits response size and time. Feed endpoints must contain the supported structured fields. Arbitrary websites, RSS feeds and proprietary platform APIs require separate adapters and appropriate permissions.

## Configuration

Environment values can be placed in **.env** in the project root. The file is excluded from Git.

- PORT defaults to 3000.
- HOST defaults to 127.0.0.1. Keep this default for local development.
- DB_PATH optionally overrides the SQLite file path.
- COOKIE_SECURE can be set to 1 when serving through HTTPS.
- FEED_ALLOWED_HOSTS is empty by default and enables the feed allowlist.

On Windows PowerShell, a temporary port override can be set with

~~~powershell
$env:PORT = "3001"
npm run dev
~~~

## Tests

~~~sh
npm test
~~~

The test suite covers password hashing, authentication, permissions, listing submission and review, editing, bookmarks, application tracking, team requests, CSV API validation, feed imports and client rendering smoke tests. Feed tests use a local stub and do not contact external services. Browser-based end-to-end testing is not included.

## Project structure

- **public/index.html** contains the page shell.
- **public/styles.css** contains responsive styling.
- **public/app.js** contains navigation, views and client interactions.
- **public/icons.js**, **public/art.js**, **public/hero.svg** contain local visual assets.
- **server.mjs** starts the HTTP server and the local feed scheduler.
- **src/app.mjs** contains the API routes and validation.
- **src/db.mjs** creates the SQLite schema.
- **src/security.mjs** contains password and session handling.
- **src/feeds.mjs** contains the authorized feed importer.
- **src/seed.mjs** contains fictional sample listings.
- **src/create-admin.mjs** provides the local administrator command.
- **test/** contains automated tests.

## Data and deployment notes

To start again with a fresh database, stop the server and back up your data before deleting the SQLite database and any associated WAL/SHM files. Deleting the database removes accounts and applications. Samples are seeded again on the next launch.

This is a functional MVP with a hosted database option. Before exposing it publicly, add HTTPS, verified email and password recovery, production-grade rate limiting, backups, monitoring, security review and privacy controls appropriate to your users. Set COOKIE_SECURE=1 only when using HTTPS. The server is not configured for multiple instances sharing a database.

AI provider integration, external account sign-in, email/WhatsApp/push delivery, payments, private document storage, full organizer registration forms and automatic scraping are not included. Recommendations use transparent keyword matching. Alerts are shown in the app and read status is stored on the current device.
