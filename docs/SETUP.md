# Phase 1 setup guide (do this at your desk)

This is the click-by-click version of Phase 1 of the plan. It assumes you have never opened the Meta or Google Cloud consoles before. Work through it top to bottom; it takes roughly 60 to 90 minutes, plus waiting for the WhatsApp template to be approved.

Everything here is free. No card is needed anywhere.

---

## The one rule that matters

**Never paste a token, key, secret or JSON file into the project chat, into a GitHub issue, or into any file inside the repo folder.**

All of them go in **one place**: a file called `.env` in the project folder. That file is already git-ignored, so it can never be committed by accident.

Make it now, before you start, so you have somewhere to paste each value as you collect it:

**Windows (PowerShell), from inside the project folder:**
```powershell
Copy-Item .env.example .env
notepad .env
```

**macOS or Linux (Terminal):**
```bash
cp .env.example .env
open -e .env     # or: nano .env
```

Keep that window open the whole time. Each step below ends with "paste it into `.env` as `SOMETHING=`".

If you ever do leak a secret somewhere public, don't try to delete the message. **Go back to where it came from and regenerate it.** The old one keeps working until you do.

### Where to find things in a console that has been renamed

Meta and Google rename their menus every few months, so a label below may not match what you see. Two things that always work:

- **Use the console's own search box** (both Meta and Google have one at the top) and type what you want, for example `System users` or `Service accounts`.
- The bold labels below are quoted from each provider's current official documentation. If a label is gone, look for the nearest thing that means the same, and tell me what you actually saw: a step that has moved is worth fixing in this file.

---

## 1A. Meta: the WhatsApp developer app

This gives you a free WhatsApp test number that the bot can send and receive messages on.

### Create the app

1. Go to **developers.facebook.com** and log in with your normal Facebook account. If you have never used it before, it asks you to register as a developer: accept, and verify your email or phone if asked.
2. Click **My Apps** in the top right, then **Create App**.
3. Enter an **app name** (anything, for example `safar-express-bot`, customers never see it) and your email. Click **Next**.
4. On the use case screen, choose **Connect with customers through WhatsApp**, then **Next**.
   - Older versions of this screen ask for an app *type* instead. There, pick **Business**.
5. It asks for a **business portfolio**. You almost certainly don't have one, so choose the option to create a new one and give it any name. Click **Next**.
6. A screen lists publishing requirements. You are not publishing anything, so just read it and click **Next**.
7. Review the summary and click **Create app**. You may be asked for your password.

You land on a page titled something like **Customize use case → Connect on WhatsApp → Quickstart**.

### Get the IDs and a token

8. Click **Start using the API**. This opens the page called **API Setup** (older name: **Getting Started**). This single page is where you will spend the rest of this section.
9. It asks you to connect a **messaging account** (older name: **WhatsApp Business Account**). Choose **Create a** new one. Accept whatever defaults it offers.
10. The page now shows a panel with several IDs. Copy these three somewhere safe:
    - the **phone number ID** of the test number (the long number shown under or next to the test number in the **From** dropdown) → `.env` as `WHATSAPP_PHONE_NUMBER_ID=`
    - the **messaging account ID** (older name: **WhatsApp Business Account ID**) → you don't need it in `.env` yet, but Phase 1E needs it, so keep it in a note
    - the test phone number itself, so you recognise it later
11. Click **Generate access token**. A long string appears. Copy it into `.env` as `WHATSAPP_ACCESS_TOKEN=`.
    - This one is **temporary**. Meta's docs say it "expires quickly and is not suitable for development purposes" — in practice around 24 hours. It is fine for today. Step 15 replaces it with a permanent one.
12. Still on **API Setup**, find the **To** field and add your own WhatsApp number, then click **Send message**. You should get a `hello_world` message on your phone within a few seconds.
    - **If nothing arrives:** check the number is in full international form, and that WhatsApp (not Business) is installed on that phone. Meta may send a verification code to confirm the number first; enter it.
    - This step matters more than it looks: the test number can only message numbers you have added here. Add any other phone you want to test with now.
13. **Reply to that message from your phone.** Anything, "hi" is enough. That opens the 24-hour window that lets the bot send normal (non-template) messages back to you. Several later tests depend on it.

### The App Secret

14. In the left sidebar of the app dashboard, open **App settings → Basic** (sometimes just **Settings → Basic**).
    - Find **App secret** and click **Show**. Enter your password. Copy the value into `.env` as `WHATSAPP_APP_SECRET=`.
    - This is what the bot uses to prove an incoming webhook really came from Meta and not from a stranger who found your tunnel URL. Without it, anyone could fake a customer message.

