# Community photo portal

Families can share pictures from past school events at `/community`. New posts stay hidden until an admin publishes them from **Community** in the dashboard.

## Steps to make it work

1. Merge this change and deploy the site (Vercel deploys automatically after merge).
2. Open the Supabase project for this app.
3. Go to **SQL Editor** → **New query**.
4. Paste the full contents of `supabase/migrations/20261219190000_add_community_portal.sql`.
5. Click **Run**. This creates the community tables, the private photo bucket, and staff review access.
6. Confirm these environment variables are already set in Vercel → Project → Settings → Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `SUPABASE_SERVICE_ROLE_KEY`
7. If you added or changed any of those variables, click **Redeploy**.
8. Open `https://YOUR-SITE/community` (no login needed).
9. Submit a test post with a parent name, student name, event title, and at least one picture.
10. Sign in as an admin, open **Community** in the sidebar, and click **Publish**.
11. Refresh `/community` and confirm the photos appear in the gallery.

## Who can do what

- Anyone can open `/community` and submit photos.
- Only admins can review, publish, or delete posts at `/community-posts`.
- Photos stay in a private storage bucket. The site creates temporary links when it shows approved pictures.

## If something fails

- `/community` asks you to sign in: the new code is not deployed yet, or `/community` is still treated as a private page.
- The page says the portal is not set up yet: the SQL in step 5 has not been run.
- Upload fails with a server credentials message: `SUPABASE_SERVICE_ROLE_KEY` is missing in Vercel.
- Sending a picture used to crash the whole page: merge and deploy this change. Photos now upload straight to storage, and a failed send shows an error on the form.
- Photos upload but never appear: the post is still waiting for review. Publish it from **Community**.
