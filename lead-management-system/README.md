# LeadFlow

An automated lead management and email tracking system built from the supplied problem statement.

## Included

- Responsive public lead-capture page
- Lead storage in PostgreSQL on Render, with JSON fallback for local development
- Automatic personalized welcome email through Resend
- Email open tracking pixel and tracked links
- Live dashboard with lead search, engagement metrics, and pipeline status updates
- Render Blueprint for one-click web service + PostgreSQL deployment

## Run locally

```bash
cd lead-management-system
npm install
npm start
```

Open `http://localhost:3000`. Without a `RESEND_API_KEY`, email delivery runs in demo mode while the rest of the workflow remains functional.

## Deploy on Render

1. Push the repository to GitHub.
2. In Render, choose **New → Blueprint** and select the repository.
3. Render reads `lead-management-system/render.yaml` and creates the web service and database.
4. Set `APP_URL` to the final Render URL.
5. Optionally add a Resend API key and verified `EMAIL_FROM` value for real email delivery.