### A permanent token (do this now, it saves pain later)

15. Go to **business.facebook.com/settings** (Meta **Business Settings**). Pick the business portfolio you created in step 5.
    1. In the sidebar click **System users** (under Users). Click **Add** and give it any name, with the role **Admin**.
    2. Select the system user you just made and click **Assign assets**.
    3. Choose your **app** and turn on **Manage app** under **Full control**. Then choose your **WhatsApp account** and turn on **Manage WhatsApp Business accounts** under **Full control**. Click **Save changes**.
    4. Click **Generate token**, pick your app, and tick these two permissions:
       - `whatsapp_business_messaging`
       - `whatsapp_business_management`
    5. Set the expiry to **Never** if offered, then **Generate token**.
16. Copy the new token over the temporary one in `.env` (`WHATSAPP_ACCESS_TOKEN=`). **Copy it now** — Meta will not show it again, and you would have to generate another.

### Your own verify token

17. Make up a long random string, at least 16 characters. Your password manager's generator is ideal; mashing the keyboard also works. Paste it into `.env` as `WHATSAPP_VERIFY_TOKEN=`.
    - This is not from Meta. It's a shared password you invent, and in Phase 3 you paste the same string into Meta's webhook form. Meta sends it back to the bot so the bot knows the request is from Meta.

### The Graph API version

18. Look at any example URL on the **API Setup** page. It looks like `https://graph.facebook.com/v23.0/...`. Take the version part (`v23.0` or whatever is current) and paste it into `.env` as `WHATSAPP_GRAPH_API_VERSION=`.
    - **This is one of the three things to tell me at the end.**

---

## 1B. Google Cloud: access to the spreadsheet

The bot needs its own robot account that can edit one Google Sheet. That is called a *service account*. You will create one and download its key file.

1. Go to **console.cloud.google.com** and sign in with the Google account that will own the spreadsheet.
2. **Create a project.** Click the project dropdown in the top bar, then **New Project** (direct link: `console.cloud.google.com/projectcreate`). Give it a **Project Name** like `safar-express-bot` and click **Create**. Wait a few seconds, then make sure that project is selected in the top bar.
3. **Turn on the Sheets API.** Open the menu (☰ top left) → **APIs & Services** → **Library**. In the search box type `Google Sheets API`, click the card called **Google Sheets API**, then click **Enable**.
   - If it already says **Manage** instead of **Enable**, it's on. Move on.
4. **Create the service account.** Menu → **IAM & Admin** → **Service Accounts** → **Create service account**.
   - **Service account name:** `safar-bot` (the ID fills in automatically)
   - Click **Create and continue**.
   - The next step asks for **roles**. **Skip it** — click **Continue**, then **Done**. Roles control Google Cloud permissions, which is not how Sheets access works. You grant Sheets access by sharing the sheet with this account, in Phase 2.
5. **Copy its email address.** Back on the Service Accounts list, copy the email of the account you just made. It looks like `safar-bot@safar-express-bot.iam.gserviceaccount.com`.
   - This is **not a secret** and you will need it in Phase 2 to share the sheet. Keep it in a note.
6. **Download its key.** Click the service account's email → the **Keys** tab → **Add key** → **Create new key** → choose **JSON** → **Create**. A `.json` file downloads.
   - **Save it outside the project folder.** Your Downloads folder is fine. If it sits inside the repo it can be committed by accident. (The repo's `.gitignore` already blocks files with `service-account` or `credentials` in the name, but don't rely on that.)
   - Google will not let you download this file again. Lose it and you create a new key, which is no disaster.
   - **If the Create button is greyed out or you get an error about key creation being disabled:** your Google account is in an organisation that forbids service account keys. Use a personal Gmail account for this project instead.
