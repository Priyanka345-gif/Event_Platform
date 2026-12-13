# Event Registration Platform

A full-stack MERN project I built to practice designing a real product from start to finish: login, access control, a page builder, dynamic forms and a database that has to stay correct when many people use it at once.

Organizations can sign up, create events, design a public page for each event, collect registrations through a form they build themselves, and manage participants from a dashboard. All registrations are free.

Features
Organization signup and login, with each organization seeing only its own data
Dashboard with event and registration counts
Event creation with details, banner and logo
Landing page builder: headings, description, highlights, images, seven section types (About, Schedule, Speakers, Sponsors, Venue, FAQs, Contact), reorder with up/down buttons, colour and font choices, and a preview
Registration form builder: nine field types, required or optional, custom options, validation
Ticket categories with quantities, a total limit, registration dates, and seats left shown on the public page
Public event link such as /event/techfest-2027 that anyone can open without logging in
Publish, unpublish and close registrations
Registration with a unique ID and a confirmation page (and email, if configured)
Participant list with search, filters by ticket and date, and CSV export
Tech stack

React (Vite), Tailwind CSS, Node.js, Express, MongoDB with Mongoose, JWT in an httpOnly cookie, bcrypt, Cloudinary and Nodemailer.

Run it locally

You need Node.js and a free MongoDB Atlas cluster.

bash
git clone https://github.com/Priyanka345-gif/Event_Platform.git
cd Event_Platform

cd server
npm install
cp .env.example .env
node index.js

In a second terminal:

bash
cd client
npm install
npm run dev

Open http://localhost:5173. The API runs on port 5001.

Fill in server/.env:

PORT=5001
MONGO_URI=
JWT_SECRET=
CLOUDINARY_URL=
SMTP_USER=
SMTP_PASS=

Only MONGO_URI and JWT_SECRET are required. Cloudinary is for image uploads, and the two SMTP values (a Gmail app password) are for confirmation emails.

Project structure
server/
  index.js     app setup and routes
  auth.js      signup, login, logout, auth middleware
  events.js    organization routes: events, page, form, status, participants, CSV
  public.js    public event page and registration
  models.js    schemas and the seat reservation logic
  upload.js    image upload helper
client/src/
  App.jsx            login and signup
  Dashboard.jsx      event list and actions
  EventForm.jsx      create event
  LandingEditor.jsx  page builder
  LandingPage.jsx    page layout used by preview and public page
  FormBuilder.jsx    registration form builder
  PublicEvent.jsx    public page and registration form
  Participants.jsx   participant list, filters, export
Things I enjoyed solving

Not overselling seats. If two people click Register for the last seat at the same time, a simple "count, then save" can let both in. I used one database update that checks the event limit, the ticket limit and the registration dates, and adds one to both counters in the same step. If saving the registration fails afterwards, the seat is given back.

Keeping organizations apart. Every organization route takes the organization ID from the login token, never from the request, so changing an ID in the URL cannot show someone else's event.

A form that is different for every event. Fields are stored as data with a stable key, and the server validates each answer against that definition, so the rules cannot be skipped by calling the API directly.

What I would add next
Edit event details and tickets after creation
Upcoming and past event lists and recent registrations on the dashboard
QR code tickets
Drag-and-drop section ordering and more page templates
A file upload field in the form builder
Rate limiting, email verification and automated tests
Deployment
Known limitations
No rate limiting on login, signup or registration
Deleting an event also deletes its registrations
If the frontend and backend are on different domains, the cookie settings need to change