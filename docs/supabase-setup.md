# Turn on sign-in with Supabase

This guide assumes you have never used Supabase or Google Cloud. You need a Google account and a password manager.

Supabase is a hosted service that handles two jobs for Tageswort: it lets readers sign in with Google, and it stores their settings, prayer progress, liturgy plans, and saved prayers. Your Mac keeps serving the website and never sees any of that data.

**Cost:** the Free plan costs $0 a month. It covers 50,000 readers a month, 500 MB of data, and social sign-in. Google sign-in is also free. A free project is paused after about a week with very little activity. You get an email first, and you can resume it from the dashboard.

In the steps below, replace `https://your-site.example` with the real address of Tageswort.

**With or without `www`?** Pick one as the main address and redirect the other one to it. Browsers treat the two as different websites. Someone who signs in on one is signed out on the other, with separate prayer progress. Use the main address in every step of this guide. In Cloudflare, the redirect is under **Rules**, where a template for redirecting between `www` and the root domain is available.

**Always use `https`.** Sign-in needs a secure connection. If the site also opens with `http://`, turn on **Always Use HTTPS** in Cloudflare under **SSL/TLS**, then **Edge Certificates**.

## Three secrets to keep private

| Secret | Where it belongs |
| --- | --- |
| Database password | Your password manager. Tageswort never uses it. |
| Google client secret | The Supabase dashboard only |
| Supabase secret key (`sb_secret_...`) | Nowhere. Tageswort never uses it. |

Keep them out of `account.json`, Dropbox, GitHub, and chats. The *publishable* key is different. It is made to be public.

## 1. Create the project

1. Open <https://supabase.com/dashboard> and sign up.
2. Create an organization if you are asked for one. Choose the **Free** plan.
3. Click **New project** and fill in:
   - **Name:** `tageswort`
   - **Database password:** click generate, then save it in your password manager.
   - **Region:** `Central EU (Frankfurt)`. This keeps the data of readers in Germany and the rest of the EU inside the EU.
4. Create the project and wait until the dashboard shows that it is ready.

## 2. Create the table

1. In the left sidebar, open **SQL Editor** and start a new query.
2. Open `schema.sql`, copy all of it, and paste it into the editor. In the repository the file is `supabase/schema.sql`.
3. Click **Run**. If Supabase warns that the query changes or removes something, confirm it. The script only touches its own table.
4. You should see a success message with no rows.
5. Open **Table Editor**. There is now an empty table named `user_documents`.

## 3. Tell Supabase where the site is

1. Open **Authentication**, then **URL Configuration**.
2. Set **Site URL** to `https://your-site.example`.
3. Under **Redirect URLs**, add `https://your-site.example/` with the slash at the end. If the other address doesn't redirect yet, add `https://www.your-site.example/` as a second entry. It does no harm later.
4. Save.

## 4. Set up Google sign-in

You will have two browser tabs open: Supabase and Google.

**In Supabase**

1. Open **Authentication**, then **Sign In / Providers**, and click **Google**.
2. Copy the **Callback URL**. It looks like `https://abcdefgh.supabase.co/auth/v1/callback`. Leave this tab open.

**In Google**

3. Open <https://console.cloud.google.com/> and create a project named `Tageswort`. Make sure it is the selected project at the top of the page.
4. Open <https://console.cloud.google.com/auth/overview> and start the setup. Enter `Tageswort` as the app name and your email address as the contact. For the audience, choose **External**.
   On the **Branding** page, use `https://your-site.example` as the home page, `https://your-site.example/privacy/` as the privacy policy, and `https://your-site.example/terms/` as the terms of service. Add your domain, without `https://`, under the authorized domains. The logo is optional. You can add it later.
5. Open **Data Access** and make sure these three scopes are listed: `openid`, `userinfo.email`, and `userinfo.profile`. Don't add others.
6. Open **Clients**, create a client, and choose **Web application**.
   - **Authorized JavaScript origins:** `https://your-site.example` without a slash at the end
   - **Authorized redirect URIs:** the callback URL you copied from Supabase
7. Create it. Google shows a **Client ID** and a **Client secret**.
8. Open **Audience** and publish the app. While it is in testing, only people you list by hand can sign in.

**Back in Supabase**

9. Paste the Client ID and Client secret into the Google page, switch the provider on, and save.

## 5. Connect the website

1. In Supabase, click **Connect** at the top of the project. Copy the project URL and the publishable key. You can also find the key under **Settings**, then **API Keys**. It starts with `sb_publishable_`.
2. Open `account.json` and fill it in:

   ```json
   {
     "url": "https://abcdefgh.supabase.co",
     "key": "sb_publishable_...",
     "providers": ["google"]
   }
   ```

3. Save it as `api/account.json` in the folder the live website is served from. The website itself has to be up to date first. See Publishing in the README.

## 6. Try it

1. Open the site, go to **Settings**, and click **Continue with Google**.
2. Google asks you to continue to `abcdefgh.supabase.co`. That is your Supabase project. Showing your own domain there needs a paid plan.
3. You return to Settings and see "Signed in as" with your email address.
4. Pray a few beads of the Rosary. Then sign in on your phone and open the Rosary there. It should be at the same bead.
5. In Supabase, **Authentication**, then **Users** lists you, and `user_documents` has rows.

## If something goes wrong

| What you see | What to check |
| --- | --- |
| No sign-in box in Settings | `account.json` is missing, empty, or not valid JSON, or it holds a secret key. Open `https://your-site.example/api/account.json` in the browser to see what the site gets. |
| Google says `redirect_uri_mismatch` | The redirect URI in step 4.6 must match the callback URL exactly. |
| You land on `localhost:3000` | The Site URL in step 3 is still the default. |
| `Unsupported provider` or "provider is not enabled" | Step 4.9 was not saved. |
| Google says access is blocked or the app is being tested | Publish the app in step 4.8. |
| "Couldn't sync" after signing in | Run `schema.sql` again from step 2. It is safe to repeat. |
| Sign-in stopped working after a quiet week | The project is paused. Open the Supabase dashboard and resume it. |

## Before you invite others

Using a prayer site reveals religious belief, which the GDPR protects as a special category of data. The site has a privacy notice at `/privacy/` and terms of service at `/terms/`, in German at `/datenschutz/` and `/nutzungsbedingungen/`. They need your name and contact details, and they assume a database in Frankfurt. Update them when you add a provider or change what is stored. Ask someone who knows data protection law if you are unsure. This guide is not legal advice.

## More sign-in options

Add these later if readers ask for them. Each provider is set up like Google: create an app there, give it the same callback URL, and paste the ID and secret into Supabase. Then add its name to `providers` in `account.json`.

| Provider | Name in `account.json` | Where to create the app | Cost |
| --- | --- | --- | --- |
| GitHub | `github` | <https://github.com/settings/developers> | Free |
| Microsoft | `azure` | <https://portal.azure.com>, under Microsoft Entra ID, then App registrations. The secret expires, so note the date. | Free |
| Apple | `apple` | <https://developer.apple.com> | Paid developer membership. The secret has to be renewed every six months. |
| Facebook | `facebook` | <https://developers.facebook.com> | Free |