7. **Turn the file into one long line of text.** The bot reads it from an environment variable, and a variable can't hold multiple lines, so it is base64-encoded first.

   **Windows (PowerShell)** — put the real path to your file in place of the example:
   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\Downloads\safar-bot-key.json")) | Set-Clipboard
   ```
   That copies the result straight to your clipboard. Paste it into `.env` after `GOOGLE_SERVICE_ACCOUNT_JSON_BASE64=`.

   **macOS:**
   ```bash
   base64 -i ~/Downloads/safar-bot-key.json | tr -d '\n' | pbcopy
   ```

   **Linux:**
   ```bash
   base64 -w0 ~/Downloads/safar-bot-key.json
   ```
   Then copy the output.

   It will be a very long line with no spaces, something like `ewogICJ0eXBlIjogInNlcnZpY2...`. That's correct. Make sure your editor doesn't wrap it onto a second line: it must all be on one line after the `=`.

8. `GOOGLE_SHEET_ID=` stays empty for now. The sheet gets created in Phase 2.

---

## 1C. The two AI keys

Both are free. The Gemini free tier is fine here **only because every name and number in this demo is fake** — Google's terms say content sent on free quota may be used to improve their products and can be read by human reviewers. Real customers would require a billed account, which is written into the README and the plan.

### Gemini (the main brain, and the voice-note transcriber)

1. Go to **aistudio.google.com** and sign in.
2. Click **Get API key** (top right, or in the left sidebar), then **Create API key**. Pick the Google Cloud project you made in 1B if it asks.
3. Copy the key into `.env` as `GEMINI_API_KEY=`.
4. Now pick the model. In AI Studio, open the model dropdown (or the **Models** page in Google's AI docs) and choose a current Gemini model that supports **both** of these:
   - **function calling** (also written "tools"), because the bot decides what to do by calling our functions
   - **audio input**, for voice notes

   Copy its exact id, which looks like `gemini-<something>`. Paste it into `.env` as `GEMINI_MODEL=`.
   - **This is one of the three things to tell me at the end.** Don't guess from an old blog post; copy it from the model list you are looking at today.

### Groq (the backup brain, used when Gemini is down or slow)

5. Go to **console.groq.com** and sign up.
6. Open **API Keys** in the sidebar → **Create API Key**. Copy it into `.env` as `GROQ_API_KEY=`.
7. Open the **Models** page in the Groq console and pick a model that supports **tool calling**. Copy its exact id into `.env` as `GROQ_MODEL=`.
   - **Also one of the three things to tell me.**

---

## 1D. Telegram: where staff alerts land

When a customer needs a human, or something breaks, the bot posts into a Telegram group. This is the five-minute version of a staff dashboard.

1. Open Telegram (phone or desktop) and search for **@BotFather**. Open the chat and press **Start**.
2. Send `/newbot`. It asks for:
   - a **name** (shown in chats, for example `Safar Express Alerts`)
   - a **username**, which must be unique and end in `bot`, for example `safar_express_alerts_bot`
3. BotFather replies with a token that looks like `8123456789:AAH...`. Copy it into `.env` as `TELEGRAM_BOT_TOKEN=`.
   - Anyone holding this token controls the bot, so treat it exactly like a password. If it leaks, send `/revoke` to BotFather.
4. In Telegram, create a **new group** (any name, for example "Safar Express bot alerts"). Add at least one other person or just yourself, then **add your bot to the group** by searching its username.
5. **Send any message in that group.** "test" is fine. The next step can't see the group until there is at least one message.
6. Open this URL in a browser, with your real token in place of `<TOKEN>`:
   ```
   https://api.telegram.org/bot<TOKEN>/getUpdates
   ```
   Keep the word `bot` directly before the token: `https://api.telegram.org/bot8123456789:AAH.../getUpdates`.
7. You get a wall of JSON. Find `"chat":{"id":-1001234567890,...}`. Copy that **id, including the minus sign** (group ids are negative) into `.env` as `TELEGRAM_CHAT_ID=`.
   - **Empty result `{"ok":true,"result":[]}`?** Send another message in the group and reload. If it's still empty, the bot isn't in the group.
8. Leave `NOTIFIER=telegram` as it is. Leave `TELEGRAM_STAFF_CHAT_ID=` and `DISCORD_WEBHOOK_URL=` empty: the first is an optional second group for alerts containing full phone numbers, the second is only for people who prefer Discord.

---

## 1E. The reminder template (submit early, it needs approval)

WhatsApp lets a business send a free-form message only within 24 hours of the customer's last message. A reminder sent the evening before a 6am bus will usually fall outside that window, and the only thing that still gets delivered is a pre-approved **template**. Approval takes minutes to hours, so submit it now and it will be ready long before Phase 10.

1. Go to **business.facebook.com/wa/manage/** (**WhatsApp Manager**). Pick your messaging account.
2. In the sidebar, open **Account tools → Message templates** (you may land somewhere called **Manage templates**). Click **Create template**.
3. **Category: choose Utility.**
   - This matters commercially. Utility is cheaper than Marketing, and a booking reminder genuinely is utility. Meta's docs are blunt about the other direction: a utility template containing marketing material "will automatically be re-categorized as a marketing template". So no "book again!", no discounts, no greetings-with-an-offer.
4. **Name:** `trip_reminder` — lowercase letters, numbers and underscores only. It must match `WHATSAPP_REMINDER_TEMPLATE_NAME` in `.env`, which is already set to this.
5. **Language:** pick **English**. Whatever you pick must match `WHATSAPP_REMINDER_TEMPLATE_LANG` in `.env` (already `en`). A template's language is fixed per template, so an Urdu reminder means a second template later, with the same name.
6. **Body:** paste exactly this:
   ```
   Reminder: your {{1}} trip departs at {{2}}. Seat(s): {{3}}. {{4}}
   ```
   - The `{{1}}`-style placeholders are filled in by the bot at send time. Four small ones are better than one big one: a parameter holding a whole sentence looks like a way to sneak marketing in, and gets flagged.
   - The form will ask for **sample values** for each placeholder. Give realistic ones, for example `Islamabad to Lahore`, `09:00, 20 Dec`, `12, 13`, `Please arrive 15 minutes early.` These are only used by the human reviewer.
   - Don't start or end the body with a placeholder: it's a common rejection reason.
7. **Buttons:** add two **Quick reply** buttons, labelled `YES` and `CANCEL`.
   - Utility templates allow quick-reply buttons (Meta's limit is 10, we need 2). Labels are limited to 25 characters.
   - These make the reminder behave like a normal bot message: tap YES to confirm, CANCEL to cancel, no typing.
8. Leave the header and footer empty. Click **Submit**.
9. The status will show **In review**, then **Active** (approved) or **Rejected**.
   - **Rejected?** Click it to read the reason, fix the wording and resubmit. Almost always it's category or marketing-sounding text. Don't try to slip marketing text through as utility: that's how numbers get restricted.
   - **This is the third thing to tell me:** whether it is in review, active or rejected. The code works either way; a pending template just means some reminders get logged as "window closed, template unavailable" instead of sent.

---

## 1F. The tunnel (so Meta can reach your laptop)

The bot runs on your machine. Meta needs to deliver incoming messages to it over HTTPS from the public internet, which it cannot do to `localhost`. `cloudflared` solves this: it gives you a public `https://....trycloudflare.com` address that forwards to your machine. No account, no domain, no cost.

**Install it.**

Windows (PowerShell):
```powershell
winget install -e --id Cloudflare.cloudflared
```
If `winget` isn't available, download `cloudflared-windows-amd64.msi` from `https://github.com/cloudflare/cloudflared/releases/latest` and run it. (Windows builds don't auto-update, so re-run the install occasionally.)

macOS:
```bash
brew install cloudflared
```

**Check it works.** Close and reopen your terminal, then:
```bash
cloudflared --version
```

You don't need to start a tunnel yet — that happens in Phase 3, when there's a webhook for Meta to call. For reference, the command will be:
```bash
cloudflared tunnel --url http://localhost:3000
```
It prints a `https://<random-words>.trycloudflare.com` URL. Worth knowing up front: **that URL changes every time you restart it**, and dies when you press Ctrl+C. So each restart means pasting a new URL into Meta's webhook settings. Annoying, but free, and fine for a demo.

---

## When you're done

Check that your `.env` has a value for every line except these three, which stay empty for now:

- `GOOGLE_SHEET_ID=` (Phase 2 creates the sheet)
- `TELEGRAM_STAFF_CHAT_ID=` (optional)
- `DISCORD_WEBHOOK_URL=` (only for Discord)

Then, in the project folder, run:

```bash
npm install
npm start
```

If you see a line containing `"msg":"server listening"`, your configuration is valid and complete. Press Ctrl+C to stop it.

If instead you see `Invalid environment configuration`, read the list it prints — it names each variable that is missing or wrong, and nothing else. Fill those in and run it again. (It prints names only, never values, so this output is safe to paste to me if you get stuck.)

### The three things to send me

Paste these into the project chat. **Nothing else from `.env`:**

1. The Graph API version from Meta, for example `v23.0`
2. The Gemini and Groq model ids you chose
3. The `trip_reminder` template status: in review, active or rejected

Then say "Phase 1 done" and I'll start Phase 2, which is the Google Sheet. That one is quick: you create the sheet and share it with the service account email from 1B, and I write the code that reads and writes it.
